namespace Oms.Api.Orders;

/// <summary>How an order's delivery is described on screens, emails and invoices (English; the apps translate).</summary>
public static class ShippingInfo
{
    public static string Service(string? method) => method switch
    {
        "pickup" => DeliveryService.Pickup.NameEn,
        "delivery" => DeliveryService.Delivery.NameEn,
        _ => "Standard delivery",
    };

    public static string Eta(string? method) => method switch
    {
        "pickup" => DeliveryService.Pickup.EtaEn,
        "delivery" => DeliveryService.Delivery.EtaEn,
        _ => "",
    };

    public static string CostLabel(decimal fee) => fee <= 0 ? "Free" : $"SAR {fee:0.##}";
}
