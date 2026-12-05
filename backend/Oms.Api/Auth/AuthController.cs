using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using BCrypt.Net;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Models;

namespace Oms.Api.Auth;

[ApiController]
[EnableRateLimiting(RateLimits.Auth)]
[Route("api/auth")]
public sealed class AuthController(UserRepository users, TokenService tokens, EmailVerificationService verification, LoginThrottle throttle, ILogger<AuthController> logger) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<RegisterResponse>> Register([FromBody] RegisterRequest req)
    {
        var email = (req.Email ?? "").Trim().ToLowerInvariant();
        var password = (req.Password ?? "").Trim();
        var name = (req.Name ?? "").Trim();
        var phone = (req.Phone ?? "").Trim();
        var address = (req.Address ?? "").Trim();
        var requestedRole = (req.Role ?? "").Trim();

        // Public sign-up only ever creates customers. Staff and admin accounts must
        // never be self-assigned, whatever the client sends.
        if (requestedRole.Length > 0 &&
            !string.Equals(requestedRole, UserRole.Customer, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Only customer accounts can be created through sign-up.");

        const string role = UserRole.Customer;

        var emailError = AuthValidator.ValidateRegistrationEmail(email);
        if (emailError is not null) return BadRequest(emailError);

        var passwordError = AuthValidator.ValidatePassword(password);
        if (passwordError is not null) return BadRequest(passwordError);

        var nameError = AuthValidator.ValidateName(name);
        if (nameError is not null) return BadRequest(nameError);

        var phoneError = AuthValidator.ValidatePhone(phone);
        if (phoneError is not null) return BadRequest(phoneError);

        var addressError = AuthValidator.ValidateAddress(address);
        if (addressError is not null) return BadRequest(addressError);

        var existing = await users.GetByEmail(email);
        if (existing is not null)
            return Conflict("Email already registered.");

        var row = new UserRow
        {
            Email = email,
            Name = name,
            PhoneNumber = phone,
            Address = address,
            Role = role,
            Password = BCrypt.Net.BCrypt.HashPassword(password),
            EmailVerified = false,
            VerificationToken = null,
            VerificationTokenExpires = null
        };

        var ok = await users.Create(row);
        if (!ok)
            return Conflict("Email already registered.");

        // The account is saved even if the email service is down; the customer can ask for the link again.
        var sent = await verification.TrySendVerificationEmailAsync(email, name, logger);

        return Ok(new RegisterResponse(
            email,
            sent
                ? "Account created. We sent a verification link to your email. Please verify before signing in."
                : "Account created, but we couldn't send the verification email right now. Use \"Resend verification email\" in a few minutes.",
            true));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        var login = (req.Email ?? "").Trim().ToLowerInvariant();
        var password = (req.Password ?? "").Trim();

        // Customers can sign in with their email or the phone number on their account.
        UserRow? user;
        if (!login.Contains('@') && login.Any(char.IsDigit))
        {
            var digits = new string(login.Where(char.IsDigit).ToArray());
            if (digits.Length < 8) return BadRequest("Enter a valid email address or phone number.");
            var matches = await users.GetByPhoneDigits(digits);
            // A number shared by two accounts can't tell them apart: ask for the email instead.
            if (matches.Count > 1) return BadRequest("This phone number is on more than one account. Please sign in with your email.");
            user = matches.FirstOrDefault();
        }
        else
        {
            var emailError = AuthValidator.ValidateLoginEmail(login);
            if (emailError is not null) return BadRequest(emailError);
            user = await users.GetByEmail(login);
        }
        // Wrong attempts are counted per account (or per typed address when there is no such account,
        // so the answer looks the same either way).
        var account = user?.Email ?? login;
        var ip = RateLimits.ClientIp(HttpContext);
        if (throttle.IsLocked(account))
            return StatusCode(StatusCodes.Status429TooManyRequests, LoginThrottle.LockedMessage);

        if (user is null || !BCrypt.Net.BCrypt.Verify(password, user.Password))
        {
            throttle.Failed(account, ip);
            return Unauthorized();
        }
        throttle.Succeeded(account);
        var email = user.Email;

        if (!user.EmailVerified && !AuthValidator.IsDemoEmail(email))
        {
            return StatusCode(403, new
            {
                message = "Please verify your email before signing in. Check your inbox or request a new verification link.",
                emailVerified = false,
                email = user.Email,
            });
        }

        var token = tokens.CreateToken(user.Email, user.Role);
        return Ok(new AuthResponse(token, user.Email, user.Role, user.EmailVerified));
    }

    [HttpGet("verify-email")]
    public async Task<ActionResult<VerifyEmailResponse>> VerifyEmail([FromQuery] string token)
    {
        var success = await verification.VerifyAsync(token);
        if (!success)
            return BadRequest(new VerifyEmailResponse(false, "Invalid or expired verification link. Request a new one from the sign-in page."));

        return Ok(new VerifyEmailResponse(true, "Email verified successfully. You can now sign in."));
    }

    [HttpPost("resend-verification")]
    public async Task<IActionResult> ResendVerification([FromBody] ResendVerificationRequest req)
    {
        var email = (req.Email ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(email))
            return BadRequest("Email is required.");

        var emailError = AuthValidator.ValidateRegistrationEmail(email);
        if (emailError is not null) return BadRequest(emailError);

        try
        {
            await verification.ResendAsync(email);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Verification email to {Email} could not be sent.", email);
            return StatusCode(503, "We couldn't send the email right now. Please try again in a few minutes, or contact us.");
        }
        return Ok(new { message = "If an unverified account exists for this email, a verification link has been sent." });
    }
}
