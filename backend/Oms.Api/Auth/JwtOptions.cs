using System.Security.Cryptography;
using System.Text;

namespace Oms.Api.Auth;

public sealed class JwtOptions
{
    public required string Issuer { get; init; }
    public required string Audience { get; init; }
    public required string SigningKey { get; init; }
    public int ExpiresMinutes { get; init; } = 240;

    /// <summary>Prefix of the development-only key in appsettings.Development.json.</summary>
    public const string DevelopmentKeyPrefix = "dev-only-";

    private const int MinKeyBytes = 32;

    // SHA-256 of the signing key that used to be committed in appsettings.json and
    // docker-compose.yml. It is public in the git history, so it must never sign tokens again.
    private const string RetiredKeySha256 = "e1a5b468b770cfea2e1dd09d9b292a0957de39e3482b3d4ee091102005d97376";

    /// <summary>
    /// Stops start-up when the signing key is missing, too short, or a known public key.
    /// Outside Development the key must come from a secret (Render env var, uncommitted .env).
    /// </summary>
    public static void EnsureSafeSigningKey(string? key, bool isDevelopment)
    {
        if (string.IsNullOrWhiteSpace(key))
            throw new InvalidOperationException(
                "Jwt:SigningKey is not set. Set the Jwt__SigningKey environment variable (at least 32 characters).");

        var bytes = Encoding.UTF8.GetBytes(key);
        if (Convert.ToHexStringLower(SHA256.HashData(bytes)) == RetiredKeySha256)
            throw new InvalidOperationException(
                "Jwt:SigningKey is the old key that was committed to the repository. Generate a new secret key.");

        if (isDevelopment) return;

        if (bytes.Length < MinKeyBytes)
            throw new InvalidOperationException(
                $"Jwt:SigningKey must be at least {MinKeyBytes} bytes outside Development.");
        if (key.StartsWith(DevelopmentKeyPrefix, StringComparison.Ordinal))
            throw new InvalidOperationException(
                "Jwt:SigningKey is the development key from appsettings.Development.json; it cannot be used outside Development.");
    }
}
