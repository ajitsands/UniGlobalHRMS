namespace HRMS.Domain.Entities;

// ============================================================================
// MILESTONE 2 (D-HRMS-M2): SHIFT ENGINE, BIOMETRICS, ATTENDANCE & LEAVE
// ============================================================================

public class ShiftDefinition
{
    public int Id { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftName { get; set; } = string.Empty;
    public string ShiftNameAr { get; set; } = string.Empty;
    public string ShiftType { get; set; } = "Fixed"; // Fixed | Rotating | Split
    public string StartTime { get; set; } = "08:00"; // HH:mm
    public string EndTime { get; set; } = "17:00";   // HH:mm
    public string? SplitSecondStartTime { get; set; }
    public string? SplitSecondEndTime { get; set; }
    public int BreakMinutes { get; set; } = 60;
    public decimal WorkingHoursPerDay { get; set; } = 8.00m;
    public string WorkingWeekPreset { get; set; } = "SunThu"; // SunThu | SatThu | Custom
    public string RestDaysCsv { get; set; } = "Fri,Sat";       // Fri,Sat | Fri | custom weekdays
    public int GraceInMinutes { get; set; } = 15;
    public int GraceOutMinutes { get; set; } = 10;
    public int OvertimeAfterMinutes { get; set; } = 480;
    public decimal LatePenaltyPerHourFactor { get; set; } = 1.00m;
    public decimal RamadanReducedHours { get; set; } = 6.00m;
    public bool IsDefault { get; set; } = false;
    public bool IsActive { get; set; } = true;
}

public class EmployeeShiftAssignment
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public int ShiftId { get; set; }
    public DateTime EffectiveFrom { get; set; } = DateTime.UtcNow.Date;
    public DateTime? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
    public string AssignedBy { get; set; } = "HR";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class DepartmentShiftAssignment
{
    public int Id { get; set; }
    public int DepartmentId { get; set; }
    public int ShiftId { get; set; }
    public DateTime EffectiveFrom { get; set; } = DateTime.UtcNow.Date;
    public DateTime? EffectiveTo { get; set; }
    public bool RamadanEligible { get; set; } = true;
    public string AssignedBy { get; set; } = "HR";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class ShiftRosterPlan
{
    public int Id { get; set; }
    public string RosterCode { get; set; } = string.Empty;
    public string RosterName { get; set; } = string.Empty;
    public int? DepartmentId { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int RotationIntervalDays { get; set; } = 7; // Default weekly rotation: Wk1 -> Shift1, Wk2 -> Shift2, Wk3 -> Shift3
    public string ShiftSequenceJson { get; set; } = "[]"; // Ordered JSON array of ShiftDefinition.Id
    public string WeeklyOffDaysCsv { get; set; } = "Friday"; // Configurable by SuperAdmin / Admin / HRManager / PayrollManager
    public bool RamadanEligible { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public string CreatedBy { get; set; } = "HR";
    public string UpdatedBy { get; set; } = "HR";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class ShiftRosterEmployee
{
    public int Id { get; set; }
    public int ShiftRosterPlanId { get; set; }
    public int EmployeeId { get; set; }
    public int PhaseOffsetSteps { get; set; } = 0; // 0 = all selected employees follow Shift 1 -> 2 -> 3 together
}

public class RamadanPeriod
{
    public int Id { get; set; }
    public int Year { get; set; }
    public string Title { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal DailyCapHours { get; set; } = 6.00m;
    public decimal WeeklyCapHours { get; set; } = 36.00m;
    public bool IsActive { get; set; } = true;
}

public class BiometricDevice
{
    public int Id { get; set; }
    public string DeviceCode { get; set; } = string.Empty;
    public string DeviceName { get; set; } = string.Empty;
    public string BrandMake { get; set; } = "ZKTeco"; // ZKTeco | Hikvision | Suprema | Generic
    public string ModelName { get; set; } = string.Empty;
    public string ConnectorMode { get; set; } = "ZKTeco_ADMS_Push"; // ZKTeco_ADMS_Push | Hikvision_ISAPI_Pull | Suprema_BioStar_Pull | Middleware_CSV_JSON_Push
    public string ConnectionProtocol { get; set; } = "Push"; // Push | Pull | Webhook | CsvMiddleware
    public string IpAddress { get; set; } = string.Empty;
    public int Port { get; set; } = 4370;
    public string ApiEndpointUrl { get; set; } = string.Empty;
    public string ApiSecretKey { get; set; } = string.Empty;
    public int BranchId { get; set; }
    public string LocationLabel { get; set; } = string.Empty;
    public int PollIntervalMinutes { get; set; } = 5;
    public int DedupWindowSeconds { get; set; } = 120;
    public bool IsActive { get; set; } = true;
    public DateTime? LastSyncAtUtc { get; set; }
    public string LastSyncStatus { get; set; } = "Ready";
}

public class EmployeeDeviceMapping
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public int? BiometricDeviceId { get; set; } // Null = valid on any branch device
    public string DeviceUserId { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class BiometricRawPunch
{
    public int Id { get; set; }
    public int? BiometricDeviceId { get; set; }
    public string DeviceCode { get; set; } = string.Empty;
    public string DeviceUserId { get; set; } = string.Empty;
    public int? EmployeeId { get; set; }
    public DateTime PunchTimeUtc { get; set; }
    public DateTime PunchTimeLocal { get; set; }
    public string PunchDirection { get; set; } = "Auto"; // Auto | IN | OUT
    public string CaptureSource { get; set; } = "BiometricDevice"; // BiometricDevice | CsvImport | MobileGps | ManualCorrection
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string LocationLabel { get; set; } = string.Empty;
    public bool IsDuplicateIgnored { get; set; } = false;
    public string DuplicateReason { get; set; } = string.Empty;
    public string ProcessedStatus { get; set; } = "Paired"; // Pending | Paired | UnmappedDeviceUser | DuplicateIgnored
    public string RawPayloadNote { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class DailyAttendanceLog
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public DateTime AttendanceDate { get; set; }
    public int? ShiftId { get; set; }
    public string ShiftCode { get; set; } = string.Empty;
    public string ShiftSource { get; set; } = "Default"; // Roster | Individual | Department | Default
    public bool IsRamadanDay { get; set; } = false;
    public bool IsRestDay { get; set; } = false;
    public decimal ExpectedHours { get; set; } = 8.00m;
    public string? FirstInTime { get; set; }
    public string? LastOutTime { get; set; }
    public decimal WorkedHours { get; set; } = 0m;
    public int LateMinutes { get; set; } = 0;
    public int EarlyLeaveMinutes { get; set; } = 0;
    public decimal OvertimeHours { get; set; } = 0m;
    public decimal PenaltyDeductionHours { get; set; } = 0m;
    public string AttendanceStatus { get; set; } = "Present"; // Present | Late | MissingPunch | Absent | OnLeave | RestDay
    public bool MissingPunchFlag { get; set; } = false;
    public bool IsLocked { get; set; } = false;
    public string Remarks { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class AttendanceRegularizationRequest
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public DateTime AttendanceDate { get; set; }
    public string RequestType { get; set; } = "MissingOUT"; // MissingIN | MissingOUT | RemoteDuty | TimeCorrection
    public string? RequestedInTime { get; set; }
    public string? RequestedOutTime { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending | Approved | Rejected
    public string RequestedBy { get; set; } = string.Empty;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
    public string? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class LeaveTypeConfig
{
    public int Id { get; set; }
    public string LeaveCode { get; set; } = string.Empty;
    public string LeaveName { get; set; } = string.Empty;
    public string LeaveNameAr { get; set; } = string.Empty;
    public string ApplicableJurisdiction { get; set; } = "All"; // All | Bahrain | Kuwait
    public string ApplicableGradeCode { get; set; } = "ALL";
    public decimal AnnualDaysEntitlement { get; set; } = 30m;
    public decimal MonthlyAccrualDays { get; set; } = 2.500m;
    public decimal CarryForwardMaxDays { get; set; } = 15m;
    public int CarryForwardExpiryMonths { get; set; } = 3;
    public bool AllowEncashment { get; set; } = true;
    public int RequiresMedicalCertificateAfterDays { get; set; } = 0;
    public string PayRule { get; set; } = "FullPay"; // FullPay | HalfPay | Unpaid
    public bool IsPaid { get; set; } = true;
    public bool AllowHalfDay { get; set; } = true;
    public bool IsActive { get; set; } = true;
}

public class EmployeeLeaveBalance
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public int LeaveTypeId { get; set; }
    public int LeaveYear { get; set; }
    public decimal OpeningDays { get; set; } = 0m;
    public decimal AccruedDays { get; set; } = 0m;
    public decimal CarryForwardDays { get; set; } = 0m;
    public decimal TakenDays { get; set; } = 0m;
    public decimal ExpiredDays { get; set; } = 0m;
    public decimal AdjustmentDays { get; set; } = 0m;
    public decimal AvailableDays { get; set; } = 0m;
    public string LastAccruedMonth { get; set; } = string.Empty;
}

public class LeaveRequest
{
    public int Id { get; set; }
    public int EmployeeId { get; set; }
    public int LeaveTypeId { get; set; }
    public string LeaveCode { get; set; } = string.Empty;
    public string LeaveName { get; set; } = string.Empty;
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public decimal TotalWorkingDays { get; set; } = 1m;
    public string Reason { get; set; } = string.Empty;
    public string? MedicalCertFileName { get; set; }
    public string? MedicalCertContentType { get; set; }
    public string? MedicalCertBase64 { get; set; }
    public bool HasClashWarning { get; set; } = false;
    public string ClashDetails { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending | Approved | Rejected | Cancelled
    public string RequestedBy { get; set; } = string.Empty;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
    public string? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewRemarks { get; set; }
}

public class AttendancePeriodLock
{
    public int Id { get; set; }
    public int CompanyId { get; set; }
    public int? BranchId { get; set; }
    public int PeriodYear { get; set; }
    public int PeriodMonth { get; set; }
    public DateTime CutOffDate { get; set; }
    public bool IsLocked { get; set; } = false;
    public string LockedBy { get; set; } = string.Empty;
    public DateTime? LockedAtUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
}
