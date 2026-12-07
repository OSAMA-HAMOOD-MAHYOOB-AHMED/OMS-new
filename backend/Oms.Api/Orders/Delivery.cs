using System.Data;
using System.Globalization;
using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Catalog;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Orders;

/// <summary>
/// Real delivery: the customer picks "delivery" (to one of their saved addresses) or "pickup" from the shop.
/// Delivery inside the shop's city has one fee, other cities another, and orders above a set amount ship free.
/// The fees live in Store settings so the owner can change them.
/// </summary>
public static class DeliverySchema
{
    public static async Task EnsureAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        await conn.ExecuteAsync("""
            CREATE TABLE IF NOT EXISTS customer_address (
              addressid BIGSERIAL PRIMARY KEY,
              email VARCHAR(255) NOT NULL,
              label VARCHAR(60) NULL,
              recipient VARCHAR(120) NOT NULL,
              phone VARCHAR(30) NOT NULL,
              city VARCHAR(60) NOT NULL,
              district VARCHAR(120) NULL,
              street VARCHAR(200) NULL,
              details VARCHAR(300) NULL,
              lat DOUBLE PRECISION NULL,
              lng DOUBLE PRECISION NULL,
              isdefault BOOLEAN NOT NULL DEFAULT FALSE,
              createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE INDEX IF NOT EXISTS ix_customer_address_email ON customer_address (email);

            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS shipmethod VARCHAR(20) NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS shipfee DECIMAL(10,2) NOT NULL DEFAULT 0;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS shipaddress TEXT NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS shipcity VARCHAR(60) NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS shipphone VARCHAR(30) NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS carrier VARCHAR(60) NULL;
            ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS trackingnumber VARCHAR(80) NULL;
            """);
    }
}

public sealed record DeliveryMethodInfo(string Key, string NameEn, string NameAr, string EtaEn, string EtaAr);

public sealed record DeliveryConfig(
    decimal LocalFee, decimal OtherFee, decimal FreeOver, bool PickupEnabled,
    string LocalCity, string LocalCityAr, string ShopAddressEn, string ShopAddressAr,
    IReadOnlyList<DeliveryMethodInfo> Methods, IReadOnlyList<SaudiCity> Cities);

public sealed record SaudiCity(string En, string Ar);

public sealed record AddressRow(
    long AddressId, string? Label, string Recipient, string Phone, string City, string? District,
    string? Street, string? Details, double? Lat, double? Lng, bool IsDefault);

public sealed record AddressRequest(
    string? Label, string? Recipient, string? Phone, string? City, string? District,
    string? Street, string? Details, double? Lat, double? Lng, bool? IsDefault);

public sealed record TrackingRequest(string? Carrier, string? TrackingNumber);

/// <summary>What the customer chose at checkout, ready to store on the order.</summary>
public sealed record ShippingChoice(string Method, decimal Fee, string? Address, string? City, string? Phone);

public sealed class DeliveryService(SiteSettingsRepository settings, IDbConnectionFactory db)
{
    public static readonly IReadOnlyList<SaudiCity> Cities =
    [
        new("Jeddah", "جدة"), new("Makkah", "مكة المكرمة"), new("Madinah", "المدينة المنورة"), new("Taif", "الطائف"),
        new("Riyadh", "الرياض"), new("Dammam", "الدمام"), new("Khobar", "الخبر"), new("Dhahran", "الظهران"),
        new("Jubail", "الجبيل"), new("Al Ahsa", "الأحساء"), new("Qassim", "القصيم"), new("Abha", "أبها"),
        new("Khamis Mushait", "خميس مشيط"), new("Jazan", "جازان"), new("Najran", "نجران"), new("Tabuk", "تبوك"),
        new("Hail", "حائل"), new("Al Baha", "الباحة"), new("Yanbu", "ينبع"), new("Rabigh", "رابغ"),
        new("Al Lith", "الليث"), new("Al Qunfudhah", "القنفذة"), new("Arar", "عرعر"), new("Sakaka", "سكاكا"),
        new("Other", "مدينة أخرى"),
    ];

