using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace HRMS.API.Controllers;

[ApiController]
[Route("api/v1")]
public class AuthAndConfigController : ControllerBase
{
    private readonly ISystemAuthConfigService _svc;

    public AuthAndConfigController(ISystemAuthConfigService svc)
    {
        _svc = svc;
    }

    /// <summary>
    /// Public bootstrap endpoint for Sign-In & AppShell:
    /// Returns all Default Values from dbo.SystemDefaultValues + live SQL Server counts (CR 1.4, 4.1, 4.2).
    /// </summary>
    [HttpGet("public-config")]
    public async Task<ActionResult<PublicBootstrapConfigDto>> GetPublicConfig(CancellationToken ct)
    {
        var cfg = await _svc.GetPublicBootstrapConfigAsync(ct);
        return Ok(cfg);
    }

    /// <summary>
    /// Lists all rows in dbo.SystemDefaultValues for SuperAdmin editing in Application Settings.
    /// </summary>
    [HttpGet("default-values")]
    public async Task<ActionResult<List<SystemDefaultValueDto>>> GetDefaultValues(CancellationToken ct)
    {
        var items = await _svc.GetAllDefaultValuesAsync(ct);
        return Ok(items);
    }

    /// <summary>
    /// Updates dbo.SystemDefaultValues (SuperAdmin only) — updates take effect across all screens immediately without code changes.
    /// </summary>
    [HttpPut("default-values")]
    public async Task<ActionResult<List<SystemDefaultValueDto>>> SaveDefaultValues(
        [FromBody] UpdateSystemDefaultValuesRequest request,
        CancellationToken ct)
    {
        var role = Request.Headers["X-User-Role"].FirstOrDefault() ?? "User";
        if (!string.Equals(role, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "Only SuperAdmin can modify System Default Values.");
        }

        var userName = Request.Headers["X-User-Name"].FirstOrDefault() ?? "SuperAdmin";
        var saved = await _svc.SaveDefaultValuesAsync(request.Items ?? new(), userName, ct);
        return Ok(saved);
    }

    /// <summary>
    /// Lists all SQL Server Companies & Branches (dbo.Companies + dbo.Branches) with allocated user counts.
    /// </summary>
    [HttpGet("branches")]
    public async Task<ActionResult<List<BranchOverviewItemDto>>> GetBranches(CancellationToken ct)
    {
        var branches = await _svc.GetBranchesOverviewAsync(ct);
        return Ok(branches);
    }

    /// <summary>
    /// Password Sign-In: Authenticates against dbo.AppUsers and returns ONLY branches allocated to that user (CR 5.1).
    /// </summary>
    [HttpPost("auth/login")]
    public async Task<ActionResult<AuthenticatedUserDto>> LoginWithPassword(
        [FromBody] PasswordLoginRequestDto req,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Identifier) || string.IsNullOrWhiteSpace(req.Password))
        {
            return BadRequest(new { message = "Please enter both your User ID / Email and Password." });
        }

        var user = await _svc.AuthenticatePasswordAsync(req.Identifier, req.Password, ct);
        if (user is null)
        {
            return Unauthorized(new { message = "Invalid User ID / Email or Password." });
        }

        return Ok(user);
    }

    /// <summary>
    /// Refreshes allocated branches & preferences for an active session from SQL Server.
    /// </summary>
    [HttpGet("auth/users/{staffId}")]
    public async Task<ActionResult<AuthenticatedUserDto>> GetUserProfile(string staffId, CancellationToken ct)
    {
        var user = await _svc.GetAuthenticatedUserProfileAsync(staffId, ct);
        if (user is null) return NotFound();
        return Ok(user);
    }

    /// <summary>
    /// Step 1 of 3 (OTP): Identifies staff record and returns SERVER-MASKED Staff ID, Mobile, and Email (CR 3.1).
    /// Full details are NEVER returned to the browser.
    /// </summary>
    [HttpPost("auth/otp/identify")]
    public async Task<ActionResult<OtpIdentifyResponseDto>> IdentifyForOtp(
        [FromBody] OtpIdentifyRequestDto req,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Identifier))
        {
            return BadRequest(new { message = "Please enter your Staff ID or registered corporate email." });
        }

        var masked = await _svc.IdentifyForOtpAsync(req.Identifier, ct);
        if (masked is null)
        {
            return NotFound(new { message = "No active staff record was found for that Staff ID or Email." });
        }

        return Ok(masked);
    }

    /// <summary>
    /// Step 2 -> 3 of 3 (OTP): Generates 6-digit OTP to registered mobile only (CR 3.1, 3.2).
    /// </summary>
    [HttpPost("auth/otp/send")]
    public async Task<ActionResult<OtpSendResponseDto>> SendOtp(
        [FromBody] OtpSendRequestDto req,
        CancellationToken ct)
    {
        try
        {
            var result = await _svc.SendOtpChallengeAsync(req.LookupToken, ct);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Step 3 of 3 (OTP): Verifies 6-digit OTP and returns authenticated user + allocated branches (CR 3.1, 5.1).
    /// </summary>
    [HttpPost("auth/otp/verify")]
    public async Task<ActionResult<AuthenticatedUserDto>> VerifyOtp(
        [FromBody] OtpVerifyRequestDto req,
        CancellationToken ct)
    {
        var user = await _svc.VerifyOtpChallengeAsync(req.ChallengeToken, req.OtpCode, ct);
        if (user is null)
        {
            return Unauthorized(new { message = "Invalid or expired 6-digit verification code." });
        }

        return Ok(user);
    }

    /// <summary>
    /// Saves per-user LastVisitedMenuId (CR 5.4), PreferredBranchId (CR 5.1), and permission-checked PreferredColorHex (CR 5.2).
    /// </summary>
    [HttpPut("auth/users/{staffId}/preferences")]
    public async Task<IActionResult> UpdatePreferences(
        string staffId,
        [FromBody] UserSessionPreferencesUpdateDto req,
        CancellationToken ct)
    {
        var ok = await _svc.UpdateUserPreferencesAsync(staffId, req, ct);
        if (!ok) return NotFound();
        return Ok(new { updated = true });
    }

    [HttpPost("auth/users/{staffId}/change-password")]
    public async Task<IActionResult> ChangePassword(
        string staffId,
        [FromBody] ChangeUserPasswordRequestDto req,
        CancellationToken ct)
    {
        var ok = await _svc.ChangeUserPasswordAsync(staffId, req.CurrentPassword, req.NewPassword, ct);
        if (!ok) return BadRequest(new { message = "Current password is incorrect or new password is too short." });
        return Ok(new { updated = true });
    }

    [HttpPost("auth/otp/reset-password")]
    public async Task<IActionResult> ResetPasswordWithOtp(
        [FromBody] OtpResetPasswordRequestDto req,
        CancellationToken ct)
    {
        var ok = await _svc.ResetPasswordWithOtpAsync(req.ChallengeToken, req.OtpCode, req.NewPassword, ct);
        if (!ok) return BadRequest(new { message = "Invalid or expired OTP code, or password must be at least 6 characters." });
        return Ok(new { updated = true });
    }
}
