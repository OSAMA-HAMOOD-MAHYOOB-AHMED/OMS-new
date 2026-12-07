using Dapper;
using Oms.Api.Data;
using Oms.Api.Orders;

namespace Oms.Api.Invoicing;

public sealed class InvoiceService(
    IDbConnectionFactory db,
    InvoiceRepository invoices,
    InvoicePdfGenerator pdfGenerator,
    IEmailSender emailSender)
{
    public async Task GenerateAndSend(string orderID, string email)
    {
        var data = await LoadDocumentData(orderID)
                   ?? throw new InvalidOperationException($"Order {orderID} not found.");

        var body = BuildTextSummary(data);
        var subject = $"Invoice for Order {orderID}";

        await invoices.Create(orderID, email, subject, body);
        await emailSender.Send(email, subject, body);
    }

    public async Task<(string Body, byte[] Pdf)> GenerateAndStore(string orderID, string email)
    {
        var data = await LoadDocumentData(orderID)
                   ?? throw new InvalidOperationException($"Order {orderID} not found.");

        var body = BuildTextSummary(data);
        var subject = $"Invoice for Order {orderID}";
        var pdf = pdfGenerator.Generate(data);

        await invoices.Create(orderID, email, subject, body);
        return (body, pdf);
    }

    public async Task<byte[]> GeneratePdf(string orderID, string currencyCode = "USD", decimal exchangeRate = 1m)
    {
        var data = await LoadDocumentData(orderID)
                   ?? throw new InvalidOperationException($"Order {orderID} not found.");
        return pdfGenerator.Generate(data, currencyCode, exchangeRate);
    }

    public async Task<InvoiceDocumentData?> LoadDocumentData(string orderID)
    {
        const string headerSql = """
            SELECT
              o.orderID AS OrderId,
              o.orderDate AS OrderDate,
              o.totalPrice AS TotalPrice,
              o.orderStatus AS OrderStatus,
              o.paymentMethod AS PaymentMethod,
              o.paymentStatus AS PaymentStatus,
              COALESCE(o.discount, 0) AS Discount,
              o.couponcode AS CouponCode,
              o.shipmethod AS ShipMethod,
              COALESCE(o.shipfee, 0) AS ShipFee,
              o.shipaddress AS ShipAddress,
              o.carrier AS Carrier,
              o.trackingnumber AS TrackingNumber,
              -- Orders stay viewable even if the customer's account was deleted later.
              COALESCE(u.name, 'Customer') AS CustomerName,
              o.email AS CustomerEmail,
              COALESCE(u.phoneNumber, '') AS CustomerPhone,
              COALESCE(u.address, '') AS CustomerAddress
            FROM "Order" o
            LEFT JOIN "User" u ON u.email = o.email
            WHERE o.orderID = @orderID
            LIMIT 1;
            """;

        const string itemsSql = """
            SELECT
              oi.productID AS ProductId,
              -- A product removed from the catalog later still appears on its old invoices.
              COALESCE(p.name, oi.productID) AS Name,
              p.namear AS NameAr,
              oi.quantity AS Quantity,
              oi.subtotal AS Subtotal
            FROM Order_Item oi
            LEFT JOIN Product p ON p.productID = oi.productID
            WHERE oi.orderID = @orderID
            ORDER BY COALESCE(p.name, oi.productID) ASC;
            """;

        const string txnSql = """
            SELECT note AS Note
            FROM Inventory_Audit
            WHERE note LIKE CONCAT('Order ', @orderID, '%')
            ORDER BY auditID ASC
            LIMIT 1;
            """;

        using var conn = db.Create();
        var header = await conn.QuerySingleOrDefaultAsync<InvoiceHeaderRow>(headerSql, new { orderID });
        if (header is null) return null;

        var itemRows = (await conn.QueryAsync<InvoiceItemRow>(itemsSql, new { orderID })).ToList();
        var txnNote = await conn.QuerySingleOrDefaultAsync<string?>(txnSql, new { orderID });

        var items = itemRows.Select(i =>
        {
            var qty = Math.Max(i.Quantity, 1);
            var unit = i.Subtotal / qty;
            return new InvoiceLineItem(i.ProductId, i.Name, i.Quantity, unit, i.Subtotal, i.NameAr);
        }).ToList();

        return new InvoiceDocumentData(
            header.OrderId,
            header.OrderDate,
            header.TotalPrice,
            header.OrderStatus,
            header.PaymentMethod,
            header.PaymentStatus,
            ExtractTransactionReference(txnNote),
            header.CustomerName,
            header.CustomerEmail,
            header.CustomerPhone,
            // The address chosen at checkout; older orders show the profile address.
            string.IsNullOrWhiteSpace(header.ShipAddress) ? header.CustomerAddress : header.ShipAddress,
            header.Carrier ?? "",
            ShippingInfo.Service(header.ShipMethod),
            header.ShipFee,
            ShippingInfo.CostLabel(header.ShipFee),
            ShippingInfo.Eta(header.ShipMethod),
            header.TrackingNumber ?? "",
            items,
            header.Discount,
            header.CouponCode);
    }

    public static string BuildTextSummary(InvoiceDocumentData data)
    {
        var lines = new List<string>
        {
            "Al-Wakeel Al-Shamel OMS",
            $"Invoice: {data.OrderId}",
            $"Date: {data.OrderDate:u}",
            $"Customer: {data.CustomerName} ({data.CustomerEmail})",
            $"Phone: {data.CustomerPhone}",
            $"Address: {data.CustomerAddress}",
            "",
            $"Payment Method: {data.PaymentMethod}",
            $"Payment Status: {data.PaymentStatus ?? "—"}",
            $"Order Status: {data.OrderStatus}",
        };

        if (!string.IsNullOrWhiteSpace(data.TransactionReference))
            lines.Add($"Transaction: {data.TransactionReference}");

        lines.Add("");
        lines.Add($"Delivery: {data.ShippingService} ({data.ShippingCostLabel})");
        if (!string.IsNullOrWhiteSpace(data.ShippingEstimatedDelivery)) lines.Add($"Estimated delivery: {data.ShippingEstimatedDelivery}");
        if (!string.IsNullOrWhiteSpace(data.ShippingTrackingNumber))
            lines.Add($"Tracking number: {data.ShippingCarrier} {data.ShippingTrackingNumber}".Trim());

        lines.Add("");
        lines.Add("Items:");
        foreach (var it in data.Items)
            lines.Add($"- {it.Name} ({it.ProductId}) x{it.Quantity} @ SAR {it.UnitPrice:F2} = SAR {it.Subtotal:F2}");

        lines.Add("");
        lines.Add($"Total: SAR {data.TotalPrice:F2}");
        return string.Join('\n', lines);
    }

    private static string? ExtractTransactionReference(string? auditNote)
    {
        if (string.IsNullOrWhiteSpace(auditNote)) return null;
        var open = auditNote.LastIndexOf('(');
        var close = auditNote.LastIndexOf(')');
        if (open < 0 || close <= open) return null;
        var value = auditNote[(open + 1)..close].Trim();
        return string.IsNullOrWhiteSpace(value) ? null : value;
    }

    private sealed class InvoiceHeaderRow
    {
        public required string OrderId { get; init; }
        public decimal Discount { get; init; }
        public string? CouponCode { get; init; }
        public string? ShipMethod { get; init; }
        public decimal ShipFee { get; init; }
        public string? ShipAddress { get; init; }
        public string? Carrier { get; init; }
        public string? TrackingNumber { get; init; }
        public DateTime OrderDate { get; init; }
        public decimal TotalPrice { get; init; }
        public required string OrderStatus { get; init; }
        public required string PaymentMethod { get; init; }
        public string? PaymentStatus { get; init; }
        public required string CustomerName { get; init; }
        public required string CustomerEmail { get; init; }
        public required string CustomerPhone { get; init; }
        public required string CustomerAddress { get; init; }
    }

    private sealed class InvoiceItemRow
    {
        public required string ProductId { get; init; }
        public required string Name { get; init; }
        public string? NameAr { get; init; }
        public int Quantity { get; init; }
        public decimal Subtotal { get; init; }
    }
}
