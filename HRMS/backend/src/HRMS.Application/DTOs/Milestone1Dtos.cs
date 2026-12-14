namespace HRMS.Application.DTOs;

// ============================================================================
// 1. DYNAMIC NAVIGATION MENUS DTOs
// ============================================================================

public class NavigationMenuItemDto
{
    public int Id { get; set; }
    public string MenuKey { get; set; } = string.Empty;
    public string? ParentMenuKey { get; set; }
    public string LabelEn { get; set; } = string.Empty;
    public string LabelAr { get; set; } = string.Empty;
    public string IconName { get; set; } = "FolderKanban";
    public string TargetModule { get; set; } = "custom-page";
    public string? CustomPageSubtitle { get; set; }
    public int SortOrder { get; set; }
    public string AllowedRolesCsv { get; set; } = "*";
    public bool IsSystemCore { get; set; }
    public bool IsActive { get; set; }
    public List<NavigationMenuItemDto> Children { get; set; } = new();
}

public class SaveNavigationMenuRequestDto
{
    public int? Id { get; set; }
    public string MenuKey { get; set; } = string.Empty;
    public string? ParentMenuKey { get; set; }
    public string LabelEn { get; set; } = string.Empty;
    public string LabelAr { get; set; } = string.Empty;
    public string IconName { get; set; } = "FolderKanban";
    public string TargetModule { get; set; } = "custom-page";
    public string? CustomPageSubtitle { get; set; }
    public int SortOrder { get; set; } = 100;
    public string AllowedRolesCsv { get; set; } = "*";
    public bool IsActive { get; set; } = true;
}

public class ReorderNavigationMenusRequestDto
{
    public List<MenuReorderSlotDto> Items { get; set; } = new();
    public bool ApplyGlobally { get; set; } = false;
}

public class MenuReorderSlotDto
{
    public string MenuKey { get; set; } = string.Empty;
    public string? ParentMenuKey { get; set; }
    public int SortOrder { get; set; }
}

// ============================================================================
// 2. ADMIN CUSTOMIZABLE DASHBOARD KPIs & GRAPHS + USER DRAG-AND-DROP DTOs
// ============================================================================

public class ChartSeriesPointDto
{
    public string Label { get; set; } = string.Empty;
    public decimal Value { get; set; }
    public string? Color { get; set; }
    public string? ExtraNote { get; set; }
}

