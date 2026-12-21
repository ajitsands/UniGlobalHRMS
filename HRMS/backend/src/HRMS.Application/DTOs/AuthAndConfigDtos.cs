namespace HRMS.Application.DTOs;

public class SystemDefaultValueDto
{
    public string Key { get; set; } = string.Empty;
    public string ValueEn { get; set; } = string.Empty;
    public string ValueAr { get; set; } = string.Empty;
    public string Category { get; set; } = "General";
    public string Description { get; set; } = string.Empty;
}

public class UpdateSystemDefaultValuesRequest
{
    public List<SystemDefaultValueDto> Items { get; set; } = new();
}

public class LiveSystemCountsDto
{
    public int ActiveCompanies { get; set; }
    public int ActiveBranches { get; set; }
    public int ActiveBusinessUnits { get; set; }
    public int ActiveUsers { get; set; }
}

public class PublicBootstrapConfigDto
{
    public Dictionary<string, SystemDefaultValueDto> Defaults { get; set; } = new();
    public LiveSystemCountsDto Counts { get; set; } = new();
    public string? CompanyLogoBase64 { get; set; }
    public string CompanyLogoScope { get; set; } = "InnerOnly";
    public string ServicePortalAccessMode { get; set; } = "AllByDefault";
}

public class AllocatedBranchDto
{
    public int BranchId { get; set; }
    public string BranchCode { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public string BranchNameAr { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public bool IsHeadOffice { get; set; }
    public bool IsDefault { get; set; }
    public int CompanyId { get; set; }
    public string CompanyCode { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string CompanyNameAr { get; set; } = string.Empty;
}

public class PasswordLoginRequestDto
{
    public string Identifier { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}

public class AuthenticatedUserDto
{
    public int UserDbId { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string DisplayNameAr { get; set; } = string.Empty;
    public string Role { get; set; } = "Employee";
    public string RoleTitle { get; set; } = "Employee";
    public bool CanCustomizeTheme { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;
    public string ServicePortalAccessMode { get; set; } = "AllByDefault";
    public string? PreferredColorHex { get; set; }
    public int? PreferredBranchId { get; set; }
    public string? LastVisitedMenuId { get; set; }
    public string AccessToken { get; set; } = string.Empty;
    public List<AllocatedBranchDto> AllocatedBranches { get; set; } = new();
}

public class OtpIdentifyRequestDto
{
    public string Identifier { get; set; } = string.Empty;
}

/// <summary>
/// Server-masked verification details (Client CR 3.1):
/// Full Staff ID, Mobile, and Email are NEVER sent to the browser.
/// </summary>
public class OtpIdentifyResponseDto
{
    public string LookupToken { get; set; } = string.Empty;
    public string MaskedStaffId { get; set; } = string.Empty;      // e.g. XXXXX012
    public string MaskedMobile { get; set; } = string.Empty;       // e.g. XXXXX456
    public string MobileCountryCode { get; set; } = "+973";
    public string MaskedEmail { get; set; } = string.Empty;        // e.g. aj***@u******.bh
    public bool HasRegisteredMobile { get; set; }
    public string? MissingMobileMessage { get; set; }
}

public class OtpSendRequestDto
{
    public string LookupToken { get; set; } = string.Empty;
}

public class OtpSendResponseDto
{
    public string ChallengeToken { get; set; } = string.Empty;
    public string MaskedDestination { get; set; } = string.Empty;  // e.g. +973 XXXXX456
    public int ExpiresInSeconds { get; set; } = 300;
    public int ResendCooldownSeconds { get; set; } = 30;
    public string DeliveryChannel { get; set; } = "SMS";
    /// <summary>
    /// Populated ONLY during UAT when OTP_TESTING_DISPLAY_ENABLED = 'true' and environment is NOT Production.
    /// Hard-disabled (null) in Production where OTP is sent strictly via SMS to registered mobile (CR 3.1, 3.2, 12).
    /// </summary>
    public string? TestingOtpCode { get; set; }
}

public class OtpVerifyRequestDto
{
    public string ChallengeToken { get; set; } = string.Empty;
    public string OtpCode { get; set; } = string.Empty;
}

public class UserSessionPreferencesUpdateDto
{
    public string? LastVisitedMenuId { get; set; }
    public int? PreferredBranchId { get; set; }
    public string? PreferredColorHex { get; set; }
}

public class ChangeUserPasswordRequestDto
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class OtpResetPasswordRequestDto
{
    public string ChallengeToken { get; set; } = string.Empty;
    public string OtpCode { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class BranchOverviewItemDto
{
    public int BranchId { get; set; }
    public string BranchCode { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public string BranchNameAr { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public bool IsHeadOffice { get; set; }
    public bool IsActive { get; set; }
    public int CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string CrNumber { get; set; } = string.Empty;
    public int AllocatedStaffCount { get; set; }
    public List<int> AllocatedUserIds { get; set; } = new();
    public List<string> AllocatedStaffNames { get; set; } = new();
}

public class CompanyItemDto
{
    public int CompanyId { get; set; }
    public string CompanyCode { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string CompanyNameAr { get; set; } = string.Empty;
    public string CrNumber { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}

public class SaveBranchRequestDto
{
    public int? BranchId { get; set; }
    public int CompanyId { get; set; }
    public string BranchCode { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public string BranchNameAr { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public bool IsHeadOffice { get; set; }
    public bool IsActive { get; set; } = true;
}

public class StaffBranchAssignmentItemDto
{
    public int UserDbId { get; set; }
    public string StaffId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string DisplayNameAr { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? MobileNumber { get; set; }
    public string Role { get; set; } = string.Empty;
    public string RoleTitle { get; set; } = string.Empty;
    public bool CanCustomizeTheme { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;
    public bool IsActive { get; set; }
    public int? DefaultBranchId { get; set; }
    public List<int> AllocatedBranchIds { get; set; } = new();
    public List<string> AllocatedBranchNames { get; set; } = new();
}

public class SaveEmployeeRequestDto
{
    public int? UserDbId { get; set; }
    public string StaffId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string DisplayNameAr { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? MobileNumber { get; set; }
    public string Role { get; set; } = "Employee";
    public string RoleTitle { get; set; } = "Employee";
    public string? Password { get; set; }
    public bool CanCustomizeTheme { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public List<int>? BranchIds { get; set; }
    public int? DefaultBranchId { get; set; }
}

public class ToggleActiveStatusRequestDto
{
    public bool IsActive { get; set; }
}

public class AssignEmployeesToBranchRequestDto
{
    public List<int> UserDbIds { get; set; } = new();
}

public class AssignBranchesToEmployeeRequestDto
{
    public List<int> BranchIds { get; set; } = new();
    public int? DefaultBranchId { get; set; }
}

public class SetUserDefaultBranchRequestDto
{
    public int? DefaultBranchId { get; set; }
}
