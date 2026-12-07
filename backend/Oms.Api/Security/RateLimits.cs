using System.Collections.Concurrent;
using System.Net;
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

    /// <summary>Largest request body the sign-in, sign-up, reset and code endpoints accept.</summary>
    public const long AuthBodyBytes = 16 * 1024;

    /// <summary>
    /// How many proxies in front of the API append to X-Forwarded-For (setting RateLimits:ProxyHops).
    /// Render appends the visitor's address, so the default is 1: the last entry. 0 ignores the header.
    /// </summary>
    public static int ProxyHops { get; private set; } = 1;

    public static IServiceCollection AddOmsRateLimits(this IServiceCollection services, IConfiguration config)
    {
        ProxyHops = Math.Max(0, config.GetValue("RateLimits:ProxyHops", 1));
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
    /// The visitor's address. A caller can put anything at the start of X-Forwarded-For, but each proxy
    /// in front of the API appends the address it saw, so the trustworthy entry is counted from the end
    /// (<see cref="ProxyHops"/>). Without the header, or with too few entries, the socket address is used.
    /// </summary>
    public static string ClientIp(HttpContext ctx) =>
        ClientIp(ctx.Request.Headers["X-Forwarded-For"].ToString(), ctx.Connection.RemoteIpAddress, ProxyHops);

    public static string ClientIp(string? forwardedFor, IPAddress? socket, int proxyHops)
    {
        var fallback = socket?.ToString() ?? "unknown";
        if (proxyHops <= 0 || string.IsNullOrWhiteSpace(forwardedFor)) return fallback;

        var entries = forwardedFor.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        if (entries.Length < proxyHops) return fallback;
        var candidate = entries[^proxyHops];
        return candidate.Length <= 64 && IPAddress.TryParse(candidate, out var ip) ? ip.ToString() : fallback;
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

    /// <summary>Most accounts remembered at once, so made-up names can't fill the server's memory.</summary>
    public const int MaxEntries = 50_000;
    private const int MaxKeyLength = 254;
    private DateTime lastSweep = DateTime.UtcNow;
    public const string LockedMessage = "Too many wrong attempts for this account. Please try again in 15 minutes or reset your password.";

    private readonly ConcurrentDictionary<string, (int Count, DateTime Since)> failures = new(StringComparer.OrdinalIgnoreCase);

    public bool IsLocked(string account)
    {
        if (account.Length > MaxKeyLength) account = account[..MaxKeyLength];
        if (!failures.TryGetValue(account, out var f)) return false;
        if (DateTime.UtcNow - f.Since > Window)
        {
            failures.TryRemove(account, out _);
            return false;
        }
        return f.Count >= MaxFailures;
    }

    public int Count => failures.Count;

    public void Failed(string account, string ip)
    {
        var now = DateTime.UtcNow;
        if (account.Length > MaxKeyLength) account = account[..MaxKeyLength];
        Sweep(now);
        // Full of other entries (only possible under a flood of made-up names): don't add more.
        if (failures.Count >= MaxEntries && !failures.ContainsKey(account))
        {
            logger.LogWarning("Sign-in throttle is full ({Count} accounts); not tracking {Account}", failures.Count, account);
            return;
        }
        var f = failures.AddOrUpdate(account, (1, now), (_, old) => now - old.Since > Window ? (1, now) : (old.Count + 1, old.Since));
        logger.LogWarning("Failed sign-in for {Account} from {Ip} ({Count} in the last 15 minutes)", account, ip, f.Count);
        if (f.Count == MaxFailures)
            logger.LogWarning("Sign-in locked for 15 minutes for {Account} after {Count} wrong attempts", account, f.Count);
    }

    public void Succeeded(string account) => failures.TryRemove(account, out _);

    /// <summary>Drops entries older than the window: once a minute, or right away when the list is full.</summary>
    private void Sweep(DateTime now)
    {
        if (now - lastSweep < TimeSpan.FromMinutes(1) && failures.Count < MaxEntries) return;
        lastSweep = now;
        foreach (var (key, value) in failures)
            if (now - value.Since > Window)
                failures.TryRemove(key, out _);
    }
}
