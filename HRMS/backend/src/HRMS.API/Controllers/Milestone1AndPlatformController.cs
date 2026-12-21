using System.Security.Claims;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HRMS.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public class Milestone1AndPlatformController : ControllerBase
{
    private readonly IMilestone1Service _svc;

    public Milestone1AndPlatformController(IMilestone1Service svc)
    {
        _svc = svc;
    }

    private string CurrentUser =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.Identity?.Name
        ?? Request.Headers["X-User-Name"].FirstOrDefault()
        ?? "AuthenticatedUser";

    private string CurrentRole =>
        User.FindFirstValue(ClaimTypes.Role)
        ?? Request.Headers["X-User-Role"].FirstOrDefault()
        ?? "Employee";

    // ========================================================================
    // 1. DYNAMIC SQL SERVER NAVIGATION MENUS + DRAG-AND-DROP REORDER
    // ========================================================================

    [HttpGet("menus")]
    public async Task<ActionResult<List<NavigationMenuItemDto>>> GetMenus(
        [FromQuery] string? staffId,
        [FromQuery] string? role,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var effectiveRole = string.IsNullOrWhiteSpace(role) ? CurrentRole : role;
        var tree = await _svc.GetNavigationTreeAsync(staffId, effectiveRole, includeInactive, ct);
        return Ok(tree);
    }

    [HttpGet("menus/flat")]
    public async Task<ActionResult<List<NavigationMenuItemDto>>> GetFlatMenus(CancellationToken ct = default)
    {
        var flat = await _svc.GetFlatNavigationMenusAsync(ct);
        return Ok(flat);
    }

    [HttpPost("menus")]
    public async Task<ActionResult<List<NavigationMenuItemDto>>> SaveMenu(
        [FromBody] SaveNavigationMenuRequestDto request,
        CancellationToken ct = default)
    {
        try
        {
            var updated = await _svc.SaveNavigationMenuAsync(request, CurrentUser, ct);
            return Ok(updated);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("menus/{id:int}")]
    public async Task<ActionResult<List<NavigationMenuItemDto>>> DeleteMenu(int id, CancellationToken ct = default)
    {
        try
        {
            var updated = await _svc.DeleteNavigationMenuAsync(id, CurrentUser, ct);
            return Ok(updated);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("menus/reorder")]
    public async Task<ActionResult<List<NavigationMenuItemDto>>> ReorderMenus(
        [FromQuery] string? staffId,
        [FromBody] ReorderNavigationMenusRequestDto request,
        CancellationToken ct = default)
    {
        var effectiveStaff = string.IsNullOrWhiteSpace(staffId) ? CurrentUser : staffId;
        var tree = await _svc.ReorderNavigationMenusAsync(effectiveStaff, CurrentRole, request, ct);
        return Ok(tree);
    }

    [HttpDelete("menus/user-layout/{staffId}")]
    public async Task<IActionResult> ResetUserMenuLayout(string staffId, CancellationToken ct = default)
    {
        await _svc.ResetUserMenuLayoutAsync(staffId, ct);
        return Ok(new { reset = true });
    }

    // ========================================================================
    // 2. ADMIN CUSTOMIZABLE DASHBOARD KPIs & GRAPHS + USER DRAG-AND-DROP
    // ========================================================================

    [HttpGet("dashboard")]
    public async Task<ActionResult<List<DashboardBlockResolvedDto>>> GetDashboard(
        [FromQuery] string? staffId,
        [FromQuery] string? role,
        [FromQuery] int? companyId,
        [FromQuery] int? branchId,
        [FromQuery] int? businessUnitId,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var effectiveRole = string.IsNullOrWhiteSpace(role) ? CurrentRole : role;
        var blocks = await _svc.GetResolvedDashboardAsync(
            staffId,
            includeInactive,
            ct,
            companyId,
            branchId,
            businessUnitId,
            effectiveRole
        );
        return Ok(blocks);
    }

    [HttpPost("dashboard/widgets")]
    public async Task<ActionResult<List<DashboardBlockResolvedDto>>> SaveDashboardWidget(
        [FromBody] SaveDashboardWidgetRequestDto request,
        CancellationToken ct = default)
    {
        try
        {
            var blocks = await _svc.SaveDashboardWidgetAsync(request, CurrentUser, ct);
            return Ok(blocks);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("dashboard/widgets/{id:int}")]
    public async Task<ActionResult<List<DashboardBlockResolvedDto>>> DeleteDashboardWidget(int id, CancellationToken ct = default)
    {
        try
        {
            var blocks = await _svc.DeleteDashboardWidgetAsync(id, CurrentUser, ct);
            return Ok(blocks);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("dashboard/layout/{staffId}")]
    public async Task<ActionResult<List<DashboardBlockResolvedDto>>> SaveUserDashboardLayout(
        string staffId,
        [FromBody] SaveUserDashboardLayoutRequestDto request,
        CancellationToken ct = default)
    {
        var blocks = await _svc.SaveUserDashboardLayoutAsync(staffId, request, ct);
        return Ok(blocks);
    }

    [HttpDelete("dashboard/layout/{staffId}")]
    public async Task<ActionResult<List<DashboardBlockResolvedDto>>> ResetUserDashboardLayout(
        string staffId,
        CancellationToken ct = default)
    {
        var blocks = await _svc.ResetUserDashboardLayoutAsync(staffId, ct);
        return Ok(blocks);
    }

    [HttpGet("dashboard/db-objects")]
    public async Task<ActionResult<List<DashboardDbObjectDto>>> GetDashboardDbObjects(CancellationToken ct = default)
        => Ok(await _svc.GetDashboardDbObjectsAsync(ct));

    [HttpGet("dashboard/db-objects/preview")]
    public async Task<ActionResult<DashboardDbSourcePreviewDto>> PreviewDashboardDbObject(
        [FromQuery] string sourceKey,
        [FromQuery] int? companyId,
        [FromQuery] int? branchId,
        [FromQuery] int? businessUnitId,
        CancellationToken ct = default)
        => Ok(await _svc.PreviewDashboardDbObjectAsync(sourceKey, companyId, branchId, businessUnitId, ct));

    // ========================================================================
    // 3. MILESTONE 1 (D-HRMS-M1): BUSINESS UNITS, DEPARTMENTS & RBAC MATRIX
    // ========================================================================

    [HttpGet("milestone1/business-units")]
    public async Task<ActionResult<List<BusinessUnitItemDto>>> GetBusinessUnits(CancellationToken ct = default)
        => Ok(await _svc.GetBusinessUnitsAsync(ct));

    [HttpPost("milestone1/business-units")]
    public async Task<ActionResult<List<BusinessUnitItemDto>>> SaveBusinessUnit(
        [FromBody] SaveBusinessUnitRequestDto request,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveBusinessUnitAsync(request, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/business-units/{id:int}")]
    public async Task<ActionResult<List<BusinessUnitItemDto>>> DeleteBusinessUnit(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteBusinessUnitAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("milestone1/function-classes")]
    public async Task<ActionResult<List<FunctionClassItemDto>>> GetFunctionClasses(CancellationToken ct = default)
        => Ok(await _svc.GetFunctionClassesAsync(ct));

    [HttpPost("milestone1/function-classes")]
    public async Task<ActionResult<List<FunctionClassItemDto>>> SaveFunctionClass(
        [FromBody] SaveFunctionClassRequestDto request,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveFunctionClassAsync(request, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/function-classes/{id:int}")]
    public async Task<ActionResult<List<FunctionClassItemDto>>> DeleteFunctionClass(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteFunctionClassAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("milestone1/departments")]
    public async Task<ActionResult<List<DepartmentItemDto>>> GetDepartments(CancellationToken ct = default)
        => Ok(await _svc.GetDepartmentsAsync(ct));

    [HttpPost("milestone1/departments")]
    public async Task<ActionResult<List<DepartmentItemDto>>> SaveDepartment(
        [FromBody] SaveDepartmentRequestDto request,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveDepartmentAsync(request, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/departments/{id:int}")]
    public async Task<ActionResult<List<DepartmentItemDto>>> DeleteDepartment(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteDepartmentAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("milestone1/rbac")]
    public async Task<ActionResult<List<RbacPermissionDto>>> GetRbacMatrix(CancellationToken ct = default)
        => Ok(await _svc.GetRbacMatrixAsync(ct));

    [HttpPut("milestone1/rbac")]
    public async Task<ActionResult<List<RbacPermissionDto>>> SaveRbacMatrix(
        [FromBody] List<RbacPermissionDto> items,
        CancellationToken ct = default)
        => Ok(await _svc.SaveRbacMatrixAsync(items ?? new(), CurrentUser, ct));

    // ========================================================================
    // 4. MILESTONE 1 (D-HRMS-M1): EMPLOYEE MASTER, LOADED RATE API & BULK IMPORT
    // ========================================================================

    [HttpGet("milestone1/employees")]
    public async Task<ActionResult<List<EmployeeMasterDto>>> GetEmployees(
        [FromQuery] string? role,
        CancellationToken ct = default)
    {
        var isPriv = string.Equals(CurrentRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(CurrentRole, "HRManager", StringComparison.OrdinalIgnoreCase);
        var viewerRole = isPriv && !string.IsNullOrWhiteSpace(role) ? role : CurrentRole;
        return Ok(await _svc.GetEmployeesAsync(viewerRole, ct));
    }

    [HttpPost("milestone1/employees")]
    public async Task<ActionResult<EmployeeMasterDto>> SaveEmployeeMaster(
        [FromBody] SaveEmployeeMasterRequestDto request,
        CancellationToken ct = default)
    {
        try
        {
            var saved = await _svc.SaveEmployeeMasterAsync(request, CurrentUser, CurrentRole, ct);
            return Ok(saved);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("milestone1/employees/{id:int}")]
    public async Task<IActionResult> DeleteEmployeeMaster(int id, CancellationToken ct = default)
    {
        try
        {
            await _svc.DeleteEmployeeMasterAsync(id, CurrentUser, ct);
            return Ok(new { deleted = true });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("milestone1/employees/{id:int}/acknowledge-policy")]
    public async Task<IActionResult> AcknowledgePolicy(int id, CancellationToken ct = default)
    {
        await _svc.AcknowledgePolicyAsync(id, CurrentUser, ct);
        return Ok(new { acknowledged = true });
    }

    /// <summary>
    /// SLA Milestone 1 Deliverable (D-HRMS-M1):
    /// Loaded Hourly Labour Rate REST API consumable by PROMPT CRM &amp; Project Tracker.
    /// Computes Base + Statutory EOSB Indemnity + Leave Salary + Air Ticket + Bahrain SIO / Kuwait PIFSS.
    /// </summary>
    [HttpGet("milestone1/loaded-rates")]
    public async Task<ActionResult<List<LoadedLabourRateDto>>> GetLoadedRates(
        [FromQuery] int? businessUnitId,
        [FromQuery] string? jurisdiction,
        CancellationToken ct = default)
    {
        var rates = await _svc.GetLoadedLabourRatesAsync(businessUnitId, jurisdiction, ct);
        return Ok(rates);
    }

    [HttpGet("milestone1/loaded-rates/{employeeCode}")]
    public async Task<ActionResult<LoadedLabourRateDto>> GetLoadedRateByCode(
        string employeeCode,
        CancellationToken ct = default)
    {
        var rate = await _svc.GetLoadedLabourRateByCodeAsync(employeeCode, ct);
        if (rate is null) return NotFound(new { message = $"Employee '{employeeCode}' not found." });
        return Ok(rate);
    }

    /// <summary>
    /// SLA Milestone 1 Deliverable (D-HRMS-M1) &amp; Req 3.1.10:
    /// Bulk Employee Spreadsheet Validator &amp; Importer with row-by-row error report.
    /// </summary>
    [HttpPost("milestone1/employees/validate-import")]
    public async Task<ActionResult<BulkEmployeeImportResultDto>> ValidateOrImportSpreadsheet(
        [FromBody] BulkEmployeeImportRequestDto request,
        CancellationToken ct = default)
    {
        var result = await _svc.ValidateOrImportEmployeesAsync(request, CurrentUser, ct);
        return Ok(result);
    }

    // ========================================================================
    // 5. DOCUMENTS (VERSIONING & EXPIRY), ESS CHANGE REQUESTS & TIMELINE
    // ========================================================================

    [HttpGet("milestone1/documents")]
    public async Task<ActionResult<List<EmployeeDocumentItemDto>>> GetDocuments(
        [FromQuery] int? employeeId,
        [FromQuery] bool includeFileData = false,
        CancellationToken ct = default)
        => Ok(await _svc.GetDocumentsAsync(employeeId, CurrentRole, includeFileData, ct));

    [HttpGet("milestone1/documents/{id:int}/attachment")]
    public async Task<ActionResult<EmployeeDocumentItemDto>> GetDocumentAttachment(
        int id,
        CancellationToken ct = default)
    {
        var att = await _svc.GetDocumentAttachmentAsync(id, CurrentRole, ct);
        if (att is null) return NotFound(new { message = "Attachment not found or restricted." });
        return Ok(att);
    }

    [HttpPost("milestone1/documents")]
    public async Task<ActionResult<List<EmployeeDocumentItemDto>>> SaveDocument(
        [FromBody] SaveEmployeeDocumentRequestDto request,
        CancellationToken ct = default)
        => Ok(await _svc.SaveDocumentWithVersioningAsync(request, CurrentUser, CurrentRole, ct));

    [HttpDelete("milestone1/documents/{id:int}")]
    public async Task<ActionResult<List<EmployeeDocumentItemDto>>> DeleteDocument(
        int id,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteDocumentAsync(id, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("milestone1/change-requests")]
    public async Task<ActionResult<List<ProfileChangeRequestItemDto>>> GetChangeRequests(
        [FromQuery] int? employeeId,
        CancellationToken ct = default)
        => Ok(await _svc.GetProfileChangeRequestsAsync(employeeId, ct));

    [HttpPost("milestone1/change-requests")]
    public async Task<ActionResult<List<ProfileChangeRequestItemDto>>> CreateChangeRequest(
        [FromBody] CreateProfileChangeRequestDto request,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.CreateProfileChangeRequestAsync(request, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("milestone1/change-requests/{id:int}/review")]
    public async Task<ActionResult<List<ProfileChangeRequestItemDto>>> ReviewChangeRequest(
        int id,
        [FromBody] ReviewProfileChangeRequestDto request,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.ReviewProfileChangeRequestAsync(id, request, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("milestone1/employees/{employeeId:int}/timeline")]
    public async Task<ActionResult<List<EmployeeTimelineEventDto>>> GetTimeline(
        int employeeId,
        CancellationToken ct = default)
        => Ok(await _svc.GetEmployeeTimelineAsync(employeeId, ct));

    // ========================================================================
    // 6. EMPLOYEE MASTER CONFIGURATIONS (Nationality, Job Title, Grade, Allowances)
    // ========================================================================

    [HttpGet("milestone1/master-configs")]
    public async Task<ActionResult<EmployeeMasterConfigurationsBundleDto>> GetMasterConfigs(CancellationToken ct = default)
        => Ok(await _svc.GetEmployeeMasterConfigurationsAsync(ct));

    [HttpPost("milestone1/master-configs/nationalities")]
    public async Task<ActionResult<List<MasterNationalityDto>>> SaveMasterNationality(
        [FromBody] SaveMasterNationalityRequestDto req,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveMasterNationalityAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/master-configs/nationalities/{id:int}")]
    public async Task<ActionResult<List<MasterNationalityDto>>> DeleteMasterNationality(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteMasterNationalityAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("milestone1/master-configs/job-titles")]
    public async Task<ActionResult<List<MasterJobTitleDto>>> SaveMasterJobTitle(
        [FromBody] SaveMasterJobTitleRequestDto req,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveMasterJobTitleAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/master-configs/job-titles/{id:int}")]
    public async Task<ActionResult<List<MasterJobTitleDto>>> DeleteMasterJobTitle(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteMasterJobTitleAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("milestone1/master-configs/grades")]
    public async Task<ActionResult<List<MasterGradeDto>>> SaveMasterGrade(
        [FromBody] SaveMasterGradeRequestDto req,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveMasterGradeAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/master-configs/grades/{id:int}")]
    public async Task<ActionResult<List<MasterGradeDto>>> DeleteMasterGrade(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteMasterGradeAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("milestone1/master-configs/allowances")]
    public async Task<ActionResult<List<MasterAllowanceDto>>> SaveMasterAllowance(
        [FromBody] SaveMasterAllowanceRequestDto req,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveMasterAllowanceAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/master-configs/allowances/{id:int}")]
    public async Task<ActionResult<List<MasterAllowanceDto>>> DeleteMasterAllowance(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteMasterAllowanceAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("milestone1/master-configs/grade-allowances")]
    public async Task<ActionResult<List<MasterGradeAllowanceDto>>> SaveMasterGradeAllowance(
        [FromBody] SaveMasterGradeAllowanceRequestDto req,
        CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveMasterGradeAllowanceAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("milestone1/master-configs/grade-allowances/{id:int}")]
    public async Task<ActionResult<List<MasterGradeAllowanceDto>>> DeleteMasterGradeAllowance(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteMasterGradeAllowanceAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}
