namespace HRMS.Domain.Entities;

// ============================================================================
// GROUP A: 100% SQL SERVER DYNAMIC NAVIGATION MENUS & USER REORDERING
// ============================================================================

public class NavigationMenu
{
    public int Id { get; set; }
    public string MenuKey { get; set; } = string.Empty;
    public string? ParentMenuKey { get; set; }
    public string LabelEn { get; set; } = string.Empty;
    public string LabelAr { get; set; } = string.Empty;
    public string IconName { get; set; } = "FolderKanban";
    public string TargetModule { get; set; } = "custom-page";
    public string? CustomPageSubtitle { get; set; }
    public int SortOrder { get; set; } = 100;
    public string AllowedRolesCsv { get; set; } = "*";
    public bool IsSystemCore { get; set; } = false;
    public bool IsActive { get; set; } = true;
    public string CreatedBy { get; set; } = "SystemSeed";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class UserMenuLayout
{
    public int Id { get; set; }
    public string StaffId { get; set; } = string.Empty;
    public string MenuOrderJson { get; set; } = "[]";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

// ============================================================================
// GROUP B: ADMIN CUSTOMIZABLE DASHBOARD KPIs & GRAPHS + USER DRAG-AND-DROP
// ============================================================================

public class DashboardWidgetDef
{
    public int Id { get; set; }
    public string WidgetKey { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public string TitleAr { get; set; } = string.Empty;
    public string SubtitleEn { get; set; } = string.Empty;
    public string SubtitleAr { get; set; } = string.Empty;
    public string WidgetKind { get; set; } = "kpi"; // kpi | chart
    public string ChartType { get; set; } = "bar";  // bar | line | pie | progress | table
    public string DataSourceKey { get; set; } = "KPI_ACTIVE_HEADCOUNT";
    public string? CustomDataJson { get; set; }
    public string UnitSuffix { get; set; } = string.Empty;
    public int GridSpan { get; set; } = 4;          // 3, 4, 6, 8, or 12 columns (12-col Bento grid)
    public int DefaultOrder { get; set; } = 10;
    public string ThemeAccent { get; set; } = "surface"; // surface | brand-hero | emerald | amber | sky
    public string IconName { get; set; } = "BarChart3";
    public bool IsActive { get; set; } = true;
    public string UpdatedBy { get; set; } = "SystemSeed";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class UserDashboardLayout
{
    public int Id { get; set; }
    public string StaffId { get; set; } = string.Empty;
    public string LayoutJson { get; set; } = "[]";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

// ============================================================================
// GROUP C: MILESTONE 1 (D-HRMS-M1) — ORG, RBAC, EMPLOYEE MASTER & LOADED RATES
// ============================================================================

public class FunctionClassDef
{
    public int Id { get; set; }
    public string ClassCode { get; set; } = string.Empty; // e.g. FrontLine | BackOffice | Manufacturing
    public string ClassName { get; set; } = string.Empty;
    public string ClassNameAr { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class Department
{
    public int Id { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string DepartmentNameAr { get; set; } = string.Empty;
    public int BusinessUnitId { get; set; }
    public string FunctionClass { get; set; } = "FrontLine"; // FrontLine | BackOffice | Manufacturing (Req 3.6.01)
    public bool IsActive { get; set; } = true;
}

public class RbacRolePermission
{
    public int Id { get; set; }
    public string RoleName { get; set; } = string.Empty; // SuperAdmin | HRManager | PayrollManager | LineManager | Employee
    public string ModuleKey { get; set; } = string.Empty;
    public bool CanView { get; set; } = true;
    public bool CanCreate { get; set; } = false;
    public bool CanEdit { get; set; } = false;
    public bool CanDelete { get; set; } = false;
    public bool CanApprove { get; set; } = false;
    public bool CanViewConfidentialSalary { get; set; } = false; // Req 3.8.01 Field-level salary confidentiality
    public bool CanAccessRestrictedDocs { get; set; } = false;   // Req 3.8.07 Confidential contracts & medical docs
}

public class EmployeeMaster
{
    public int Id { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullNameAr { get; set; } = string.Empty;
    public string Gender { get; set; } = "Male";
    public DateTime DateOfBirth { get; set; } = new(1992, 1, 1);
    public string Nationality { get; set; } = "Bahraini";
    public bool IsGccNational { get; set; } = true;
    public string Jurisdiction { get; set; } = "Bahrain"; // Bahrain (SIO + Art 116) | Kuwait (PIFSS + Art 51)
    public string CprOrCivilId { get; set; } = string.Empty;
    public string PassportNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string MobileNumber { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;

    // 4 Legal Entities (CRs) + 5 Business Units + Branch + Department + Function Class
    public int CompanyId { get; set; }
    public int BranchId { get; set; }
    public int BusinessUnitId { get; set; }
    public int DepartmentId { get; set; }
    public string FunctionClass { get; set; } = "FrontLine"; // FrontLine | BackOffice | Manufacturing
    public string JobTitle { get; set; } = string.Empty;
    public string JobTitleAr { get; set; } = string.Empty;
    public string Grade { get; set; } = "G4";
    public int? ManagerEmployeeId { get; set; }
    public string PromptCostCentreCode { get; set; } = "CC-UG-100"; // Req 3.7.14 Master system field

    // Employment Contract & Probation (Req 3.1.09, 3.5.03)
    public string EmploymentType { get; set; } = "Permanent"; // Permanent | FixedTerm | PartTime
    public DateTime JoiningDate { get; set; } = DateTime.UtcNow.Date;
    public DateTime ContractStartDate { get; set; } = DateTime.UtcNow.Date;
    public DateTime? ContractEndDate { get; set; }
    public DateTime? ProbationEndDate { get; set; }
    public string EmploymentStatus { get; set; } = "Active"; // Active | Probation | OnLeave | NoticePeriod | Exited

    // Emergency Contact, Qualifications, Experience & Medical Insurance (Req 3.1.08, 3.1.12)
    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactRelation { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string HighestQualification { get; set; } = string.Empty;
    public string PreviousExperienceSummary { get; set; } = string.Empty;
    public decimal PreviousExperienceYears { get; set; } = 0m;
    public string MedicalInsuranceProvider { get; set; } = string.Empty;
    public string MedicalPolicyNumber { get; set; } = string.Empty;
    public string MedicalCoverCategory { get; set; } = "VIP Family";
    public DateTime? MedicalExpiryDate { get; set; }

    // Bank & WPS Details (Req 3.1.08, 3.3.13)
    public string BankName { get; set; } = string.Empty;
    public string BankSwiftOrBic { get; set; } = string.Empty;
    public string IbanNumber { get; set; } = string.Empty;

    // Compensation & Loaded Hourly Labour Rate Schema (SLA Milestone 1 D-HRMS-M1)
    public decimal BasicSalaryBhd { get; set; } = 0m;
    public decimal HousingAllowanceBhd { get; set; } = 0m;
    public decimal TransportAllowanceBhd { get; set; } = 0m;
    public decimal OtherAllowanceBhd { get; set; } = 0m;
    public int AnnualLeaveEntitlementDays { get; set; } = 30;
    public decimal AnnualAirTicketAllowanceBhd { get; set; } = 0m;
    public int TicketFrequencyYears { get; set; } = 1; // 0 = Not Provided, 1 = Every 1 Year, 2 = Every 2 Years, 3 = Every 3 Years
    public string TicketClass { get; set; } = "Economy"; // Economy | Premium Economy | Business | First Class | Not Applicable
    public string TicketDestinationSector { get; set; } = string.Empty; // e.g. BAH-COK, BAH-LHR, BAH-MNL
    public decimal StandardMonthlyHours { get; set; } = 192m;

    // Statutory Social Insurance (GOSI / SIO / PIFSS) & LMRA Work Permit Details
    public string GosiSioNumber { get; set; } = string.Empty;
    public bool GosiSioApplicable { get; set; } = true;
    public string LmraPermitNumber { get; set; } = string.Empty;
    public DateTime? LmraPermitExpiryDate { get; set; }
    public decimal LmraMonthlyFeeBhd { get; set; } = 0m; // e.g. 10.000 BHD/month Bahrain Expat LMRA fee

    // Policy Acknowledgement (Req 3.1.13) & Service Portal Access Permission
    public bool PolicyAcknowledged { get; set; } = false;
    public DateTime? PolicyAcknowledgedAtUtc { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public string UpdatedBy { get; set; } = "SystemSeed";
}

public class EmployeeDocument
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string DocumentType { get; set; } = "CPR_CivilID"; // CPR_CivilID | Passport | Visa_Residence | LMRA_WorkPermit | GOSI_SIO | EmploymentContract | MedicalCertificate | Other
    public string? CustomDocumentTitle { get; set; }          // Custom Title when DocumentType == "Other" (e.g. Driving Licence, Degree Attestation)
    public bool IsAvailable { get; set; } = true;             // Avl (Available on file)
    public string DocumentNumber { get; set; } = string.Empty;
    public string HolderType { get; set; } = "Employee";      // Employee | Dependant
    public string? DependantName { get; set; }
    public DateTime IssueDate { get; set; } = DateTime.UtcNow.Date;
    public DateTime ExpiryDate { get; set; } = DateTime.UtcNow.Date.AddYears(1);
    public int AlertLeadDays { get; set; } = 60;
    public int VersionNumber { get; set; } = 1;               // Req 3.1.06 Document versioning
    public int? PreviousVersionId { get; set; }
    public bool IsCurrentVersion { get; set; } = true;
    public string RenewalStatus { get; set; } = "Valid";      // Valid | AlertTriggered | RenewalSubmitted | EscalatedToHR | Completed
    public decimal RenewalCostBhd { get; set; } = 0m;
    public bool IsConfidential { get; set; } = false;         // Req 3.8.07
    public string FileName { get; set; } = string.Empty;
    public string? FileContentType { get; set; }
    public long FileSizeBytes { get; set; } = 0;
    public string? FileDataBase64 { get; set; }               // Attached PDF/Image Data URL for view/download
    public DateTime UploadedAtUtc { get; set; } = DateTime.UtcNow;
    public string UploadedBy { get; set; } = "HR";
}

public class EmployeeProfileChangeRequest
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string FieldName { get; set; } = string.Empty;     // Address | MobileNumber | EmergencyContactPhone | IbanNumber
    public string OldValue { get; set; } = string.Empty;
    public string RequestedNewValue { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";           // Pending | Approved | Rejected
    public string RequestedBy { get; set; } = string.Empty;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
    public string? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class EmployeeHistoryEvent
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EventType { get; set; } = "Joining";        // Joining | ProbationConfirmed | Increment | Promotion | BU_Transfer | DocumentRenewal | ProfileUpdate
    public string EventTitle { get; set; } = string.Empty;
    public string EventDescription { get; set; } = string.Empty;
    public DateTime EventDate { get; set; } = DateTime.UtcNow.Date;
    public string RecordedBy { get; set; } = "HR";
}

// ============================================================================
// GROUP D: EMPLOYEE MASTER CONFIGURATION TABLES (Nationality, Job Title, Grade, Allowances + Leave Policy)
// ============================================================================

public class MasterNationality
{
    public int Id { get; set; }
    public string NationalityCode { get; set; } = string.Empty;
    public string NationalityName { get; set; } = string.Empty;
    public string NationalityNameAr { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public bool IsGccNational { get; set; } = false;
    public string DefaultJurisdiction { get; set; } = "Bahrain";
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterJobTitle
{
    public int Id { get; set; }
    public string JobCode { get; set; } = string.Empty;
    public string JobTitleEn { get; set; } = string.Empty;
    public string JobTitleAr { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = "FrontLine";
    public string DefaultGradeCode { get; set; } = "G4";
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterGrade
{
    public int Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string GradeNameAr { get; set; } = string.Empty;
    public decimal MinBasicBhd { get; set; } = 0m;
    public decimal MaxBasicBhd { get; set; } = 0m;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterAllowance
{
    public int Id { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string AllowanceNameAr { get; set; } = string.Empty;
    public string Category { get; set; } = "Other"; // Housing | Transport | Other
    public decimal DefaultAmountBhd { get; set; } = 0m;
    public bool ApplicableDuringLeave { get; set; } = true;
    public string LeavePolicyNote { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class EmployeeAllowanceItem
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public int MasterAllowanceId { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string Category { get; set; } = "Other";
    public decimal AmountBhd { get; set; } = 0m;
    public bool ApplicableDuringLeave { get; set; } = true;
}

public class MasterGradeAllowance
{
    public int Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public int MasterAllowanceId { get; set; }
    public decimal AmountBhd { get; set; } = 0m;
    public bool IsActive { get; set; } = true;
}
