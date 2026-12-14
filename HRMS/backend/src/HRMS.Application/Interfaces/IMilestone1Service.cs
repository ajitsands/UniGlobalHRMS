using HRMS.Application.DTOs;

namespace HRMS.Application.Interfaces;

public interface IMilestone1Service
{
    Task EnsureMilestone1SeededAsync(CancellationToken ct = default);

    // 1. Dynamic SQL Server Navigation Menus + Drag-and-Drop Reordering
    Task<List<NavigationMenuItemDto>> GetNavigationTreeAsync(string? staffId, string role, bool includeInactive = false, CancellationToken ct = default);
    Task<List<NavigationMenuItemDto>> GetFlatNavigationMenusAsync(CancellationToken ct = default);
    Task<List<NavigationMenuItemDto>> SaveNavigationMenuAsync(SaveNavigationMenuRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<NavigationMenuItemDto>> DeleteNavigationMenuAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<NavigationMenuItemDto>> ReorderNavigationMenusAsync(string staffId, string role, ReorderNavigationMenusRequestDto req, CancellationToken ct = default);
    Task ResetUserMenuLayoutAsync(string staffId, CancellationToken ct = default);

    // 2. Admin Customizable Dashboard KPIs & Graphs + User Drag-and-Drop Block Rearrangement
    Task<List<DashboardBlockResolvedDto>> GetResolvedDashboardAsync(
        string? staffId,
        bool includeInactive = false,
        CancellationToken ct = default,
        int? companyId = null,
        int? branchId = null,
        int? businessUnitId = null,
        string? viewerRole = null);
    Task<List<DashboardBlockResolvedDto>> SaveDashboardWidgetAsync(SaveDashboardWidgetRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<DashboardBlockResolvedDto>> DeleteDashboardWidgetAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<DashboardBlockResolvedDto>> SaveUserDashboardLayoutAsync(string staffId, SaveUserDashboardLayoutRequestDto req, CancellationToken ct = default);
    Task<List<DashboardBlockResolvedDto>> ResetUserDashboardLayoutAsync(string staffId, CancellationToken ct = default);
    Task<List<DashboardDbObjectDto>> GetDashboardDbObjectsAsync(CancellationToken ct = default);
    Task<DashboardDbSourcePreviewDto> PreviewDashboardDbObjectAsync(string sourceKey, int? companyId = null, int? branchId = null, int? businessUnitId = null, CancellationToken ct = default);

    // 3. Organization Hierarchy (Business Units / Profit Centres + Function Classes + Departments + Multi-Tenant RBAC Matrix)
    Task<List<BusinessUnitItemDto>> GetBusinessUnitsAsync(CancellationToken ct = default);
    Task<List<BusinessUnitItemDto>> SaveBusinessUnitAsync(SaveBusinessUnitRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<BusinessUnitItemDto>> DeleteBusinessUnitAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<FunctionClassItemDto>> GetFunctionClassesAsync(CancellationToken ct = default);
    Task<List<FunctionClassItemDto>> SaveFunctionClassAsync(SaveFunctionClassRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<FunctionClassItemDto>> DeleteFunctionClassAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<DepartmentItemDto>> GetDepartmentsAsync(CancellationToken ct = default);
    Task<List<DepartmentItemDto>> SaveDepartmentAsync(SaveDepartmentRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<DepartmentItemDto>> DeleteDepartmentAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<RbacPermissionDto>> GetRbacMatrixAsync(CancellationToken ct = default);
    Task<List<RbacPermissionDto>> SaveRbacMatrixAsync(List<RbacPermissionDto> items, string updatedBy, CancellationToken ct = default);

    // 4. Employee Master, Field-Level RBAC Salary Confidentiality, Bulk Validator & Loaded Hourly Rate API
    Task<List<EmployeeMasterDto>> GetEmployeesAsync(string viewerRole, CancellationToken ct = default);
    Task<EmployeeMasterDto> SaveEmployeeMasterAsync(SaveEmployeeMasterRequestDto req, string updatedBy, string viewerRole, CancellationToken ct = default);
    Task DeleteEmployeeMasterAsync(int id, string updatedBy, CancellationToken ct = default);
    Task AcknowledgePolicyAsync(int employeeId, string updatedBy, CancellationToken ct = default);

    Task<List<LoadedLabourRateDto>> GetLoadedLabourRatesAsync(int? businessUnitId = null, string? jurisdiction = null, CancellationToken ct = default);
    Task<LoadedLabourRateDto?> GetLoadedLabourRateByCodeAsync(string employeeCode, CancellationToken ct = default);

    Task<BulkEmployeeImportResultDto> ValidateOrImportEmployeesAsync(BulkEmployeeImportRequestDto req, string uploadedBy, CancellationToken ct = default);

    // 5. Document Expiry & Versioning, Self-Service Change Requests, Employee Timeline
    Task<List<EmployeeDocumentItemDto>> GetDocumentsAsync(int? employeeId, string viewerRole, bool includeFileData = false, CancellationToken ct = default);
    Task<EmployeeDocumentItemDto?> GetDocumentAttachmentAsync(int docId, string viewerRole, CancellationToken ct = default);
    Task<List<EmployeeDocumentItemDto>> SaveDocumentWithVersioningAsync(SaveEmployeeDocumentRequestDto req, string uploadedBy, string viewerRole, CancellationToken ct = default);
    Task<List<EmployeeDocumentItemDto>> DeleteDocumentAsync(int docId, string updatedBy, string viewerRole, CancellationToken ct = default);
    Task<List<ProfileChangeRequestItemDto>> GetProfileChangeRequestsAsync(int? employeeId, CancellationToken ct = default);
    Task<List<ProfileChangeRequestItemDto>> CreateProfileChangeRequestAsync(CreateProfileChangeRequestDto req, string requestedBy, CancellationToken ct = default);
    Task<List<ProfileChangeRequestItemDto>> ReviewProfileChangeRequestAsync(int requestId, ReviewProfileChangeRequestDto req, string reviewedBy, CancellationToken ct = default);
    Task<List<EmployeeTimelineEventDto>> GetEmployeeTimelineAsync(int employeeId, CancellationToken ct = default);

    // 6. Employee Master Configurations (Nationalities, Job Titles, Grades, Allowances + Leave Applicability)
    Task<EmployeeMasterConfigurationsBundleDto> GetEmployeeMasterConfigurationsAsync(CancellationToken ct = default);
    Task<List<MasterNationalityDto>> SaveMasterNationalityAsync(SaveMasterNationalityRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<MasterNationalityDto>> DeleteMasterNationalityAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<MasterJobTitleDto>> SaveMasterJobTitleAsync(SaveMasterJobTitleRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<MasterJobTitleDto>> DeleteMasterJobTitleAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<MasterGradeDto>> SaveMasterGradeAsync(SaveMasterGradeRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<MasterGradeDto>> DeleteMasterGradeAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<MasterAllowanceDto>> SaveMasterAllowanceAsync(SaveMasterAllowanceRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<MasterAllowanceDto>> DeleteMasterAllowanceAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<MasterGradeAllowanceDto>> SaveMasterGradeAllowanceAsync(SaveMasterGradeAllowanceRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<MasterGradeAllowanceDto>> DeleteMasterGradeAllowanceAsync(int id, string updatedBy, CancellationToken ct = default);
}
