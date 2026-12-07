using System.Security.Cryptography;
using Dapper;
using Oms.Api.Data;
using Oms.Api.Invoicing;
using Oms.Api.Models;

namespace Oms.Api.Auth;

public sealed class EmailVerificationService(IDbConnectionFactory db, UserRepository users, NotificationService notifications, ILogger<EmailVerificationService> logger)
{
    /// <summary>At most this many sign-up emails per address per hour (verification links, "resend" and already-registered notices together).</summary>
    public const int MaxPerHour = 3;

    public static async Task EnsureSchemaAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        await conn.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS verification_send (
              id BIGSERIAL PRIMARY KEY,
              email VARCHAR(255) NOT NULL,
              sentat TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS ix_verification_send_email ON verification_send (email, sentat);
            DELETE FROM verification_send WHERE sentat < NOW() - INTERVAL '1 day';
            """);
    }

    /// <summary>
    /// Sends a new verification link. Returns false, without sending, when this address already had
    /// <see cref="MaxPerHour"/> links in the last hour. Throws when the email service fails.
    /// </summary>
    public async Task<bool> SendVerificationEmailAsync(string email, string name) =>
        await WithinHourlyLimitAsync(email, async () =>
        {
            var token = GenerateToken();
            var expires = DateTime.UtcNow.AddHours(24);
            await users.SetVerificationToken(email, token, expires);
            await notifications.SendSignupVerificationAsync(email, name, token);
        });

    /// <summary>
    /// Sign-up with an email that already has an account: tells the owner (same hourly limit).
    /// Never throws: the sign-up answer must look the same whatever happens here.
    /// </summary>
    public async Task NotifyAlreadyRegisteredAsync(string email, string name)
    {
        try
        {
            await WithinHourlyLimitAsync(email, () => notifications.SendAlreadyRegisteredAsync(email, name));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Already-registered notice to {Email} could not be sent.", email);
        }
    }

    /// <summary>Runs <paramref name="send"/> unless this address already had <see cref="MaxPerHour"/> emails this hour.</summary>
    private async Task<bool> WithinHourlyLimitAsync(string email, Func<Task> send)
    {
        using var conn = db.Create();
        conn.Open();
        long? slot;
        using (var tx = conn.BeginTransaction())
        {
            // A lock per address, so requests arriving together are counted one after the other.
            await conn.ExecuteAsync(
                "SELECT pg_advisory_xact_lock(hashtext('verification_send:' || @email));", new { email }, tx);
            slot = await conn.ExecuteScalarAsync<long?>("""
                INSERT INTO verification_send (email)
                SELECT @email
                WHERE (SELECT COUNT(*) FROM verification_send WHERE email = @email AND sentat > NOW() - INTERVAL '1 hour') < @max
                RETURNING id;
                """, new { email, max = MaxPerHour }, tx);
            tx.Commit();
        }
        if (slot is null)
        {
            logger.LogWarning("Verification email: hourly limit reached for {Email}", email);
            return false;
        }

        try
        {
            await send();
            return true;
        }
        catch
        {
            // Don't count an email the customer never received against the limit.
            await conn.ExecuteAsync("DELETE FROM verification_send WHERE id = @slot;", new { slot });
            throw;
        }
    }

    /// <summary>Same as SendVerificationEmailAsync, but reports a failed or limited email instead of throwing.</summary>
    public async Task<bool> TrySendVerificationEmailAsync(string email, string name, ILogger logger)
    {
        try
        {
            return await SendVerificationEmailAsync(email, name);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Verification email to {Email} could not be sent.", email);
            return false;
        }
    }

    /// <summary>Finds the unexpired account a verification link belongs to, or null.</summary>
    public async Task<UserRow?> FindByTokenAsync(string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var user = await users.GetByVerificationToken(token.Trim());
        if (user is null)
            return null;

        if (user.VerificationTokenExpires is not null &&
            DateTime.SpecifyKind(user.VerificationTokenExpires.Value, DateTimeKind.Utc) < DateTime.UtcNow)
            return null;

        return user;
    }

    /// <summary>Sends a new link to an unverified account. Says nothing either way (no account, verified, or limited).</summary>
    public async Task ResendAsync(string email)
    {
        var user = await users.GetByEmail(email);
        if (user is null || user.EmailVerified)
            return;

        await SendVerificationEmailAsync(user.Email, user.Name);
    }

    private static string GenerateToken() =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
}
