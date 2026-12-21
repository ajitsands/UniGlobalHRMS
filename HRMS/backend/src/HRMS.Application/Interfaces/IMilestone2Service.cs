using HRMS.Application.DTOs;

namespace HRMS.Application.Interfaces;

public interface IMilestone2Service
{
    Task EnsureMilestone2SeededAsync(CancellationToken ct = default);

    // 1. Shifts, Department/Employee Assignments, Rotating Rosters & Ramadan Engine (Req 3.4.05)
    Task<List<ShiftDefinitionDto>> GetShiftsAsync(CancellationToken ct = default);
    Task<List<ShiftDefinitionDto>> SaveShiftAsync(SaveShiftDefinitionRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<EmployeeShiftAssignmentDto>> GetShiftAssignmentsAsync(CancellationToken ct = default);
    Task<List<EmployeeShiftAssignmentDto>> AssignEmployeeShiftAsync(AssignEmployeeShiftRequestDto req, string assignedBy, CancellationToken ct = default);
    Task<List<EmployeeShiftAssignmentDto>> DeleteEmployeeShiftAssignmentAsync(int id, string actorName, CancellationToken ct = default);
    Task<List<DepartmentShiftAssignmentDto>> GetDepartmentShiftAssignmentsAsync(CancellationToken ct = default);
    Task<List<DepartmentShiftAssignmentDto>> AssignDepartmentShiftAsync(AssignDepartmentShiftRequestDto req, string assignedBy, string actorRole, CancellationToken ct = default);
    Task<List<DepartmentShiftAssignmentDto>> DeleteDepartmentShiftAssignmentAsync(int id, string actorName, string actorRole, CancellationToken ct = default);
    Task<List<ShiftRosterPlanDto>> GetShiftRosterPlansAsync(CancellationToken ct = default);
    Task<List<ShiftRosterPlanDto>> SaveShiftRosterPlanAsync(SaveShiftRosterPlanRequestDto req, string actorName, string actorRole, CancellationToken ct = default);
    Task<List<ShiftRosterPlanDto>> DeleteShiftRosterPlanAsync(int id, string actorName, string actorRole, CancellationToken ct = default);
    Task<List<RosterScheduleRowDto>> GetRosterSchedulePreviewAsync(int rosterId, CancellationToken ct = default);
    Task<List<RamadanPeriodDto>> GetRamadanPeriodsAsync(CancellationToken ct = default);
    Task<List<RamadanPeriodDto>> SaveRamadanPeriodAsync(RamadanPeriodDto req, string updatedBy, CancellationToken ct = default);

    // 2. Biometric Devices, Mappings, Push/Pull Connector, CSV Import & GPS Check-In (Req 3.4.01-03, 3.4.11)
    Task<List<BiometricDeviceDto>> GetBiometricDevicesAsync(CancellationToken ct = default);
    Task<List<BiometricDeviceDto>> SaveBiometricDeviceAsync(BiometricDeviceDto req, string updatedBy, CancellationToken ct = default);
    Task<List<BiometricDeviceDto>> DeleteBiometricDeviceAsync(int id, string updatedBy, CancellationToken ct = default);
    Task<List<EmployeeDeviceMappingDto>> GetDeviceMappingsAsync(CancellationToken ct = default);
    Task<List<EmployeeDeviceMappingDto>> SaveDeviceMappingAsync(SaveEmployeeDeviceMappingRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<BiometricRawPunchDto>> GetRecentRawPunchesAsync(int top = 100, CancellationToken ct = default);
    Task<BiometricDeviceDto> PollDeviceNowAsync(int deviceId, string triggeredBy, CancellationToken ct = default);
    Task<List<BiometricRawPunchDto>> IngestPunchesAsync(List<BiometricPunchIngestItemDto> punches, string captureSource, string? deviceSecretKey, CancellationToken ct = default);
    Task<BiometricRawPunchDto> RecordMobileGpsCheckInAsync(MobileGpsCheckInRequestDto req, string recordedBy, string actorRole, CancellationToken ct = default);
    Task<BiometricRawPunchDto> UpdateRawPunchAsync(int id, UpdateRawPunchRequestDto req, string actorName, string actorRole, CancellationToken ct = default);
    Task<AttendanceCsvImportResultDto> ValidateOrImportAttendanceCsvAsync(AttendanceCsvImportRequestDto req, string uploadedBy, CancellationToken ct = default);

    // 3. Daily Attendance Pairing, Regularization & Period Cut-Off Locks (Req 3.4.03-04, 3.4.10)
    Task<List<DailyAttendanceLogDto>> GetDailyAttendanceLogsAsync(string? fromDate, string? toDate, int? employeeId, CancellationToken ct = default);
    Task<List<DailyAttendanceLogDto>> ReprocessDailyAttendanceAsync(string? fromDate, string? toDate, int? employeeId, CancellationToken ct = default);
    Task<List<AttendanceRegularizationDto>> GetRegularizationsAsync(int? employeeId, CancellationToken ct = default);
    Task<List<AttendanceRegularizationDto>> CreateRegularizationAsync(CreateRegularizationRequestDto req, string requestedBy, CancellationToken ct = default);
    Task<List<AttendanceRegularizationDto>> UpdateRegularizationAsync(int id, CreateRegularizationRequestDto req, string actorName, string actorRole, CancellationToken ct = default);
    Task<List<AttendanceRegularizationDto>> ReviewRegularizationAsync(int id, ReviewWorkflowDecisionDto req, string reviewedBy, string reviewerRole, CancellationToken ct = default);
    Task<List<AttendancePeriodLockDto>> GetPeriodLocksAsync(CancellationToken ct = default);
    Task<List<AttendancePeriodLockDto>> SavePeriodLockAsync(SavePeriodLockRequestDto req, string actorName, string actorRole, CancellationToken ct = default);

    // 4. Leave Types, Monthly Prorated Accruals, Clash Calendar & Medical Cert Rule (Req 3.4.06-09)
    Task<List<LeaveTypeDto>> GetLeaveTypesAsync(CancellationToken ct = default);
    Task<List<LeaveTypeDto>> SaveLeaveTypeAsync(LeaveTypeDto req, string updatedBy, CancellationToken ct = default);
    Task<List<EmployeeLeaveBalanceDto>> GetLeaveBalancesAsync(int? year, int? employeeId, CancellationToken ct = default);
    Task<List<EmployeeLeaveBalanceDto>> RunMonthlyProratedAccrualAsync(int year, int month, string actorName, CancellationToken ct = default);
    Task<List<EmployeeLeaveBalanceDto>> RunYearEndCarryForwardAsync(int fromYear, string actorName, CancellationToken ct = default);
    Task<List<LeaveRequestDto>> GetLeaveRequestsAsync(int? employeeId, CancellationToken ct = default);
    Task<List<LeaveRequestDto>> SubmitLeaveRequestAsync(SubmitLeaveRequestDto req, string requestedBy, CancellationToken ct = default);
    Task<List<LeaveRequestDto>> ReviewLeaveRequestAsync(int id, ReviewWorkflowDecisionDto req, string reviewedBy, string reviewerRole, CancellationToken ct = default);
}