public class DashboardBlockResolvedDto
{
    public int Id { get; set; }
    public string WidgetKey { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public string TitleAr { get; set; } = string.Empty;
    public string SubtitleEn { get; set; } = string.Empty;
    public string SubtitleAr { get; set; } = string.Empty;
    public string WidgetKind { get; set; } = "kpi"; // kpi | chart
    public string ChartType { get; set; } = "bar";  // bar | line | pie | progress | table
    public string DataSourceKey { get; set; } = string.Empty;
    public string? CustomDataJson { get; set; }
    public string UnitSuffix { get; set; } = string.Empty;
    public int GridSpan { get; set; } = 4;          // 3, 4, 6, 8, 12
    public int SortOrder { get; set; } = 10;
    public string ThemeAccent { get; set; } = "surface";
    public string IconName { get; set; } = "BarChart3";
    public bool IsActive { get; set; } = true;

    // Live Resolved Metric / Series Payload from SQL Server
    public string KpiFormattedValue { get; set; } = "0";
    public decimal KpiNumericValue { get; set; }
    public string KpiTrendText { get; set; } = string.Empty;
    public List<ChartSeriesPointDto> Series { get; set; } = new();
}

public class SaveDashboardWidgetRequestDto
{
    public int? Id { get; set; }
    public string? WidgetKey { get; set; }
    public string TitleEn { get; set; } = string.Empty;
    public string TitleAr { get; set; } = string.Empty;
    public string SubtitleEn { get; set; } = string.Empty;
    public string SubtitleAr { get; set; } = string.Empty;
    public string WidgetKind { get; set; } = "kpi";
    public string ChartType { get; set; } = "bar";
    public string DataSourceKey { get; set; } = "KPI_ACTIVE_HEADCOUNT";
    public string? CustomDataJson { get; set; }
    public string UnitSuffix { get; set; } = string.Empty;
    public int GridSpan { get; set; } = 4;
    public int DefaultOrder { get; set; } = 10;
    public string ThemeAccent { get; set; } = "surface";
    public string IconName { get; set; } = "BarChart3";
    public bool IsActive { get; set; } = true;
}

public class UserDashboardBlockSlotDto
{
    public int WidgetId { get; set; }
    public int SortOrder { get; set; }
    public int GridSpan { get; set; }
}

public class SaveUserDashboardLayoutRequestDto
{
    public List<UserDashboardBlockSlotDto> Slots { get; set; } = new();
}

// ============================================================================
// 3. MILESTONE 1 (D-HRMS-M1) — ORG, RBAC, EMPLOYEE MASTER & LOADED RATE DTOs
// ============================================================================

public class BusinessUnitItemDto
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string UnitCode { get; set; } = string.Empty;
    public string UnitName { get; set; } = string.Empty;
    public string UnitNameAr { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public int Headcount { get; set; }
}

public class SaveBusinessUnitRequestDto
{
    public int? Id { get; set; }
    public int CompanyId { get; set; }
    public string UnitCode { get; set; } = string.Empty;
    public string UnitName { get; set; } = string.Empty;
    public string UnitNameAr { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class FunctionClassItemDto
{
    public int Id { get; set; }
    public string ClassCode { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string ClassNameAr { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
    public int Headcount { get; set; }
}

public class SaveFunctionClassRequestDto
{
    public int? Id { get; set; }
    public string ClassCode { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string ClassNameAr { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class DepartmentItemDto
{
    public int Id { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string DepartmentNameAr { get; set; } = string.Empty;
    public int BusinessUnitId { get; set; }
    public string BusinessUnitName { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = "FrontLine";
    public bool IsActive { get; set; }
    public int Headcount { get; set; }
}

public class SaveDepartmentRequestDto
{
    public int? Id { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string DepartmentNameAr { get; set; } = string.Empty;
    public int BusinessUnitId { get; set; }
    public string FunctionClass { get; set; } = "FrontLine";
    public bool IsActive { get; set; } = true;
}

public class RbacPermissionDto
{
    public int Id { get; set; }
    public string RoleName { get; set; } = string.Empty;
    public string ModuleKey { get; set; } = string.Empty;
    public bool CanView { get; set; }
    public bool CanCreate { get; set; }
    public bool CanEdit { get; set; }
    public bool CanDelete { get; set; }
    public bool CanApprove { get; set; }
    public bool CanViewConfidentialSalary { get; set; }
    public bool CanAccessRestrictedDocs { get; set; }
}

public class EmployeeMasterDto
{
    public int Id { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}".Trim();
    public string FullNameAr { get; set; } = string.Empty;
    public string Gender { get; set; } = "Male";
    public string DateOfBirth { get; set; } = string.Empty;
    public string Nationality { get; set; } = string.Empty;
    public bool IsGccNational { get; set; }
    public string Jurisdiction { get; set; } = "Bahrain";
    public string CprOrCivilId { get; set; } = string.Empty;
    public string PassportNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string MobileNumber { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;

    public int CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string CrNumber { get; set; } = string.Empty;
    public int BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public int BusinessUnitId { get; set; }
    public string BusinessUnitCode { get; set; } = string.Empty;
    public string BusinessUnitName { get; set; } = string.Empty;
    public int DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = "FrontLine";
    public string JobTitle { get; set; } = string.Empty;
    public string JobTitleAr { get; set; } = string.Empty;
    public string Grade { get; set; } = string.Empty;
    public int? ManagerEmployeeId { get; set; }
    public string? ManagerName { get; set; }
    public string PromptCostCentreCode { get; set; } = string.Empty;

    public string EmploymentType { get; set; } = "Permanent";
    public string JoiningDate { get; set; } = string.Empty;
    public string ContractStartDate { get; set; } = string.Empty;
    public string? ContractEndDate { get; set; }
    public string? ProbationEndDate { get; set; }
    public string EmploymentStatus { get; set; } = "Active";

    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactRelation { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string HighestQualification { get; set; } = string.Empty;
    public string PreviousExperienceSummary { get; set; } = string.Empty;
    public decimal PreviousExperienceYears { get; set; }
    public string MedicalInsuranceProvider { get; set; } = string.Empty;
    public string MedicalPolicyNumber { get; set; } = string.Empty;
    public string MedicalCoverCategory { get; set; } = string.Empty;
    public string? MedicalExpiryDate { get; set; }

    public string BankName { get; set; } = string.Empty;
    public string BankSwiftOrBic { get; set; } = string.Empty;
    public string IbanNumber { get; set; } = string.Empty;

    // Field-level RBAC confidential compensation (Null/masked when CanViewConfidentialSalary == false per Req 3.8.01!)
    public bool SalaryConfidentialMasked { get; set; }
    public decimal? BasicSalaryBhd { get; set; }
    public decimal? HousingAllowanceBhd { get; set; }
    public decimal? TransportAllowanceBhd { get; set; }
    public decimal? OtherAllowanceBhd { get; set; }
    public decimal? GrossMonthlySalaryBhd { get; set; }
    public decimal? LoadedHourlyRateBhd { get; set; }
    public int AnnualLeaveEntitlementDays { get; set; } = 30;
    public decimal? AnnualAirTicketAllowanceBhd { get; set; }
    public int TicketFrequencyYears { get; set; } = 1;
    public string TicketClass { get; set; } = "Economy";
    public string TicketDestinationSector { get; set; } = string.Empty;
    public string GosiSioNumber { get; set; } = string.Empty;
    public bool GosiSioApplicable { get; set; } = true;
    public string LmraPermitNumber { get; set; } = string.Empty;
    public string? LmraPermitExpiryDate { get; set; }
    public decimal LmraMonthlyFeeBhd { get; set; }
    public decimal StandardMonthlyHours { get; set; } = 192m;

    public bool PolicyAcknowledged { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;
    public List<string> MissingRequiredDocuments { get; set; } = new(); // Req 3.1.07
    public List<EmployeeAllowanceItemDto> Allowances { get; set; } = new();
}

public class EmployeeInlineDocumentInputDto
{
    public int? Id { get; set; }
    public string DocumentType { get; set; } = "CPR_CivilID";
    public string? CustomDocumentTitle { get; set; }
    public bool IsAvailable { get; set; } = true;
    public string DocumentNumber { get; set; } = string.Empty;
    public string? IssueDate { get; set; }
    public string? ExpiryDate { get; set; }
    public string? FileName { get; set; }
    public string? FileContentType { get; set; }
    public long FileSizeBytes { get; set; }
    public string? FileDataBase64 { get; set; }
}

public class SaveEmployeeMasterRequestDto
{
    public int? Id { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullNameAr { get; set; } = string.Empty;
    public string Gender { get; set; } = "Male";
    public string? DateOfBirth { get; set; }
    public string Nationality { get; set; } = "Bahraini";
    public bool IsGccNational { get; set; } = true;
    public string Jurisdiction { get; set; } = "Bahrain";
    public string CprOrCivilId { get; set; } = string.Empty;
    public string PassportNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string MobileNumber { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;

    public int CompanyId { get; set; }
    public int BranchId { get; set; }
    public int BusinessUnitId { get; set; }
    public int DepartmentId { get; set; }
    public string FunctionClass { get; set; } = "FrontLine";
    public string JobTitle { get; set; } = string.Empty;
    public string JobTitleAr { get; set; } = string.Empty;
    public string Grade { get; set; } = "G4";
    public int? ManagerEmployeeId { get; set; }
    public string PromptCostCentreCode { get; set; } = "CC-UG-100";

    public string EmploymentType { get; set; } = "Permanent";
    public string? JoiningDate { get; set; }
    public string? ContractStartDate { get; set; }
    public string? ContractEndDate { get; set; }
    public string? ProbationEndDate { get; set; }
    public string EmploymentStatus { get; set; } = "Active";

    public string EmergencyContactName { get; set; } = string.Empty;
    public string EmergencyContactRelation { get; set; } = string.Empty;
    public string EmergencyContactPhone { get; set; } = string.Empty;
    public string HighestQualification { get; set; } = string.Empty;
    public string PreviousExperienceSummary { get; set; } = string.Empty;
    public decimal PreviousExperienceYears { get; set; }
    public string MedicalInsuranceProvider { get; set; } = string.Empty;
    public string MedicalPolicyNumber { get; set; } = string.Empty;
    public string MedicalCoverCategory { get; set; } = "VIP Family";
    public string? MedicalExpiryDate { get; set; }

    public string BankName { get; set; } = string.Empty;
    public string BankSwiftOrBic { get; set; } = string.Empty;
    public string IbanNumber { get; set; } = string.Empty;

    public decimal BasicSalaryBhd { get; set; }
    public decimal HousingAllowanceBhd { get; set; }
    public decimal TransportAllowanceBhd { get; set; }
    public decimal OtherAllowanceBhd { get; set; }
    public int AnnualLeaveEntitlementDays { get; set; } = 30;
    public decimal AnnualAirTicketAllowanceBhd { get; set; }
    public int TicketFrequencyYears { get; set; } = 1;
    public string TicketClass { get; set; } = "Economy";
    public string TicketDestinationSector { get; set; } = string.Empty;
    public string GosiSioNumber { get; set; } = string.Empty;
    public bool GosiSioApplicable { get; set; } = true;
    public string LmraPermitNumber { get; set; } = string.Empty;
    public string? LmraPermitExpiryDate { get; set; }
    public decimal LmraMonthlyFeeBhd { get; set; }
    public decimal StandardMonthlyHours { get; set; } = 192m;
    public bool PolicyAcknowledged { get; set; }
    public bool HasServicePortalAccess { get; set; } = true;
    public List<EmployeeInlineDocumentInputDto>? InlineDocuments { get; set; }
    public List<SaveEmployeeAllowanceInputDto>? Allowances { get; set; }
}

// SLA Milestone 1 Deliverable: Loaded Hourly Labour Rate Publication Endpoint (for CRM & Project Tracker)
public class LoadedLabourRateDto
{
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string Jurisdiction { get; set; } = "Bahrain";
    public bool IsGccNational { get; set; }
    public string CrNumber { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string BusinessUnitCode { get; set; } = string.Empty;
    public string BusinessUnitName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = string.Empty;
    public string JobTitle { get; set; } = string.Empty;
    public string PromptCostCentreCode { get; set; } = string.Empty;
    public decimal TenureYears { get; set; }

    public decimal BasicSalaryBhd { get; set; }
    public decimal AllowancesBhd { get; set; }
    public decimal MonthlyGrossCashBhd { get; set; }
    public decimal MonthlyEosbIndemnityBhd { get; set; }
    public decimal MonthlyLeaveAccrualBhd { get; set; }
    public decimal MonthlyAirTicketAccrualBhd { get; set; }
    public int TicketFrequencyYears { get; set; } = 1;
    public string TicketClass { get; set; } = "Economy";
    public decimal MonthlyEmployerSioPifssBhd { get; set; }
    public decimal MonthlyLmraFeeBhd { get; set; }
    public string StatutorySchemeLabel { get; set; } = string.Empty;
    public decimal TotalMonthlyLoadedCostBhd { get; set; }
    public decimal StandardMonthlyHours { get; set; }
    public decimal BaseHourlyRateBhd { get; set; }
    public decimal LoadedHourlyRateBhd { get; set; }
}

// SLA Milestone 1 Deliverable: Bulk Employee Spreadsheet Validator & Import
public class BulkEmployeeImportRowDto
{
    public int RowNumber { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullNameAr { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string MobileNumber { get; set; } = string.Empty;
    public string Nationality { get; set; } = "Bahraini";
    public string Jurisdiction { get; set; } = "Bahrain";
    public string CprOrCivilId { get; set; } = string.Empty;
    public string PassportNumber { get; set; } = string.Empty;
    public string CompanyCode { get; set; } = string.Empty;
    public string BranchCode { get; set; } = string.Empty;
    public string BusinessUnitCode { get; set; } = string.Empty;
    public string DepartmentCode { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = "FrontLine";
    public string JobTitle { get; set; } = string.Empty;
    public string JoiningDate { get; set; } = string.Empty;
    public decimal BasicSalaryBhd { get; set; }
    public decimal HousingAllowanceBhd { get; set; }
    public decimal TransportAllowanceBhd { get; set; }
    public decimal OtherAllowanceBhd { get; set; }
    public string Grade { get; set; } = string.Empty;
    public string IbanNumber { get; set; } = string.Empty;
}

public class BulkImportValidationErrorDto
{
    public int RowNumber { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string FieldName { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
}

public class BulkEmployeeImportRequestDto
{
    public List<BulkEmployeeImportRowDto> Rows { get; set; } = new();
    public bool CommitValidRows { get; set; } = false;
}

public class BulkEmployeeImportResultDto
{
    public int TotalRows { get; set; }
    public int ValidRowsCount { get; set; }
    public int InvalidRowsCount { get; set; }
    public int ImportedRowsCount { get; set; }
    public string StatusMessage { get; set; } = string.Empty;
    public List<BulkImportValidationErrorDto> Errors { get; set; } = new();
}

// Documents, Profile Change Requests & Timeline DTOs
public class EmployeeDocumentItemDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty;
    public string? CustomDocumentTitle { get; set; }
    public bool IsAvailable { get; set; } = true;
    public string DocumentNumber { get; set; } = string.Empty;
    public string HolderType { get; set; } = "Employee";
    public string? DependantName { get; set; }
    public string IssueDate { get; set; } = string.Empty;
    public string ExpiryDate { get; set; } = string.Empty;
    public int DaysRemaining { get; set; }
    public int AlertLeadDays { get; set; }
    public string ExpirySeverity { get; set; } = "Valid"; // Expired | Critical | ExpiringSoon | Valid
    public int VersionNumber { get; set; }
    public bool IsCurrentVersion { get; set; }
    public string RenewalStatus { get; set; } = string.Empty;
    public decimal RenewalCostBhd { get; set; }
    public bool IsConfidential { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string? FileContentType { get; set; }
    public long FileSizeBytes { get; set; }
    public bool HasAttachment { get; set; }
    public string? FileDataBase64 { get; set; }
}

public class SaveEmployeeDocumentRequestDto
{
    public int EmployeeId { get; set; }
    public string DocumentType { get; set; } = "CPR_CivilID";
    public string? CustomDocumentTitle { get; set; }
    public bool IsAvailable { get; set; } = true;
    public string DocumentNumber { get; set; } = string.Empty;
    public string HolderType { get; set; } = "Employee";
    public string? DependantName { get; set; }
    public string IssueDate { get; set; } = string.Empty;
    public string ExpiryDate { get; set; } = string.Empty;
    public int AlertLeadDays { get; set; } = 60;
    public string RenewalStatus { get; set; } = "Valid";
    public decimal RenewalCostBhd { get; set; }
    public bool IsConfidential { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string? FileContentType { get; set; }
    public long FileSizeBytes { get; set; }
    public string? FileDataBase64 { get; set; }
}

public class ProfileChangeRequestItemDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string FieldName { get; set; } = string.Empty;
    public string OldValue { get; set; } = string.Empty;
    public string RequestedNewValue { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public string RequestedBy { get; set; } = string.Empty;
    public string RequestedAtUtc { get; set; } = string.Empty;
    public string? ReviewedBy { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class CreateProfileChangeRequestDto
{
    public int EmployeeId { get; set; }
    public string FieldName { get; set; } = string.Empty;
    public string RequestedNewValue { get; set; } = string.Empty;
}

public class ReviewProfileChangeRequestDto
{
    public bool Approve { get; set; }
    public string? Remarks { get; set; }
}

public class EmployeeTimelineEventDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string EventDescription { get; set; } = string.Empty;
    public string EventDate { get; set; } = string.Empty;
    public string RecordedBy { get; set; } = string.Empty;
}

// ============================================================================
// DASHBOARD DB STORED PROCEDURES (dash_sp*) & VIEWS (dash_view*) DTOs
// ============================================================================

public class DashboardDbObjectDto
{
    public string ObjectName { get; set; } = string.Empty;
    public string SchemaName { get; set; } = "dbo";
    public string ObjectType { get; set; } = "StoredProcedure"; // StoredProcedure | View
    public string SourceKey { get; set; } = string.Empty;       // DB_SP:dash_sp_... | DB_VIEW:dash_view_...
    public string DisplayLabel { get; set; } = string.Empty;
    public List<string> Parameters { get; set; } = new();
}

public class DashboardDbSourcePreviewDto
{
    public string SourceKey { get; set; } = string.Empty;
    public string KpiFormattedValue { get; set; } = "0";
    public decimal KpiNumericValue { get; set; }
    public string KpiTrendText { get; set; } = string.Empty;
    public List<ChartSeriesPointDto> Series { get; set; } = new();
    public int RowCount { get; set; }
}

// ============================================================================
// EMPLOYEE MASTER CONFIGURATIONS DTOs (Nationality, Job Title, Grade, Allowances)
// ============================================================================

public class MasterNationalityDto
{
    public int Id { get; set; }
    public string NationalityCode { get; set; } = string.Empty;
    public string NationalityName { get; set; } = string.Empty;
    public string NationalityNameAr { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public bool IsGccNational { get; set; }
    public string DefaultJurisdiction { get; set; } = "Bahrain";
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class SaveMasterNationalityRequestDto
{
    public int? Id { get; set; }
    public string NationalityCode { get; set; } = string.Empty;
    public string NationalityName { get; set; } = string.Empty;
    public string NationalityNameAr { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public bool IsGccNational { get; set; }
    public string DefaultJurisdiction { get; set; } = "Bahrain";
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterJobTitleDto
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

public class SaveMasterJobTitleRequestDto
{
    public int? Id { get; set; }
    public string JobCode { get; set; } = string.Empty;
    public string JobTitleEn { get; set; } = string.Empty;
    public string JobTitleAr { get; set; } = string.Empty;
    public string FunctionClass { get; set; } = "FrontLine";
    public string DefaultGradeCode { get; set; } = "G4";
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterGradeDto
{
    public int Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string GradeNameAr { get; set; } = string.Empty;
    public decimal MinBasicBhd { get; set; }
    public decimal MaxBasicBhd { get; set; }
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class SaveMasterGradeRequestDto
{
    public int? Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string GradeNameAr { get; set; } = string.Empty;
    public decimal MinBasicBhd { get; set; }
    public decimal MaxBasicBhd { get; set; }
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class MasterAllowanceDto
{
    public int Id { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string AllowanceNameAr { get; set; } = string.Empty;
    public string Category { get; set; } = "Other";
    public decimal DefaultAmountBhd { get; set; }
    public bool ApplicableDuringLeave { get; set; } = true;
    public string LeavePolicyNote { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class SaveMasterAllowanceRequestDto
{
    public int? Id { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string AllowanceNameAr { get; set; } = string.Empty;
    public string Category { get; set; } = "Other";
    public decimal DefaultAmountBhd { get; set; }
    public bool ApplicableDuringLeave { get; set; } = true;
    public string LeavePolicyNote { get; set; } = string.Empty;
    public int SortOrder { get; set; } = 10;
    public bool IsActive { get; set; } = true;
}

public class EmployeeAllowanceItemDto
{
    public int Id { get; set; }
    public int MasterAllowanceId { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string Category { get; set; } = "Other";
    public decimal AmountBhd { get; set; }
    public bool ApplicableDuringLeave { get; set; } = true;
}

public class SaveEmployeeAllowanceInputDto
{
    public int MasterAllowanceId { get; set; }
    public decimal AmountBhd { get; set; }
    public bool? ApplicableDuringLeave { get; set; }
}

public class MasterGradeAllowanceDto
{
    public int Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public int MasterAllowanceId { get; set; }
    public string AllowanceCode { get; set; } = string.Empty;
    public string AllowanceName { get; set; } = string.Empty;
    public string Category { get; set; } = "Other";
    public decimal AmountBhd { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SaveMasterGradeAllowanceRequestDto
{
    public int? Id { get; set; }
    public string GradeCode { get; set; } = string.Empty;
    public int MasterAllowanceId { get; set; }
    public decimal AmountBhd { get; set; }
    public bool IsActive { get; set; } = true;
}

public class EmployeeMasterConfigurationsBundleDto
{
    public List<MasterNationalityDto> Nationalities { get; set; } = new();
    public List<MasterJobTitleDto> JobTitles { get; set; } = new();
    public List<MasterGradeDto> Grades { get; set; } = new();
    public List<MasterAllowanceDto> Allowances { get; set; } = new();
    public List<MasterGradeAllowanceDto> GradeAllowances { get; set; } = new();
}
