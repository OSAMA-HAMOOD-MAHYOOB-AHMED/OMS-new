namespace Oms.Api.Invoicing;

public sealed class NotificationService(IEmailSender emailSender, IConfiguration config, ILogger<NotificationService> logger)
{
    private string FrontendUrl => config["App:FrontendUrl"] ?? "http://localhost:5173";

    public Task SendSignupVerificationAsync(string email, string name, string token)
    {
        var link = $"{FrontendUrl.TrimEnd('/')}/verify-email?token={Uri.EscapeDataString(token)}";
        var subject = "Verify your Al-Wakeel Al-Shamel account";
        var plainBody = $"""
            Hello {name},

            Thank you for signing up with Al-Wakeel Al-Shamel.

            Please verify your email address by opening this link:
            {link}

            This link expires in 24 hours.

            If you did not create an account, you can ignore this email.

            — Al-Wakeel Al-Shamel OMS
            """;

        var htmlBody = $"""
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:0;background:#faf8f4;font-family:Segoe UI,Arial,sans-serif;color:#141414;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f4;padding:24px 12px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ece6da;border-radius:16px;overflow:hidden;">
                      <tr>
                        <td style="background:#141414;padding:24px 28px;border-bottom:4px solid #b8914f;">
                          <div style="font-size:22px;font-weight:800;color:#ffffff;">Al-Wakeel Al-Shamel</div>
                          <div style="font-size:13px;color:#cfc7b8;margin-top:4px;">Verify your email address</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:28px;">
                          <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">Hello <strong>{System.Net.WebUtility.HtmlEncode(name)}</strong>,</p>
                          <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#3a352d;">
                            Thanks for creating an account. To complete registration and start shopping, please confirm that
                            <strong>{System.Net.WebUtility.HtmlEncode(email)}</strong> belongs to you.
                          </p>
                          <p style="margin:0 0 24px;text-align:center;">
                            <a href="{link}" style="display:inline-block;background:#b8914f;color:#141414;text-decoration:none;padding:14px 24px;border-radius:12px;font-weight:800;font-size:15px;">
                              Verify email address
                            </a>
                          </p>
                          <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#6b6459;">
                            This link expires in <strong>24 hours</strong>. If the button does not work, copy and paste this URL into your browser:
                          </p>
                          <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;color:#85652a;">{link}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:18px 28px;background:#faf8f4;border-top:1px solid #ece6da;font-size:12px;color:#6b6459;">
                          If you did not create this account, you can safely ignore this email.
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        return emailSender.Send(email, subject, plainBody, htmlBody);
    }

    /// <summary>
    /// Someone signed up with an email that already has an account. Sign-up answers the same way as for a
    /// new email (so it can't be used to find out who has an account); the owner learns about it here.
    /// </summary>
    public Task SendAlreadyRegisteredAsync(string email, string name)
    {
        var baseUrl = FrontendUrl.TrimEnd('/');
        var login = $"{baseUrl}/login";
        var reset = $"{baseUrl}/forgot-password";
        var subject = "You already have an Al-Wakeel Al-Shamel account";
        var plainBody = $"""
            Hello {name},

            Someone just tried to create an account with this email address, but it already has one.

            If it was you, sign in here:
            {login}

            Forgot your password? Choose a new one here:
            {reset}

            If it wasn't you, you can ignore this email. Nothing on your account has changed.

            — Al-Wakeel Al-Shamel
            """;

        var htmlBody = $"""
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:0;background:#faf8f4;font-family:Segoe UI,Arial,sans-serif;color:#141414;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f4;padding:24px 12px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ece6da;border-radius:16px;overflow:hidden;">
                      <tr>
                        <td style="background:#141414;padding:24px 28px;border-bottom:4px solid #b8914f;">
                          <div style="font-size:22px;font-weight:800;color:#ffffff;">Al-Wakeel Al-Shamel</div>
                          <div style="font-size:13px;color:#cfc7b8;margin-top:4px;">You already have an account · عندك حساب من قبل</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:28px;font-size:15px;line-height:1.7;">
                          <p style="margin:0 0 12px;">Hello {System.Net.WebUtility.HtmlEncode(name)},</p>
                          <p style="margin:0 0 20px;">Someone just tried to create an account with this email address, but it already has one.</p>
                          <p style="margin:0 0 24px;" dir="rtl">أحد حاول ينشئ حساب بهذا الإيميل، بس الإيميل عليه حساب من قبل.</p>
                          <a href="{login}" style="display:inline-block;background:#b8914f;color:#141414;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">Sign in · تسجيل الدخول</a>
                          <p style="margin:20px 0 0;"><a href="{reset}" style="color:#141414;">Forgot your password? · نسيت كلمة المرور؟</a></p>
                          <p style="margin:24px 0 0;font-size:13px;color:#6b6459;">If it wasn't you, ignore this email. Nothing on your account has changed.</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        return emailSender.Send(email, subject, plainBody, htmlBody);
    }