    public static readonly DeliveryMethodInfo Delivery = new("delivery", "Home delivery", "توصيل للبيت",
        "Same or next day in the shop's city, 2–5 business days elsewhere",
        "نفس اليوم أو اليوم التالي داخل مدينة المحل، و2–5 أيام عمل لباقي المدن");

    public static readonly DeliveryMethodInfo Pickup = new("pickup", "Pick up from the shop", "استلام من المحل",
        "Ready the same day — we'll let you know", "يجهز في نفس اليوم، وبنبلغك أول ما يجهز");

    private static decimal Money(string? s, decimal fallback) =>
        decimal.TryParse(s, NumberStyles.Number, CultureInfo.InvariantCulture, out var v) && v >= 0 ? v : fallback;

    public async Task<DeliveryConfig> Config()
    {
        var s = await settings.Get();
        var localCity = string.IsNullOrWhiteSpace(s["shipLocalCity"]) ? "Jeddah" : s["shipLocalCity"];
        var localAr = Cities.FirstOrDefault(c => c.En == localCity)?.Ar ?? localCity;
        var pickup = s["shipPickup"] != "0";
        var methods = pickup ? new[] { Delivery, Pickup } : new[] { Delivery };
        return new DeliveryConfig(
            Money(s["shipLocalFee"], 20), Money(s["shipOtherFee"], 35), Money(s["shipFreeOver"], 200), pickup,
            localCity, localAr, s["addressEn"], s["addressAr"], methods, Cities);
    }

    public const string MissingMethodMessage =
        "Choose delivery or pickup. If you are using the phone app, update it to the latest version.";

    public static decimal FeeFor(DeliveryConfig cfg, string method, string? city, decimal subtotalAfterDiscount)
    {
        if (method == "pickup") return 0;
        if (cfg.FreeOver > 0 && subtotalAfterDiscount >= cfg.FreeOver) return 0;
        return string.Equals(city, cfg.LocalCity, StringComparison.OrdinalIgnoreCase) ? cfg.LocalFee : cfg.OtherFee;
    }

    public static string FormatAddress(AddressRow a) =>
        $"{a.Recipient} — {AddressText(a.Street, a.District, a.City, a.Details)}";

    /// <summary>The address on one line (street, district, city, details), as kept on the customer's profile.</summary>
    public static string AddressText(AddressRequest r) => AddressText(r.Street, r.District, r.City, r.Details);

    private static string AddressText(string? street, string? district, string? cityEn, string? details)
    {
        var city = Cities.FirstOrDefault(c => c.En == cityEn);
        var parts = new[] { street?.Trim(), district?.Trim(), city is null ? cityEn : $"{city.En} / {city.Ar}", details?.Trim() }
            .Where(p => !string.IsNullOrWhiteSpace(p));
        return string.Join(", ", parts);
    }

    /// <summary>
    /// For a new sign-up: removes any addresses kept under this email, then saves <paramref name="first"/> (if given)
    /// as the default address.
    /// </summary>
    public async Task ReplaceAllAddresses(string email, AddressRequest? first)
    {
        using (var conn = db.Create())
            await conn.ExecuteAsync("DELETE FROM customer_address WHERE email = @email;", new { email });
        if (first is not null) await SaveAddress(email, null, first);
    }

    /// <summary>
    /// Works out the shipping for a checkout. The method is required: a missing one used to mean free delivery
    /// to the profile address, which let anyone skip the delivery fee.
    /// </summary>
    public async Task<(ShippingChoice? Choice, string? Error)> Resolve(string email, string? method, long? addressId, decimal subtotalAfterDiscount, string profileAddress, string profilePhone)
    {
        if (string.IsNullOrWhiteSpace(method))
            return (null, MissingMethodMessage);

        method = method.Trim().ToLowerInvariant();
        var cfg = await Config();
        if (method == "pickup")
        {
            if (!cfg.PickupEnabled) return (null, "Pickup from the shop isn't available right now.");
            return (new ShippingChoice("pickup", 0, null, cfg.LocalCity, profilePhone), null);
        }
        if (method != "delivery") return (null, "Choose delivery or pickup.");
        if (addressId is null) return (null, "Choose a delivery address.");

        var address = await GetAddress(email, addressId.Value);
        if (address is null) return (null, "Choose a delivery address.");
        var fee = FeeFor(cfg, "delivery", address.City, subtotalAfterDiscount);
        return (new ShippingChoice("delivery", fee, FormatAddress(address), address.City, address.Phone), null);
    }

