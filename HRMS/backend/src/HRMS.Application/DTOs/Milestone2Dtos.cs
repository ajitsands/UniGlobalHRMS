namespace HRMS.Application.DTOs;

public class ShiftDefinitionDto
{
    public int Id { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftName { get; set; } = string.Empty;
    public string ShiftNameAr { get; set; } = string.Empty;
    public string ShiftType { get; set; } = "Fixed";
    public string StartTime { get; set; } = "08:00";
    public string EndTime { get; set; } = "17:00";
    public string? SplitSecondStartTime { get; set; }
    public string? SplitSecondEndTime { get; set; }
    public int BreakMinutes { get; set; } = 60;
    public decimal WorkingHoursPerDay { get; set; } = 8.00m;
    public string WorkingWeekPreset { get; set; } = "SunThu";
    public string RestDaysCsv { get; set; } = "Fri,Sat";
    public int GraceInMinutes { get; set; } = 15;
    public int GraceOutMinutes { get; set; } = 10;
    public int OvertimeAfterMinutes { get; set; } = 480;
    public decimal LatePenaltyPerHourFactor { get; set; } = 1.00m;
    public decimal RamadanReducedHours { get; set; } = 6.00m;
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SaveShiftDefinitionRequestDto : ShiftDefinitionDto { }

public class EmployeeShiftAssignmentDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public int ShiftId { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftName { get; set; } = string.Empty;
    public string WorkingWeekPreset { get; set; } = "SunThu";
    public string RestDaysCsv { get; set; } = "Fri,Sat";
    public string EffectiveFrom { get; set; } = string.Empty;
    public string? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
}

public class AssignEmployeeShiftRequestDto
{
    public int EmployeeId { get; set; }
    public int ShiftId { get; set; }
    public string EffectiveFrom { get; set; } = string.Empty;
    public string? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
}

public class DepartmentShiftAssignmentDto
{
    public int Id { get; set; }
    public int DepartmentId { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public int ShiftId { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftName { get; set; } = string.Empty;
    public string WorkingWeekPreset { get; set; } = "SunThu";
    public string RestDaysCsv { get; set; } = "Fri,Sat";
    public string EffectiveFrom { get; set; } = string.Empty;
    public string? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
    public int ActiveEmployeeCount { get; set; }
}

public class AssignDepartmentShiftRequestDto
{
    public int DepartmentId { get; set; }
    public int ShiftId { get; set; }
    public string EffectiveFrom { get; set; } = string.Empty;
    public string? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
    public bool ClearIndividualOverridesInDepartment { get; set; } = false;
}

public class ShiftRosterPlanDto
{
    public int Id { get; set; }
    public string RosterCode { get; set; } = string.Empty;
    public string RosterName { get; set; } = string.Empty;
    public int? DepartmentId { get; set; }
    public string DepartmentName { get; set; } = "Cross-Department";
    public string StartDate { get; set; } = string.Empty;
    public string EndDate { get; set; } = string.Empty;
    public int RotationIntervalDays { get; set; } = 7;
    public List<int> ShiftSequenceIds { get; set; } = new();
    public List<string> ShiftSequenceLabels { get; set; } = new();
    public string WeeklyOffDaysCsv { get; set; } = "Friday";
    public bool RamadanEligible { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public List<int> EmployeeIds { get; set; } = new();
    public List<string> EmployeeLabels { get; set; } = new();
    public string UpdatedBy { get; set; } = string.Empty;
}

public class SaveShiftRosterPlanRequestDto
{
    public int Id { get; set; }
    public string RosterCode { get; set; } = string.Empty;
    public string RosterName { get; set; } = string.Empty;
    public int? DepartmentId { get; set; }
    public string StartDate { get; set; } = string.Empty;
    public string EndDate { get; set; } = string.Empty;
    public int RotationIntervalDays { get; set; } = 7;
    public List<int> ShiftSequenceIds { get; set; } = new();
    public string WeeklyOffDaysCsv { get; set; } = "Friday";
    public bool RamadanEligible { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public List<int> EmployeeIds { get; set; } = new();
}

public class RosterScheduleRowDto
{
    public int Id { get; set; }
    public int CycleNumber { get; set; }
    public string CycleLabel { get; set; } = string.Empty;
    public string FromDate { get; set; } = string.Empty;
    public string ToDate { get; set; } = string.Empty;
    public int ShiftId { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftName { get; set; } = string.Empty;
    public string ShiftTiming { get; set; } = string.Empty;
    public string WeeklyOffDaysCsv { get; set; } = string.Empty;
    public string EmployeeSummary { get; set; } = string.Empty;
}

public class RamadanPeriodDto
{
    public int Id { get; set; }
    public int Year { get; set; }
    public string Title { get; set; } = string.Empty;
    public string StartDate { get; set; } = string.Empty;
    public string EndDate { get; set; } = string.Empty;
    public decimal DailyCapHours { get; set; } = 6.00m;
    public decimal WeeklyCapHours { get; set; } = 36.00m;
    public bool IsActive { get; set; } = true;
}

public class BiometricDeviceDto
{
    public int Id { get; set; }
    public string DeviceCode { get; set; } = string.Empty;
    public string DeviceName { get; set; } = string.Empty;
    public string BrandMake { get; set; } = "ZKTeco";
    public string ModelName { get; set; } = string.Empty;
    public string ConnectorMode { get; set; } = "ZKTeco_ADMS_Push";
    public string ConnectionProtocol { get; set; } = "Push";
    public string IpAddress { get; set; } = string.Empty;
    public int Port { get; set; } = 4370;
    public string ApiEndpointUrl { get; set; } = string.Empty;
    public string ApiSecretKey { get; set; } = string.Empty;
    public int BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public string LocationLabel { get; set; } = string.Empty;
    public int PollIntervalMinutes { get; set; } = 5;
    public int DedupWindowSeconds { get; set; } = 120;
    public bool IsActive { get; set; } = true;
    public string? LastSyncAtUtc { get; set; }
    public string LastSyncStatus { get; set; } = "Ready";
}

public class EmployeeDeviceMappingDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public int? BiometricDeviceId { get; set; }
    public string DeviceCode { get; set; } = "ALL";
    public string DeviceUserId { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class SaveEmployeeDeviceMappingRequestDto
{
    public int? Id { get; set; }
    public int EmployeeId { get; set; }
    public int? BiometricDeviceId { get; set; }
    public string DeviceUserId { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class BiometricPunchIngestItemDto
{
    public string DeviceCode { get; set; } = string.Empty;
    public string DeviceUserId { get; set; } = string.Empty;
    public string? EmployeeCode { get; set; }
    public string PunchTimeLocal { get; set; } = string.Empty; // yyyy-MM-ddTHH:mm:ss or yyyy-MM-dd HH:mm
    public string PunchDirection { get; set; } = "Auto";     // Auto | IN | OUT
    public string? RawPayloadNote { get; set; }
}

public class BiometricRawPunchDto
{
    public int Id { get; set; }
    public string DeviceCode { get; set; } = string.Empty;
    public string DeviceUserId { get; set; } = string.Empty;
    public int? EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string PunchTimeLocal { get; set; } = string.Empty;
    public string PunchDirection { get; set; } = "Auto";
    public string CaptureSource { get; set; } = "BiometricDevice";
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string LocationLabel { get; set; } = string.Empty;
    public bool IsDuplicateIgnored { get; set; }
    public string DuplicateReason { get; set; } = string.Empty;
    public string ProcessedStatus { get; set; } = "Paired";
    public string RawPayloadNote { get; set; } = string.Empty;
}

public class MobileGpsCheckInRequestDto
{
    public int EmployeeId { get; set; }
    public string PunchDirection { get; set; } = "IN"; // IN | OUT | BOTH
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string LocationLabel { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string? AttendanceDate { get; set; } // Optional SuperAdmin/Admin date override (yyyy-MM-dd)
    public string? FixedInTime { get; set; }    // Optional SuperAdmin/Admin fixed IN time (HH:mm)
    public string? FixedOutTime { get; set; }   // Optional SuperAdmin/Admin fixed OUT time (HH:mm)
}

public class UpdateRawPunchRequestDto
{
    public int EmployeeId { get; set; }
    public string PunchDate { get; set; } = string.Empty; // yyyy-MM-dd
    public string PunchTime { get; set; } = string.Empty; // HH:mm
    public string PunchDirection { get; set; } = "IN";    // IN | OUT | Auto
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string LocationLabel { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public bool IsDuplicateIgnored { get; set; } = false;
}

public class AttendanceCsvRowDto
{
    public int RowNumber { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string DeviceUserId { get; set; } = string.Empty;
    public string DeviceCode { get; set; } = string.Empty;
    public string AttendanceDate { get; set; } = string.Empty; // yyyy-MM-dd
    public string InTime { get; set; } = string.Empty;         // HH:mm
    public string OutTime { get; set; } = string.Empty;        // HH:mm
    public string PunchDirection { get; set; } = "Auto";
    public string Remarks { get; set; } = string.Empty;
}

public class AttendanceCsvImportRequestDto
{
    public List<AttendanceCsvRowDto> Rows { get; set; } = new();
    public bool CommitValidRows { get; set; } = false;
}

public class AttendanceCsvValidationErrorDto
{
    public int RowNumber { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string FieldName { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
}

public class AttendanceCsvImportResultDto
{
    public int TotalRows { get; set; }
    public int ValidRowsCount { get; set; }
    public int InvalidRowsCount { get; set; }
    public int ImportedPunchesCount { get; set; }
    public int IgnoredDuplicatesCount { get; set; }
    public string StatusMessage { get; set; } = string.Empty;
    public List<AttendanceCsvValidationErrorDto> Errors { get; set; } = new();
}

public class DailyAttendanceLogDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string BranchName { get; set; } = string.Empty;
    public int CompanyId { get; set; }
    public int BranchId { get; set; }
    public string AttendanceDate { get; set; } = string.Empty;
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftSource { get; set; } = "Default";
    public bool IsRamadanDay { get; set; }
    public bool IsRestDay { get; set; }
    public decimal ExpectedHours { get; set; }
    public string? FirstInTime { get; set; }
    public string? LastOutTime { get; set; }
    public decimal WorkedHours { get; set; }
    public int LateMinutes { get; set; }
    public int EarlyLeaveMinutes { get; set; }
    public decimal OvertimeHours { get; set; }
    public decimal PenaltyDeductionHours { get; set; }
    public string AttendanceStatus { get; set; } = string.Empty;
    public bool MissingPunchFlag { get; set; }
    public bool IsLocked { get; set; }
    public string Remarks { get; set; } = string.Empty;
}

public class AttendanceRegularizationDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string AttendanceDate { get; set; } = string.Empty;
    public string RequestType { get; set; } = "MissingOUT";
    public string? RequestedInTime { get; set; }
    public string? RequestedOutTime { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public string RequestedBy { get; set; } = string.Empty;
    public string RequestedAtUtc { get; set; } = string.Empty;
    public string? ReviewedBy { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class CreateRegularizationRequestDto
{
    public int EmployeeId { get; set; }
    public string AttendanceDate { get; set; } = string.Empty;
    public string RequestType { get; set; } = "MissingOUT";
    public string? RequestedInTime { get; set; }
    public string? RequestedOutTime { get; set; }
    public string Reason { get; set; } = string.Empty;
}

public class ReviewWorkflowDecisionDto
{
    public bool Approve { get; set; }
    public string Remarks { get; set; } = string.Empty;
}

public class LeaveTypeDto
{
    public int Id { get; set; }
    public string LeaveCode { get; set; } = string.Empty;
    public string LeaveName { get; set; } = string.Empty;
    public string LeaveNameAr { get; set; } = string.Empty;
    public string ApplicableJurisdiction { get; set; } = "All";
    public string ApplicableGradeCode { get; set; } = "ALL";
    public decimal AnnualDaysEntitlement { get; set; }
    public decimal MonthlyAccrualDays { get; set; }
    public decimal CarryForwardMaxDays { get; set; }
    public int CarryForwardExpiryMonths { get; set; }
    public bool AllowEncashment { get; set; }
    public int RequiresMedicalCertificateAfterDays { get; set; }
    public string PayRule { get; set; } = "FullPay";
    public bool IsPaid { get; set; }
    public bool AllowHalfDay { get; set; }
    public bool IsActive { get; set; }
}

public class EmployeeLeaveBalanceDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string JoiningDate { get; set; } = string.Empty;
    public int LeaveTypeId { get; set; }
    public string LeaveCode { get; set; } = string.Empty;
    public string LeaveName { get; set; } = string.Empty;
    public int LeaveYear { get; set; }
    public decimal OpeningDays { get; set; }
    public decimal AccruedDays { get; set; }
    public decimal CarryForwardDays { get; set; }
    public decimal TakenDays { get; set; }
    public decimal ExpiredDays { get; set; }
    public decimal AdjustmentDays { get; set; }
    public decimal AvailableDays { get; set; }
    public string LastAccruedMonth { get; set; } = string.Empty;
}

public class LeaveRequestDto
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeCode { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public int DepartmentId { get; set; }
    public int LeaveTypeId { get; set; }
    public string LeaveCode { get; set; } = string.Empty;
    public string LeaveName { get; set; } = string.Empty;
    public string FromDate { get; set; } = string.Empty;
    public string ToDate { get; set; } = string.Empty;
    public decimal TotalWorkingDays { get; set; }
    public string Reason { get; set; } = string.Empty;
    public bool HasMedicalCertificate { get; set; }
    public string? MedicalCertFileName { get; set; }
    public bool HasClashWarning { get; set; }
    public string ClashDetails { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public string RequestedBy { get; set; } = string.Empty;
    public string RequestedAtUtc { get; set; } = string.Empty;
    public string? ReviewedBy { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class SubmitLeaveRequestDto
{
    public int EmployeeId { get; set; }
    public int LeaveTypeId { get; set; }
    public string FromDate { get; set; } = string.Empty;
    public string ToDate { get; set; } = string.Empty;
    public decimal? OverrideDays { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? MedicalCertFileName { get; set; }
    public string? MedicalCertContentType { get; set; }
    public string? MedicalCertBase64 { get; set; }
}

public class AttendancePeriodLockDto
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public int? BranchId { get; set; }
    public string BranchName { get; set; } = "All Branches";
    public int PeriodYear { get; set; }
    public int PeriodMonth { get; set; }
    public string CutOffDate { get; set; } = string.Empty;
    public bool IsLocked { get; set; }
    public string LockedBy { get; set; } = string.Empty;
    public string? LockedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}

public class SavePeriodLockRequestDto
{
    public int CompanyId { get; set; }
    public int? BranchId { get; set; }
    public int PeriodYear { get; set; }
    public int PeriodMonth { get; set; }
    public string CutOffDate { get; set; } = string.Empty;
    public bool IsLocked { get; set; }
    public string Notes { get; set; } = string.Empty;
}
