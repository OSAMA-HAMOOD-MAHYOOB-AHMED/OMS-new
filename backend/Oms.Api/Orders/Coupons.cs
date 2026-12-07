using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Oms.Api.Data;
using Oms.Api.Models;

namespace Oms.Api.Orders;

public sealed record CouponRow(string Code, int Percent, decimal MinSubtotal, DateTime? ExpiresAt, bool Active, DateTime CreatedAt, int TimesUsed, bool IsPublic = false);

public sealed record CouponRequest(string? Code, int Percent, decimal? MinSubtotal, DateTime? ExpiresAt, bool? Active, bool? IsPublic = null);

public sealed record CouponCheckRequest(string? Code, decimal Subtotal);

public sealed record CouponCheckResponse(string Code, int Percent, decimal Discount);

/// <summary>Result of looking a code up for a cart: the discount, or the reason it does not apply.</summary>
public sealed record CouponResult(string? Code, int Percent, decimal Discount, string? Error)
{
    public static CouponResult None { get; } = new(null, 0, 0, null);
    public bool Ok => Error is null;
}

public sealed partial class CouponRepository(IDbConnectionFactory db)
{
    [GeneratedRegex("^[A-Z0-9_-]{3,40}$")]
    private static partial Regex CodePattern();

    public static string Normalize(string? code) => (code ?? "").Trim().ToUpperInvariant();
    public static bool IsValidCode(string code) => CodePattern().IsMatch(code);

    public async Task<IReadOnlyList<CouponRow>> List()
    {
        const string sql = """
            SELECT c.code AS Code, c.percent::int AS Percent, c.minsubtotal AS MinSubtotal, c.expiresat AS ExpiresAt,
                   c.active AS Active, c.createdat AS CreatedAt,
                   (SELECT COUNT(*)::int FROM "Order" o WHERE o.couponcode = c.code) AS TimesUsed,
                   c.ispublic AS IsPublic
            FROM coupon c
            ORDER BY c.createdat DESC;
            """;
        using var conn = db.Create();
        return (await conn.QueryAsync<CouponRow>(sql)).ToList();
    }

    public async Task Upsert(string code, int percent, decimal minSubtotal, DateTime? expiresAt, bool active, bool? isPublic = null)
    {
        // isPublic not sent (older app versions) keeps what the code already had.
        const string sql = """
            INSERT INTO coupon (code, percent, minsubtotal, expiresat, active, ispublic)
            VALUES (@code, @percent, @minSubtotal, @expiresAt, @active, COALESCE(@isPublic, FALSE))
            ON CONFLICT (code) DO UPDATE SET
              percent = EXCLUDED.percent, minsubtotal = EXCLUDED.minsubtotal,
              expiresat = EXCLUDED.expiresat, active = EXCLUDED.active,
              ispublic = COALESCE(@isPublic, coupon.ispublic);
            """;
        using var conn = db.Create();
        await conn.ExecuteAsync(sql, new { code, percent, minSubtotal, expiresAt, active, isPublic });
    }

    public async Task<bool> Delete(string code)
    {
        using var conn = db.Create();
        return await conn.ExecuteAsync("DELETE FROM coupon WHERE code = @code;", new { code }) > 0;
    }

    public const string NotValidMessage = "This discount code is not valid.";

    /// <summary>Works out the discount a code gives on a cart subtotal (in riyals, like all prices).</summary>
    public async Task<CouponResult> Evaluate(string? rawCode, decimal subtotal)
    {
        var code = Normalize(rawCode);
        if (code.Length == 0) return CouponResult.None;

        using var conn = db.Create();
        var c = await conn.QuerySingleOrDefaultAsync<CouponRow>("""
            SELECT code AS Code, percent::int AS Percent, minsubtotal AS MinSubtotal, expiresat AS ExpiresAt,
                   active AS Active, createdat AS CreatedAt, 0 AS TimesUsed, ispublic AS IsPublic
            FROM coupon WHERE code = @code;
            """, new { code });

        if (c is null || !c.Active) return new(code, 0, 0, NotValidMessage);
        // A private code is only for the people it was given to: once expired, it answers like a code
        // that doesn't exist, so guessing can't confirm it was ever real.
        if (c.ExpiresAt is { } exp && exp < DateTime.UtcNow)
            return new(code, 0, 0, c.IsPublic ? "This discount code has expired." : NotValidMessage);
        if (subtotal < c.MinSubtotal)
            return new(code, 0, 0, $"This code needs a cart total of at least SAR {c.MinSubtotal:F2}.");

        var discount = Math.Round(subtotal * c.Percent / 100m, 2, MidpointRounding.AwayFromZero);
        return new(c.Code, c.Percent, discount, null);
    }
}

