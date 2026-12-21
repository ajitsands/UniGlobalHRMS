using System.Security.Claims;

namespace HRMS.Application.Interfaces;

public interface IJwtTokenService
{
    string GenerateAccessToken(int userDbId, string staffId, string email, string displayName, string role);
    ClaimsPrincipal? ValidateToken(string token);
}
