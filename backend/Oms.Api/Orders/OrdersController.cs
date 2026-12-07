using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Auth;
using Oms.Api.Catalog;
using Oms.Api.Dashboards;
using Oms.Api.Invoicing;
using Oms.Api.Models;
using Oms.Api.Payments;

namespace Oms.Api.Orders;

[ApiController]
[Route("api/orders")]
public sealed class OrdersController(
    ProductRepository products,
    OrderRepository orders,
    UserRepository users,
    InvoiceService invoices,
    NotificationService notifications,
    PaymentService payments,
    CouponRepository coupons,
    ShopperRepository shop,
    DeliveryService delivery,
    IConfiguration config,
    CouponGuessThrottle couponGuesses,
    ILogger<OrdersController> logger) : ControllerBase
{
    /// <summary>Most different products one order can hold, and most of one product.</summary>
    public const int MaxLines = 50, MaxQuantityPerProduct = 100;

    [EnableRateLimiting(RateLimits.Forms)]
    [HttpPost("checkout")]
    [Authorize(Roles = "Customer")]
    [RequestSizeLimit(64 * 1024)]   // A real cart is a few KB; the server default is 30 MB.
    public async Task<ActionResult<CheckoutResponse>> Checkout([FromBody] CheckoutRequest req)
    {
        if (req.Items is null || req.Items.Count == 0)
            return BadRequest("Cart is empty.");
        if (req.Items.Any(i => i is null || string.IsNullOrWhiteSpace(i.ProductID) || i.Quantity <= 0))
            return BadRequest("Invalid quantity.");

        // One line per product (the same product twice is added up), in a fixed order so that two
        // checkouts lock the same stock rows in the same order.
        var lines = req.Items
            .GroupBy(i => i.ProductID.Trim(), StringComparer.Ordinal)
            .Select(g => (ProductID: g.Key, Quantity: g.Sum(i => (long)i.Quantity)))
            .OrderBy(l => l.ProductID, StringComparer.Ordinal)
            .ToList();
        if (lines.Count > MaxLines)
            return BadRequest($"An order can hold at most {MaxLines} different products.");
        if (lines.Any(l => l.Quantity > MaxQuantityPerProduct))
            return BadRequest($"An order can hold at most {MaxQuantityPerProduct} of one product.");

        var email = User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? User.FindFirstValue("sub")
                    ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();

        var user = await users.GetByEmail(email);
        if (user is null)
            return Unauthorized();

        if (!user.EmailVerified)
            return BadRequest("Please verify your email before placing an order. Check your inbox or resend the verification link from your profile.");

        var expanded = new List<(string ProductID, string ProductName, decimal Price, int Quantity)>();
        foreach (var i in lines)
        {
            var p = await products.Get(i.ProductID);
            if (p is null) return BadRequest($"Unknown product: {i.ProductID}");
            expanded.Add((p.ProductID, p.Name, p.Price, (int)i.Quantity));
        }

        var subtotal = expanded.Sum(i => i.Price * i.Quantity);

        // Discount code: checked again here so the customer can't change the amount in the browser.
        var hasCode = !string.IsNullOrWhiteSpace(req.CouponCode);
        if (hasCode && couponGuesses.IsLocked(email))
            return StatusCode(StatusCodes.Status429TooManyRequests, CouponGuessThrottle.LockedMessage);
        var coupon = await coupons.Evaluate(req.CouponCode, subtotal);
        if (!coupon.Ok)
        {
            if (hasCode) couponGuesses.Failed(email);
            return BadRequest(coupon.Error);
        }
        var discount = coupon.Discount;

        // Delivery fee or pickup, checked here too so the browser can't change it.
        var (shipping, shippingError) = await delivery.Resolve(email, req.ShippingMethod, req.AddressId, subtotal - discount, user.Address, user.PhoneNumber);
        if (shipping is null) return BadRequest(shippingError);
        var total = subtotal - discount + shipping.Fee;

        try
        {
            string orderID;
            string? transactionId = null;

            if (string.Equals(req.PaymentMethod, "Cash", StringComparison.OrdinalIgnoreCase))
            {
                orderID = await orders.CreateCashOrder(email, expanded, discount, coupon.Code);
            }
            else if (string.Equals(req.PaymentMethod, "CreditCard", StringComparison.OrdinalIgnoreCase))
            {
                // Payments:CardEnabled=false turns card checkout off (for example until a real gateway is connected).
                if (!config.GetValue("Payments:CardEnabled", true))
                    return BadRequest("Card payment is not available right now. Please choose cash on delivery.");

                var paymentResult = await payments.ProcessAsync(req.PaymentMethod, req.PaymentDetails ?? new PaymentDetails(null, null), total);
                if (!paymentResult.Success)
                    return BadRequest(paymentResult.ErrorMessage ?? "Payment failed.");

                transactionId = paymentResult.TransactionId;
                orderID = await orders.CreateOnlineOrder(
                    email,
                    req.PaymentMethod,
                    PaymentService.StatusFor(paymentResult.TransactionId),
                    paymentResult.TransactionId,
                    expanded,
                    discount,
                    coupon.Code);

                await delivery.Apply(orderID, shipping);
                await shop.NotifyPlaced(email, orderID);
                var (invoiceBody, invoicePdf) = await invoices.GenerateAndStore(orderID, email);
                try
                {
                    await notifications.SendOrderConfirmationWithInvoiceAsync(
                        email, user.Name, orderID, total, req.PaymentMethod, paymentResult.TransactionId, invoiceBody, invoicePdf);
                }
                catch (Exception ex)
                {
                    logger.LogError(ex, "Order {OrderID} placed but confirmation email failed to send.", orderID);
                }

                return Ok(BuildCheckoutResponse(orderID, total, req.PaymentMethod, transactionId, discount, coupon.Code, shipping));
            }
            else
            {
                return BadRequest("Invalid payment method. Use CreditCard or Cash.");
            }

            await delivery.Apply(orderID, shipping);
            await shop.NotifyPlaced(email, orderID);
            // Cash on delivery: a confirmation now; the invoice is issued once the order is delivered and paid.
            try
            {
                await notifications.SendOrderConfirmationAsync(email, user.Name, orderID, total);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Order {OrderID} placed but confirmation email failed to send.", orderID);
            }

            return Ok(BuildCheckoutResponse(orderID, total, req.PaymentMethod, transactionId, discount, coupon.Code, shipping));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    private static CheckoutResponse BuildCheckoutResponse(string orderID, decimal total, string paymentMethod, string? transactionId, decimal discount, string? couponCode, ShippingChoice shipping) =>
        new(
            orderID,
            total,
            paymentMethod,
            transactionId,
            "",
            ShippingInfo.Service(shipping.Method),
            shipping.Fee,
            ShippingInfo.CostLabel(shipping.Fee),
            ShippingInfo.Eta(shipping.Method),
            "",
            discount,
            couponCode,
            shipping.Method,
            shipping.Fee,
            shipping.Address,
            Oms.Api.Invoicing.InvoicePolicy.IsAvailable(paymentMethod, "Placed"));

    [HttpGet("mine")]
    [Authorize(Roles = "Customer")]
    public async Task<ActionResult<IReadOnlyList<OrderResponse>>> Mine()
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email))
            return Unauthorized();

        var rows = await orders.ListMine(email);
        return Ok(rows);
    }

    [HttpGet]
    [Authorize(Roles = $"{UserRole.RetailSalesperson},{UserRole.Admin}")]
    public async Task<ActionResult<IReadOnlyList<RecentOrderRow>>> ListAll([FromQuery] int limit = 50)
    {
        var rows = await orders.ListAllOrders(Math.Clamp(limit, 1, 200));
        return Ok(rows);
    }

}
