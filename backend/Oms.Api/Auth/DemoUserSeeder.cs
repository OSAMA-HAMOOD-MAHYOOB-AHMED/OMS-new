using System.Security.Cryptography;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Auth;

/// <summary>
/// The four demo accounts (admin, customer, sales, warehouse @demo.local).
/// Their password is never in the code: it comes from the secret DemoSeed:Password
/// (on Render: the environment variable DemoSeed__Password). Each start sets the accounts to that
/// password, so changing the secret changes the password. Outside local development, if demo
/// accounts are switched off or the secret is missing or too short, the existing demo accounts get a
/// random password nobody knows, so an old or leaked password never keeps working.
/// </summary>
public static class DemoUserSeeder
{
    private const int MinPasswordLength = 12;

    private sealed record DemoAccount(string Email, string Name, string PhoneNumber, string Role);

    private static readonly DemoAccount[] Accounts =
    [
        new("admin@demo.local", "Demo Admin", "+966500000001", UserRole.Admin),
        new("customer@demo.local", "Demo Customer", "+966500000002", UserRole.Customer),
        new("sales@demo.local", "Demo Salesperson", "+966500000003", UserRole.RetailSalesperson),
        new("warehouse@demo.local", "Demo Warehouse Manager", "+966500000004", UserRole.WarehouseManager),
    ];

    public static async Task SeedAsync(WebApplication app, bool enabled)
    {
        var password = (app.Configuration["DemoSeed:Password"] ?? "").Trim();
        var usable = password.Length >= MinPasswordLength;
        var isLocal = app.Environment.IsDevelopment();

        if (enabled && !usable)
            app.Logger.LogWarning(
                "Demo accounts are on but DemoSeed:Password is missing or shorter than {Min} characters, so they can't be used.",
                MinPasswordLength);

        // Database may still be initializing on first boot; retry briefly.
        const int maxAttempts = 30;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                using var scope = app.Services.CreateScope();
                var users = scope.ServiceProvider.GetRequiredService<UserRepository>();
                var db = scope.ServiceProvider.GetRequiredService<IDbConnectionFactory>();

                if (enabled && usable)
                {
                    foreach (var account in Accounts)
                        await EnsureUser(users, db, account, password);
                    await users.MarkDemoUsersVerified();
                    app.Logger.LogInformation("Demo accounts are ready (password from DemoSeed:Password).");
                }
                else if (!isLocal)
                {
                    await LockDemoUsers(db);
                    app.Logger.LogInformation("Demo accounts are locked (no usable DemoSeed:Password).");
                }
                return;
            }
            catch (Exception ex)
            {
                if (attempt >= maxAttempts)
                {
                    app.Logger.LogError(ex, "Demo seed failed after {Max} attempts.", maxAttempts);
                    throw;
                }

                app.Logger.LogWarning(ex, "Demo seed attempt {Attempt}/{Max} failed; retrying...", attempt, maxAttempts);
                await Task.Delay(TimeSpan.FromSeconds(1));
            }
        }
    }

    private static async Task EnsureUser(UserRepository users, IDbConnectionFactory db, DemoAccount template, string password)
    {
        var existing = await users.GetByEmail(template.Email);
        if (existing is not null)
        {
            // Keep the account on the current secret (it may have been changed since the last start).
            if (!BCrypt.Net.BCrypt.Verify(password, existing.Password))
                await SetPassword(db, template.Email, BCrypt.Net.BCrypt.HashPassword(password));
            return;
        }

        var row = new UserRow
        {
            Email = template.Email,
            Name = template.Name,
            PhoneNumber = template.PhoneNumber,
            Address = "Riyadh, Saudi Arabia",
            Role = template.Role,
            Password = BCrypt.Net.BCrypt.HashPassword(password),
            EmailVerified = true
        };
        if (await users.Create(row)) return;

        // If another instance raced us, treat as success.
        if (await users.GetByEmail(template.Email) is null)
            throw new InvalidOperationException($"Failed to create demo user {template.Email}.");
    }

    /// <summary>Gives every demo account a random password nobody knows.</summary>
    private static async Task LockDemoUsers(IDbConnectionFactory db)
    {
        using var conn = db.Create();
        var emails = (await conn.QueryAsync<string>("""SELECT email FROM "User" WHERE email LIKE '%@demo.local';""")).ToList();
        foreach (var email in emails)
        {
            var random = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            await SetPassword(db, email, BCrypt.Net.BCrypt.HashPassword(random), endSessions: true);
        }
    }

    private static async Task SetPassword(IDbConnectionFactory db, string email, string hash, bool endSessions = false)
    {
        using var conn = db.Create();
        await conn.ExecuteAsync(endSessions
            ? """UPDATE "User" SET password = @hash, securitystamp = md5(random()::text || clock_timestamp()::text) WHERE email = @email;"""
            : """UPDATE "User" SET password = @hash WHERE email = @email;""", new { hash, email });
    }
}
