using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using System.Security.Cryptography;
using System.Text;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Data;
using Oms.Api.Invoicing;
using Oms.Api.Models;

namespace Oms.Api.Auth;

public sealed record PhoneCodeRequest(string? Phone);
public sealed record PhoneCodeVerify(string? Phone, string? Code);
public sealed record PhoneCodeSent(string Channel, string Message);

/// <summary>
/// Customers sign in with their mobile number and a one-time 6-digit code. The code goes by SMS once an
/// SMS provider is connected; until then it goes to the email on the account.
/// </summary>
public sealed class PhoneCodeService(IDbConnectionFactory db, UserRepository users, CustomerMessenger messenger)
{
    private const int CodeMinutes = 10;
    private const int MaxAttempts = 5;
    private const int MaxCodesPer15Min = 3;

    public static async Task EnsureSchema(WebApplication app)
    {
        using var conn = app.Services.GetRequiredService<IDbConnectionFactory>().Create();
        await conn.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS login_code (
              codeid BIGSERIAL PRIMARY KEY,
              email VARCHAR(255) NOT NULL,
              codehash VARCHAR(64) NOT NULL,
              expiresat TIMESTAMPTZ NOT NULL,
              attempts INT NOT NULL DEFAULT 0,
              used BOOLEAN NOT NULL DEFAULT FALSE,
              createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS ix_login_code_email ON login_code (email, createdat DESC);
            """);
    }

    private static string Hash(string email, string code) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{email.ToLowerInvariant()}:{code}")));

    private async Task<(UserRow? User, string? Error)> FindCustomer(string? phone)
    {
        var digits = new string((phone ?? "").Where(char.IsDigit).ToArray());
        if (digits.Length < 9) return (null, "Enter a valid mobile number.");
        var user = await users.GetByPhoneDigits(digits);
        return user is null || user.Role != UserRole.Customer ? (null, null) : (user, null);
    }

    /// <summary>Sends a code. Returns the channel used, or an error.</summary>
    public async Task<(string? Channel, string? Error)> Request(string? phone)
    {
        var (user, error) = await FindCustomer(phone);
        if (error is not null) return (null, error);
        // Same answer whether or not the number has an account, so numbers can't be probed.
        var sameAnswer = (messenger.TextEnabled ? "sms" : "email", (string?)null);
        if (user is null) return sameAnswer;

        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        using var conn = db.Create();
        conn.Open();
        using (var tx = conn.BeginTransaction())
        {
            // One request at a time per account, so requests sent together can't pass the limit.
            await conn.ExecuteAsync("SELECT pg_advisory_xact_lock(hashtext('login_code:' || @Email));", new { user.Email }, tx);
            var inserted = await conn.ExecuteAsync("""
                INSERT INTO login_code (email, codehash, expiresat)
                SELECT @Email, @hash, NOW() + make_interval(mins => @mins)
                WHERE (SELECT COUNT(*) FROM login_code WHERE email = @Email AND createdat > NOW() - INTERVAL '15 minutes') < @max;
                """, new { user.Email, hash = Hash(user.Email, code), mins = CodeMinutes, max = MaxCodesPer15Min }, tx);
            tx.Commit();
            // Over the limit: send nothing, but answer exactly as for a number with no account (a different
            // answer here would show the number is registered). The codes already sent still work.
            if (inserted == 0) return sameAnswer;
        }

        // Sent in the background: waiting for the email or SMS service would make a registered number
        // answer more slowly than an unknown one. SendAsync logs its own failures and never throws.
        _ = Task.Run(() => messenger.SendAsync(user.Email, user.PhoneNumber,
            $"Your sign-in code: {code}", $"رمز الدخول: {code}",
            $"Use this code to sign in to Al-Wakeel Al-Shamel. It expires in {CodeMinutes} minutes. Don't share it with anyone.",
            $"استخدم هذا الرمز لتسجيل الدخول في الوكيل الشامل. ينتهي خلال {CodeMinutes} دقائق. لا تشاركه مع أي أحد."));
        return sameAnswer;
    }

    public async Task<(UserRow? User, string? Error)> Verify(string? phone, string? code)
    {
        var c = new string((code ?? "").Where(char.IsDigit).ToArray());
        if (c.Length != 6) return (null, "Enter the 6-digit code.");
        var (user, error) = await FindCustomer(phone);
        if (error is not null) return (null, error);
        if (user is null) return (null, "The code is wrong or has expired.");

        using var conn = db.Create();
        var row = await conn.QuerySingleOrDefaultAsync<(long Id, string Hash, int Attempts)>("""
            SELECT codeid AS Id, codehash AS Hash, attempts AS Attempts FROM login_code
            WHERE email = @Email AND NOT used AND expiresat > NOW()
            ORDER BY createdat DESC LIMIT 1;
            """, new { user.Email });
        if (row.Hash is null || row.Attempts >= MaxAttempts) return (null, "The code is wrong or has expired.");

        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(row.Hash), Encoding.ASCII.GetBytes(Hash(user.Email, c))))
        {
            await conn.ExecuteAsync("UPDATE login_code SET attempts = attempts + 1 WHERE codeid = @Id;", new { row.Id });
            return (null, "The code is wrong or has expired.");
        }

        await conn.ExecuteAsync("UPDATE login_code SET used = TRUE WHERE email = @Email;", new { user.Email });
        // Until SMS is connected the code arrives by email, which also proves the email address.
        if (!user.EmailVerified && !messenger.TextEnabled) await users.MarkEmailVerified(user.Email);
        return (user, null);
    }
}

[ApiController]
[EnableRateLimiting(RateLimits.Auth)]
[RequestSizeLimit(RateLimits.AuthBodyBytes)]
[Route("api/auth/phone")]
public sealed class PhoneCodeController(PhoneCodeService codes, TokenService tokens, UserRepository users) : ControllerBase
{
    [HttpPost("request")]
    public async Task<ActionResult<PhoneCodeSent>> RequestCode([FromBody] PhoneCodeRequest req)
    {
        var (channel, error) = await codes.Request(req.Phone);
        if (error is not null) return BadRequest(error);
        return Ok(new PhoneCodeSent(channel!, channel == "sms"
            ? "If this number has an account, we sent a code by SMS."
            : "If this number has an account, we sent a code to the email on that account."));
    }

    [HttpPost("verify")]
    public async Task<ActionResult<AuthResponse>> Verify([FromBody] PhoneCodeVerify req)
    {
        var (user, error) = await codes.Verify(req.Phone, req.Code);
        if (user is null) return BadRequest(error);
        var fresh = await users.GetByEmail(user.Email) ?? user;
        return Ok(new AuthResponse(tokens.CreateToken(fresh.Email, fresh.Role, fresh.SecurityStamp), fresh.Email, fresh.Role, fresh.EmailVerified));
    }
}
