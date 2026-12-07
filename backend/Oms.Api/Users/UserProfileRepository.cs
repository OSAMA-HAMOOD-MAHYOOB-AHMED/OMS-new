using System.Data.Common;
using BCrypt.Net;
using Dapper;
using Oms.Api.Auth;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Users;

public sealed class UserProfileRepository(IDbConnectionFactory db, UserRepository users)
{
    private static async Task OpenAsync(System.Data.IDbConnection conn)
    {
        if (conn is DbConnection dbc)
            await dbc.OpenAsync();
        else
            conn.Open();
    }
    public async Task<UserRow?> Get(string email) => await users.GetByEmail(email);

    public async Task UpdateProfile(string email, UpdateProfileRequest req)
    {
        const string sql = """
            UPDATE "User"
            SET name = @name,
                phoneNumber = @phoneNumber,
                address = @address
            WHERE email = @email;
            """;

        using var conn = db.Create();
        var rows = await conn.ExecuteAsync(sql, new
        {
            email,
            name = req.Name.Trim(),
            phoneNumber = req.PhoneNumber.Trim(),
            address = req.Address.Trim()
        });

        if (rows != 1) throw new InvalidOperationException("User not found.");
    }

    /// <summary>Changes the password and returns the new session stamp (older sign-ins stop working).</summary>
    public async Task<string> ChangePassword(string email, ChangePasswordRequest req)
    {
        var u = await users.GetByEmail(email);
        if (u is null) throw new InvalidOperationException("User not found.");
        if (!BCrypt.Net.BCrypt.Verify(req.CurrentPassword ?? "", u.Password))
            throw new InvalidOperationException("Current password is incorrect.");

        var hashed = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);

        const string sql = """
            UPDATE "User"
            SET password = @password,
                securitystamp = md5(random()::text || clock_timestamp()::text)
            WHERE email = @email
            RETURNING securitystamp;
            """;

        using var conn = db.Create();
        var stamp = await conn.QuerySingleOrDefaultAsync<string>(sql, new { email, password = hashed });
        return stamp ?? throw new InvalidOperationException("User not found.");
    }

    public async Task UpdateAvatar(string email, string avatarUrl)
    {
        const string sql = """UPDATE "User" SET avatarurl = @avatarUrl WHERE email = @email;""";
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync(sql, new { email, avatarUrl });
        if (rows != 1) throw new InvalidOperationException("User not found.");
    }

    public async Task DeleteAvatar(string email)
    {
        const string sql = """UPDATE "User" SET avatarurl = NULL WHERE email = @email;""";
        using var conn = db.Create();
        await conn.ExecuteAsync(sql, new { email });
    }

    /// <summary>The tables (besides orders and invoices) that keep personal rows by email.</summary>
    private static readonly string[] PersonalTables =
        ["customer_address", "wishlist", "stock_alert", "product_review", "notification", "login_code", "password_reset", "verification_send"];

    private static readonly string PersonalRowsSql =
        string.Join("\n", PersonalTables.Select(t => $"DELETE FROM {t} WHERE email = @email;"));

    /// <summary>
    /// Start-up: removes rows left behind by accounts deleted before deletion covered these tables
    /// (only tables that exist, so it also runs on a database that lacks some of them).
    /// </summary>
    public static async Task RemoveLeftoversAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        var removed = 0;
        foreach (var t in PersonalTables)
        {
            if (await conn.ExecuteScalarAsync<string?>("SELECT to_regclass(@name)::text;", new { name = $"public.{t}" }) is null) continue;
            removed += await conn.ExecuteAsync(
                $"""DELETE FROM {t} x WHERE NOT EXISTS (SELECT 1 FROM "User" u WHERE u.email = x.email);""");
        }
        if (removed > 0)
            app.Logger.LogInformation("Removed {Count} rows left behind by deleted accounts.", removed);
    }

    public async Task DeleteAccount(string email, DeleteAccountRequest req)
    {
        if (AuthValidator.IsDemoEmail(email))
            throw new InvalidOperationException("Demo accounts cannot be deleted.");

        var u = await users.GetByEmail(email);
        if (u is null) throw new InvalidOperationException("User not found.");
        if (!BCrypt.Net.BCrypt.Verify(req.Password ?? "", u.Password))
            throw new InvalidOperationException("Password is incorrect.");

        using var conn = db.Create();
        await OpenAsync(conn);
        using var tx = conn.BeginTransaction();

        await conn.ExecuteAsync("""
            DELETE FROM Invoice
            WHERE orderID IN (SELECT orderID FROM "Order" WHERE email = @email);
            """, new { email }, tx);

        await conn.ExecuteAsync("""
            DELETE FROM Invoice
            WHERE email = @email;
            """, new { email }, tx);

        await conn.ExecuteAsync("""
            DELETE FROM Order_Item
            WHERE orderID IN (SELECT orderID FROM "Order" WHERE email = @email);
            """, new { email }, tx);

        await conn.ExecuteAsync("""
            DELETE FROM "Order"
            WHERE email = @email;
            """, new { email }, tx);

        // Everything else kept under this email: addresses, favourites, back-in-stock alerts, reviews,
        // notifications and sign-in/verification/reset records.
        await conn.ExecuteAsync(PersonalRowsSql, new { email }, tx);

        var rows = await conn.ExecuteAsync("""
            DELETE FROM "User"
            WHERE email = @email;
            """, new { email }, tx);

        if (rows != 1)
        {
            tx.Rollback();
            throw new InvalidOperationException("User not found.");
        }

        tx.Commit();
    }
}