/// <summary>
/// Per-account limit on wrong discount codes (at the code check and at checkout), so private codes
/// can't be found by trying many guesses, whatever address the requests come from.
/// A correct code does not reset the count, or a known public code could be used to keep guessing.
/// </summary>
public sealed class CouponGuessThrottle(ILogger<CouponGuessThrottle> logger)
{
    public const int MaxWrong = 10;
    public static readonly TimeSpan Window = TimeSpan.FromHours(1);
    public const string LockedMessage = "Too many wrong discount codes. Please try again in an hour.";

    private readonly ConcurrentDictionary<string, (int Count, DateTime Since)> wrong = new(StringComparer.OrdinalIgnoreCase);

    public bool IsLocked(string account)
    {
        if (!wrong.TryGetValue(account, out var w)) return false;
        if (DateTime.UtcNow - w.Since > Window)
        {
            wrong.TryRemove(account, out _);
            return false;
        }
        return w.Count >= MaxWrong;
    }

    public void Failed(string account)
    {
        var now = DateTime.UtcNow;
        var w = wrong.AddOrUpdate(account, (1, now), (_, old) => now - old.Since > Window ? (1, now) : (old.Count + 1, old.Since));
        if (w.Count == MaxWrong)
            logger.LogWarning("Discount codes locked for an hour for {Account} after {Count} wrong codes", account, w.Count);
    }
}

/// <summary>Customers check a code before placing the order (the checkout checks it again).</summary>
[ApiController]
[Route("api/coupons")]
public sealed class CouponsController(CouponRepository coupons, CouponGuessThrottle guesses) : ControllerBase
{
    [EnableRateLimiting(RateLimits.Forms)]
    [HttpPost("check")]
    [Authorize(Roles = UserRole.Customer)]
    public async Task<ActionResult<CouponCheckResponse>> Check([FromBody] CouponCheckRequest req)
    {
        if (req.Subtotal <= 0) return BadRequest("Your cart is empty.");
        var account = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";
        if (guesses.IsLocked(account))
            return StatusCode(StatusCodes.Status429TooManyRequests, CouponGuessThrottle.LockedMessage);

        var r = await coupons.Evaluate(req.Code, req.Subtotal);
        if (r.Code is null) return BadRequest("Enter a discount code.");
        if (!r.Ok)
        {
            guesses.Failed(account);
            return BadRequest(r.Error);
        }
        return Ok(new CouponCheckResponse(r.Code, r.Percent, r.Discount));
    }
}

[ApiController]
[Route("api/admin/coupons")]
[Authorize(Roles = UserRole.Admin)]
public sealed class AdminCouponsController(CouponRepository coupons) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CouponRow>>> List() => Ok(await coupons.List());

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] CouponRequest req)
    {
        var code = CouponRepository.Normalize(req.Code);
        if (!CouponRepository.IsValidCode(code))
            return BadRequest("Codes are 3–40 letters, numbers, - or _.");
        if (req.Percent is < 1 or > 90) return BadRequest("The discount must be between 1% and 90%.");
        if (req.MinSubtotal is < 0) return BadRequest("The minimum cart total can't be negative.");

        await coupons.Upsert(code, req.Percent, req.MinSubtotal ?? 0, req.ExpiresAt?.ToUniversalTime(), req.Active ?? true, req.IsPublic);
        return NoContent();
    }

    [HttpDelete("{code}")]
    public async Task<IActionResult> Delete([FromRoute] string code) =>
        await coupons.Delete(CouponRepository.Normalize(code)) ? NoContent() : NotFound();
}
