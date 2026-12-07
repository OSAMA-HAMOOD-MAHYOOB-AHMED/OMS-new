using System.Data;
using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Orders;

/// <summary>
/// Shopper features: favourites, notifications (order updates), cancelling an order before it ships,
/// asking to return a delivered order, and discount codes shown on the public vouchers page.
/// </summary>
public static class ShopperFeaturesSchema
{
    /// <summary>Days after delivery during which a customer can ask to return an order.</summary>
    public const int ReturnDays = 7;

    public static async Task EnsureAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        await conn.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS wishlist (
              email VARCHAR(255) NOT NULL,
              productid VARCHAR(50) NOT NULL REFERENCES product(productid) ON DELETE CASCADE,
              createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
              PRIMARY KEY (email, productid)
            );

            CREATE TABLE IF NOT EXISTS notification (
              notificationid BIGSERIAL PRIMARY KEY,
              email VARCHAR(255) NOT NULL,
              orderid VARCHAR(80) NULL,
              titleen TEXT NOT NULL,
              titlear TEXT NOT NULL,
              bodyen TEXT NOT NULL,
              bodyar TEXT NOT NULL,
              isread BOOLEAN NOT NULL DEFAULT FALSE,
              createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS ix_notification_email ON notification (email, createdat DESC);

            -- Codes the owner chooses to show on the public vouchers page.
            ALTER TABLE coupon ADD COLUMN IF NOT EXISTS ispublic BOOLEAN NOT NULL DEFAULT FALSE;

            -- When the status last changed (the return window starts at delivery) and the customer's reasons.
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS statusupdatedat TIMESTAMPTZ NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS cancelreason TEXT NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS returnreason TEXT NULL;

            -- The sign-up date column was added after some accounts existed, so those accounts got the
            -- day it was added. An account is at least as old as its first order or review.
            UPDATE "User" u SET createdat = f.first
            FROM (
              SELECT email, MIN(at) AS first FROM (
                SELECT email, orderdate AS at FROM "Order"
                UNION ALL SELECT email, createdat FROM product_review
              ) x GROUP BY email
            ) f
            WHERE f.email = u.email AND f.first < u.createdat;
            """);
    }
}

public sealed record NotificationRow(
    long NotificationId, string? OrderId, string TitleEn, string TitleAr, string BodyEn, string BodyAr, bool IsRead, DateTime CreatedAt,
    string? ProductId = null);

public sealed record NotificationsResponse(int Unread, IReadOnlyList<NotificationRow> Items);

public sealed record OrderReasonRequest(string? Reason);

public sealed record PublicVoucher(string Code, int Percent, decimal MinSubtotal, DateTime? ExpiresAt);

/// <summary>Order-update messages in both languages, kept in the customer's notification list.</summary>
public static class OrderNotices
{
    public static string ShortId(string orderId)
    {
        var id = orderId.StartsWith("ORD-", StringComparison.OrdinalIgnoreCase) ? orderId[4..] : orderId;
        return "#" + (id.Length > 8 ? id[..8] : id).ToUpperInvariant();
    }

    /// <summary>Whether the order is collected at the shop (no delivery), so the wording fits.</summary>
    public static async Task<bool> IsPickupAsync(IDbConnection conn, string orderId, IDbTransaction? tx = null) =>
        string.Equals(await conn.ExecuteScalarAsync<string?>(
            """SELECT shipmethod FROM "Order" WHERE orderid = @orderId;""", new { orderId }, tx), "pickup", StringComparison.OrdinalIgnoreCase);

    public static (string TitleEn, string TitleAr, string BodyEn, string BodyAr) Text(string status, string id, bool pickup = false) =>
        pickup ? PickupText(status, id) : DeliveryText(status, id);

    /// <summary>Pick up from the shop: preparing → ready for pickup → picked up, with no delivery wording.</summary>
    private static (string, string, string, string) PickupText(string status, string id) =>
        status.ToLowerInvariant() switch
        {
            "placed" => ("Order placed", "تم استلام طلبك",
                $"We received your order {id}. We'll let you know when it's ready for pickup at the shop.",
                $"وصلنا طلبك {id}، وبنبلغك أول ما يكون جاهز للاستلام من المحل."),
            "processing" => ("Order being prepared", "طلبك قيد التجهيز",
                $"We're preparing your order {id} for pickup.",
                $"جاري تجهيز طلبك {id} للاستلام من المحل."),
            "shipped" => ("Ready for pickup", "طلبك جاهز للاستلام",
                $"Your order {id} is ready. You can pick it up from the shop.",
                $"طلبك {id} جاهز، تقدر تستلمه من المحل."),
            "delivered" => ("Order picked up", "تم استلام الطلب",
                $"You picked up your order {id}. Enjoy it, and tell others what you think with a review.",
                $"تم استلام طلبك {id} من المحل. نتمنى يعجبك، وشاركنا رأيك بتقييم المنتج."),
            _ => DeliveryText(status, id),
        };

    private static (string, string, string, string) DeliveryText(string status, string id) =>
        status.ToLowerInvariant() switch
        {
            "placed" => ("Order placed", "تم استلام طلبك",
                $"We received your order {id}. We'll let you know when it's on the way.",
                $"وصلنا طلبك {id}، وبنبلغك أول ما يطلع للتوصيل."),
            "processing" => ("Order being prepared", "طلبك قيد التجهيز",
                $"We're preparing your order {id}.",
                $"جاري تجهيز طلبك {id}."),
            "shipped" => ("Order on the way", "طلبك في الطريق",
                $"Your order {id} has been shipped.",
                $"تم شحن طلبك {id} وهو الآن في الطريق إليك."),
            "delivered" => ("Order delivered", "تم توصيل طلبك",
                $"Your order {id} was delivered. Enjoy it, and tell others what you think with a review.",
                $"تم توصيل طلبك {id}. نتمنى يعجبك، وشاركنا رأيك بتقييم المنتج."),
            "cancelled" => ("Order cancelled", "تم إلغاء الطلب",
                $"Your order {id} was cancelled.",
                $"تم إلغاء طلبك {id}."),
            "return requested" => ("Return requested", "تم طلب الإرجاع",
                $"We received your return request for order {id}. We'll contact you to arrange it.",
                $"وصلنا طلب الإرجاع للطلب {id}، وبنتواصل معك لترتيبه."),
            "returned" => ("Return completed", "تم الإرجاع",
                $"The return for order {id} is complete.",
                $"تم إرجاع الطلب {id} بنجاح."),
            _ => ("Order updated", "تحديث على طلبك",
                $"Your order {id} is now: {status}.",
                $"تم تحديث حالة طلبك {id}."),
        };

    public static async Task AddAsync(IDbConnection conn, string email, string orderId, string status, IDbTransaction? tx = null)
    {
        var pickup = await IsPickupAsync(conn, orderId, tx);
        var (te, ta, be, _) = Text(status, ShortId(orderId), pickup);
        // In Arabic the order number is kept left-to-right so "#" stays in front of it.
        var (_, _, _, ba) = Text(status, "\u2066" + ShortId(orderId) + "\u2069", pickup);
        await conn.ExecuteAsync("""
            INSERT INTO notification (email, orderid, titleen, titlear, bodyen, bodyar)
            VALUES (@email, @orderId, @te, @ta, @be, @ba);
            """, new { email, orderId, te, ta, be, ba }, tx);
    }
}

public sealed class ShopperRepository(IDbConnectionFactory db)
{
    private static async Task<IDbConnection> OpenAsync(IDbConnectionFactory db)
    {
        var conn = db.Create();
        if (conn is System.Data.Common.DbConnection dbc) await dbc.OpenAsync();
        else conn.Open();
        return conn;
    }

    // ---------- Favourites ----------

    public async Task<IReadOnlyList<string>> Favourites(string email)
    {
        using var conn = db.Create();
        return (await conn.QueryAsync<string>(
            "SELECT productid FROM wishlist WHERE email = @email ORDER BY createdat DESC;", new { email })).ToList();
    }

    public async Task<bool> AddFavourite(string email, string productId)
    {
        using var conn = db.Create();
        var exists = await conn.ExecuteScalarAsync<int>("SELECT COUNT(*)::int FROM product WHERE productid = @productId;", new { productId });
        if (exists == 0) return false;
        await conn.ExecuteAsync("""
            INSERT INTO wishlist (email, productid) VALUES (@email, @productId) ON CONFLICT DO NOTHING;
            """, new { email, productId });
        return true;
    }

    public async Task RemoveFavourite(string email, string productId)
    {
        using var conn = db.Create();
        await conn.ExecuteAsync("DELETE FROM wishlist WHERE email = @email AND productid = @productId;", new { email, productId });
    }

    // ---------- Notifications ----------

    public async Task<NotificationsResponse> Notifications(string email)
    {
        using var conn = db.Create();
        var items = (await conn.QueryAsync<NotificationRow>("""
            SELECT notificationid AS NotificationId, orderid AS OrderId, titleen AS TitleEn, titlear AS TitleAr,
                   bodyen AS BodyEn, bodyar AS BodyAr, isread AS IsRead, createdat AS CreatedAt, productid AS ProductId
            FROM notification WHERE email = @email
            ORDER BY createdat DESC, notificationid DESC
            LIMIT 50;
            """, new { email })).ToList();
        var unread = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(*)::int FROM notification WHERE email = @email AND NOT isread;", new { email });
        return new(unread, items);
    }

    public async Task MarkRead(string email, long? id)
    {
        using var conn = db.Create();
        await conn.ExecuteAsync("""
            UPDATE notification SET isread = TRUE
            WHERE email = @email AND NOT isread AND (@id::bigint IS NULL OR notificationid = @id);
            """, new { email, id });
    }

    /// <summary>"Order placed" notice; a failure here never blocks the order.</summary>
    public async Task NotifyPlaced(string email, string orderId)
    {
        try
        {
            using var conn = db.Create();
            await OrderNotices.AddAsync(conn, email, orderId, "Placed");
        }
        catch
        {
            // The order is already saved; the notice is a nice-to-have.
        }
    }

    // ---------- Vouchers ----------

    public async Task<IReadOnlyList<PublicVoucher>> PublicVouchers()
    {
        using var conn = db.Create();
        return (await conn.QueryAsync<PublicVoucher>("""
            SELECT code AS Code, percent::int AS Percent, minsubtotal AS MinSubtotal, expiresat AS ExpiresAt
            FROM coupon
            WHERE active AND ispublic AND (expiresat IS NULL OR expiresat > NOW())
            ORDER BY percent DESC, minsubtotal ASC;
            """)).ToList();
    }

    // ---------- Order status changes ----------

    private sealed record OrderState(string Email, string OrderStatus, DateTime OrderDate, DateTime? StatusUpdatedAt);

    /// <summary>Puts the items of an order back in stock (used when an order is cancelled).</summary>
    private static async Task RestockAsync(IDbConnection conn, IDbTransaction tx, string orderId)
    {
        var items = (await conn.QueryAsync<(string ProductID, int Quantity)>(
            "SELECT productID AS ProductID, quantity AS Quantity FROM Order_Item WHERE orderID = @orderId;", new { orderId }, tx)).ToList();
        var now = DateTime.UtcNow;
        foreach (var (productId, qty) in items)
        {
            var inventoryId = await conn.ExecuteScalarAsync<string?>(
                "SELECT inventoryID FROM Inventory WHERE productID = @productId LIMIT 1 FOR UPDATE;", new { productId }, tx);
            if (inventoryId is not null)
            {
                await conn.ExecuteAsync(
                    "UPDATE Inventory SET quantityAvailable = quantityAvailable + @qty WHERE inventoryID = @inventoryId;",
                    new { qty, inventoryId }, tx);
                await conn.ExecuteAsync("""
                    INSERT INTO Inventory_Audit (inventoryID, action, deltaQuantity, note, createdAt)
                    VALUES (@inventoryId, 'RESTOCK', @qty, @note, @now);
                    """, new { inventoryId, qty, note = $"Order {orderId} cancelled", now }, tx);
            }
            await conn.ExecuteAsync(
                "UPDATE Product SET stockLevel = stockLevel + @qty WHERE productID = @productId;", new { qty, productId }, tx);
        }
    }

    /// <summary>
    /// Takes a reopened (previously cancelled) order's items out of stock again, so a second cancel can't
    /// restock them twice. Returns the message to show when there isn't enough stock, otherwise null.
    /// </summary>
    private static async Task<string?> DeductAgainAsync(IDbConnection conn, IDbTransaction tx, string orderId)
    {
        var items = (await conn.QueryAsync<(string ProductID, int Quantity)>(
            "SELECT productID AS ProductID, quantity AS Quantity FROM Order_Item WHERE orderID = @orderId;", new { orderId }, tx)).ToList();
        var now = DateTime.UtcNow;
        foreach (var (productId, qty) in items)
        {
            var inv = await conn.QuerySingleOrDefaultAsync<(string InventoryID, int Available)>(
                "SELECT inventoryID AS InventoryID, quantityAvailable AS Available FROM Inventory WHERE productID = @productId LIMIT 1 FOR UPDATE;",
                new { productId }, tx);
            if (inv.InventoryID is not null)
            {
                if (inv.Available < qty)
                    return $"Not enough stock of {productId} to reopen this order ({inv.Available} left, {qty} needed).";
                await conn.ExecuteAsync(
                    "UPDATE Inventory SET quantityAvailable = quantityAvailable - @qty WHERE inventoryID = @inventoryId;",
                    new { qty, inventoryId = inv.InventoryID }, tx);
                await conn.ExecuteAsync("""
                    INSERT INTO Inventory_Audit (inventoryID, action, deltaQuantity, note, createdAt)
                    VALUES (@inventoryId, 'DEDUCT', @delta, @note, @now);
                    """, new { inventoryId = inv.InventoryID, delta = -qty, note = $"Order {orderId} reopened", now }, tx);
            }
            // Mirrors RestockAsync, which adds to stockLevel whether or not an Inventory row exists.
            await conn.ExecuteAsync(
                "UPDATE Product SET stockLevel = GREATEST(stockLevel - @qty, 0) WHERE productID = @productId;", new { qty, productId }, tx);
        }
        return null;
    }

    /// <summary>
    /// Changes an order's status, notifies the customer, restocks when it becomes cancelled, and takes the
    /// stock out again when a cancelled order is reopened.
    /// Returns null when the order doesn't exist; otherwise whether the status actually changed.
    /// Throws <see cref="InvalidOperationException"/> when a cancelled order can't be reopened for lack of stock.
    /// </summary>
    public async Task<bool?> SetStatus(string orderId, string status)
    {
        using var conn = await OpenAsync(db);
        using var tx = conn.BeginTransaction();
        var o = await conn.QuerySingleOrDefaultAsync<OrderState>("""
            SELECT email AS Email, orderStatus AS OrderStatus, orderDate AS OrderDate, statusupdatedat AS StatusUpdatedAt
            FROM "Order" WHERE orderID = @orderId FOR UPDATE;
            """, new { orderId }, tx);
        if (o is null)
        {
            tx.Rollback();
            return null;
        }
        if (string.Equals(o.OrderStatus, status, StringComparison.OrdinalIgnoreCase))
        {
            tx.Rollback();
            return false;
        }

        var wasCancelled = string.Equals(o.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
        if (wasCancelled && await DeductAgainAsync(conn, tx, orderId) is { } stockError)
        {
            tx.Rollback();
            throw new InvalidOperationException(stockError);
        }

        await conn.ExecuteAsync("""
            UPDATE "Order" SET orderStatus = @status, statusupdatedat = NOW() WHERE orderID = @orderId;
            """, new { orderId, status }, tx);
        if (string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase))
            await RestockAsync(conn, tx, orderId);
        await OrderNotices.AddAsync(conn, o.Email, orderId, status, tx);
        tx.Commit();
        return true;
    }

    /// <summary>The customer cancels their own order. Allowed until it ships.</summary>
    public async Task<string?> CancelByCustomer(string email, string orderId, string? reason)
    {
        using var conn = await OpenAsync(db);
        using var tx = conn.BeginTransaction();
        var o = await conn.QuerySingleOrDefaultAsync<OrderState>("""
            SELECT email AS Email, orderStatus AS OrderStatus, orderDate AS OrderDate, statusupdatedat AS StatusUpdatedAt
            FROM "Order" WHERE orderID = @orderId FOR UPDATE;
            """, new { orderId }, tx);
        if (o is null || !string.Equals(o.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            tx.Rollback();
            return "Order not found.";
        }
        if (!CanCancel(o.OrderStatus))
        {
            tx.Rollback();
            return "This order can no longer be cancelled because it has already shipped.";
        }

        await conn.ExecuteAsync("""
            UPDATE "Order" SET orderStatus = 'Cancelled', statusupdatedat = NOW(), cancelreason = @reason WHERE orderID = @orderId;
            """, new { orderId, reason = Clean(reason) }, tx);
        await RestockAsync(conn, tx, orderId);
        await OrderNotices.AddAsync(conn, o.Email, orderId, "Cancelled", tx);
        tx.Commit();
        return null;
    }

    /// <summary>The customer asks to return a delivered order, within <see cref="ShopperFeaturesSchema.ReturnDays"/> days.</summary>
    public async Task<string?> RequestReturn(string email, string orderId, string? reason)
    {
        var why = Clean(reason);
        if (why is null) return "Please tell us why you want to return this order.";

        using var conn = await OpenAsync(db);
        using var tx = conn.BeginTransaction();
        var o = await conn.QuerySingleOrDefaultAsync<OrderState>("""
            SELECT email AS Email, orderStatus AS OrderStatus, orderDate AS OrderDate, statusupdatedat AS StatusUpdatedAt
            FROM "Order" WHERE orderID = @orderId FOR UPDATE;
            """, new { orderId }, tx);
        if (o is null || !string.Equals(o.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            tx.Rollback();
            return "Order not found.";
        }
        if (!CanReturn(o.OrderStatus, o.StatusUpdatedAt ?? o.OrderDate))
        {
            tx.Rollback();
            return $"Returns can be requested within {ShopperFeaturesSchema.ReturnDays} days of delivery.";
        }

        await conn.ExecuteAsync("""
            UPDATE "Order" SET orderStatus = 'Return requested', statusupdatedat = NOW(), returnreason = @why WHERE orderID = @orderId;
            """, new { orderId, why }, tx);
        await OrderNotices.AddAsync(conn, o.Email, orderId, "Return requested", tx);
        tx.Commit();
        return null;
    }

    public static bool CanCancel(string status) =>
        status.Equals("Placed", StringComparison.OrdinalIgnoreCase) || status.Equals("Processing", StringComparison.OrdinalIgnoreCase);

    public static bool CanReturn(string status, DateTime deliveredAt) =>
        status.Equals("Delivered", StringComparison.OrdinalIgnoreCase)
        && DateTime.UtcNow - DateTime.SpecifyKind(deliveredAt, DateTimeKind.Utc) <= TimeSpan.FromDays(ShopperFeaturesSchema.ReturnDays);

    private static string? Clean(string? s)
    {
        var t = (s ?? "").Trim();
        if (t.Length == 0) return null;
        return t.Length > 500 ? t[..500] : t;
    }
}

[ApiController]
[Authorize(Roles = UserRole.Customer)]
public sealed class ShopperController(ShopperRepository shop, Oms.Api.Invoicing.CustomerMessenger messenger) : ControllerBase
{
    private string? Email =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);

    [HttpGet("api/favourites")]
    public async Task<ActionResult<IReadOnlyList<string>>> Favourites() =>
        Email is { } e ? Ok(await shop.Favourites(e)) : Unauthorized();

    [HttpPut("api/favourites/{productId}")]
    public async Task<IActionResult> AddFavourite([FromRoute] string productId)
    {
        if (Email is not { } e) return Unauthorized();
        return await shop.AddFavourite(e, productId) ? NoContent() : NotFound("Product not found.");
    }

    [HttpDelete("api/favourites/{productId}")]
    public async Task<IActionResult> RemoveFavourite([FromRoute] string productId)
    {
        if (Email is not { } e) return Unauthorized();
        await shop.RemoveFavourite(e, productId);
        return NoContent();
    }

    [HttpGet("api/notifications")]
    [Authorize]
    public async Task<ActionResult<NotificationsResponse>> Notifications() =>
        Email is { } e ? Ok(await shop.Notifications(e)) : Unauthorized();

    [HttpPost("api/notifications/read")]
    [Authorize]
    public async Task<IActionResult> MarkAllRead()
    {
        if (Email is not { } e) return Unauthorized();
        await shop.MarkRead(e, null);
        return NoContent();
    }

    [HttpPost("api/notifications/{id:long}/read")]
    [Authorize]
    public async Task<IActionResult> MarkRead([FromRoute] long id)
    {
        if (Email is not { } e) return Unauthorized();
        await shop.MarkRead(e, id);
        return NoContent();
    }

    [HttpPost("api/orders/{orderId}/cancel")]
    public async Task<IActionResult> Cancel([FromRoute] string orderId, [FromBody] OrderReasonRequest? req)
    {
        if (Email is not { } e) return Unauthorized();
        var error = await shop.CancelByCustomer(e, orderId, req?.Reason);
        if (error is not null) return BadRequest(error);
        await messenger.OrderUpdateAsync(orderId, "Cancelled");
        return NoContent();
    }

    [HttpPost("api/orders/{orderId}/return")]
    public async Task<IActionResult> Return([FromRoute] string orderId, [FromBody] OrderReasonRequest? req)
    {
        if (Email is not { } e) return Unauthorized();
        var error = await shop.RequestReturn(e, orderId, req?.Reason);
        if (error is not null) return BadRequest(error);
        await messenger.OrderUpdateAsync(orderId, "Return requested");
        return NoContent();
    }

    [HttpGet("api/vouchers")]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<PublicVoucher>>> Vouchers() => Ok(await shop.PublicVouchers());
}
