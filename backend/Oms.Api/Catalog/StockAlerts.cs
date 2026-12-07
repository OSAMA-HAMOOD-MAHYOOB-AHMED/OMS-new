using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Data;
using Oms.Api.Invoicing;
using Oms.Api.Models;

namespace Oms.Api.Catalog;

/// <summary>"Notify me when it's back": customers subscribe to a sold-out product and get a message once it's in stock.</summary>
public static class StockAlertSchema
{
    public static async Task EnsureAsync(WebApplication app)
    {
        using var conn = app.Services.GetRequiredService<IDbConnectionFactory>().Create();
        await conn.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS stock_alert (
              email VARCHAR(255) NOT NULL,
              productid VARCHAR(50) NOT NULL REFERENCES product(productid) ON DELETE CASCADE,
              createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              notifiedat TIMESTAMPTZ NULL,
              PRIMARY KEY (email, productid)
            );
            -- Notifications can point to a product (back in stock) instead of an order.
            ALTER TABLE notification ADD COLUMN IF NOT EXISTS productid VARCHAR(50) NULL;
            """);
    }
}

[ApiController]
[Route("api/stock-alerts")]
[Authorize(Roles = UserRole.Customer)]
public sealed class StockAlertsController(IDbConnectionFactory db) : ControllerBase
{
    private string? Email =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<string>>> Mine()
    {
        if (Email is not { } email) return Unauthorized();
        using var conn = db.Create();
        return Ok((await conn.QueryAsync<string>(
            "SELECT productid FROM stock_alert WHERE email = @email AND notifiedat IS NULL;", new { email })).ToList());
    }

    [HttpPut("{productId}")]
    public async Task<IActionResult> Subscribe([FromRoute] string productId)
    {
        if (Email is not { } email) return Unauthorized();
        using var conn = db.Create();
        if (await conn.ExecuteScalarAsync<int>("SELECT COUNT(*)::int FROM product WHERE productid = @productId;", new { productId }) == 0)
            return NotFound("Product not found.");
        await conn.ExecuteAsync("""
            INSERT INTO stock_alert (email, productid) VALUES (@email, @productId)
            ON CONFLICT (email, productid) DO UPDATE SET notifiedat = NULL, createdat = NOW();
            """, new { email, productId });
        return NoContent();
    }

    [HttpDelete("{productId}")]
    public async Task<IActionResult> Unsubscribe([FromRoute] string productId)
    {
        if (Email is not { } email) return Unauthorized();
        using var conn = db.Create();
        await conn.ExecuteAsync("DELETE FROM stock_alert WHERE email = @email AND productid = @productId;", new { email, productId });
        return NoContent();
    }
}

/// <summary>Every couple of minutes: tells waiting customers about products that are back in stock.</summary>
public sealed class StockAlertWorker(IServiceProvider services, ILogger<StockAlertWorker> logger) : BackgroundService
{
    private sealed record Due(string Email, string ProductId, string Name, string? Phone);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunOnce();
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Back-in-stock check failed.");
            }
            await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);
        }
    }

    private async Task RunOnce()
    {
        var db = services.GetRequiredService<IDbConnectionFactory>();
        var messenger = services.GetRequiredService<CustomerMessenger>();
        using var conn = db.Create();
        var due = (await conn.QueryAsync<Due>("""
            SELECT a.email AS Email, a.productid AS ProductId, p.name AS Name, u.phonenumber AS Phone
            FROM stock_alert a
            JOIN product p ON p.productid = a.productid
            JOIN "User" u ON u.email = a.email   -- never write to an account that no longer exists
            WHERE a.notifiedat IS NULL AND p.stocklevel > 0
            LIMIT 50;
            """)).ToList();

        foreach (var d in due)
        {
            // Mark first so a slow email can't cause a second message.
            var claimed = await conn.ExecuteAsync("""
                UPDATE stock_alert SET notifiedat = NOW() WHERE email = @Email AND productid = @ProductId AND notifiedat IS NULL;
                """, d);
            if (claimed == 0) continue;

            const string te = "Back in stock", ta = "رجع متوفر";
            var be = $"{d.Name} is available again. Order it before it sells out.";
            var ba = $"{d.Name} رجع متوفر. اطلبه قبل لا يخلص.";
            await conn.ExecuteAsync("""
                INSERT INTO notification (email, orderid, productid, titleen, titlear, bodyen, bodyar)
                VALUES (@Email, NULL, @ProductId, @te, @ta, @be, @ba);
                """, new { d.Email, d.ProductId, te, ta, be, ba });
            await messenger.SendAsync(d.Email, d.Phone, te, ta, be, ba, $"/products/{Uri.EscapeDataString(d.ProductId)}");
        }
    }
}
