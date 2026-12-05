using System.Collections.Concurrent;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace Oms.Api.Security;

/// <summary>
/// Limits on how often the same visitor can call sensitive endpoints (sign-in, sign-up, password
/// reset, codes, checkout, the assistant). Over the limit the API answers 429 with a short message.
/// </summary>
public static class RateLimits
{
    public const string Auth = "auth";       // sign-in, sign-up, reset, codes: 10 a minute per visitor
    public const string Forms = "forms";     // checkout, coupon check, reviews, password change: 20 a minute
    public const string Chat = "chat";       // assistant: 10 a minute per visitor, 60 a minute in total

    public const string TooManyMessage = "Too many attempts. Please wait a minute and try again.";

    public static IServiceCollection AddOmsRateLimits(this IServiceCollection services)
    {
        services.AddSingleton<LoginThrottle>();
        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.OnRejected = async (ctx, token) =>
            {
                ctx.HttpContext.Response.Headers.RetryAfter = "60";
                ctx.HttpContext.Response.ContentType = "text/plain; charset=utf-8";
                await ctx.HttpContext.Response.WriteAsync(TooManyMessage, token);
            };

            o.AddPolicy(Auth, ctx => PerVisitor(ctx, Auth, 10));
            o.AddPolicy(Forms, ctx => PerVisitor(ctx, Forms, 20));
            o.AddPolicy(Chat, ctx => PerVisitor(ctx, Chat, 10));

            // The assistant uses a paid/limited AI quota, so it also has a cap for everyone together.
            o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
                ctx.Request.Path.StartsWithSegments("/api/chat")
                    ? RateLimitPartition.GetFixedWindowLimiter("chat-all", _ => Window(60))
                    : RateLimitPartition.GetNoLimiter("other"));
        });
        return services;
    }

    private static RateLimitPartition<string> PerVisitor(HttpContext ctx, string policy, int perMinute) =>
        RateLimitPartition.GetFixedWindowLimiter($"{policy}:{ClientIp(ctx)}", _ => Window(perMinute));

    private static FixedWindowRateLimiterOptions Window(int perMinute) => new()
    {
        PermitLimit = perMinute,
        Window = TimeSpan.FromMinutes(1),
        QueueLimit = 0,
        AutoReplenishment = true,
    };

    /// <summary>
    /// The visitor's address. Requests through the website pass Vercel and Render, which put the real
    /// address first in X-Forwarded-For. A caller can fake that header, so this is only the first
    /// layer; sign-in also has a per-account limit (LoginThrottle) that can't be dodged this way.
    /// </summary>
    public static string ClientIp(HttpContext ctx)
    {
        var forwarded = ctx.Request.Headers["X-Forwarded-For"].ToString();
        if (!string.IsNullOrWhiteSpace(forwarded))
        {
            var first = forwarded.Split(',')[0].Trim();
            if (first.Length is > 0 and <= 64) return first;
        }
        return ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}

/// <summary>
/// Per-account limit on wrong passwords: after 5 failures in 15 minutes the account can't be
/// signed in to for the rest of those 15 minutes, whoever is trying and from wherever.
/// </summary>
public sealed class LoginThrottle(ILogger<LoginThrottle> logger)
{
    public const int MaxFailures = 5;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    public const string LockedMessage = "Too many wrong attempts for this account. Please try again in 15 minutes or reset your password.";

    private readonly ConcurrentDictionary<string, (int Count, DateTime Since)> failures = new(StringComparer.OrdinalIgnoreCase);

    public bool IsLocked(string account)
    {
        if (!failures.TryGetValue(account, out var f)) return false;
        if (DateTime.UtcNow - f.Since > Window)
        {
            failures.TryRemove(account, out _);
            return false;
        }
        return f.Count >= MaxFailures;
    }

    public void Failed(string account, string ip)
    {
        var now = DateTime.UtcNow;
        var f = failures.AddOrUpdate(account, (1, now), (_, old) => now - old.Since > Window ? (1, now) : (old.Count + 1, old.Since));
        logger.LogWarning("Failed sign-in for {Account} from {Ip} ({Count} in the last 15 minutes)", account, ip, f.Count);
        if (f.Count == MaxFailures)
            logger.LogWarning("Sign-in locked for 15 minutes for {Account} after {Count} wrong attempts", account, f.Count);
    }

    public void Succeeded(string account) => failures.TryRemove(account, out _);
}