    public static async Task SaveOnOrder(IDbConnection conn, string orderId, ShippingChoice s)
    {
        await conn.ExecuteAsync("""
            UPDATE "Order" SET shipmethod = @Method, shipfee = @Fee, shipaddress = @Address, shipcity = @City, shipphone = @Phone,
                               totalprice = totalprice + @Fee
            WHERE orderID = @orderId;
            """, new { s.Method, s.Fee, s.Address, s.City, s.Phone, orderId });
    }

    public async Task Apply(string orderId, ShippingChoice s)
    {
        using var conn = db.Create();
        await SaveOnOrder(conn, orderId, s);
    }

    // ---------- Addresses ----------

    private const string AddressColumns = """
        addressid AS AddressId, label AS Label, recipient AS Recipient, phone AS Phone, city AS City, district AS District,
        street AS Street, details AS Details, lat AS Lat, lng AS Lng, isdefault AS IsDefault
        """;

    public async Task<IReadOnlyList<AddressRow>> Addresses(string email)
    {
        using var conn = db.Create();
        return (await conn.QueryAsync<AddressRow>(
            $"SELECT {AddressColumns} FROM customer_address WHERE email = @email ORDER BY isdefault DESC, createdat DESC;",
            new { email })).ToList();
    }

    public async Task<AddressRow?> GetAddress(string email, long id)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AddressRow>(
            $"SELECT {AddressColumns} FROM customer_address WHERE email = @email AND addressid = @id;", new { email, id });
    }

    public static string? Validate(AddressRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Recipient) || r.Recipient.Trim().Length > 120) return "Enter the name of the person receiving the order.";
        var digits = new string((r.Phone ?? "").Where(char.IsDigit).ToArray());
        if (digits.Length is < 9 or > 15) return "Enter a valid mobile number.";
        if (string.IsNullOrWhiteSpace(r.City) || !Cities.Any(c => c.En == r.City)) return "Choose the city.";
        if (string.IsNullOrWhiteSpace(r.District) && string.IsNullOrWhiteSpace(r.Street)) return "Enter the district or street.";
        if (r.Lat is { } lat && (lat < 15 || lat > 33)) return "The map pin must be inside Saudi Arabia.";
        if (r.Lng is { } lng && (lng < 34 || lng > 56)) return "The map pin must be inside Saudi Arabia.";
        if ((r.Label?.Length ?? 0) > 60 || (r.District?.Length ?? 0) > 120 || (r.Street?.Length ?? 0) > 200 || (r.Details?.Length ?? 0) > 300)
            return "One of the fields is too long.";
        return null;
    }

    public async Task<long?> SaveAddress(string email, long? id, AddressRequest r)
    {
        using var conn = db.Create();
        if (conn is System.Data.Common.DbConnection dbc) await dbc.OpenAsync(); else conn.Open();
        using var tx = conn.BeginTransaction();
        var count = await conn.ExecuteScalarAsync<int>("SELECT COUNT(*)::int FROM customer_address WHERE email = @email;", new { email }, tx);
        if (id is null && count >= 10) { tx.Rollback(); return -1; }
        var makeDefault = r.IsDefault == true || count == 0;
        if (makeDefault)
            await conn.ExecuteAsync("UPDATE customer_address SET isdefault = FALSE WHERE email = @email;", new { email }, tx);

        var p = new
        {
            email, id, label = r.Label?.Trim(), recipient = r.Recipient!.Trim(), phone = r.Phone!.Trim(), city = r.City,
            district = r.District?.Trim(), street = r.Street?.Trim(), details = r.Details?.Trim(), lat = r.Lat, lng = r.Lng,
            isdefault = makeDefault,
        };
        long? saved;
        if (id is null)
        {
            saved = await conn.ExecuteScalarAsync<long>("""
                INSERT INTO customer_address (email, label, recipient, phone, city, district, street, details, lat, lng, isdefault)
                VALUES (@email, @label, @recipient, @phone, @city, @district, @street, @details, @lat, @lng, @isdefault)
                RETURNING addressid;
                """, p, tx);
        }
        else
        {
            var rows = await conn.ExecuteAsync("""
                UPDATE customer_address SET label = @label, recipient = @recipient, phone = @phone, city = @city, district = @district,
                  street = @street, details = @details, lat = @lat, lng = @lng,
                  isdefault = CASE WHEN @isdefault THEN TRUE ELSE isdefault END
                WHERE email = @email AND addressid = @id;
                """, p, tx);
            saved = rows > 0 ? id : null;
        }
        tx.Commit();
        return saved;
    }

    public async Task<bool> DeleteAddress(string email, long id)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync("DELETE FROM customer_address WHERE email = @email AND addressid = @id;", new { email, id });
        // Keep one address marked as the default.
        await conn.ExecuteAsync("""
            UPDATE customer_address SET isdefault = TRUE
            WHERE addressid = (SELECT addressid FROM customer_address WHERE email = @email ORDER BY createdat DESC LIMIT 1)
              AND NOT EXISTS (SELECT 1 FROM customer_address WHERE email = @email AND isdefault);
            """, new { email });
        return rows > 0;
    }

    public async Task<bool> SetTracking(string orderId, string? carrier, string? tracking)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("""
            UPDATE "Order" SET carrier = @carrier, trackingnumber = @tracking WHERE orderID = @orderId;
            """, new { orderId, carrier = Clean(carrier, 60), tracking = Clean(tracking, 80) }) > 0;
    }

    private static string? Clean(string? s, int max)
    {
        var t = (s ?? "").Trim();
        return t.Length == 0 ? null : t.Length > max ? t[..max] : t;
    }
}

