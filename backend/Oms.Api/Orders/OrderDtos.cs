namespace Oms.Api.Orders;

public sealed record CheckoutItem(string ProductID, int Quantity);

public sealed record CheckoutRequest(
    string PaymentMethod,
    IReadOnlyList<CheckoutItem> Items,
    Oms.Api.Payments.PaymentDetails? PaymentDetails,
    string? CouponCode = null,
    string? ShippingMethod = null,   // "delivery" | "pickup" (missing = older app versions)
    long? AddressId = null
);

public sealed record CheckoutResponse(
    string OrderID,
    decimal TotalPrice,
    string PaymentMethod,
    string? TransactionId,
    string ShippingCarrier,
    string ShippingService,
    decimal ShippingCost,
    string ShippingCostLabel,
    string ShippingEstimatedDelivery,
    string ShippingTrackingNumber,
    decimal Discount = 0,
    string? CouponCode = null,
    string? ShippingMethod = null,
    decimal ShippingFee = 0,
    string? ShippingAddress = null,
    bool InvoiceAvailable = true
);

public sealed record OrderItemResponse(string ProductID, string Name, int Quantity, decimal Subtotal, string? NameAr = null);

public sealed class OrderResponse
{
    public required string OrderID { get; init; }
    public DateTime OrderDate { get; init; }
    public decimal TotalPrice { get; init; }
    public required string OrderStatus { get; init; }
    public required string PaymentMethod { get; init; }
    public string? PaymentStatus { get; init; }
    public string? CreditStatus { get; init; }
    public string ShippingCarrier { get; init; } = "";
    public string ShippingService { get; init; } = "";
    public decimal ShippingCost { get; init; }
    public string ShippingCostLabel { get; init; } = "Free";
    public string ShippingEstimatedDelivery { get; init; } = "";
    public string ShippingTrackingNumber { get; init; } = "";
    public string? ShippingMethod { get; init; }
    public string? ShippingAddress { get; init; }
    public string? ShippingCity { get; init; }
    public decimal Discount { get; init; }
    public string? CancelReason { get; init; }
    public string? ReturnReason { get; init; }
    /// <summary>The customer can still cancel (it hasn't shipped).</summary>
    public bool CanCancel { get; init; }
    /// <summary>Delivered within the return window.</summary>
    public bool CanReturn { get; init; }
    /// <summary>Card orders: right away. Cash on delivery: once delivered.</summary>
    public bool InvoiceAvailable { get; init; }
    public required IReadOnlyList<OrderItemResponse> Items { get; init; }
}

internal sealed class OrderHeaderRow
{
    public required string OrderID { get; init; }
    public DateTime OrderDate { get; init; }
    public decimal TotalPrice { get; init; }
    public required string OrderStatus { get; init; }
    public required string PaymentMethod { get; init; }
    public string? PaymentStatus { get; init; }
    public string? CreditStatus { get; init; }
    public DateTime? StatusUpdatedAt { get; init; }
    public string? ShipMethod { get; init; }
    public decimal ShipFee { get; init; }
    public string? ShipAddress { get; init; }
    public string? ShipCity { get; init; }
    public string? Carrier { get; init; }
    public string? TrackingNumber { get; init; }
    public decimal Discount { get; init; }
    public string? CancelReason { get; init; }
    public string? ReturnReason { get; init; }
}