    public Task SendPasswordResetAsync(string email, string name, string token)
    {
        var link = $"{FrontendUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        var subject = "Reset your Al-Wakeel Al-Shamel password";
        var plainBody = $"""
            Hello {name},

            We received a request to reset the password for your Al-Wakeel Al-Shamel account.

            Choose a new password by opening this link:
            {link}

            The link works once and expires in 1 hour.

            If you did not ask for this, you can ignore this email — your password stays the same.

            — Al-Wakeel Al-Shamel
            """;

        var htmlBody = $"""
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:0;background:#faf8f4;font-family:Segoe UI,Arial,sans-serif;color:#141414;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f4;padding:24px 12px;">
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ece6da;border-radius:16px;overflow:hidden;">
                      <tr>
                        <td style="background:#141414;padding:24px 28px;border-bottom:4px solid #b8914f;">
                          <div style="font-size:22px;font-weight:800;color:#ffffff;">Al-Wakeel Al-Shamel</div>
                          <div style="font-size:13px;color:#cfc7b8;margin-top:4px;">Reset your password · إعادة تعيين كلمة المرور</div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:28px;font-size:15px;line-height:1.7;">
                          <p style="margin:0 0 12px;">Hello {System.Net.WebUtility.HtmlEncode(name)},</p>
                          <p style="margin:0 0 20px;">We received a request to reset your password. The link works once and expires in 1 hour.</p>
                          <p style="margin:0 0 24px;" dir="rtl">وصلنا طلب لإعادة تعيين كلمة المرور. الرابط يعمل مرة واحدة وينتهي بعد ساعة.</p>
                          <a href="{link}" style="display:inline-block;background:#b8914f;color:#141414;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">Choose a new password · اختر كلمة مرور جديدة</a>
                          <p style="margin:24px 0 0;font-size:13px;color:#6b6459;">If you did not ask for this, ignore this email. Your password stays the same.</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;

        return emailSender.Send(email, subject, plainBody, htmlBody);
    }

    /// <summary>Cash on delivery: the order is confirmed now; the invoice follows once it's delivered.</summary>
    public Task SendOrderConfirmationAsync(string email, string name, string orderID, decimal total)
    {
        var ordersUrl = $"{FrontendUrl.TrimEnd('/')}/customer/orders";
        var subject = $"Order received — {orderID} · تم استلام طلبك";
        var e = (Func<string, string>)System.Net.WebUtility.HtmlEncode;
        var body = $"""
            Hello {name},

            Thank you for your order! We received it and are preparing it now.

            Order ID:  {orderID}
            Amount:    SAR {total:0.##} — pay in cash when it arrives

            Your invoice will be emailed to you once the order is delivered.
            Follow your order here: {ordersUrl}

            شكرًا لطلبك! وصلنا طلبك ونجهزه الحين. المبلغ يُدفع نقدًا عند الاستلام،
            والفاتورة بتوصلك على الإيميل بعد ما تستلم طلبك.

            — Al-Wakeel Al-Shamel
            """;
        var html = $"""
            <!DOCTYPE html>
            <html><body style="margin:0;padding:0;background:#faf8f4;font-family:Segoe UI,Arial,sans-serif;color:#141414;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf8f4;padding:24px 12px;"><tr><td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #ece6da;border-radius:16px;overflow:hidden;">
                  <tr><td style="background:#141414;padding:22px 26px;border-bottom:4px solid #b8914f;">
                    <div style="font-size:20px;font-weight:800;color:#ffffff;">Al-Wakeel Al-Shamel · الوكيل الشامل</div>
                    <div style="font-size:13px;color:#cfc7b8;margin-top:4px;">Order received · تم استلام طلبك</div>
                  </td></tr>
                  <tr><td style="padding:26px;font-size:15px;line-height:1.7;">
                    <p style="margin:0 0 10px;">Hello {e(name)}, thank you for your order! We're preparing it now.</p>
                    <p style="margin:0 0 4px;"><b>Order:</b> {e(orderID)}</p>
                    <p style="margin:0 0 14px;"><b>Amount:</b> SAR {total:0.##} — pay in cash when it arrives</p>
                    <p style="margin:0 0 18px;">Your invoice will be emailed to you once the order is delivered.</p>
                    <div dir="rtl" style="text-align:right;margin:0 0 18px;">شكرًا لطلبك! نجهز طلبك الحين، والمبلغ يُدفع نقدًا عند الاستلام. الفاتورة بتوصلك على الإيميل بعد ما تستلم الطلب.</div>
                    <a href="{ordersUrl}" style="display:inline-block;background:#b8914f;color:#141414;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px;">Track your order · تتبّع طلبك</a>
                  </td></tr>
                </table>
              </td></tr></table>
            </body></html>
            """;
        logger.LogInformation("Sending order confirmation (no invoice yet) to {Email} for order {OrderID}", email, orderID);
        return emailSender.Send(email, subject, body, html);
    }

    /// <summary>Cash on delivery: the order was delivered and paid, here is the invoice.</summary>
    public Task SendInvoiceAfterDeliveryAsync(string email, string name, string orderID, decimal total, byte[] invoicePdf, bool pickup = false)
    {
        var invoiceUrl = $"{FrontendUrl.TrimEnd('/')}/checkout/invoice/{Uri.EscapeDataString(orderID)}";
        var subject = $"Your invoice — {orderID} · فاتورتك";
        // Pick up from the shop: the customer collected it, nothing was delivered.
        var doneEn = pickup ? $"You picked up your order {orderID}" : $"Your order {orderID} was delivered";
        var doneAr = pickup ? "تم استلام طلبك" : "تم توصيل طلبك";
        var body = $"""
            Hello {name},

            {doneEn}. Thank you for shopping with us!
            Amount paid: SAR {total:0.##}

            Your invoice is attached to this email. You can also view it online:
            {invoiceUrl}

            {doneAr} {orderID}، شكرًا لتسوقك معنا! الفاتورة مرفقة بهذا الإيميل.

            — Al-Wakeel Al-Shamel
            """;
        logger.LogInformation("Sending invoice after delivery to {Email} for order {OrderID}", email, orderID);
        return emailSender.SendWithAttachment(email, subject, body, $"invoice-{orderID}.pdf", invoicePdf, "application/pdf");
    }

    public Task SendOrderConfirmationWithInvoiceAsync(
        string email,
        string name,
        string orderID,
        decimal total,
        string paymentMethod,
        string? transactionId,
        string invoiceBody,
        byte[] invoicePdf)
    {
        var isCash = string.Equals(paymentMethod, "Cash", StringComparison.OrdinalIgnoreCase);
        var methodLabel = paymentMethod switch
        {
            "CreditCard" => "Credit Card",
            "OnlineBanking" => "Online Banking",
            "Cash" => "Cash on Delivery",
            _ => paymentMethod
        };
        // Cash orders are paid to the courier, so the email must not say they are already paid.
        var paymentLine = isCash
            ? "Please have the amount ready when your order arrives — you pay the courier on delivery."
            : "Your payment has been received and verified successfully.";
        var statusLine = isCash ? "Due on delivery" : "Paid";

        var invoiceUrl = $"{FrontendUrl.TrimEnd('/')}/checkout/invoice/{Uri.EscapeDataString(orderID)}";
        var subject = $"Order confirmed — {orderID}";
        var body = $"""
            Hello {name},

            Thank you for your order! {paymentLine}

            Order ID:    {orderID}
            Amount:      SAR {total:F2}
            Method:      {methodLabel}
            Transaction: {transactionId ?? "—"}
            Status:      {statusLine}

            Your PDF invoice is attached to this email.
            You can also view or download it online:
            {invoiceUrl}

            Your order is now being processed. We will notify you when it ships.

            — Al-Wakeel Al-Shamel OMS
            """;
        logger.LogInformation("Sending order confirmation with PDF invoice to {Email} for order {OrderID}", email, orderID);
        return emailSender.SendWithAttachment(
            email,
            subject,
            body,
            $"invoice-{orderID}.pdf",
            invoicePdf,
            "application/pdf");
    }
}
