using System.Security.Claims;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HRMS.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/milestone2")]
public class Milestone2Controller : ControllerBase
{
    private readonly IMilestone2Service _svc;

    public Milestone2Controller(IMilestone2Service svc)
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

    // ---------------- Shifts, Working Week Presets & Ramadan Engine (Req 3.4.05) ----------------

    [HttpGet("shifts")]
    public async Task<ActionResult<List<ShiftDefinitionDto>>> GetShifts(CancellationToken ct = default)
        => Ok(await _svc.GetShiftsAsync(ct));

    [HttpPost("shifts")]
    public async Task<ActionResult<List<ShiftDefinitionDto>>> SaveShift([FromBody] SaveShiftDefinitionRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveShiftAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("shift-assignments")]
    public async Task<ActionResult<List<EmployeeShiftAssignmentDto>>> GetShiftAssignments(CancellationToken ct = default)
        => Ok(await _svc.GetShiftAssignmentsAsync(ct));

    [HttpPost("shift-assignments")]
    public async Task<ActionResult<List<EmployeeShiftAssignmentDto>>> AssignShift([FromBody] AssignEmployeeShiftRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.AssignEmployeeShiftAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("shift-assignments/{id:int}")]
    public async Task<ActionResult<List<EmployeeShiftAssignmentDto>>> DeleteEmployeeShiftAssignment(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteEmployeeShiftAssignmentAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("department-shift-assignments")]
    public async Task<ActionResult<List<DepartmentShiftAssignmentDto>>> GetDepartmentShiftAssignments(CancellationToken ct = default)
        => Ok(await _svc.GetDepartmentShiftAssignmentsAsync(ct));