[ApiController]
public sealed class DeliveryController(DeliveryService delivery) : ControllerBase
{
    private string? Email =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);

    [HttpGet("api/delivery")]
    [AllowAnonymous]
    public async Task<ActionResult<DeliveryConfig>> Config() => Ok(await delivery.Config());

    [HttpGet("api/addresses")]
    [Authorize(Roles = UserRole.Customer)]
    public async Task<ActionResult<IReadOnlyList<AddressRow>>> List() =>
        Email is { } e ? Ok(await delivery.Addresses(e)) : Unauthorized();

    [HttpPost("api/addresses")]
    [Authorize(Roles = UserRole.Customer)]
    public async Task<IActionResult> Add([FromBody] AddressRequest req)
    {
        if (Email is not { } e) return Unauthorized();
        if (DeliveryService.Validate(req) is { } error) return BadRequest(error);
        var id = await delivery.SaveAddress(e, null, req);
        if (id == -1) return BadRequest("You can save up to 10 addresses.");
        return Ok(await delivery.GetAddress(e, id!.Value));
    }

    [HttpPut("api/addresses/{id:long}")]
    [Authorize(Roles = UserRole.Customer)]
    public async Task<IActionResult> Update([FromRoute] long id, [FromBody] AddressRequest req)
    {
        if (Email is not { } e) return Unauthorized();
        if (DeliveryService.Validate(req) is { } error) return BadRequest(error);
        var saved = await delivery.SaveAddress(e, id, req);
        return saved is null ? NotFound("Address not found.") : Ok(await delivery.GetAddress(e, id));
    }

    [HttpDelete("api/addresses/{id:long}")]
    [Authorize(Roles = UserRole.Customer)]
    public async Task<IActionResult> Delete([FromRoute] long id)
    {
        if (Email is not { } e) return Unauthorized();
        return await delivery.DeleteAddress(e, id) ? NoContent() : NotFound("Address not found.");
    }

    [HttpPatch("api/admin/orders/{orderId}/tracking")]
    [Authorize(Roles = $"{UserRole.Admin},{UserRole.RetailSalesperson},{UserRole.WarehouseManager}")]
    public async Task<IActionResult> Tracking([FromRoute] string orderId, [FromBody] TrackingRequest req) =>
        await delivery.SetTracking(orderId, req.Carrier, req.TrackingNumber) ? NoContent() : NotFound("Order not found.");
}
