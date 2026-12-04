using Dapper;
using Oms.Api.Data;

namespace Oms.Api.Invoicing;

/// <summary>
/// When an order's invoice exists. Card orders are paid at checkout, so their invoice is issued then.
/// Cash-on-delivery orders get an order confirmation at checkout and their invoice once delivered (paid).
/// </summary>
public static class InvoicePolicy
{
    public static bool IsCash(string? paymentMethod) => string.Equals(paymentMethod, "Cash", StringComparison.OrdinalIgnoreCase);

    public static bool IsAvailable(string? paymentMethod, string? orderStatus) =>
        !IsCash(paymentMethod)
        || orderStatus is not null && (orderStatus.Equals("Delivered", StringComparison.OrdinalIgnoreCase)
                                       || orderStatus.StartsWith("Return", StringComparison.OrdinalIgnoreCase));
}

public sealed class InvoiceIssuer(
    IDbConnectionFactory db, InvoiceService invoices, NotificationService notifications, ILogger<InvoiceIssuer> logger)
{
    private sealed record OrderInfo(string Email, string? Name, string PaymentMethod, decimal TotalPrice);

    /// <summary>
    /// A cash order was delivered: mark it paid, issue the invoice and email it. Returns true when the
    /// invoice email went out (so the plain "delivered" email isn't sent as well).
    /// </summary>
    public async Task<bool> IssueOnDeliveryAsync(string orderId)
    {
        try
        {
            using var conn = db.Create();
            var o = await conn.QuerySingleOrDefaultAsync<OrderInfo>("""
                SELECT o.email AS Email, u.name AS Name, o.paymentmethod AS PaymentMethod, o.totalprice AS TotalPrice
                FROM "Order" o LEFT JOIN "User" u ON u.email = o.email WHERE o.orderid = @orderId;
                """, new { orderId });
            if (o is null || !InvoicePolicy.IsCash(o.PaymentMethod)) return false;

            // The courier (or the shop, for pickup orders) collected the money.
            await conn.ExecuteAsync("""UPDATE "Order" SET paymentstatus = 'Completed' WHERE orderid = @orderId;""", new { orderId });

            var (body, pdf) = await invoices.GenerateAndStore(orderId, o.Email);
            var pickup = await Oms.Api.Orders.OrderNotices.IsPickupAsync(conn, orderId);
            await notifications.SendInvoiceAfterDeliveryAsync(o.Email, o.Name ?? "Customer", orderId, o.TotalPrice, pdf, pickup);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Invoice for delivered order {OrderId} could not be issued or emailed.", orderId);
            return false;
        }
    }
}
