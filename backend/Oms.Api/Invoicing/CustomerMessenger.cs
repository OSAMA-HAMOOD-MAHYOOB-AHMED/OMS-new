using System.Net;
using Dapper;
using Oms.Api.Data;

namespace Oms.Api.Invoicing;

/// <summary>
/// Text messages (SMS / WhatsApp). No provider is connected yet: once the owner opens an account
/// (e.g. Unifonic, Taqnyat or WhatsApp Business), a sender for it is added here and registered in
/// Program.cs. Until then every message goes by email instead.
/// </summary>
public interface ITextMessageSender
{
    bool Enabled { get; }
    Task<bool> Send(string phone, string text);
}

public sealed class NoTextMessageSender : ITextMessageSender
{
    public bool Enabled => false;
    public Task<bool> Send(string phone, string text) => Task.FromResult(false);
}

/// <summary>Sends a short bilingual message to a customer: by SMS/WhatsApp when connected, and by email.</summary>
public sealed class CustomerMessenger(
    IEmailSender email, ITextMessageSender text, IDbConnectionFactory db, IConfiguration config, ILogger<CustomerMessenger> logger)
{
    private string SiteUrl => (config["App:FrontendUrl"] ?? "http://localhost:5173").TrimEnd('/');

    public bool TextEnabled => text.Enabled;

    public async Task SendAsync(string to, string? phone, string titleEn, string titleAr, string bodyEn, string bodyAr, string? linkPath = null)
    {
        if (text.Enabled && !string.IsNullOrWhiteSpace(phone))
        {
            try
            {
                await text.Send(phone, $"{titleAr}\n{bodyAr}\n{SiteUrl}{linkPath ?? ""}");
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Text message to a customer failed.");
            }
        }

        try
        {
            await email.Send(to, $"{titleEn} · {titleAr} — Al-Wakeel Al-Shamel", $"{titleEn}\n{bodyEn}\n\n{titleAr}\n{bodyAr}\n\n{SiteUrl}{linkPath ?? ""}",
                Html(titleEn, titleAr, bodyEn, bodyAr, linkPath is null ? null : SiteUrl + linkPath));
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Email to a customer failed.");
        }
    }

    /// <summary>Order status changed: the same words as the in-app notification.</summary>
    public async Task OrderUpdateAsync(string orderId, string status)
    {
        try
        {
            using var conn = db.Create();
            var who = await conn.QuerySingleOrDefaultAsync<(string Email, string? Phone)>("""
                SELECT o.email AS Email, COALESCE(o.shipphone, u.phonenumber) AS Phone
                FROM "Order" o LEFT JOIN "User" u ON u.email = o.email WHERE o.orderid = @orderId;
                """, new { orderId });
            if (who.Email is null) return;
            var pickup = await Oms.Api.Orders.OrderNotices.IsPickupAsync(conn, orderId);
            var (te, ta, be, ba) = Oms.Api.Orders.OrderNotices.Text(status, Oms.Api.Orders.OrderNotices.ShortId(orderId), pickup);
            await SendAsync(who.Email, who.Phone, te, ta, be, ba, "/customer/orders");
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Order update message for {OrderId} failed.", orderId);
        }
    }

    private static string Html(string titleEn, string titleAr, string bodyEn, string bodyAr, string? link)
    {
        static string e(string s) => WebUtility.HtmlEncode(s);
        var button = link is null ? "" :
            $"""<a href="{link}" style="display:inline-block;margin-top:18px;background:#b8914f;color:#141414;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px;">Open · فتح</a>""";
        return $"""
            <!DOCTYPE html>
            <html><body style="margin:0;padding:0;background:#faf8f4;font-family:Segoe UI,Arial,sans-serif;color:#141414;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f4;padding:24px 12px;"><tr><td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ece6da;border-radius:16px;overflow:hidden;">
                  <tr><td style="background:#141414;padding:20px 26px;border-bottom:4px solid #b8914f;">
                    <div style="font-size:20px;font-weight:800;color:#ffffff;">Al-Wakeel Al-Shamel · الوكيل الشامل</div>
                  </td></tr>
                  <tr><td style="padding:26px;font-size:15px;line-height:1.7;">
                    <p style="margin:0 0 6px;font-weight:700;font-size:17px;">{e(titleEn)}</p>
                    <p style="margin:0 0 18px;">{e(bodyEn)}</p>
                    <div dir="rtl" style="text-align:right;">
                      <p style="margin:0 0 6px;font-weight:700;font-size:17px;">{e(titleAr)}</p>
                      <p style="margin:0;">{e(bodyAr)}</p>
                    </div>
                    {button}
                  </td></tr>
                </table>
              </td></tr></table>
            </body></html>
            """;
    }
}
