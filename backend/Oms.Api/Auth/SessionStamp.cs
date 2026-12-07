using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Dapper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Oms.Api.Data;

namespace Oms.Api.Auth;

/// <summary>
/// Every account has a random session stamp, copied into each sign-in token. Changing or resetting the
/// password writes a new stamp, so tokens issued before it stop working; a deleted account has no row,
/// so its tokens stop working too (and a new account with the same email gets a different stamp).
/// </summary>
public static class SessionStamp
{
    public const string ClaimType = "sst";

    /// <summary>SQL expression for a fresh random stamp.</summary>
    public const string NewStampSql = "md5(random()::text || clock_timestamp()::text)";

    public static async Task EnsureSchemaAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        // Existing rows each get their own random stamp (the default is evaluated per row).
        await conn.ExecuteAsync($"""
            DO $$
            BEGIN
              IF to_regclass('public."User"') IS NOT NULL THEN
                ALTER TABLE "User" ADD COLUMN IF NOT EXISTS securitystamp VARCHAR(64) NOT NULL DEFAULT {NewStampSql};
              END IF;
            END $$;
            """);
    }

    /// <summary>JwtBearer hook: refuses a token whose account is gone, whose stamp changed, or whose role changed.</summary>
    public static async Task ValidateAsync(TokenValidatedContext ctx)
    {
        var principal = ctx.Principal;
        var email = principal?.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal?.FindFirstValue("sub");
        var stamp = principal?.FindFirstValue(ClaimType);
        var role = principal?.FindFirstValue(ClaimTypes.Role);
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(stamp))
        {
            ctx.Fail("Session expired.");
            return;
        }

        var db = ctx.HttpContext.RequestServices.GetRequiredService<IDbConnectionFactory>();
        using var conn = db.Create();
        var row = await conn.QuerySingleOrDefaultAsync<(string Role, string Stamp)>(
            """SELECT role, securitystamp FROM "User" WHERE email = @email;""", new { email });

        if (row.Stamp is null
            || !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(row.Stamp), Encoding.UTF8.GetBytes(stamp))
            || !string.Equals(row.Role, role, StringComparison.Ordinal))
        {
            ctx.Fail("Session expired.");
        }
    }
}
