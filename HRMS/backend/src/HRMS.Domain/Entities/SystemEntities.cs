namespace HRMS.Domain.Entities;

/// <summary>
/// Stores all configurable UI labels, copyright text, brand hex, country code, and flags
/// so zero fixed text is hardcoded in frontend or backend code (Client CR 1.4, 4.1, 4.2).
/// </summary>
public class SystemDefaultValue
{
    public int Id { get; set; }
    public string DefaultKey { get; set; } = string.Empty;
    public string ValueEn { get; set; } = string.Empty;
    public string ValueAr { get; set; } = string.Empty;
    public string Category { get; set; } = "General";
    public string Description { get; set; } = string.Empty;
    public string UpdatedBy { get; set; } = "SystemSeed";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Legal Corporate Entity (Commercial Registration) in SQL Server.
/// </summary>
public class Company
{
    public int Id { get; set; }
    public string CompanyCode { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string CompanyNameAr { get; set; } = string.Empty;
    public string CrNumber { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Operational Branch belonging to a Company in SQL Server (Client CR 2.5, 5.1).
/// Never hardcoded on frontend; loaded strictly from DB per user allocation.
/// </summary>
public class Branch
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public string BranchCode { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public string BranchNameAr { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public bool IsHeadOffice { get; set; } = false;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Organizational Business Unit in SQL Server for live module statistics (Client CR 1.4, 4.1).
/// </summary>
public class BusinessUnit
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public string UnitCode { get; set; } = string.Empty;
    public string UnitName { get; set; } = string.Empty;
    public string UnitNameAr { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// Application User / Staff account in SQL Server (Client CR 3.1, 5.1, 5.2, 5.4).
/// </summary>
public class AppUser
{
    public int Id { get; set; }
    public string StaffId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? MobileNumber { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string DisplayNameAr { get; set; } = string.Empty;
    public string Role { get; set; } = "Employee"; // SuperAdmin | HRManager | PayrollManager | Employee
    public string RoleTitle { get; set; } = "Employee";
    public string PasswordHash { get; set; } = string.Empty;
    public bool CanCustomizeTheme { get; set; } = false; // Client CR 5.2: Permission-gated colour customization
    public bool HasServicePortalAccess { get; set; } = true; // Configurable individual Service Portal permission
    public string? PreferredColorHex { get; set; }
    public int? PreferredBranchId { get; set; }
    public string? LastVisitedMenuId { get; set; } // Client CR 5.4: Re-open last visited page on next sign-in
    public bool IsActive { get; set; } = true;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Maps which Branches each AppUser is permitted to access after sign-in (Client CR 5.1).
/// </summary>
public class UserBranchAllocation
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int BranchId { get; set; }
    public bool IsDefault { get; set; } = false;
}

/// <summary>
/// Server-side One-Time Code challenge stored in SQL Server (Client CR 3.1, 3.2).
/// </summary>
public class UserOtpChallenge
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string ChallengeToken { get; set; } = string.Empty;
    public string OtpCode { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public bool IsUsed { get; set; } = false;
    public int AttemptCount { get; set; } = 0;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