    [HttpPost("department-shift-assignments")]
    public async Task<ActionResult<List<DepartmentShiftAssignmentDto>>> AssignDepartmentShift([FromBody] AssignDepartmentShiftRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.AssignDepartmentShiftAsync(req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("department-shift-assignments/{id:int}")]
    public async Task<ActionResult<List<DepartmentShiftAssignmentDto>>> DeleteDepartmentShiftAssignment(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteDepartmentShiftAssignmentAsync(id, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("rosters")]
    public async Task<ActionResult<List<ShiftRosterPlanDto>>> GetShiftRosterPlans(CancellationToken ct = default)
        => Ok(await _svc.GetShiftRosterPlansAsync(ct));

    [HttpPost("rosters")]
    public async Task<ActionResult<List<ShiftRosterPlanDto>>> SaveShiftRosterPlan([FromBody] SaveShiftRosterPlanRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveShiftRosterPlanAsync(req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("rosters/{id:int}")]
    public async Task<ActionResult<List<ShiftRosterPlanDto>>> DeleteShiftRosterPlan(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteShiftRosterPlanAsync(id, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("rosters/{id:int}/schedule")]
    public async Task<ActionResult<List<RosterScheduleRowDto>>> GetRosterSchedulePreview(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.GetRosterSchedulePreviewAsync(id, ct)); }
        catch (InvalidOperationException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpGet("ramadan-periods")]
    public async Task<ActionResult<List<RamadanPeriodDto>>> GetRamadanPeriods(CancellationToken ct = default)
        => Ok(await _svc.GetRamadanPeriodsAsync(ct));

    [HttpPost("ramadan-periods")]
    public async Task<ActionResult<List<RamadanPeriodDto>>> SaveRamadanPeriod([FromBody] RamadanPeriodDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveRamadanPeriodAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    // ---------------- Biometric Devices, Push/Pull Connector, CSV Import & GPS (Req 3.4.01-03, 3.4.11) ----------------

    [HttpGet("devices")]
    public async Task<ActionResult<List<BiometricDeviceDto>>> GetDevices(CancellationToken ct = default)
        => Ok(await _svc.GetBiometricDevicesAsync(ct));

    [HttpPost("devices")]
    public async Task<ActionResult<List<BiometricDeviceDto>>> SaveDevice([FromBody] BiometricDeviceDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveBiometricDeviceAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("devices/{id:int}")]
    public async Task<ActionResult<List<BiometricDeviceDto>>> DeleteDevice(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.DeleteBiometricDeviceAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("devices/{id:int}/poll")]
    public async Task<ActionResult<BiometricDeviceDto>> PollDeviceNow(int id, CancellationToken ct = default)
    {
        try { return Ok(await _svc.PollDeviceNowAsync(id, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpGet("device-mappings")]
    public async Task<ActionResult<List<EmployeeDeviceMappingDto>>> GetDeviceMappings(CancellationToken ct = default)
        => Ok(await _svc.GetDeviceMappingsAsync(ct));

    [HttpPost("device-mappings")]
    public async Task<ActionResult<List<EmployeeDeviceMappingDto>>> SaveDeviceMapping([FromBody] SaveEmployeeDeviceMappingRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveDeviceMappingAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("punches")]
    public async Task<ActionResult<List<BiometricRawPunchDto>>> GetRecentPunches([FromQuery] int top = 100, CancellationToken ct = default)
        => Ok(await _svc.GetRecentRawPunchesAsync(top, ct));

    /// <summary>
    /// External hardware / middleware ADMS/JSON push endpoint (authenticated via X-Device-Key matched against BiometricDevices.ApiSecretKey).
    /// </summary>
    [AllowAnonymous]
    [HttpPost("devices/push")]
    public async Task<ActionResult<List<BiometricRawPunchDto>>> HardwareDevicePush(
        [FromBody] List<BiometricPunchIngestItemDto> punches,
        CancellationToken ct = default)
    {
        var key = Request.Headers["X-Device-Key"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(key) && !(User.Identity?.IsAuthenticated ?? false))
        {
            return Unauthorized(new { message = "Hardware push requires X-Device-Key header or Bearer JWT token." });
        }

        try
        {
            return Ok(await _svc.IngestPunchesAsync(punches ?? new(), "BiometricDevice", User.Identity?.IsAuthenticated == true ? null : key, ct));
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
    }

    [HttpPost("punches/simulate")]
    public async Task<ActionResult<List<BiometricRawPunchDto>>> SimulatePunches([FromBody] List<BiometricPunchIngestItemDto> punches, CancellationToken ct = default)
        => Ok(await _svc.IngestPunchesAsync(punches ?? new(), "BiometricDevice", null, ct));

    [HttpPut("punches/{id:int}")]
    public async Task<ActionResult<BiometricRawPunchDto>> UpdateRawPunch(int id, [FromBody] UpdateRawPunchRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.UpdateRawPunchAsync(id, req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("attendance/mobile-checkin")]
    public async Task<ActionResult<BiometricRawPunchDto>> MobileCheckIn([FromBody] MobileGpsCheckInRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.RecordMobileGpsCheckInAsync(req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("attendance/import-csv")]
    public async Task<ActionResult<AttendanceCsvImportResultDto>> ImportAttendanceCsv([FromBody] AttendanceCsvImportRequestDto req, CancellationToken ct = default)
        => Ok(await _svc.ValidateOrImportAttendanceCsvAsync(req, CurrentUser, ct));

    // ---------------- Daily Attendance, Regularizations & Period Locks (Req 3.4.03-04, 3.4.10) ----------------

    [HttpGet("attendance/daily")]
    public async Task<ActionResult<List<DailyAttendanceLogDto>>> GetDailyAttendance(
        [FromQuery] string? fromDate,
        [FromQuery] string? toDate,
        [FromQuery] int? employeeId,
        CancellationToken ct = default)
        => Ok(await _svc.GetDailyAttendanceLogsAsync(fromDate, toDate, employeeId, ct));

    [HttpPost("attendance/reprocess")]
    public async Task<ActionResult<List<DailyAttendanceLogDto>>> ReprocessAttendance(
        [FromQuery] string? fromDate,
        [FromQuery] string? toDate,
        [FromQuery] int? employeeId,
        CancellationToken ct = default)
        => Ok(await _svc.ReprocessDailyAttendanceAsync(fromDate, toDate, employeeId, ct));

    [HttpGet("regularizations")]
    public async Task<ActionResult<List<AttendanceRegularizationDto>>> GetRegularizations([FromQuery] int? employeeId, CancellationToken ct = default)
        => Ok(await _svc.GetRegularizationsAsync(employeeId, ct));

    [HttpPost("regularizations")]
    public async Task<ActionResult<List<AttendanceRegularizationDto>>> CreateRegularization([FromBody] CreateRegularizationRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.CreateRegularizationAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPut("regularizations/{id:int}")]
    public async Task<ActionResult<List<AttendanceRegularizationDto>>> UpdateRegularization(int id, [FromBody] CreateRegularizationRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.UpdateRegularizationAsync(id, req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("regularizations/{id:int}/review")]
    public async Task<ActionResult<List<AttendanceRegularizationDto>>> ReviewRegularization(int id, [FromBody] ReviewWorkflowDecisionDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.ReviewRegularizationAsync(id, req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("period-locks")]
    public async Task<ActionResult<List<AttendancePeriodLockDto>>> GetPeriodLocks(CancellationToken ct = default)
        => Ok(await _svc.GetPeriodLocksAsync(ct));

    [HttpPost("period-locks")]
    public async Task<ActionResult<List<AttendancePeriodLockDto>>> SavePeriodLock([FromBody] SavePeriodLockRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SavePeriodLockAsync(req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    // ---------------- Leave Types, Balances, Accruals, Requests & Clash Detection (Req 3.4.06-09) ----------------

    [HttpGet("leave-types")]
    public async Task<ActionResult<List<LeaveTypeDto>>> GetLeaveTypes(CancellationToken ct = default)
        => Ok(await _svc.GetLeaveTypesAsync(ct));

    [HttpPost("leave-types")]
    public async Task<ActionResult<List<LeaveTypeDto>>> SaveLeaveType([FromBody] LeaveTypeDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SaveLeaveTypeAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("leave-balances")]
    public async Task<ActionResult<List<EmployeeLeaveBalanceDto>>> GetLeaveBalances([FromQuery] int? year, [FromQuery] int? employeeId, CancellationToken ct = default)
        => Ok(await _svc.GetLeaveBalancesAsync(year, employeeId, ct));

    [HttpPost("leave-balances/accrue")]
    public async Task<ActionResult<List<EmployeeLeaveBalanceDto>>> RunMonthlyAccrual([FromQuery] int year, [FromQuery] int month, CancellationToken ct = default)
    {
        try { return Ok(await _svc.RunMonthlyProratedAccrualAsync(year, month, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("leave-balances/carry-forward")]
    public async Task<ActionResult<List<EmployeeLeaveBalanceDto>>> RunCarryForward([FromQuery] int fromYear, CancellationToken ct = default)
    {
        try { return Ok(await _svc.RunYearEndCarryForwardAsync(fromYear, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpGet("leave-requests")]
    public async Task<ActionResult<List<LeaveRequestDto>>> GetLeaveRequests([FromQuery] int? employeeId, CancellationToken ct = default)
        => Ok(await _svc.GetLeaveRequestsAsync(employeeId, ct));

    [HttpPost("leave-requests")]
    public async Task<ActionResult<List<LeaveRequestDto>>> SubmitLeaveRequest([FromBody] SubmitLeaveRequestDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.SubmitLeaveRequestAsync(req, CurrentUser, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpPost("leave-requests/{id:int}/review")]
    public async Task<ActionResult<List<LeaveRequestDto>>> ReviewLeaveRequest(int id, [FromBody] ReviewWorkflowDecisionDto req, CancellationToken ct = default)
    {
        try { return Ok(await _svc.ReviewLeaveRequestAsync(id, req, CurrentUser, CurrentRole, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}
