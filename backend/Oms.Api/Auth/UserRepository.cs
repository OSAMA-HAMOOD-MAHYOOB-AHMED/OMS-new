using Dapper;
using Npgsql;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Auth;

public sealed class UserRepository(IDbConnectionFactory db)
{
    private const string SelectColumns = """
        email   AS Email,
        name    AS Name,
        phoneNumber AS PhoneNumber,
        password AS Password,
        address AS Address,
        role AS Role,
        emailVerified AS EmailVerified,
        verificationToken AS VerificationToken,
        verificationTokenExpires AS VerificationTokenExpires,
        avatarurl AS AvatarUrl,
        createdat AS CreatedAt,
        securitystamp AS SecurityStamp
        """;

    public async Task<UserRow?> GetByEmail(string email)
    {
        var sql = $"""
            SELECT {SelectColumns}
            FROM "User"
            WHERE email = @email
            LIMIT 1;
            """;

        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<UserRow>(sql, new { email });
    }

    /// <summary>
    /// The account a phone number signs in to, ignoring +, spaces and dashes, and with or without the
    /// country code: 0500000002, 500000002 and +966500000002 all find +966 50 000 0002.
    /// A number is not proven to belong to anyone, so several accounts may carry it. The oldest verified
    /// one wins: copying someone's number onto a newer account can't block their phone sign-in, and the
    /// answer never shows whether a number is on more than one account.
    /// </summary>
    public async Task<UserRow?> GetByPhoneDigits(string digits)
    {
        var tail = digits.TrimStart('0');
        if (tail.Length < 8) return null;
        var sql = $"""
            SELECT {SelectColumns}
            FROM "User"
            WHERE regexp_replace(phonenumber, '[^0-9]', '', 'g') LIKE '%' || @tail
            ORDER BY emailverified DESC, createdat ASC, email ASC
            LIMIT 1;
            """;

        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<UserRow>(sql, new { tail });
    }

    public async Task<UserRow?> GetByVerificationToken(string token)
    {
        var sql = $"""
            SELECT {SelectColumns}
            FROM "User"
            WHERE verificationToken = @token
            LIMIT 1;
            """;

        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<UserRow>(sql, new { token });
    }

    public async Task<bool> Create(UserRow user)
    {
        const string sql = """
            INSERT INTO "User" (email, name, phoneNumber, password, address, role, emailVerified, verificationToken, verificationTokenExpires)
            VALUES (@Email, @Name, @PhoneNumber, @Password, @Address, @Role, @EmailVerified, @VerificationToken, @VerificationTokenExpires);
            """;

        using var conn = db.Create();
        try
        {
            var rows = await conn.ExecuteAsync(sql, user);
            return rows == 1;
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return false;
        }
    }

    public async Task SetVerificationToken(string email, string token, DateTime expires)
    {
        const string sql = """
            UPDATE "User"
            SET verificationToken = @token,
                verificationTokenExpires = @expires
            WHERE email = @email;
            """;
        using var conn = db.Create();
        await conn.ExecuteAsync(sql, new { email, token, expires });
    }

    /// <summary>
    /// Sign-up again over an account whose email was never verified: whoever registered first did not
    /// prove they own the mailbox, so the new sign-up replaces their details and password.
    /// Any earlier verification link stops working.
    /// </summary>
    public async Task<bool> ReplaceUnverifiedRegistration(UserRow user)
    {
        const string sql = """
            UPDATE "User"
            SET name = @Name,
                phoneNumber = @PhoneNumber,
                password = @Password,
                address = @Address,
                securitystamp = md5(random()::text || clock_timestamp()::text),
                verificationToken = NULL,
                verificationTokenExpires = NULL
            WHERE email = @Email AND emailVerified = FALSE AND role = @Role;
            """;
        using var conn = db.Create();
        return await conn.ExecuteAsync(sql, user) == 1;
    }

    /// <summary>Marks the email verified only while this exact link is still the account's current one.</summary>
    public async Task<bool> MarkEmailVerifiedWithToken(string email, string token)
    {
        const string sql = """
            UPDATE "User"
            SET emailVerified = TRUE,
                verificationToken = NULL,
                verificationTokenExpires = NULL
            WHERE email = @email AND verificationToken = @token;
            """;
        using var conn = db.Create();
        return await conn.ExecuteAsync(sql, new { email, token }) == 1;
    }

    public async Task MarkEmailVerified(string email)
    {
        const string sql = """
            UPDATE "User"
            SET emailVerified = TRUE,
                verificationToken = NULL,
                verificationTokenExpires = NULL
            WHERE email = @email;
            """;
        using var conn = db.Create();
        await conn.ExecuteAsync(sql, new { email });
    }

    public async Task MarkDemoUsersVerified()
    {
        const string sql = """
            UPDATE "User"
            SET emailVerified = TRUE
            WHERE email LIKE '%@demo.local';
            """;
        using var conn = db.Create();
        await conn.ExecuteAsync(sql);
    }
}
