namespace Oms.Api.Security;

/// <summary>
/// Browser safety headers on every API answer. The API only returns data (JSON, images, PDFs), so
/// nothing from it should run as a page, be sniffed into another type, or be shown inside a frame.
/// </summary>
public static class SecurityHeaders
{
    public static IApplicationBuilder UseOmsSecurityHeaders(this IApplicationBuilder app, bool isProduction)
    {
        return app.Use(async (ctx, next) =>
        {
            ctx.Response.OnStarting(() =>
            {
                var h = ctx.Response.Headers;
                h["X-Content-Type-Options"] = "nosniff";
                h["X-Frame-Options"] = "DENY";
                h["Referrer-Policy"] = "strict-origin-when-cross-origin";
                h["Cross-Origin-Opener-Policy"] = "same-origin";

                // A PDF opened in a tab is shown by the browser's own viewer, which a 'none' policy can break.
                var type = ctx.Response.ContentType ?? "";
                if (!type.StartsWith("application/pdf", StringComparison.OrdinalIgnoreCase))
                    h["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";

                // Render serves the API over HTTPS only; tell browsers to never try plain HTTP.
                if (isProduction)
                    h["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";

                h.Remove("X-Powered-By");
                return Task.CompletedTask;
            });
            await next();
        });
    }
}
