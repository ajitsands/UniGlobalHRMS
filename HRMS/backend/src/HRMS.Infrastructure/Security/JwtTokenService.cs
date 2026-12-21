using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HRMS.Application.Interfaces;
using Microsoft.Extensions.Configuration;

namespace HRMS.Infrastructure.Security;

/// <summary>
/// RFC 7519 HS256 JWT Bearer Token Service using .NET BCL HMACSHA256 (zero external NuGet dependencies).
/// </summary>
public class JwtTokenService : IJwtTokenService
{
    private readonly byte[] _signingKey;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly int _expiryMinutes;

    public JwtTokenService(IConfiguration config)
    {
        var rawSecret = config["Jwt:SecretKey"]
            ?? "UniGlobal-PROMPT-HRMS-SaNDS-Lab-Enterprise-HS256-Key-2026-Minimum64Chars!";
        if (rawSecret.Length < 32)
            rawSecret = rawSecret.PadRight(32, '!');
        _signingKey = Encoding.UTF8.GetBytes(rawSecret);
        _issuer = config["Jwt:Issuer"] ?? "PROMPT.HRMS.API";
        _audience = config["Jwt:Audience"] ?? "PROMPT.HRMS.SPA";
        _expiryMinutes = int.TryParse(config["Jwt:ExpiryMinutes"], out var m) && m > 0 ? m : 720;
    }

    public string GenerateAccessToken(int userDbId, string staffId, string email, string displayName, string role)
    {
        var headerJson = JsonSerializer.Serialize(new { alg = "HS256", typ = "JWT" });
        var now = DateTimeOffset.UtcNow;
        var exp = now.AddMinutes(_expiryMinutes);

        var payload = new Dictionary<string, object>
        {
            ["sub"] = staffId,
            ["uid"] = userDbId,
            ["name"] = displayName,
            ["email"] = email,
            ["role"] = role,
            ["iss"] = _issuer,
            ["aud"] = _audience,
            ["iat"] = now.ToUnixTimeSeconds(),
            ["exp"] = exp.ToUnixTimeSeconds()
        };
        var payloadJson = JsonSerializer.Serialize(payload);

        var encodedHeader = Base64UrlEncode(Encoding.UTF8.GetBytes(headerJson));
        var encodedPayload = Base64UrlEncode(Encoding.UTF8.GetBytes(payloadJson));
        var signingInput = $"{encodedHeader}.{encodedPayload}";

        using var hmac = new HMACSHA256(_signingKey);
        var sig = hmac.ComputeHash(Encoding.UTF8.GetBytes(signingInput));
        return $"{signingInput}.{Base64UrlEncode(sig)}";
    }

    public ClaimsPrincipal? ValidateToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;
        var parts = token.Split('.');
        if (parts.Length != 3) return null;

        try
        {
            var signingInput = $"{parts[0]}.{parts[1]}";
            using var hmac = new HMACSHA256(_signingKey);
            var expectedSig = hmac.ComputeHash(Encoding.UTF8.GetBytes(signingInput));
            var providedSig = Base64UrlDecode(parts[2]);

            if (!CryptographicOperations.FixedTimeEquals(expectedSig, providedSig))
                return null;

            var payloadBytes = Base64UrlDecode(parts[1]);
            using var doc = JsonDocument.Parse(payloadBytes);
            var root = doc.RootElement;

            if (root.TryGetProperty("exp", out var expEl) && expEl.TryGetInt64(out var expUnix))
            {
                if (DateTimeOffset.FromUnixTimeSeconds(expUnix) < DateTimeOffset.UtcNow.AddMinutes(-1))
                    return null;
            }

            if (root.TryGetProperty("iss", out var issEl) && !string.Equals(issEl.GetString(), _issuer, StringComparison.Ordinal))
                return null;

            var sub = root.TryGetProperty("sub", out var subEl) ? (subEl.GetString() ?? string.Empty) : string.Empty;
            var name = root.TryGetProperty("name", out var nameEl) ? (nameEl.GetString() ?? sub) : sub;
            var email = root.TryGetProperty("email", out var emEl) ? (emEl.GetString() ?? string.Empty) : string.Empty;
            var role = root.TryGetProperty("role", out var roleEl) ? (roleEl.GetString() ?? "Employee") : "Employee";

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, sub),
                new(ClaimTypes.Name, sub),
                new("display_name", name),
                new(ClaimTypes.Email, email),
                new(ClaimTypes.Role, role)
            };

            var identity = new ClaimsIdentity(claims, "Bearer");
            return new ClaimsPrincipal(identity);
        }
        catch
        {
            return null;
        }
    }

    private static string Base64UrlEncode(byte[] bytes)
        => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private static byte[] Base64UrlDecode(string input)
    {
        var s = input.Replace('-', '+').Replace('_', '/');
        switch (s.Length % 4)
        {
            case 2: s += "=="; break;
            case 3: s += "="; break;
        }
        return Convert.FromBase64String(s);
    }
}
