using Microsoft.AspNetCore.RateLimiting;
using Oms.Api.Security;
using BCrypt.Net;
using Microsoft.AspNetCore.Mvc;
using Oms.Api.Models;
using Oms.Api.Orders;

namespace Oms.Api.Auth;

[ApiController]
[EnableRateLimiting(RateLimits.Auth)]
[RequestSizeLimit(RateLimits.AuthBodyBytes)]
[Route("api/auth")]
public sealed class AuthController(UserRepository users, TokenService tokens, EmailVerificationService verification, DeliveryService delivery, LoginThrottle throttle, ILogger<AuthController> logger) : ControllerBase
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

        // The delivery address, checked by the same rules as at checkout. The receiver is the new customer.
        var shipping = req.ShippingAddress is null ? null : req.ShippingAddress with
        {
            Label = null,
            Recipient = string.IsNullOrWhiteSpace(req.ShippingAddress.Recipient) ? name : req.ShippingAddress.Recipient,
            Phone = string.IsNullOrWhiteSpace(req.ShippingAddress.Phone) ? phone : req.ShippingAddress.Phone,
            IsDefault = true,
        };
        if (shipping is not null)
        {
            if (DeliveryService.Validate(shipping) is { } shippingError) return BadRequest(shippingError);
            // The profile keeps a one-line copy (at most 255 characters); the full address is saved in the address book.
            address = DeliveryService.AddressText(shipping);
            if (address.Length > 255) address = address[..255];
        }

        var addressError = AuthValidator.ValidateAddress(address);
        if (addressError is not null) return BadRequest(addressError);

        // Hashed in every case, so the time taken doesn't show whether the email already has an account.
        var passwordHash = BCrypt.Net.BCrypt.HashPassword(password);

        // An email that already has an account gets the same answer as a new one; its owner is told by email.
        var existing = await users.GetByEmail(email);
        if (existing is not null && existing.EmailVerified)
            return await AlreadyRegistered(existing);

        var row = new UserRow
        {
            Email = email,
            Name = name,
            PhoneNumber = phone,
            Address = address,
            Role = role,
            Password = passwordHash,
            EmailVerified = false,
            VerificationToken = null,
            VerificationTokenExpires = null
        };

        // An unverified account proves nothing about who owns the mailbox, so a new sign-up replaces it.
        var ok = existing is null
            ? await users.Create(row)
            : await users.ReplaceUnverifiedRegistration(row);
        if (!ok)
            return existing is not null ? await AlreadyRegistered(existing) : Conflict("Email already registered.");

        // Addresses left by an earlier, never-verified sign-up with this email are not this person's.
        await delivery.ReplaceAllAddresses(email, shipping);

        // The account is saved even if the email service is down; the customer can ask for the link again.
        var sent = await verification.TrySendVerificationEmailAsync(email, name, logger);

        return Ok(new RegisterResponse(email, sent ? SignupSentMessage : SignupNotSentMessage, true));
    }

    private const string SignupSentMessage =
        "Account created. We sent a verification link to your email. Please verify before signing in.";
    private const string SignupNotSentMessage =
        "Account created, but we couldn't send the verification email right now. Use \"Resend verification email\" in a few minutes.";

    /// <summary>The same answer as a successful sign-up; the real owner gets an email instead.</summary>
    private async Task<ActionResult<RegisterResponse>> AlreadyRegistered(UserRow existing)
    {
        await verification.NotifyAlreadyRegisteredAsync(existing.Email, existing.Name);
        return Ok(new RegisterResponse(existing.Email, SignupSentMessage, true));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        var login = (req.Email ?? "").Trim().ToLowerInvariant();
        var password = (req.Password ?? "").Trim();
        // No email address or phone number is longer than this; refusing early keeps junk out of the throttle.
        if (login.Length > AuthValidator.MaxEmailLength) return BadRequest("Enter a valid email address or phone number.");

        // Customers can sign in with their email or the phone number on their account.
        UserRow? user;
        if (!login.Contains('@') && login.Any(char.IsDigit))
        {
            var digits = new string(login.Where(char.IsDigit).ToArray());
            if (digits.Length < 8) return BadRequest("Enter a valid email address or phone number.");
            user = await users.GetByPhoneDigits(digits);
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

        var token = tokens.CreateToken(user.Email, user.Role, user.SecurityStamp);
        return Ok(new AuthResponse(token, user.Email, user.Role, user.EmailVerified));
    }

    // The link alone is not enough: the password chosen at sign-up must be entered too. Otherwise anyone
    // could sign up with someone else's email, and that person's click would activate the stranger's account.
    [HttpPost("verify-email")]
    public async Task<ActionResult<VerifyEmailResponse>> VerifyEmail([FromBody] VerifyEmailRequest req)
    {
        const string invalidLink = "Invalid or expired verification link. Request a new one from the sign-in page.";
        var user = await verification.FindByTokenAsync(req.Token);
        if (user is null)
            return BadRequest(new VerifyEmailResponse(false, invalidLink));

        if (throttle.IsLocked(user.Email))
            return StatusCode(StatusCodes.Status429TooManyRequests, new VerifyEmailResponse(false, LoginThrottle.LockedMessage));

        if (!BCrypt.Net.BCrypt.Verify((req.Password ?? "").Trim(), user.Password))
        {
            throttle.Failed(user.Email, RateLimits.ClientIp(HttpContext));
            return BadRequest(new VerifyEmailResponse(false,
                "Wrong password. Enter the password you chose when you created this account."));
        }
        throttle.Succeeded(user.Email);

        // Only this link: a newer sign-up for the same email in the meantime makes it stale.
        if (!await users.MarkEmailVerifiedWithToken(user.Email, req.Token!.Trim()))
            return BadRequest(new VerifyEmailResponse(false, invalidLink));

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
