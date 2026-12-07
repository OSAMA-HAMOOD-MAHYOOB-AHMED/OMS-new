using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using System.Security.Claims;
using Oms.Api.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Oms.Api.Users;

[ApiController]
[Route("api/profile")]
[Authorize]
public sealed class ProfileController(UserProfileRepository profiles, TokenService tokens) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ProfileResponse>> Get()
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();

        var u = await profiles.Get(email);
        if (u is null) return NotFound();

        return Ok(new ProfileResponse
        {
            Email = u.Email,
            Name = u.Name,
            PhoneNumber = u.PhoneNumber,
            Address = u.Address,
            Role = u.Role,
            EmailVerified = u.EmailVerified,
            AvatarUrl = u.AvatarUrl,
            CreatedAt = u.CreatedAt
        });
    }

    [HttpPut]
    public async Task<IActionResult> Update([FromBody] UpdateProfileRequest req)
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.Name) ||
            string.IsNullOrWhiteSpace(req.PhoneNumber) ||
            string.IsNullOrWhiteSpace(req.Address))
        {
            return BadRequest("Missing fields.");
        }

        // The same checks as sign-up.
        var fieldError = AuthValidator.ValidateName(req.Name) ?? AuthValidator.ValidatePhone(req.PhoneNumber) ?? AuthValidator.ValidateAddress(req.Address);
        if (fieldError is not null) return BadRequest(fieldError);

        try
        {
            await profiles.UpdateProfile(email, req);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [EnableRateLimiting(RateLimits.Forms)]
    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req)
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.CurrentPassword) || string.IsNullOrWhiteSpace(req.NewPassword))
            return BadRequest("Missing fields.");

        // The same rule as at sign-up and password reset.
        var passwordError = AuthValidator.ValidatePassword(req.NewPassword);
        if (passwordError is not null) return BadRequest(passwordError);

        try
        {
            // Every other sign-in of this account stops working; this device gets a fresh token.
            var stamp = await profiles.ChangePassword(email, req);
            var role = User.FindFirstValue(ClaimTypes.Role) ?? "";
            return Ok(new { token = tokens.CreateToken(email, role, stamp) });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("avatar")]
    public async Task<IActionResult> UpdateAvatar([FromBody] UpdateAvatarRequest req)
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.AvatarUrl) || !req.AvatarUrl.StartsWith("data:image/"))
            return BadRequest("Invalid image.");

        if (req.AvatarUrl.Length > 2_000_000)
            return BadRequest("Image too large. Please use an image under 1MB.");

        try
        {
            await profiles.UpdateAvatar(email, req.AvatarUrl);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpDelete("avatar")]
    public async Task<IActionResult> DeleteAvatar()
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();
        await profiles.DeleteAvatar(email);
        return NoContent();
    }

    [HttpPost("delete")]
    public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountRequest req)
    {
        var email = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.Password))
            return BadRequest("Password is required.");

        try
        {
            await profiles.DeleteAccount(email, req);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }
}

