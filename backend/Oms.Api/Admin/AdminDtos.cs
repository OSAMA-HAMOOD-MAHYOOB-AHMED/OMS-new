namespace Oms.Api.Admin;

public sealed record ProductUpsertRequest(
    string ProductID,
    string Name,
    string Category,
    decimal Price,
    int StockLevel,
    string? Description,
    string? ImageUrl,
    decimal? CompareAtPrice = null,
    string? Specs = null,
    string? DescriptionAr = null,
    string? SpecsAr = null,
    string? VariantGroup = null,
    string? VariantModel = null,
    string? VariantColor = null,
    string? Compatible = null,
    string? NameAr = null
);

public sealed record AdminCustomerRow(
    string Email, string Name, string PhoneNumber, string Address, string Role,
    DateTime CreatedAt, int OrderCount, decimal TotalSpent, DateTime? LastOrderAt);

public sealed record AdminSalesDailyRow(DateTime Day, long Orders, decimal Revenue, decimal AvgValue);

public sealed record AdminOrderStatusBreakdownRow(string OrderStatus, long Orders, decimal Revenue);

public sealed record AdminSalesReportResponse(
    IReadOnlyList<AdminSalesDailyRow> Daily,
    IReadOnlyList<AdminOrderStatusBreakdownRow> StatusBreakdown);

public sealed record UpdateOrderStatusRequest(string Status);

public sealed record CategoryRequest(string? Name, string? NameAr);

public static class OrderStatus
{
    public static readonly IReadOnlySet<string> Valid = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "Placed", "Processing", "Shipped", "Delivered", "Cancelled", "Return requested", "Returned"
    };
}

