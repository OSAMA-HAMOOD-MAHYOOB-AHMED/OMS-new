using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Data;
using System.Security.Claims;
using Oms.Api.Models;

namespace Oms.Api.Catalog;

/// <summary>
/// Store details the admin can change without a release: the promo strip, WhatsApp number and
/// contact details shown on the website. Empty values are simply not shown.
/// </summary>
public sealed class SiteSettingsRepository(IDbConnectionFactory db)
{
    public static readonly string[] Keys =
    [
        "promoEn", "promoAr",           // promo strip text
        "whatsapp",                      // international number, digits only, e.g. 9665XXXXXXXX
        "phone", "email",
        "addressEn", "addressAr",
        "hoursEn", "hoursAr",            // opening hours
        "mapUrl",                        // Google Maps link to the shop
        // Legal details shown in the footer (Saudi e-commerce rules).
        "crNumber",                      // commercial registration number
        "businessCenterUrl",             // Saudi Business Center / e-commerce authentication link
        "instagram", "snapchat", "tiktok", "x",
        // Store policies (empty = the built-in text on the website is used).
        "returnPolicyEn", "returnPolicyAr", "shippingPolicyEn", "shippingPolicyAr", "termsEn", "termsAr",
        // Delivery: fee in the shop's city, fee elsewhere, free above this amount (0 = never), pickup on/off.
        "shipLocalCity", "shipLocalFee", "shipOtherFee", "shipFreeOver", "shipPickup",
    ];

    /// <summary>Keys that hold long text (the policies).</summary>
    public static bool IsLongText(string key) => key.EndsWith("PolicyEn") || key.EndsWith("PolicyAr") || key.StartsWith("terms");

    public async Task<Dictionary<string, string>> Get()
    {
        using var conn = db.Create();
        var rows = await conn.QueryAsync<(string Key, string? Value)>("SELECT key, value FROM site_setting;");
        var map = Keys.ToDictionary(k => k, _ => "");
        foreach (var (key, value) in rows)
            if (map.ContainsKey(key)) map[key] = value ?? "";
        return map;
    }

    public async Task Save(IReadOnlyDictionary<string, string?> values)
    {
        using var conn = db.Create();
        foreach (var key in Keys)
        {
            if (!values.TryGetValue(key, out var value)) continue;
            await conn.ExecuteAsync("""
                INSERT INTO site_setting (key, value) VALUES (@key, @value)
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
                """, new { key, value = value?.Trim() ?? "" });
        }
    }
}

[ApiController]
[Route("api/settings")]
public sealed class SiteSettingsController(SiteSettingsRepository settings, Oms.Api.Invoicing.IEmailSender email) : ControllerBase
{
    /// <summary>
    /// Sends a test email to the signed-in admin and reports what the email service answered,
    /// so a delivery problem (wrong key, unverified sender, blocked IP) can be seen without server logs.
    /// </summary>
    [HttpPost("email-test")]
    [Authorize(Roles = UserRole.Admin)]
    public async Task<IActionResult> EmailTest()
    {
        var to = User.FindFirstValue(System.Security.Claims.ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(to)) return Unauthorized();
        var service = email switch
        {
            Oms.Api.Invoicing.BrevoEmailSender => "Brevo",
            Oms.Api.Invoicing.SmtpEmailSender => "SMTP",
            _ => "none (emails are only written to the server log)",
        };
        try
        {
            await email.Send(to, "Test email — Al-Wakeel Al-Shamel", "If you can read this, the store's emails are working.");
            return Ok(new { ok = true, service, to });
        }
        catch (Exception ex)
        {
            var inner = ex.GetBaseException();
            var message = inner == ex ? ex.Message : $"{ex.Message} — {inner.Message}";
            return Ok(new { ok = false, service, to, error = message.Length > 400 ? message[..400] : message });
        }
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<Dictionary<string, string>>> Get()
    {
        Response.Headers.CacheControl = "public, max-age=60";
        return Ok(await settings.Get());
    }

    [HttpPut]
    [Authorize(Roles = UserRole.Admin)]
    public async Task<IActionResult> Save([FromBody] Dictionary<string, string?> values)
    {
        if (values.Any(kv => kv.Value is { } v && v.Length > (SiteSettingsRepository.IsLongText(kv.Key) ? 8000 : 600)))
            return BadRequest("One of the values is too long.");
        foreach (var key in new[] { "shipLocalFee", "shipOtherFee", "shipFreeOver" })
        {
            if (values.TryGetValue(key, out var fee) && !string.IsNullOrWhiteSpace(fee)
                && !(decimal.TryParse(fee, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var d) && d >= 0 && d <= 10000))
                return BadRequest("Delivery fees must be numbers of 0 or more.");
        }
        if (values.TryGetValue("businessCenterUrl", out var bc) && !string.IsNullOrWhiteSpace(bc)
            && !(Uri.TryCreate(bc, UriKind.Absolute, out var bu) && bu.Scheme == Uri.UriSchemeHttps))
            return BadRequest("The authentication link must start with https://");
        if (values.TryGetValue("whatsapp", out var wa) && !string.IsNullOrWhiteSpace(wa))
        {
            var digits = new string(wa.Where(char.IsDigit).ToArray());
            if (digits.Length is < 8 or > 15) return BadRequest("Enter the WhatsApp number with the country code, e.g. 9665XXXXXXXX.");
            values["whatsapp"] = digits;
        }
        if (values.TryGetValue("mapUrl", out var map) && !string.IsNullOrWhiteSpace(map)
            && !(Uri.TryCreate(map, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps))
            return BadRequest("The map link must start with https://");

        await settings.Save(values);
        return NoContent();
    }
}
