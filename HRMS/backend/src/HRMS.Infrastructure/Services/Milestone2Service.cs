using System.Globalization;
using System.Net.Sockets;
using System.Text.Json;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using HRMS.Domain.Entities;
using HRMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace HRMS.Infrastructure.Services;

public class Milestone2Service : IMilestone2Service
{
    private readonly HrmsDbContext _db;

    public Milestone2Service(HrmsDbContext db)
    {
        _db = db;
    }

    private static string IsoDate(DateTime d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateTime ParseDateOrDefault(string? raw, DateTime fallback)
        => DateTime.TryParseExact(raw?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
            ? d.Date
            : (DateTime.TryParse(raw, CultureInfo.InvariantCulture, DateTimeStyles.None, out var any) ? any.Date : fallback.Date);

    private static string NormalizeRestDaysForPreset(string preset, string? restDaysCsv)
    {
        return preset switch
        {
            "SunThu" => "Fri,Sat",
            "SatThu" => "Fri",
            _ => string.IsNullOrWhiteSpace(restDaysCsv) ? "Fri,Sat" : restDaysCsv.Trim()
        };
    }

    private static bool IsRestDay(DateTime date, string restDaysCsv)
    {
        var day3 = date.DayOfWeek.ToString()[..3]; // Sun, Mon, Tue, Wed, Thu, Fri, Sat
        var tokens = (restDaysCsv ?? "Fri,Sat")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return tokens.Any(t =>
            t.Equals(day3, StringComparison.OrdinalIgnoreCase) ||
            t.Equals(date.DayOfWeek.ToString(), StringComparison.OrdinalIgnoreCase));
    }

    private static bool IsShiftRosterAdminRole(string? role)
    {
        var r = (role ?? string.Empty).Trim();
        return r.Equals("SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || r.Equals("Admin", StringComparison.OrdinalIgnoreCase)
            || r.Equals("HRManager", StringComparison.OrdinalIgnoreCase)
            || r.Equals("PayrollManager", StringComparison.OrdinalIgnoreCase);
    }

    private static void EnsureShiftRosterAdminRole(string? role)
    {
        if (!IsShiftRosterAdminRole(role))
            throw new InvalidOperationException("Access Denied: Only SuperAdmin, Admin, HRManager, or PayrollManager can manage Department shifts or Shift Rosters.");
    }

    private static List<int> ParseShiftSequence(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new();
        try
        {
            return (JsonSerializer.Deserialize<List<int>>(json) ?? new())
                .Where(id => id > 0)
                .ToList();
        }
        catch
        {
            return new();
        }
    }

    // ========================================================================
    // 0. SEEDING
    // ========================================================================

    public async Task EnsureMilestone2SeededAsync(CancellationToken ct = default)
    {
        if (!await _db.ShiftDefinitions.AnyAsync(ct))
        {
            _db.ShiftDefinitions.AddRange(
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-GULF-STD",
                    ShiftName = "Standard Gulf Corporate (Sun–Thu • 08:00–17:00)",
                    ShiftNameAr = "الدوام الرسمي (الأحد – الخميس)",
                    ShiftType = "Fixed",
                    StartTime = "08:00",
                    EndTime = "17:00",
                    BreakMinutes = 60,
                    WorkingHoursPerDay = 8.00m,
                    WorkingWeekPreset = "SunThu",
                    RestDaysCsv = "Fri,Sat",
                    GraceInMinutes = 15,
                    GraceOutMinutes = 10,
                    OvertimeAfterMinutes = 480,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = true,
                    IsActive = true
                },
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-6DAY-OPS",
                    ShiftName = "6-Day Operations Shift (Sat–Thu • 08:00–16:00)",
                    ShiftNameAr = "نظام 6 أيام عمل (السبت – الخميس)",
                    ShiftType = "Fixed",
                    StartTime = "08:00",
                    EndTime = "16:00",
                    BreakMinutes = 45,
                    WorkingHoursPerDay = 7.25m,
                    WorkingWeekPreset = "SatThu",
                    RestDaysCsv = "Fri",
                    GraceInMinutes = 10,
                    GraceOutMinutes = 10,
                    OvertimeAfterMinutes = 450,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = false,
                    IsActive = true
                },
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-SPLIT-SITE",
                    ShiftName = "Split Client Support Shift (08:00–12:30 & 15:30–19:00)",
                    ShiftNameAr = "دوام فترتين منفصلتين",
                    ShiftType = "Split",
                    StartTime = "08:00",
                    EndTime = "19:00",
                    SplitSecondStartTime = "15:30",
                    SplitSecondEndTime = "19:00",
                    BreakMinutes = 180,
                    WorkingHoursPerDay = 8.00m,
                    WorkingWeekPreset = "SunThu",
                    RestDaysCsv = "Fri,Sat",
                    GraceInMinutes = 15,
                    GraceOutMinutes = 15,
                    OvertimeAfterMinutes = 480,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = false,
                    IsActive = true
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.ShiftDefinitions.AnyAsync(s => s.ShiftCode == "SHIFT-01-MORN", ct))
        {
            var rotatingSeeds = new[]
            {
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-01-MORN",
                    ShiftName = "First Shift — Morning (06:00–14:00)",
                    ShiftNameAr = "الوردية الأولى — صباحية",
                    ShiftType = "Rotating",
                    StartTime = "06:00",
                    EndTime = "14:00",
                    BreakMinutes = 0,
                    WorkingHoursPerDay = 8.00m,
                    WorkingWeekPreset = "SatThu",
                    RestDaysCsv = "Fri",
                    GraceInMinutes = 10,
                    GraceOutMinutes = 10,
                    OvertimeAfterMinutes = 480,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = false,
                    IsActive = true
                },
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-02-EVE",
                    ShiftName = "Second Shift — Evening (14:00–22:00)",
                    ShiftNameAr = "الوردية الثانية — مسائية",
                    ShiftType = "Rotating",
                    StartTime = "14:00",
                    EndTime = "22:00",
                    BreakMinutes = 0,
                    WorkingHoursPerDay = 8.00m,
                    WorkingWeekPreset = "SatThu",
                    RestDaysCsv = "Fri",
                    GraceInMinutes = 10,
                    GraceOutMinutes = 10,
                    OvertimeAfterMinutes = 480,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = false,
                    IsActive = true
                },
                new ShiftDefinition
                {
                    ShiftCode = "SHIFT-03-NIGHT",
                    ShiftName = "Third Shift — Night (22:00–06:00)",
                    ShiftNameAr = "الوردية الثالثة — ليلية",
                    ShiftType = "Rotating",
                    StartTime = "22:00",
                    EndTime = "06:00",
                    BreakMinutes = 0,
                    WorkingHoursPerDay = 8.00m,
                    WorkingWeekPreset = "SatThu",
                    RestDaysCsv = "Fri",
                    GraceInMinutes = 10,
                    GraceOutMinutes = 10,
                    OvertimeAfterMinutes = 480,
                    LatePenaltyPerHourFactor = 1.00m,
                    RamadanReducedHours = 6.00m,
                    IsDefault = false,
                    IsActive = true
                }
            };
            foreach (var rs in rotatingSeeds)
            {
                if (!await _db.ShiftDefinitions.AnyAsync(s => s.ShiftCode == rs.ShiftCode, ct))
                    _db.ShiftDefinitions.Add(rs);
            }
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.RamadanPeriods.AnyAsync(ct))
        {
            _db.RamadanPeriods.AddRange(
                new RamadanPeriod
                {
                    Year = 2026,
                    Title = "Ramadan 1447H — Statutory 6-Hour Workday (Bahrain & Kuwait)",
                    StartDate = new DateTime(2026, 2, 18),
                    EndDate = new DateTime(2026, 3, 19),
                    DailyCapHours = 6.00m,
                    WeeklyCapHours = 36.00m,
                    IsActive = true
                },
                new RamadanPeriod
                {
                    Year = 2027,
                    Title = "Ramadan 1448H — Statutory 6-Hour Workday (Bahrain & Kuwait)",
                    StartDate = new DateTime(2027, 2, 8),
                    EndDate = new DateTime(2027, 3, 9),
                    DailyCapHours = 6.00m,
                    WeeklyCapHours = 36.00m,
                    IsActive = true
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        var branches = await _db.Branches.AsNoTracking().OrderBy(b => b.Id).ToListAsync(ct);
        int defaultBr = branches.FirstOrDefault()?.Id ?? 1;
        int secondBr = branches.Skip(1).FirstOrDefault()?.Id ?? defaultBr;

        if (!await _db.BiometricDevices.AnyAsync(ct))
        {
            _db.BiometricDevices.AddRange(
                new BiometricDevice
                {
                    DeviceCode = "ZK-BH-HQ-01",
                    DeviceName = "Manama HQ Main Reception Terminal",
                    BrandMake = "ZKTeco",
                    ModelName = "SpeedFace V5L [ADMS]",
                    ConnectorMode = "ZKTeco_ADMS_Push",
                    ConnectionProtocol = "Push",
                    IpAddress = "192.168.10.201",
                    Port = 4370,
                    ApiEndpointUrl = "/api/v1/milestone2/devices/push",
                    ApiSecretKey = "ZK-ADMS-SECRET-2026",
                    BranchId = defaultBr,
                    LocationLabel = "Manama HQ Lobby",
                    PollIntervalMinutes = 5,
                    DedupWindowSeconds = 120,
                    IsActive = true,
                    LastSyncAtUtc = DateTime.UtcNow,
                    LastSyncStatus = "ADMS Push Listener Active"
                },
                new BiometricDevice
                {
                    DeviceCode = "HIK-BH-SEEF-02",
                    DeviceName = "Seef Delivery Hub Face Terminal",
                    BrandMake = "Hikvision",
                    ModelName = "DS-K1T671M [ISAPI]",
                    ConnectorMode = "Hikvision_ISAPI_Pull",
                    ConnectionProtocol = "Pull",
                    IpAddress = "192.168.20.115",
                    Port = 80,
                    ApiEndpointUrl = "http://192.168.20.115/ISAPI/AccessControl/AcsEvent",
                    ApiSecretKey = "HIK-ISAPI-2026",
                    BranchId = secondBr,
                    LocationLabel = "Seef Branch Gate",
                    PollIntervalMinutes = 10,
                    DedupWindowSeconds = 120,
                    IsActive = true,
                    LastSyncStatus = "ISAPI Pull Configured"
                },
                new BiometricDevice
                {
                    DeviceCode = "SUP-KW-03",
                    DeviceName = "Kuwait Operations Fingerprint Gate",
                    BrandMake = "Suprema",
                    ModelName = "BioStation 3 [BioStar API]",
                    ConnectorMode = "Suprema_BioStar_Pull",
                    ConnectionProtocol = "Pull",
                    IpAddress = "10.10.5.42",
                    Port = 443,
                    ApiEndpointUrl = "https://10.10.5.42/api/events/search",
                    ApiSecretKey = "SUP-BIOSTAR-2026",
                    BranchId = defaultBr,
                    LocationLabel = "Kuwait City Office",
                    PollIntervalMinutes = 15,
                    DedupWindowSeconds = 120,
                    IsActive = true,
                    LastSyncStatus = "BioStar Connector Ready"
                },
                new BiometricDevice
                {
                    DeviceCode = "MW-CSV-BRIDGE",
                    DeviceName = "Generic Middleware CSV / JSON Push Bridge",
                    BrandMake = "Generic",
                    ModelName = "Unified Attendance Webhook & CSV",
                    ConnectorMode = "Middleware_CSV_JSON_Push",
                    ConnectionProtocol = "CsvMiddleware",
                    IpAddress = "127.0.0.1",
                    Port = 5050,
                    ApiEndpointUrl = "/api/v1/milestone2/devices/push",
                    ApiSecretKey = "PROMPT-MW-BRIDGE-2026",
                    BranchId = defaultBr,
                    LocationLabel = "Cloud & Branch CSV Importer",
                    PollIntervalMinutes = 5,
                    DedupWindowSeconds = 120,
                    IsActive = true,
                    LastSyncAtUtc = DateTime.UtcNow,
                    LastSyncStatus = "JSON & CSV Ingestion Ready"
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        var emps = await _db.Employees.AsNoTracking().OrderBy(e => e.Id).ToListAsync(ct);
        var shifts = await _db.ShiftDefinitions.AsNoTracking().ToListAsync(ct);
        var stdShift = shifts.FirstOrDefault(s => s.ShiftCode == "SHIFT-GULF-STD") ?? shifts.First();

        if (!await _db.EmployeeShiftAssignments.AnyAsync(ct) && emps.Count > 0)
        {
            foreach (var e in emps)
            {
                _db.EmployeeShiftAssignments.Add(new EmployeeShiftAssignment
                {
                    EmployeeId = e.Id,
                    ShiftId = stdShift.Id,
                    EffectiveFrom = new DateTime(DateTime.UtcNow.Year, 1, 1),
                    RamadanEligible = true,
                    AssignedBy = "SystemSeed"
                });
            }
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.EmployeeDeviceMappings.AnyAsync(ct) && emps.Count > 0)
        {
            int pin = 1001;
            foreach (var e in emps)
            {
                _db.EmployeeDeviceMappings.Add(new EmployeeDeviceMapping
                {
                    EmployeeId = e.Id,
                    BiometricDeviceId = null, // Works across all configured devices
                    DeviceUserId = pin.ToString(CultureInfo.InvariantCulture),
                    IsActive = true
                });
                pin++;
            }
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.LeaveTypes.AnyAsync(ct))
        {
            _db.LeaveTypes.AddRange(
                new LeaveTypeConfig
                {
                    LeaveCode = "ANNUAL",
                    LeaveName = "Annual Paid Leave",
                    LeaveNameAr = "إجازة سنوية مدفوعة",
                    ApplicableJurisdiction = "All",
                    ApplicableGradeCode = "ALL",
                    AnnualDaysEntitlement = 30.000m,
                    MonthlyAccrualDays = 2.500m,
                    CarryForwardMaxDays = 15.000m,
                    CarryForwardExpiryMonths = 3,
                    AllowEncashment = true,
                    RequiresMedicalCertificateAfterDays = 0,
                    PayRule = "FullPay",
                    IsPaid = true,
                    AllowHalfDay = true,
                    IsActive = true
                },
                new LeaveTypeConfig
                {
                    LeaveCode = "SICK",
                    LeaveName = "Sick Leave (Medical Cert Required >= 1d)",
                    LeaveNameAr = "إجازة مرضية",
                    ApplicableJurisdiction = "All",
                    ApplicableGradeCode = "ALL",
                    AnnualDaysEntitlement = 15.000m,
                    MonthlyAccrualDays = 0m,
                    CarryForwardMaxDays = 0m,
                    CarryForwardExpiryMonths = 0,
                    AllowEncashment = false,
                    RequiresMedicalCertificateAfterDays = 1,
                    PayRule = "FullPay",
                    IsPaid = true,
                    AllowHalfDay = false,
                    IsActive = true
                },
                new LeaveTypeConfig
                {
                    LeaveCode = "HAJJ",
                    LeaveName = "Hajj Pilgrimage Leave (Bahrain Art. 64 / Kuwait)",
                    LeaveNameAr = "إجازة الحج",
                    ApplicableJurisdiction = "All",
                    ApplicableGradeCode = "ALL",
                    AnnualDaysEntitlement = 14.000m,
                    MonthlyAccrualDays = 0m,
                    CarryForwardMaxDays = 0m,
                    CarryForwardExpiryMonths = 0,
                    AllowEncashment = false,
                    RequiresMedicalCertificateAfterDays = 0,
                    PayRule = "FullPay",
                    IsPaid = true,
                    AllowHalfDay = false,
                    IsActive = true
                },
                new LeaveTypeConfig
                {
                    LeaveCode = "MATERNITY",
                    LeaveName = "Maternity Leave",
                    LeaveNameAr = "إجازة وضع",
                    ApplicableJurisdiction = "All",
                    ApplicableGradeCode = "ALL",
                    AnnualDaysEntitlement = 60.000m,
                    MonthlyAccrualDays = 0m,
                    CarryForwardMaxDays = 0m,
                    CarryForwardExpiryMonths = 0,
                    AllowEncashment = false,
                    RequiresMedicalCertificateAfterDays = 1,
                    PayRule = "FullPay",
                    IsPaid = true,
                    AllowHalfDay = false,
                    IsActive = true
                },
                new LeaveTypeConfig
                {
                    LeaveCode = "UNPAID",
                    LeaveName = "Unpaid Personal Leave",
                    LeaveNameAr = "إجازة بدون راتب",
                    ApplicableJurisdiction = "All",
                    ApplicableGradeCode = "ALL",
                    AnnualDaysEntitlement = 30.000m,
                    MonthlyAccrualDays = 0m,
                    CarryForwardMaxDays = 0m,
                    CarryForwardExpiryMonths = 0,
                    AllowEncashment = false,
                    RequiresMedicalCertificateAfterDays = 0,
                    PayRule = "Unpaid",
                    IsPaid = false,
                    AllowHalfDay = true,
                    IsActive = true
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        int currentYear = DateTime.UtcNow.Year;
        if (!await _db.EmployeeLeaveBalances.AnyAsync(ct) && emps.Count > 0)
        {
            var leaveTypes = await _db.LeaveTypes.AsNoTracking().Where(lt => lt.IsActive).ToListAsync(ct);
            int curMonth = DateTime.UtcNow.Month;
            foreach (var e in emps)
            {
                foreach (var lt in leaveTypes)
                {
                    decimal opening = lt.LeaveCode == "ANNUAL" ? 5.0m : 0m;
                    decimal accrued = lt.MonthlyAccrualDays > 0
                        ? Math.Round(lt.MonthlyAccrualDays * curMonth, 3)
                        : lt.AnnualDaysEntitlement;
                    _db.EmployeeLeaveBalances.Add(new EmployeeLeaveBalance
                    {
                        EmployeeId = e.Id,
                        LeaveTypeId = lt.Id,
                        LeaveYear = currentYear,
                        OpeningDays = opening,
                        AccruedDays = accrued,
                        CarryForwardDays = lt.LeaveCode == "ANNUAL" ? 4.0m : 0m,
                        TakenDays = 0m,
                        ExpiredDays = 0m,
                        AdjustmentDays = 0m,
                        AvailableDays = opening + accrued + (lt.LeaveCode == "ANNUAL" ? 4.0m : 0m),
                        LastAccruedMonth = $"{currentYear}-{curMonth:D2}"
                    });
                }
            }
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.BiometricRawPunches.AnyAsync(ct) && emps.Count >= 3)
        {
            var today = DateTime.UtcNow.Date;
            var seedDay = today.DayOfWeek == DayOfWeek.Friday || today.DayOfWeek == DayOfWeek.Saturday
                ? today.AddDays(-3)
                : today.AddDays(-1);
            var mappings = await _db.EmployeeDeviceMappings.AsNoTracking().ToListAsync(ct);

            var e1 = emps[0];
            var e2 = emps[1];
            var e3 = emps[2];
            var u1 = mappings.FirstOrDefault(m => m.EmployeeId == e1.Id)?.DeviceUserId ?? "1001";
            var u2 = mappings.FirstOrDefault(m => m.EmployeeId == e2.Id)?.DeviceUserId ?? "1002";
            var u3 = mappings.FirstOrDefault(m => m.EmployeeId == e3.Id)?.DeviceUserId ?? "1003";

            await IngestPunchesAsync(new List<BiometricPunchIngestItemDto>
            {
                new() { DeviceCode = "ZK-BH-HQ-01", DeviceUserId = u1, PunchTimeLocal = $"{IsoDate(seedDay)}T07:55:00", PunchDirection = "IN" },
                new() { DeviceCode = "ZK-BH-HQ-01", DeviceUserId = u1, PunchTimeLocal = $"{IsoDate(seedDay)}T17:12:00", PunchDirection = "OUT" },
                new() { DeviceCode = "ZK-BH-HQ-01", DeviceUserId = u2, PunchTimeLocal = $"{IsoDate(seedDay)}T08:28:00", PunchDirection = "IN" }, // Late by 28 mins
                new() { DeviceCode = "ZK-BH-HQ-01", DeviceUserId = u2, PunchTimeLocal = $"{IsoDate(seedDay)}T17:02:00", PunchDirection = "OUT" },
                new() { DeviceCode = "HIK-BH-SEEF-02", DeviceUserId = u3, PunchTimeLocal = $"{IsoDate(seedDay)}T08:04:00", PunchDirection = "IN" } // Missing OUT punch!
            }, "BiometricDevice", null, ct);
        }

        if (!await _db.LeaveRequests.AnyAsync(ct) && emps.Count >= 2)
        {
            var annual = await _db.LeaveTypes.FirstAsync(lt => lt.LeaveCode == "ANNUAL", ct);
            var start = DateTime.UtcNow.Date.AddDays(5);
            await SubmitLeaveRequestAsync(new SubmitLeaveRequestDto
            {
                EmployeeId = emps[0].Id,
                LeaveTypeId = annual.Id,
                FromDate = IsoDate(start),
                ToDate = IsoDate(start.AddDays(2)),
                Reason = "Scheduled annual family leave"
            }, "SystemSeed", ct);
        }
    }

    // ========================================================================
    // 1. SHIFTS, EFFECTIVE ASSIGNMENTS & RAMADAN RULES (REQ 3.4.05)
    // ========================================================================

    public async Task<List<ShiftDefinitionDto>> GetShiftsAsync(CancellationToken ct = default)
    {
        var list = await _db.ShiftDefinitions.AsNoTracking().OrderByDescending(s => s.IsDefault).ThenBy(s => s.ShiftCode).ToListAsync(ct);
        return list.Select(s => new ShiftDefinitionDto
        {
            Id = s.Id,
            ShiftCode = s.ShiftCode,
            ShiftName = s.ShiftName,
            ShiftNameAr = s.ShiftNameAr,
            ShiftType = s.ShiftType,
            StartTime = s.StartTime,
            EndTime = s.EndTime,
            SplitSecondStartTime = s.SplitSecondStartTime,
            SplitSecondEndTime = s.SplitSecondEndTime,
            BreakMinutes = s.BreakMinutes,
            WorkingHoursPerDay = s.WorkingHoursPerDay,
            WorkingWeekPreset = s.WorkingWeekPreset,
            RestDaysCsv = s.RestDaysCsv,
            GraceInMinutes = s.GraceInMinutes,
            GraceOutMinutes = s.GraceOutMinutes,
            OvertimeAfterMinutes = s.OvertimeAfterMinutes,
            LatePenaltyPerHourFactor = s.LatePenaltyPerHourFactor,
            RamadanReducedHours = s.RamadanReducedHours,
            IsDefault = s.IsDefault,
            IsActive = s.IsActive
        }).ToList();
    }

    public async Task<List<ShiftDefinitionDto>> SaveShiftAsync(SaveShiftDefinitionRequestDto req, string updatedBy, CancellationToken ct = default)
    {
        var code = (req.ShiftCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(req.ShiftName))
            throw new InvalidOperationException("Shift Code and Shift Name are required.");

        if (await _db.ShiftDefinitions.AnyAsync(s => s.Id != req.Id && s.ShiftCode == code, ct))
            throw new InvalidOperationException($"Shift Code '{code}' already exists.");

        if (req.IsDefault)
        {
            var others = await _db.ShiftDefinitions.Where(s => s.Id != req.Id && s.IsDefault).ToListAsync(ct);
            foreach (var o in others) o.IsDefault = false;
        }

        var preset = string.IsNullOrWhiteSpace(req.WorkingWeekPreset) ? "SunThu" : req.WorkingWeekPreset.Trim();
        var restCsv = NormalizeRestDaysForPreset(preset, req.RestDaysCsv);

        if (req.Id > 0)
        {
            var e = await _db.ShiftDefinitions.FirstOrDefaultAsync(s => s.Id == req.Id, ct)
                ?? throw new InvalidOperationException("Shift was not found.");
            e.ShiftCode = code;
            e.ShiftName = req.ShiftName.Trim();
            e.ShiftNameAr = string.IsNullOrWhiteSpace(req.ShiftNameAr) ? e.ShiftName : req.ShiftNameAr.Trim();
            e.ShiftType = string.IsNullOrWhiteSpace(req.ShiftType) ? "Fixed" : req.ShiftType.Trim();
            e.StartTime = string.IsNullOrWhiteSpace(req.StartTime) ? "08:00" : req.StartTime.Trim();
            e.EndTime = string.IsNullOrWhiteSpace(req.EndTime) ? "17:00" : req.EndTime.Trim();
            e.SplitSecondStartTime = req.SplitSecondStartTime;
            e.SplitSecondEndTime = req.SplitSecondEndTime;
            e.BreakMinutes = Math.Max(0, req.BreakMinutes);
            e.WorkingHoursPerDay = req.WorkingHoursPerDay > 0 ? req.WorkingHoursPerDay : 8m;
            e.WorkingWeekPreset = preset;
            e.RestDaysCsv = restCsv;
            e.GraceInMinutes = Math.Max(0, req.GraceInMinutes);
            e.GraceOutMinutes = Math.Max(0, req.GraceOutMinutes);
            e.OvertimeAfterMinutes = Math.Max(60, req.OvertimeAfterMinutes);
            e.LatePenaltyPerHourFactor = req.LatePenaltyPerHourFactor > 0 ? req.LatePenaltyPerHourFactor : 1m;
            e.RamadanReducedHours = req.RamadanReducedHours > 0 ? req.RamadanReducedHours : 6m;
            e.IsDefault = req.IsDefault;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.ShiftDefinitions.Add(new ShiftDefinition
            {
                ShiftCode = code,
                ShiftName = req.ShiftName.Trim(),
                ShiftNameAr = string.IsNullOrWhiteSpace(req.ShiftNameAr) ? req.ShiftName.Trim() : req.ShiftNameAr.Trim(),
                ShiftType = string.IsNullOrWhiteSpace(req.ShiftType) ? "Fixed" : req.ShiftType.Trim(),
                StartTime = string.IsNullOrWhiteSpace(req.StartTime) ? "08:00" : req.StartTime.Trim(),
                EndTime = string.IsNullOrWhiteSpace(req.EndTime) ? "17:00" : req.EndTime.Trim(),
                SplitSecondStartTime = req.SplitSecondStartTime,
                SplitSecondEndTime = req.SplitSecondEndTime,
                BreakMinutes = Math.Max(0, req.BreakMinutes),
                WorkingHoursPerDay = req.WorkingHoursPerDay > 0 ? req.WorkingHoursPerDay : 8m,
                WorkingWeekPreset = preset,
                RestDaysCsv = restCsv,
                GraceInMinutes = Math.Max(0, req.GraceInMinutes),
                GraceOutMinutes = Math.Max(0, req.GraceOutMinutes),
                OvertimeAfterMinutes = Math.Max(60, req.OvertimeAfterMinutes),
                LatePenaltyPerHourFactor = req.LatePenaltyPerHourFactor > 0 ? req.LatePenaltyPerHourFactor : 1m,
                RamadanReducedHours = req.RamadanReducedHours > 0 ? req.RamadanReducedHours : 6m,
                IsDefault = req.IsDefault,
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetShiftsAsync(ct);
    }

    public async Task<List<EmployeeShiftAssignmentDto>> GetShiftAssignmentsAsync(CancellationToken ct = default)
    {
        var assigns = await _db.EmployeeShiftAssignments.AsNoTracking().OrderByDescending(a => a.EffectiveFrom).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);
        var shifts = await _db.ShiftDefinitions.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);

        return assigns.Select(a =>
        {
            emps.TryGetValue(a.EmployeeId, out var emp);
            shifts.TryGetValue(a.ShiftId, out var sh);
            return new EmployeeShiftAssignmentDto
            {
                Id = a.Id,
                EmployeeId = a.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{a.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                ShiftId = a.ShiftId,
                ShiftCode = sh?.ShiftCode ?? string.Empty,
                ShiftName = sh?.ShiftName ?? string.Empty,
                WorkingWeekPreset = sh?.WorkingWeekPreset ?? "SunThu",
                RestDaysCsv = sh?.RestDaysCsv ?? "Fri,Sat",
                EffectiveFrom = IsoDate(a.EffectiveFrom),
                EffectiveTo = a.EffectiveTo.HasValue ? IsoDate(a.EffectiveTo.Value) : null,
                RamadanEligible = a.RamadanEligible
            };
        }).ToList();
    }

    public async Task<List<EmployeeShiftAssignmentDto>> AssignEmployeeShiftAsync(AssignEmployeeShiftRequestDto req, string assignedBy, CancellationToken ct = default)
    {
        if (req.EmployeeId <= 0 || req.ShiftId <= 0)
            throw new InvalidOperationException("Employee and Shift are required.");

        var effFrom = ParseDateOrDefault(req.EffectiveFrom, DateTime.UtcNow.Date);
        DateTime? effTo = string.IsNullOrWhiteSpace(req.EffectiveTo) ? null : ParseDateOrDefault(req.EffectiveTo, effFrom);

        var prevOpen = await _db.EmployeeShiftAssignments
            .Where(a => a.EmployeeId == req.EmployeeId && (a.EffectiveTo == null || a.EffectiveTo >= effFrom))
            .ToListAsync(ct);
        foreach (var p in prevOpen)
        {
            if (p.EffectiveFrom < effFrom)
                p.EffectiveTo = effFrom.AddDays(-1);
        }

        _db.EmployeeShiftAssignments.Add(new EmployeeShiftAssignment
        {
            EmployeeId = req.EmployeeId,
            ShiftId = req.ShiftId,
            EffectiveFrom = effFrom,
            EffectiveTo = effTo,
            RamadanEligible = req.RamadanEligible,
            AssignedBy = assignedBy,
            CreatedAtUtc = DateTime.UtcNow
        });

        await _db.SaveChangesWithAuditAsync(assignedBy, ct);
        return await GetShiftAssignmentsAsync(ct);
    }

    public async Task<List<EmployeeShiftAssignmentDto>> DeleteEmployeeShiftAssignmentAsync(int id, string actorName, CancellationToken ct = default)
    {
        var item = await _db.EmployeeShiftAssignments.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is not null)
        {
            _db.EmployeeShiftAssignments.Remove(item);
            await _db.SaveChangesWithAuditAsync(actorName, ct);
        }
        return await GetShiftAssignmentsAsync(ct);
    }

    public async Task<List<DepartmentShiftAssignmentDto>> GetDepartmentShiftAssignmentsAsync(CancellationToken ct = default)
    {
        var assigns = await _db.DepartmentShiftAssignments.AsNoTracking().OrderByDescending(a => a.EffectiveFrom).ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);
        var shifts = await _db.ShiftDefinitions.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);
        var empCounts = await _db.Employees.AsNoTracking()
            .Where(e => e.EmploymentStatus == "Active")
            .GroupBy(e => e.DepartmentId)
            .Select(g => new { DepartmentId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.DepartmentId, x => x.Count, ct);

        return assigns.Select(a =>
        {
            depts.TryGetValue(a.DepartmentId, out var dp);
            shifts.TryGetValue(a.ShiftId, out var sh);
            empCounts.TryGetValue(a.DepartmentId, out int cnt);
            return new DepartmentShiftAssignmentDto
            {
                Id = a.Id,
                DepartmentId = a.DepartmentId,
                DepartmentCode = dp?.DepartmentCode ?? $"DEPT-{a.DepartmentId}",
                DepartmentName = dp?.DepartmentName ?? $"Department #{a.DepartmentId}",
                ShiftId = a.ShiftId,
                ShiftCode = sh?.ShiftCode ?? "SHIFT",
                ShiftName = sh?.ShiftName ?? "Standard Shift",
                WorkingWeekPreset = sh?.WorkingWeekPreset ?? "SunThu",
                RestDaysCsv = sh?.RestDaysCsv ?? "Fri,Sat",
                EffectiveFrom = IsoDate(a.EffectiveFrom),
                EffectiveTo = a.EffectiveTo.HasValue ? IsoDate(a.EffectiveTo.Value) : null,
                RamadanEligible = a.RamadanEligible,
                ActiveEmployeeCount = cnt
            };
        }).ToList();
    }

    public async Task<List<DepartmentShiftAssignmentDto>> AssignDepartmentShiftAsync(AssignDepartmentShiftRequestDto req, string assignedBy, string actorRole, CancellationToken ct = default)
    {
        EnsureShiftRosterAdminRole(actorRole);
        if (req.DepartmentId <= 0 || req.ShiftId <= 0)
            throw new InvalidOperationException("Department and Shift are required.");

        var effFrom = ParseDateOrDefault(req.EffectiveFrom, DateTime.UtcNow.Date);
        DateTime? effTo = string.IsNullOrWhiteSpace(req.EffectiveTo) ? null : ParseDateOrDefault(req.EffectiveTo, effFrom);

        var prevOpen = await _db.DepartmentShiftAssignments
            .Where(a => a.DepartmentId == req.DepartmentId && (a.EffectiveTo == null || a.EffectiveTo >= effFrom))
            .ToListAsync(ct);
        foreach (var p in prevOpen)
        {
            if (p.EffectiveFrom < effFrom)
                p.EffectiveTo = effFrom.AddDays(-1);
            else if (p.EffectiveFrom == effFrom)
                _db.DepartmentShiftAssignments.Remove(p);
        }

        _db.DepartmentShiftAssignments.Add(new DepartmentShiftAssignment
        {
            DepartmentId = req.DepartmentId,
            ShiftId = req.ShiftId,
            EffectiveFrom = effFrom,
            EffectiveTo = effTo,
            RamadanEligible = req.RamadanEligible,
            AssignedBy = assignedBy,
            CreatedAtUtc = DateTime.UtcNow
        });

        if (req.ClearIndividualOverridesInDepartment)
        {
            var deptEmpIds = await _db.Employees.AsNoTracking()
                .Where(e => e.DepartmentId == req.DepartmentId)
                .Select(e => e.Id)
                .ToListAsync(ct);
            if (deptEmpIds.Count > 0)
            {
                var overridesToClose = await _db.EmployeeShiftAssignments
                    .Where(a => deptEmpIds.Contains(a.EmployeeId) && (a.EffectiveTo == null || a.EffectiveTo >= effFrom))
                    .ToListAsync(ct);
                foreach (var ov in overridesToClose)
                {
                    if (ov.EffectiveFrom < effFrom)
                        ov.EffectiveTo = effFrom.AddDays(-1);
                    else
                        _db.EmployeeShiftAssignments.Remove(ov);
                }
            }
        }

        await _db.SaveChangesWithAuditAsync(assignedBy, ct);
        return await GetDepartmentShiftAssignmentsAsync(ct);
    }

    public async Task<List<DepartmentShiftAssignmentDto>> DeleteDepartmentShiftAssignmentAsync(int id, string actorName, string actorRole, CancellationToken ct = default)
    {
        EnsureShiftRosterAdminRole(actorRole);
        var item = await _db.DepartmentShiftAssignments.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is not null)
        {
            _db.DepartmentShiftAssignments.Remove(item);
            await _db.SaveChangesWithAuditAsync(actorName, ct);
        }
        return await GetDepartmentShiftAssignmentsAsync(ct);
    }

    public async Task<List<ShiftRosterPlanDto>> GetShiftRosterPlansAsync(CancellationToken ct = default)
    {
        var plans = await _db.ShiftRosterPlans.AsNoTracking().OrderByDescending(p => p.StartDate).ThenByDescending(p => p.Id).ToListAsync(ct);
        var members = await _db.ShiftRosterEmployees.AsNoTracking().ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);
        var shifts = await _db.ShiftDefinitions.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);

        return plans.Select(p =>
        {
            var seqIds = ParseShiftSequence(p.ShiftSequenceJson);
            var seqLabels = seqIds.Select(sid => shifts.TryGetValue(sid, out var sh) ? $"{sh.ShiftCode} ({sh.StartTime}–{sh.EndTime})" : $"Shift #{sid}").ToList();
            var empIds = members.Where(m => m.ShiftRosterPlanId == p.Id).OrderBy(m => m.Id).Select(m => m.EmployeeId).ToList();
            var empLabels = empIds.Select(eid => emps.TryGetValue(eid, out var e) ? $"{e.EmployeeCode} — {e.FirstName} {e.LastName}".Trim() : $"Emp #{eid}").ToList();
            string deptName = p.DepartmentId.HasValue && depts.TryGetValue(p.DepartmentId.Value, out var dp) ? dp.DepartmentName : "Selected Employees";
            return new ShiftRosterPlanDto
            {
                Id = p.Id,
                RosterCode = p.RosterCode,
                RosterName = p.RosterName,
                DepartmentId = p.DepartmentId,
                DepartmentName = deptName,
                StartDate = IsoDate(p.StartDate),
                EndDate = IsoDate(p.EndDate),
                RotationIntervalDays = p.RotationIntervalDays,
                ShiftSequenceIds = seqIds,
                ShiftSequenceLabels = seqLabels,
                WeeklyOffDaysCsv = p.WeeklyOffDaysCsv,
                RamadanEligible = p.RamadanEligible,
                IsActive = p.IsActive,
                EmployeeIds = empIds,
                EmployeeLabels = empLabels,
                UpdatedBy = p.UpdatedBy
            };
        }).ToList();
    }

    public async Task<List<ShiftRosterPlanDto>> SaveShiftRosterPlanAsync(SaveShiftRosterPlanRequestDto req, string actorName, string actorRole, CancellationToken ct = default)
    {
        EnsureShiftRosterAdminRole(actorRole);
        if (string.IsNullOrWhiteSpace(req.RosterCode) || string.IsNullOrWhiteSpace(req.RosterName))
            throw new InvalidOperationException("Roster Code and Roster Name are required.");
        if (req.ShiftSequenceIds is null || req.ShiftSequenceIds.Count == 0)
            throw new InvalidOperationException("Select at least one Shift in the rotation sequence (e.g. Morning, Evening, Night).");
        if (req.EmployeeIds is null || req.EmployeeIds.Count == 0)
            throw new InvalidOperationException("Select at least one Employee to place on this Shift Roster.");

        var start = ParseDateOrDefault(req.StartDate, DateTime.UtcNow.Date);
        var end = ParseDateOrDefault(req.EndDate, start.AddMonths(1).AddDays(-1));
        if (end < start)
            throw new InvalidOperationException("Roster End Date must be on or after Start Date.");

        int interval = Math.Clamp(req.RotationIntervalDays, 1, 31);
        string weeklyOff = string.IsNullOrWhiteSpace(req.WeeklyOffDaysCsv) ? "Friday" : req.WeeklyOffDaysCsv.Trim();
        string seqJson = JsonSerializer.Serialize(req.ShiftSequenceIds.Where(id => id > 0).ToList());

        ShiftRosterPlan entity;
        if (req.Id > 0)
        {
            entity = await _db.ShiftRosterPlans.FirstOrDefaultAsync(x => x.Id == req.Id, ct)
                ?? throw new InvalidOperationException("Shift Roster Plan not found.");
        }
        else
        {
            string code = req.RosterCode.Trim().ToUpperInvariant();
            if (await _db.ShiftRosterPlans.AnyAsync(x => x.RosterCode == code, ct))
                throw new InvalidOperationException($"Roster Code '{code}' already exists.");
            entity = new ShiftRosterPlan
            {
                RosterCode = code,
                CreatedBy = actorName
            };
            _db.ShiftRosterPlans.Add(entity);
        }

        entity.RosterName = req.RosterName.Trim();
        entity.DepartmentId = req.DepartmentId;
        entity.StartDate = start;
        entity.EndDate = end;
        entity.RotationIntervalDays = interval;
        entity.ShiftSequenceJson = seqJson;
        entity.WeeklyOffDaysCsv = weeklyOff;
        entity.RamadanEligible = req.RamadanEligible;
        entity.IsActive = req.IsActive;
        entity.UpdatedBy = actorName;
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesWithAuditAsync(actorName, ct);

        var existingMembers = await _db.ShiftRosterEmployees.Where(m => m.ShiftRosterPlanId == entity.Id).ToListAsync(ct);
        _db.ShiftRosterEmployees.RemoveRange(existingMembers);
        foreach (int eid in req.EmployeeIds.Where(id => id > 0).Distinct())
        {
            _db.ShiftRosterEmployees.Add(new ShiftRosterEmployee
            {
                ShiftRosterPlanId = entity.Id,
                EmployeeId = eid,
                PhaseOffsetSteps = 0
            });
        }

        await _db.SaveChangesWithAuditAsync(actorName, ct);
        return await GetShiftRosterPlansAsync(ct);
    }

    public async Task<List<ShiftRosterPlanDto>> DeleteShiftRosterPlanAsync(int id, string actorName, string actorRole, CancellationToken ct = default)
    {
        EnsureShiftRosterAdminRole(actorRole);
        var plan = await _db.ShiftRosterPlans.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (plan is not null)
        {
            var members = await _db.ShiftRosterEmployees.Where(m => m.ShiftRosterPlanId == id).ToListAsync(ct);
            _db.ShiftRosterEmployees.RemoveRange(members);
            _db.ShiftRosterPlans.Remove(plan);
            await _db.SaveChangesWithAuditAsync(actorName, ct);
        }
        return await GetShiftRosterPlansAsync(ct);
    }

    public async Task<List<RosterScheduleRowDto>> GetRosterSchedulePreviewAsync(int rosterId, CancellationToken ct = default)
    {
        var plan = await _db.ShiftRosterPlans.AsNoTracking().FirstOrDefaultAsync(x => x.Id == rosterId, ct)
            ?? throw new InvalidOperationException("Shift Roster Plan not found.");
        var seqIds = ParseShiftSequence(plan.ShiftSequenceJson);
        if (seqIds.Count == 0) return new();

        var shifts = await _db.ShiftDefinitions.AsNoTracking().ToDictionaryAsync(s => s.Id, ct);
        var memberIds = await _db.ShiftRosterEmployees.AsNoTracking()
            .Where(m => m.ShiftRosterPlanId == rosterId)
            .Select(m => m.EmployeeId)
            .ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking()
            .Where(e => memberIds.Contains(e.Id))
            .OrderBy(e => e.EmployeeCode)
            .ToListAsync(ct);
        string empSummary = emps.Count == 0
            ? "No employees assigned"
            : string.Join(", ", emps.Select(e => $"{e.EmployeeCode} ({e.FirstName})"));

        int interval = Math.Max(1, plan.RotationIntervalDays);
        var rows = new List<RosterScheduleRowDto>();
        int cycleNum = 1;
        for (var cursor = plan.StartDate.Date; cursor <= plan.EndDate.Date; cursor = cursor.AddDays(interval))
        {
            var cycleEnd = cursor.AddDays(interval - 1);
            if (cycleEnd > plan.EndDate.Date) cycleEnd = plan.EndDate.Date;
            int seqIdx = (cycleNum - 1) % seqIds.Count;
            int shiftId = seqIds[seqIdx];
            shifts.TryGetValue(shiftId, out var sh);

            rows.Add(new RosterScheduleRowDto
            {
                Id = cycleNum,
                CycleNumber = cycleNum,
                CycleLabel = interval == 7 ? $"Week {cycleNum}" : $"Cycle {cycleNum} ({interval}d)",
                FromDate = IsoDate(cursor),
                ToDate = IsoDate(cycleEnd),
                ShiftId = shiftId,
                ShiftCode = sh?.ShiftCode ?? $"SHIFT-{shiftId}",
                ShiftName = sh?.ShiftName ?? "Assigned Shift",
                ShiftTiming = sh is not null ? $"{sh.StartTime}–{sh.EndTime}" : "08:00–17:00",
                WeeklyOffDaysCsv = plan.WeeklyOffDaysCsv,
                EmployeeSummary = empSummary
            });
            cycleNum++;
        }

        return rows;
    }

    /// <summary>
    /// Unified hierarchical Shift Resolver (Priority Order):
    /// 1) Active Shift Roster covering date (rotates Shift 1 -> 2 -> 3 with fixed Weekly Off)
    /// 2) Individual Employee Shift Assignment (overrides Department shift)
    /// 3) Department Shift Assignment (inherited by all employees in that Department)
    /// 4) Global Default Shift (IsDefault = true)
    /// </summary>
    private async Task<(ShiftDefinition? Shift, string RestDaysCsv, bool RamadanEligible, string ShiftSource)> ResolveEffectiveShiftForDateAsync(
        int employeeId,
        int departmentId,
        DateTime day,
        CancellationToken ct)
    {
        var d = day.Date;

        // 1. Check active Shift Roster Plan for this employee on date `d`
        var rosterMembership = await (
            from m in _db.ShiftRosterEmployees.AsNoTracking()
            join p in _db.ShiftRosterPlans.AsNoTracking() on m.ShiftRosterPlanId equals p.Id
            where m.EmployeeId == employeeId
                  && p.IsActive
                  && p.StartDate <= d
                  && p.EndDate >= d
            orderby p.UpdatedAtUtc descending, p.Id descending
            select new { Plan = p, Member = m }
        ).FirstOrDefaultAsync(ct);

        if (rosterMembership is not null)
        {
            var seqIds = ParseShiftSequence(rosterMembership.Plan.ShiftSequenceJson);
            if (seqIds.Count > 0)
            {
                int interval = Math.Max(1, rosterMembership.Plan.RotationIntervalDays);
                int daysSinceStart = Math.Max(0, (int)(d - rosterMembership.Plan.StartDate.Date).TotalDays);
                int cycleStep = (daysSinceStart / interval) + rosterMembership.Member.PhaseOffsetSteps;
                int seqIdx = ((cycleStep % seqIds.Count) + seqIds.Count) % seqIds.Count;
                int shiftId = seqIds[seqIdx];
                var rShift = await _db.ShiftDefinitions.AsNoTracking().FirstOrDefaultAsync(s => s.Id == shiftId, ct);
                if (rShift is not null)
                {
                    string weeklyOff = string.IsNullOrWhiteSpace(rosterMembership.Plan.WeeklyOffDaysCsv)
                        ? rShift.RestDaysCsv
                        : rosterMembership.Plan.WeeklyOffDaysCsv;
                    return (rShift, weeklyOff, rosterMembership.Plan.RamadanEligible, $"Roster ({rosterMembership.Plan.RosterCode} • Cycle {cycleStep + 1})");
                }
            }
        }

        // 2. Individual Employee Shift Assignment (overrides Department shift)
        var indAssign = await _db.EmployeeShiftAssignments.AsNoTracking()
            .Where(a => a.EmployeeId == employeeId && a.EffectiveFrom <= d && (a.EffectiveTo == null || a.EffectiveTo >= d))
            .OrderByDescending(a => a.EffectiveFrom)
            .ThenByDescending(a => a.Id)
            .FirstOrDefaultAsync(ct);

        if (indAssign is not null)
        {
            var iShift = await _db.ShiftDefinitions.AsNoTracking().FirstOrDefaultAsync(s => s.Id == indAssign.ShiftId, ct);
            if (iShift is not null)
                return (iShift, iShift.RestDaysCsv, indAssign.RamadanEligible, "Individual");
        }

        // 3. Department Shift Assignment (all employees under Department inherit automatically)
        if (departmentId > 0)
        {
            var deptAssign = await _db.DepartmentShiftAssignments.AsNoTracking()
                .Where(a => a.DepartmentId == departmentId && a.EffectiveFrom <= d && (a.EffectiveTo == null || a.EffectiveTo >= d))
                .OrderByDescending(a => a.EffectiveFrom)
                .ThenByDescending(a => a.Id)
                .FirstOrDefaultAsync(ct);

            if (deptAssign is not null)
            {
                var dShift = await _db.ShiftDefinitions.AsNoTracking().FirstOrDefaultAsync(s => s.Id == deptAssign.ShiftId, ct);
                if (dShift is not null)
                    return (dShift, dShift.RestDaysCsv, deptAssign.RamadanEligible, "Department");
            }
        }

        // 4. Fallback Global Default Shift
        var defShift = await _db.ShiftDefinitions.AsNoTracking().FirstOrDefaultAsync(s => s.IsDefault, ct);
        return (defShift, defShift?.RestDaysCsv ?? "Fri,Sat", true, "Default");
    }

    public async Task<List<RamadanPeriodDto>> GetRamadanPeriodsAsync(CancellationToken ct = default)
    {
        var list = await _db.RamadanPeriods.AsNoTracking().OrderByDescending(r => r.Year).ToListAsync(ct);
        return list.Select(r => new RamadanPeriodDto
        {
            Id = r.Id,
            Year = r.Year,
            Title = r.Title,
            StartDate = IsoDate(r.StartDate),
            EndDate = IsoDate(r.EndDate),
            DailyCapHours = r.DailyCapHours,
            WeeklyCapHours = r.WeeklyCapHours,
            IsActive = r.IsActive
        }).ToList();
    }

    public async Task<List<RamadanPeriodDto>> SaveRamadanPeriodAsync(RamadanPeriodDto req, string updatedBy, CancellationToken ct = default)
    {
        var start = ParseDateOrDefault(req.StartDate, DateTime.UtcNow.Date);
        var end = ParseDateOrDefault(req.EndDate, start.AddDays(29));
        if (end < start) throw new InvalidOperationException("Ramadan End Date must be after Start Date.");

        if (req.Id > 0)
        {
            var r = await _db.RamadanPeriods.FirstOrDefaultAsync(x => x.Id == req.Id, ct)
                ?? throw new InvalidOperationException("Ramadan Period not found.");
            r.Year = req.Year > 0 ? req.Year : start.Year;
            r.Title = req.Title.Trim();
            r.StartDate = start;
            r.EndDate = end;
            r.DailyCapHours = req.DailyCapHours > 0 ? req.DailyCapHours : 6m;
            r.WeeklyCapHours = req.WeeklyCapHours > 0 ? req.WeeklyCapHours : 36m;
            r.IsActive = req.IsActive;
        }
        else
        {
            _db.RamadanPeriods.Add(new RamadanPeriod
            {
                Year = req.Year > 0 ? req.Year : start.Year,
                Title = req.Title.Trim(),
                StartDate = start,
                EndDate = end,
                DailyCapHours = req.DailyCapHours > 0 ? req.DailyCapHours : 6m,
                WeeklyCapHours = req.WeeklyCapHours > 0 ? req.WeeklyCapHours : 36m,
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetRamadanPeriodsAsync(ct);
    }

    // ========================================================================
    // 2. BIOMETRIC DEVICES, PUSH/PULL CONNECTOR, CSV IMPORT & GPS (REQ 3.4.01-03, 3.4.11)
    // ========================================================================

    public async Task<List<BiometricDeviceDto>> GetBiometricDevicesAsync(CancellationToken ct = default)
    {
        var devices = await _db.BiometricDevices.AsNoTracking().OrderBy(d => d.DeviceCode).ToListAsync(ct);
        var branches = await _db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);

        return devices.Select(d =>
        {
            branches.TryGetValue(d.BranchId, out var br);
            return new BiometricDeviceDto
            {
                Id = d.Id,
                DeviceCode = d.DeviceCode,
                DeviceName = d.DeviceName,
                BrandMake = d.BrandMake,
                ModelName = d.ModelName,
                ConnectorMode = d.ConnectorMode,
                ConnectionProtocol = d.ConnectionProtocol,
                IpAddress = d.IpAddress,
                Port = d.Port,
                ApiEndpointUrl = d.ApiEndpointUrl,
                ApiSecretKey = d.ApiSecretKey,
                BranchId = d.BranchId,
                BranchName = br?.BranchName ?? $"Branch #{d.BranchId}",
                LocationLabel = d.LocationLabel,
                PollIntervalMinutes = d.PollIntervalMinutes,
                DedupWindowSeconds = d.DedupWindowSeconds,
                IsActive = d.IsActive,
                LastSyncAtUtc = d.LastSyncAtUtc?.ToString("O"),
                LastSyncStatus = d.LastSyncStatus
            };
        }).ToList();
    }

    public async Task<List<BiometricDeviceDto>> SaveBiometricDeviceAsync(BiometricDeviceDto req, string updatedBy, CancellationToken ct = default)
    {
        var code = (req.DeviceCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(req.DeviceName))
            throw new InvalidOperationException("Device Code and Device Name are required.");

        if (await _db.BiometricDevices.AnyAsync(d => d.Id != req.Id && d.DeviceCode == code, ct))
            throw new InvalidOperationException($"Device Code '{code}' already exists.");

        if (req.Id > 0)
        {
            var e = await _db.BiometricDevices.FirstOrDefaultAsync(d => d.Id == req.Id, ct)
                ?? throw new InvalidOperationException("Biometric Device not found.");
            e.DeviceCode = code;
            e.DeviceName = req.DeviceName.Trim();
            e.BrandMake = req.BrandMake.Trim();
            e.ModelName = req.ModelName.Trim();
            e.ConnectorMode = req.ConnectorMode.Trim();
            e.ConnectionProtocol = req.ConnectionProtocol.Trim();
            e.IpAddress = req.IpAddress.Trim();
            e.Port = req.Port > 0 ? req.Port : 4370;
            e.ApiEndpointUrl = req.ApiEndpointUrl.Trim();
            e.ApiSecretKey = req.ApiSecretKey.Trim();
            e.BranchId = req.BranchId > 0 ? req.BranchId : 1;
            e.LocationLabel = req.LocationLabel.Trim();
            e.PollIntervalMinutes = Math.Max(1, req.PollIntervalMinutes);
            e.DedupWindowSeconds = Math.Max(10, req.DedupWindowSeconds);
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.BiometricDevices.Add(new BiometricDevice
            {
                DeviceCode = code,
                DeviceName = req.DeviceName.Trim(),
                BrandMake = string.IsNullOrWhiteSpace(req.BrandMake) ? "ZKTeco" : req.BrandMake.Trim(),
                ModelName = req.ModelName.Trim(),
                ConnectorMode = string.IsNullOrWhiteSpace(req.ConnectorMode) ? "ZKTeco_ADMS_Push" : req.ConnectorMode.Trim(),
                ConnectionProtocol = string.IsNullOrWhiteSpace(req.ConnectionProtocol) ? "Push" : req.ConnectionProtocol.Trim(),
                IpAddress = req.IpAddress.Trim(),
                Port = req.Port > 0 ? req.Port : 4370,
                ApiEndpointUrl = req.ApiEndpointUrl.Trim(),
                ApiSecretKey = string.IsNullOrWhiteSpace(req.ApiSecretKey) ? "PROMPT-DEV-KEY-2026" : req.ApiSecretKey.Trim(),
                BranchId = req.BranchId > 0 ? req.BranchId : 1,
                LocationLabel = req.LocationLabel.Trim(),
                PollIntervalMinutes = Math.Max(1, req.PollIntervalMinutes),
                DedupWindowSeconds = Math.Max(10, req.DedupWindowSeconds),
                IsActive = req.IsActive,
                LastSyncStatus = "Configured"
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBiometricDevicesAsync(ct);
    }

    public async Task<List<BiometricDeviceDto>> DeleteBiometricDeviceAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var dev = await _db.BiometricDevices.FirstOrDefaultAsync(d => d.Id == id, ct)
            ?? throw new InvalidOperationException("Biometric Device not found.");
        _db.BiometricDevices.Remove(dev);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBiometricDevicesAsync(ct);
    }

    public async Task<List<EmployeeDeviceMappingDto>> GetDeviceMappingsAsync(CancellationToken ct = default)
    {
        var maps = await _db.EmployeeDeviceMappings.AsNoTracking().OrderBy(m => m.DeviceUserId).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);
        var devs = await _db.BiometricDevices.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);

        return maps.Select(m =>
        {
            emps.TryGetValue(m.EmployeeId, out var emp);
            var devCode = m.BiometricDeviceId.HasValue && devs.TryGetValue(m.BiometricDeviceId.Value, out var dv)
                ? dv.DeviceCode
                : "ALL DEVICES";
            return new EmployeeDeviceMappingDto
            {
                Id = m.Id,
                EmployeeId = m.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{m.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                BiometricDeviceId = m.BiometricDeviceId,
                DeviceCode = devCode,
                DeviceUserId = m.DeviceUserId,
                IsActive = m.IsActive
            };
        }).ToList();
    }

    public async Task<List<EmployeeDeviceMappingDto>> SaveDeviceMappingAsync(SaveEmployeeDeviceMappingRequestDto req, string updatedBy, CancellationToken ct = default)
    {
        var pin = (req.DeviceUserId ?? string.Empty).Trim();
        if (req.EmployeeId <= 0 || string.IsNullOrWhiteSpace(pin))
            throw new InvalidOperationException("Employee and Device User ID (PIN) are required.");

        if (await _db.EmployeeDeviceMappings.AnyAsync(m => m.Id != req.Id && m.DeviceUserId == pin && m.BiometricDeviceId == req.BiometricDeviceId, ct))
            throw new InvalidOperationException($"Device User ID '{pin}' is already mapped on that scope.");

        if (req.Id.HasValue && req.Id.Value > 0)
        {
            var e = await _db.EmployeeDeviceMappings.FirstOrDefaultAsync(m => m.Id == req.Id.Value, ct)
                ?? throw new InvalidOperationException("Device Mapping not found.");
            e.EmployeeId = req.EmployeeId;
            e.BiometricDeviceId = req.BiometricDeviceId;
            e.DeviceUserId = pin;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.EmployeeDeviceMappings.Add(new EmployeeDeviceMapping
            {
                EmployeeId = req.EmployeeId,
                BiometricDeviceId = req.BiometricDeviceId,
                DeviceUserId = pin,
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetDeviceMappingsAsync(ct);
    }

    public async Task<List<BiometricRawPunchDto>> GetRecentRawPunchesAsync(int top = 100, CancellationToken ct = default)
    {
        var punches = await _db.BiometricRawPunches.AsNoTracking()
            .OrderByDescending(p => p.PunchTimeLocal)
            .ThenByDescending(p => p.Id)
            .Take(Math.Clamp(top, 10, 500))
            .ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);

        return punches.Select(p =>
        {
            var emp = p.EmployeeId.HasValue && emps.TryGetValue(p.EmployeeId.Value, out var found) ? found : null;
            return new BiometricRawPunchDto
            {
                Id = p.Id,
                DeviceCode = p.DeviceCode,
                DeviceUserId = p.DeviceUserId,
                EmployeeId = p.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? string.Empty,
                EmployeeName = emp is null ? (string.IsNullOrEmpty(p.DeviceUserId) ? "Unmapped" : $"PIN {p.DeviceUserId}") : $"{emp.FirstName} {emp.LastName}".Trim(),
                PunchTimeLocal = p.PunchTimeLocal.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                PunchDirection = p.PunchDirection,
                CaptureSource = p.CaptureSource,
                Latitude = p.Latitude,
                Longitude = p.Longitude,
                LocationLabel = p.LocationLabel,
                IsDuplicateIgnored = p.IsDuplicateIgnored,
                DuplicateReason = p.DuplicateReason,
                ProcessedStatus = p.ProcessedStatus,
                RawPayloadNote = p.RawPayloadNote
            };
        }).ToList();
    }

    public async Task<BiometricDeviceDto> PollDeviceNowAsync(int deviceId, string triggeredBy, CancellationToken ct = default)
    {
        var dev = await _db.BiometricDevices.FirstOrDefaultAsync(d => d.Id == deviceId, ct)
            ?? throw new InvalidOperationException("Biometric Device not found.");

        string syncStatus;
        if (string.Equals(dev.ConnectionProtocol, "Push", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(dev.ConnectionProtocol, "CsvMiddleware", StringComparison.OrdinalIgnoreCase))
        {
            syncStatus = $"{dev.ConnectorMode}: Endpoint active & listening ({triggeredBy})";
        }
        else if (!string.IsNullOrWhiteSpace(dev.IpAddress) && dev.Port > 0)
        {
            try
            {
                using var tcp = new TcpClient();
                using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                cts.CancelAfter(1500);
                await tcp.ConnectAsync(dev.IpAddress, dev.Port, cts.Token);
                syncStatus = $"{dev.BrandMake} TCP {dev.IpAddress}:{dev.Port} Connected & Synced";
            }
            catch
            {
                syncStatus = $"Device offline on LAN ({dev.IpAddress}:{dev.Port}) — Push/CSV fallback ready";
            }
        }
        else
        {
            syncStatus = "Connector heartbeat checked";
        }

        dev.LastSyncAtUtc = DateTime.UtcNow;
        dev.LastSyncStatus = syncStatus;
        await _db.SaveChangesWithAuditAsync(triggeredBy, ct);

        return (await GetBiometricDevicesAsync(ct)).First(d => d.Id == deviceId);
    }

    public async Task<List<BiometricRawPunchDto>> IngestPunchesAsync(
        List<BiometricPunchIngestItemDto> punches,
        string captureSource,
        string? deviceSecretKey,
        CancellationToken ct = default)
    {
        var devices = await _db.BiometricDevices.ToListAsync(ct);
        var mappings = await _db.EmployeeDeviceMappings.AsNoTracking().Where(m => m.IsActive).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToListAsync(ct);

        var touchedPairs = new HashSet<(int EmpId, DateTime Date)>();
        var insertedIds = new List<int>();

        foreach (var item in punches)
        {
            var devCode = (item.DeviceCode ?? string.Empty).Trim().ToUpperInvariant();
            var device = devices.FirstOrDefault(d => d.DeviceCode.Equals(devCode, StringComparison.OrdinalIgnoreCase));

            if (!string.IsNullOrWhiteSpace(deviceSecretKey) && device is not null && !string.IsNullOrWhiteSpace(device.ApiSecretKey))
            {
                if (!string.Equals(deviceSecretKey.Trim(), device.ApiSecretKey, StringComparison.Ordinal))
                    throw new UnauthorizedAccessException($"Invalid API secret key for biometric device '{device.DeviceCode}'.");
            }

            if (!DateTime.TryParse(item.PunchTimeLocal, CultureInfo.InvariantCulture, DateTimeStyles.None, out var localTime))
                continue;

            int? empId = null;
            if (!string.IsNullOrWhiteSpace(item.EmployeeCode))
            {
                empId = emps.FirstOrDefault(e => e.EmployeeCode.Equals(item.EmployeeCode.Trim(), StringComparison.OrdinalIgnoreCase))?.Id;
            }
            if (!empId.HasValue && !string.IsNullOrWhiteSpace(item.DeviceUserId))
            {
                var pin = item.DeviceUserId.Trim();
                var specificMap = device is not null
                    ? mappings.FirstOrDefault(m => m.DeviceUserId == pin && m.BiometricDeviceId == device.Id)
                    : null;
                var globalMap = mappings.FirstOrDefault(m => m.DeviceUserId == pin && m.BiometricDeviceId == null);
                empId = specificMap?.EmployeeId ?? globalMap?.EmployeeId;
            }

            int dedupWindow = device?.DedupWindowSeconds ?? 120;
            bool isDup = false;
            string dupReason = string.Empty;

            if (empId.HasValue)
            {
                var winStart = localTime.AddSeconds(-dedupWindow);
                var winEnd = localTime.AddSeconds(dedupWindow);
                isDup = await _db.BiometricRawPunches.AnyAsync(p =>
                    !p.IsDuplicateIgnored &&
                    p.EmployeeId == empId.Value &&
                    p.PunchTimeLocal >= winStart &&
                    p.PunchTimeLocal <= winEnd, ct);
                if (isDup) dupReason = $"Ignored duplicate punch within {dedupWindow}s debounce window";
            }

            var raw = new BiometricRawPunch
            {
                BiometricDeviceId = device?.Id,
                DeviceCode = device?.DeviceCode ?? (string.IsNullOrWhiteSpace(devCode) ? "PUSH-GATEWAY" : devCode),
                DeviceUserId = item.DeviceUserId?.Trim() ?? string.Empty,
                EmployeeId = empId,
                PunchTimeUtc = localTime.AddHours(-3),
                PunchTimeLocal = localTime,
                PunchDirection = string.IsNullOrWhiteSpace(item.PunchDirection) ? "Auto" : item.PunchDirection.Trim().ToUpperInvariant(),
                CaptureSource = captureSource,
                LocationLabel = device?.LocationLabel ?? captureSource,
                IsDuplicateIgnored = isDup,
                DuplicateReason = dupReason,
                ProcessedStatus = isDup ? "DuplicateIgnored" : (empId.HasValue ? "Paired" : "UnmappedDeviceUser"),
                RawPayloadNote = item.RawPayloadNote ?? string.Empty,
                CreatedAtUtc = DateTime.UtcNow
            };
            _db.BiometricRawPunches.Add(raw);

            if (device is not null)
            {
                device.LastSyncAtUtc = DateTime.UtcNow;
                device.LastSyncStatus = $"Last punch ingested at {localTime:yyyy-MM-dd HH:mm}";
            }

            await _db.SaveChangesAsync(ct);
            insertedIds.Add(raw.Id);

            if (!isDup && empId.HasValue)
            {
                touchedPairs.Add((empId.Value, localTime.Date));
            }
        }

        foreach (var (eid, dt) in touchedPairs)
        {
            await PairEmployeeDayAsync(eid, dt, ct);
        }

        var allRecent = await GetRecentRawPunchesAsync(150, ct);
        return allRecent.Where(x => insertedIds.Contains(x.Id)).ToList();
    }

    public async Task<BiometricRawPunchDto> RecordMobileGpsCheckInAsync(MobileGpsCheckInRequestDto req, string recordedBy, string actorRole, CancellationToken ct = default)
    {
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee was not found.");

        bool hasCustomOverride = !string.IsNullOrWhiteSpace(req.AttendanceDate)
            || !string.IsNullOrWhiteSpace(req.FixedInTime)
            || !string.IsNullOrWhiteSpace(req.FixedOutTime)
            || string.Equals(req.PunchDirection, "BOTH", StringComparison.OrdinalIgnoreCase);

        bool isSuperOrAdmin = string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(actorRole, "Admin", StringComparison.OrdinalIgnoreCase);

        if (hasCustomOverride && !isSuperOrAdmin)
            throw new InvalidOperationException("Access Denied: Only SuperAdmin or Admin can specify fixed IN/OUT date or times on Mobile GPS Check-In.");

        var nowLocal = DateTime.UtcNow.AddHours(3); // Bahrain / Kuwait UTC+3
        var targetDate = string.IsNullOrWhiteSpace(req.AttendanceDate)
            ? nowLocal.Date
            : ParseDateOrDefault(req.AttendanceDate, nowLocal.Date);

        if (hasCustomOverride)
        {
            bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
                l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
                l.PeriodYear == targetDate.Year && l.PeriodMonth == targetDate.Month, ct);
            if (locked && !string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException($"Attendance period {targetDate:yyyy-MM} is locked at Payroll Cut-Off (Req 3.4.10).");
        }

        string locLabel = string.IsNullOrWhiteSpace(req.LocationLabel)
            ? $"GPS ({req.Latitude:F4}, {req.Longitude:F4})"
            : req.LocationLabel.Trim();
        string rawDir = (req.PunchDirection ?? "IN").Trim().ToUpperInvariant();

        var createdPunches = new List<BiometricRawPunch>();

        void AddGpsPunch(string punchDir, DateTime localDt)
        {
            var item = new BiometricRawPunch
            {
                BiometricDeviceId = null,
                DeviceCode = "MOBILE-GPS",
                DeviceUserId = emp.EmployeeCode,
                EmployeeId = emp.Id,
                PunchTimeUtc = localDt.AddHours(-3),
                PunchTimeLocal = localDt,
                PunchDirection = punchDir,
                CaptureSource = "MobileGps",
                Latitude = req.Latitude,
                Longitude = req.Longitude,
                LocationLabel = locLabel,
                ProcessedStatus = "Paired",
                RawPayloadNote = req.Notes ?? string.Empty,
                CreatedAtUtc = DateTime.UtcNow
            };
            _db.BiometricRawPunches.Add(item);
            createdPunches.Add(item);
        }

        if (rawDir == "BOTH")
        {
            if (!TimeSpan.TryParse(req.FixedInTime, out var inTs) || !TimeSpan.TryParse(req.FixedOutTime, out var outTs))
                throw new InvalidOperationException("Both Check-IN Time and Check-OUT Time (HH:mm) are required when recording Both IN & OUT.");

            DateTime inLocal = targetDate.Add(inTs);
            DateTime outLocal = outTs <= inTs ? targetDate.AddDays(1).Add(outTs) : targetDate.Add(outTs);
            AddGpsPunch("IN", inLocal);
            AddGpsPunch("OUT", outLocal);
        }
        else if (rawDir == "OUT")
        {
            DateTime outLocal = !string.IsNullOrWhiteSpace(req.FixedOutTime) && TimeSpan.TryParse(req.FixedOutTime, out var outTs)
                ? targetDate.Add(outTs)
                : (!string.IsNullOrWhiteSpace(req.AttendanceDate) ? targetDate.Add(nowLocal.TimeOfDay) : nowLocal);
            AddGpsPunch("OUT", outLocal);
        }
        else
        {
            DateTime inLocal = !string.IsNullOrWhiteSpace(req.FixedInTime) && TimeSpan.TryParse(req.FixedInTime, out var inTs)
                ? targetDate.Add(inTs)
                : (!string.IsNullOrWhiteSpace(req.AttendanceDate) ? targetDate.Add(nowLocal.TimeOfDay) : nowLocal);
            AddGpsPunch("IN", inLocal);
        }

        await _db.SaveChangesWithAuditAsync(recordedBy, ct);
        await PairEmployeeDayAsync(emp.Id, targetDate, ct);

        int lastId = createdPunches.Last().Id;
        return (await GetRecentRawPunchesAsync(30, ct)).First(x => x.Id == lastId);
    }

    public async Task<BiometricRawPunchDto> UpdateRawPunchAsync(int id, UpdateRawPunchRequestDto req, string actorName, string actorRole, CancellationToken ct = default)
    {
        bool isSuperOrAdmin = string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(actorRole, "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isSuperOrAdmin)
            throw new InvalidOperationException("Access Denied: Only SuperAdmin or Admin can edit punch records.");

        var punch = await _db.BiometricRawPunches.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new InvalidOperationException("Punch record not found.");

        if (req.EmployeeId <= 0)
            throw new InvalidOperationException("Employee is required.");
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee was not found.");

        var prevEmpId = punch.EmployeeId;
        var prevDate = punch.PunchTimeLocal.Date;

        var newDate = ParseDateOrDefault(req.PunchDate, prevDate);
        if (!TimeSpan.TryParse(req.PunchTime, out var newTime))
            throw new InvalidOperationException("Valid Punch Time (HH:mm) is required.");
        var newLocalDt = newDate.Add(newTime);

        bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
            l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
            ((l.PeriodYear == newDate.Year && l.PeriodMonth == newDate.Month) ||
             (l.PeriodYear == prevDate.Year && l.PeriodMonth == prevDate.Month)), ct);
        if (locked && !string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"Attendance period {newDate:yyyy-MM} is locked at Payroll Cut-Off (Req 3.4.10).");

        string dir = string.IsNullOrWhiteSpace(req.PunchDirection)
            ? punch.PunchDirection
            : req.PunchDirection.Trim().ToUpperInvariant();

        punch.EmployeeId = emp.Id;
        punch.DeviceUserId = emp.EmployeeCode;
        punch.PunchTimeLocal = newLocalDt;
        punch.PunchTimeUtc = newLocalDt.AddHours(-3);
        punch.PunchDirection = dir == "IN" || dir == "OUT" ? dir : "Auto";
        if (req.Latitude.HasValue) punch.Latitude = req.Latitude.Value;
        if (req.Longitude.HasValue) punch.Longitude = req.Longitude.Value;
        if (!string.IsNullOrWhiteSpace(req.LocationLabel)) punch.LocationLabel = req.LocationLabel.Trim();
        if (req.Notes is not null) punch.RawPayloadNote = req.Notes.Trim();
        punch.IsDuplicateIgnored = req.IsDuplicateIgnored;
        punch.ProcessedStatus = req.IsDuplicateIgnored ? "DuplicateIgnored" : "Paired";
        if (!req.IsDuplicateIgnored) punch.DuplicateReason = string.Empty;

        await _db.SaveChangesWithAuditAsync(actorName, ct);

        await PairEmployeeDayAsync(emp.Id, newDate, ct);
        if (prevEmpId.HasValue && (prevEmpId.Value != emp.Id || prevDate != newDate))
        {
            await PairEmployeeDayAsync(prevEmpId.Value, prevDate, ct);
        }

        return (await GetRecentRawPunchesAsync(100, ct)).First(x => x.Id == punch.Id);
    }

    public async Task<AttendanceCsvImportResultDto> ValidateOrImportAttendanceCsvAsync(
        AttendanceCsvImportRequestDto req,
        string uploadedBy,
        CancellationToken ct = default)
    {
        var emps = await _db.Employees.AsNoTracking().ToListAsync(ct);
        var maps = await _db.EmployeeDeviceMappings.AsNoTracking().Where(m => m.IsActive).ToListAsync(ct);
        var devices = await _db.BiometricDevices.AsNoTracking().ToListAsync(ct);
        var locks = await _db.AttendancePeriodLocks.AsNoTracking().Where(l => l.IsLocked).ToListAsync(ct);

        var errors = new List<AttendanceCsvValidationErrorDto>();
        var validIngests = new List<BiometricPunchIngestItemDto>();
        int validRowCount = 0;
        int invalidRowCount = 0;

        foreach (var row in req.Rows)
        {
            bool rowBad = false;
            void AddErr(string col, string msg)
            {
                rowBad = true;
                errors.Add(new AttendanceCsvValidationErrorDto
                {
                    RowNumber = row.RowNumber,
                    EmployeeCode = row.EmployeeCode,
                    FieldName = col,
                    ErrorMessage = msg
                });
            }

            EmployeeMaster? emp = null;
            if (!string.IsNullOrWhiteSpace(row.EmployeeCode))
                emp = emps.FirstOrDefault(e => e.EmployeeCode.Equals(row.EmployeeCode.Trim(), StringComparison.OrdinalIgnoreCase));
            if (emp is null && !string.IsNullOrWhiteSpace(row.DeviceUserId))
            {
                var map = maps.FirstOrDefault(m => m.DeviceUserId == row.DeviceUserId.Trim());
                if (map is not null) emp = emps.FirstOrDefault(e => e.Id == map.EmployeeId);
            }
            if (emp is null)
                AddErr("EmployeeCode", $"Employee '{row.EmployeeCode}' (PIN '{row.DeviceUserId}') not found in Employee Master / Device Map.");

            if (!DateTime.TryParseExact(row.AttendanceDate?.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var attDate))
                AddErr("AttendanceDate", $"Invalid date '{row.AttendanceDate}'. Expected YYYY-MM-DD.");

            TimeSpan? inTs = null;
            TimeSpan? outTs = null;
            if (!string.IsNullOrWhiteSpace(row.InTime))
            {
                if (TimeSpan.TryParse(row.InTime.Trim(), out var parsedIn)) inTs = parsedIn;
                else AddErr("InTime", $"Invalid IN time '{row.InTime}'. Expected HH:mm.");
            }
            if (!string.IsNullOrWhiteSpace(row.OutTime))
            {
                if (TimeSpan.TryParse(row.OutTime.Trim(), out var parsedOut)) outTs = parsedOut;
                else AddErr("OutTime", $"Invalid OUT time '{row.OutTime}'. Expected HH:mm.");
            }
            if (inTs is null && outTs is null)
                AddErr("InTime", "Provide at least InTime or OutTime.");

            if (emp is not null && attDate != default)
            {
                bool locked = locks.Any(l =>
                    l.CompanyId == emp.CompanyId &&
                    (l.BranchId == null || l.BranchId == emp.BranchId) &&
                    l.PeriodYear == attDate.Year &&
                    l.PeriodMonth == attDate.Month);
                if (locked)
                    AddErr("AttendanceDate", $"Period {attDate:yyyy-MM} is locked at Payroll Cut-Off (Req 3.4.10).");
            }

            if (rowBad)
            {
                invalidRowCount++;
            }
            else if (emp is not null)
            {
                validRowCount++;
                var devCode = !string.IsNullOrWhiteSpace(row.DeviceCode)
                    ? row.DeviceCode.Trim().ToUpperInvariant()
                    : (devices.FirstOrDefault(d => d.ConnectionProtocol == "CsvMiddleware")?.DeviceCode ?? "MW-CSV-BRIDGE");

                if (inTs.HasValue)
                {
                    validIngests.Add(new BiometricPunchIngestItemDto
                    {
                        DeviceCode = devCode,
                        DeviceUserId = string.IsNullOrWhiteSpace(row.DeviceUserId) ? emp.EmployeeCode : row.DeviceUserId.Trim(),
                        EmployeeCode = emp.EmployeeCode,
                        PunchTimeLocal = attDate.Add(inTs.Value).ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                        PunchDirection = "IN",
                        RawPayloadNote = $"CSV Row #{row.RowNumber}: {row.Remarks}"
                    });
                }
                if (outTs.HasValue)
                {
                    validIngests.Add(new BiometricPunchIngestItemDto
                    {
                        DeviceCode = devCode,
                        DeviceUserId = string.IsNullOrWhiteSpace(row.DeviceUserId) ? emp.EmployeeCode : row.DeviceUserId.Trim(),
                        EmployeeCode = emp.EmployeeCode,
                        PunchTimeLocal = attDate.Add(outTs.Value).ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                        PunchDirection = "OUT",
                        RawPayloadNote = $"CSV Row #{row.RowNumber}: {row.Remarks}"
                    });
                }
            }
        }

        int importedPunches = 0;
        int ignoredDups = 0;
        if (req.CommitValidRows && validIngests.Count > 0)
        {
            var ingested = await IngestPunchesAsync(validIngests, "CsvImport", null, ct);
            importedPunches = ingested.Count(x => !x.IsDuplicateIgnored);
            ignoredDups = ingested.Count(x => x.IsDuplicateIgnored);
        }

        return new AttendanceCsvImportResultDto
        {
            TotalRows = req.Rows.Count,
            ValidRowsCount = validRowCount,
            InvalidRowsCount = invalidRowCount,
            ImportedPunchesCount = importedPunches,
            IgnoredDuplicatesCount = ignoredDups,
            StatusMessage = req.CommitValidRows
                ? $"Imported {importedPunches} punch event(s) from {validRowCount} valid CSV row(s) ({ignoredDups} duplicates ignored, {invalidRowCount} rows skipped)."
                : $"CSV validation complete: {validRowCount} valid row(s), {invalidRowCount} row(s) with errors.",
            Errors = errors
        };
    }

    // ========================================================================
    // 3. DAILY PAIRING, RAMADAN CAP, PENALTIES, REGULARIZATIONS & PERIOD LOCK
    // ========================================================================

    private async Task PairEmployeeDayAsync(int employeeId, DateTime date, CancellationToken ct)
    {
        var day = date.Date;
        var nextDay = day.AddDays(1);

        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == employeeId, ct);
        if (emp is null) return;

        bool isLocked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
            l.IsLocked &&
            l.CompanyId == emp.CompanyId &&
            (l.BranchId == null || l.BranchId == emp.BranchId) &&
            l.PeriodYear == day.Year &&
            l.PeriodMonth == day.Month, ct);

        var existingLog = await _db.DailyAttendanceLogs.FirstOrDefaultAsync(d => d.EmployeeId == employeeId && d.AttendanceDate == day, ct);
        if (isLocked && existingLog is not null)
        {
            existingLog.IsLocked = true;
            await _db.SaveChangesAsync(ct);
            return;
        }

        var (shift, restDaysCsv, ramadanEligible, shiftSource) =
            await ResolveEffectiveShiftForDateAsync(employeeId, emp.DepartmentId, day, ct);

        var ramadan = await _db.RamadanPeriods.AsNoTracking()
            .FirstOrDefaultAsync(r => r.IsActive && r.StartDate <= day && r.EndDate >= day, ct);

        bool isRamadan = ramadan is not null && ramadanEligible;
        bool isRest = IsRestDay(day, restDaysCsv);

        decimal expectedHours = isRest
            ? 0m
            : (isRamadan ? (ramadan?.DailyCapHours ?? shift?.RamadanReducedHours ?? 6.00m) : (shift?.WorkingHoursPerDay ?? 8.00m));

        bool isOvernight = shift is not null
            && TimeSpan.TryParse(shift.StartTime, out var stTs)
            && TimeSpan.TryParse(shift.EndTime, out var etTs)
            && etTs <= stTs;

        List<BiometricRawPunch> punches;
        if (isOvernight && TimeSpan.TryParse(shift!.StartTime, out var onStart) && TimeSpan.TryParse(shift.EndTime, out var onEnd))
        {
            var winStart = day.Add(onStart).AddHours(-4);
            var winEnd = nextDay.Add(onEnd).AddHours(4);
            var nightWindowPunches = await _db.BiometricRawPunches.AsNoTracking()
                .Where(p => !p.IsDuplicateIgnored
                            && p.EmployeeId == employeeId
                            && p.PunchTimeLocal >= winStart
                            && p.PunchTimeLocal <= winEnd
                            && (p.PunchTimeLocal < nextDay || p.PunchDirection != "IN"))
                .OrderBy(p => p.PunchTimeLocal)
                .ToListAsync(ct);

            if (nightWindowPunches.Count >= 1)
            {
                punches = nightWindowPunches;
            }
            else
            {
                // Fallback when SuperAdmin/Admin explicitly recorded daytime punches (e.g. 08:05 - 17:45) on a nominal Night Shift day
                var earlyCarryCutoff = day.Add(onEnd).AddHours(3);
                var sameDayFallback = await _db.BiometricRawPunches.AsNoTracking()
                    .Where(p => !p.IsDuplicateIgnored
                                && p.EmployeeId == employeeId
                                && p.PunchTimeLocal >= day
                                && p.PunchTimeLocal < nextDay)
                    .OrderBy(p => p.PunchTimeLocal)
                    .ToListAsync(ct);
                punches = sameDayFallback
                    .Where(p => !(p.PunchTimeLocal <= earlyCarryCutoff && p.PunchDirection == "OUT"))
                    .ToList();
            }
        }
        else
        {
            var dayPunches = await _db.BiometricRawPunches.AsNoTracking()
                .Where(p => !p.IsDuplicateIgnored && p.EmployeeId == employeeId && p.PunchTimeLocal >= day && p.PunchTimeLocal < nextDay)
                .OrderBy(p => p.PunchTimeLocal)
                .ToListAsync(ct);

            // Exclude early-morning clock-outs that belong to yesterday's Overnight Night Shift
            var (prevShift, _, _, _) = await ResolveEffectiveShiftForDateAsync(employeeId, emp.DepartmentId, day.AddDays(-1), ct);
            if (prevShift is not null
                && TimeSpan.TryParse(prevShift.StartTime, out var pSt)
                && TimeSpan.TryParse(prevShift.EndTime, out var pEt)
                && pEt <= pSt)
            {
                var overnightCarryCutoff = day.Add(pEt).AddHours(3);
                dayPunches = dayPunches.Where(p => !(p.PunchTimeLocal <= overnightCarryCutoff && (p.PunchDirection == "OUT" || dayPunches.Count > 2))).ToList();
            }
            punches = dayPunches;
        }

        bool onApprovedLeave = await _db.LeaveRequests.AsNoTracking()
            .AnyAsync(lr => lr.EmployeeId == employeeId && lr.Status == "Approved" && lr.FromDate <= day && lr.ToDate >= day, ct);

        string? firstIn = null;
        string? lastOut = null;
        decimal workedHours = 0m;
        int lateMins = 0;
        int earlyMins = 0;
        decimal otHours = 0m;
        decimal penaltyHours = 0m;
        bool missingFlag = false;
        string status;

        if (onApprovedLeave)
        {
            status = "OnLeave";
        }
        else if (punches.Count == 0)
        {
            status = isRest ? "RestDay" : "Absent";
        }
        else if (punches.Count == 1)
        {
            firstIn = punches[0].PunchTimeLocal.ToString("HH:mm", CultureInfo.InvariantCulture);
            missingFlag = true;
            status = "MissingPunch";
        }
        else
        {
            var pFirst = punches.First().PunchTimeLocal;
            var pLast = punches.Last().PunchTimeLocal;
            firstIn = pFirst.ToString("HH:mm", CultureInfo.InvariantCulture);
            lastOut = pLast.ToString("HH:mm", CultureInfo.InvariantCulture);

            double grossMinutes = (pLast - pFirst).TotalMinutes;
            double breakDeduction = (shift?.BreakMinutes ?? 60) > 0 && grossMinutes > 300 ? (shift?.BreakMinutes ?? 60) : 0;
            workedHours = Math.Max(0m, Math.Round((decimal)((grossMinutes - breakDeduction) / 60.0), 2));

            if (!isRest && shift is not null && TimeSpan.TryParse(shift.StartTime, out var schedStart))
            {
                var schedStartDt = day.Add(schedStart);
                int diffIn = (int)Math.Round((pFirst - schedStartDt).TotalMinutes);
                if (diffIn > shift.GraceInMinutes)
                {
                    lateMins = diffIn;
                    penaltyHours = Math.Round((diffIn / 60.0m) * shift.LatePenaltyPerHourFactor, 2);
                }

                var expectedEndDt = schedStartDt.AddHours((double)expectedHours).AddMinutes(breakDeduction);
                int diffOut = (int)Math.Round((expectedEndDt - pLast).TotalMinutes);
                if (diffOut > shift.GraceOutMinutes)
                    earlyMins = diffOut;
            }

            if (workedHours > expectedHours && expectedHours > 0)
            {
                otHours = Math.Round(workedHours - expectedHours, 2);
            }

            status = lateMins > 0 ? "Late" : (isRest ? "RestDay" : "Present");
        }

        if (existingLog is null)
        {
            existingLog = new DailyAttendanceLog
            {
                EmployeeId = employeeId,
                AttendanceDate = day
            };
            _db.DailyAttendanceLogs.Add(existingLog);
        }

        existingLog.ShiftId = shift?.Id;
        existingLog.ShiftCode = shift?.ShiftCode ?? "SHIFT-GULF-STD";
        existingLog.ShiftSource = shiftSource;
        existingLog.IsRamadanDay = isRamadan;
        existingLog.IsRestDay = isRest;
        existingLog.ExpectedHours = expectedHours;
        existingLog.FirstInTime = firstIn;
        existingLog.LastOutTime = lastOut;
        existingLog.WorkedHours = workedHours;
        existingLog.LateMinutes = lateMins;
        existingLog.EarlyLeaveMinutes = earlyMins;
        existingLog.OvertimeHours = otHours;
        existingLog.PenaltyDeductionHours = penaltyHours;
        existingLog.AttendanceStatus = status;
        existingLog.MissingPunchFlag = missingFlag;
        existingLog.IsLocked = isLocked;
        existingLog.Remarks = missingFlag
            ? "Single punch captured — submit Missed Punch Regularization"
            : (isRamadan ? "Ramadan 6-Hour Rule Applied" : string.Empty);
        existingLog.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<DailyAttendanceLogDto>> GetDailyAttendanceLogsAsync(string? fromDate, string? toDate, int? employeeId, CancellationToken ct = default)
    {
        var query = _db.DailyAttendanceLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(fromDate) && DateTime.TryParse(fromDate, out var fd))
            query = query.Where(d => d.AttendanceDate >= fd.Date);
        if (!string.IsNullOrWhiteSpace(toDate) && DateTime.TryParse(toDate, out var td))
            query = query.Where(d => d.AttendanceDate <= td.Date);
        if (employeeId.HasValue && employeeId.Value > 0)
            query = query.Where(d => d.EmployeeId == employeeId.Value);

        var logs = await query.OrderByDescending(d => d.AttendanceDate).ThenBy(d => d.EmployeeId).Take(300).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);
        var branches = await _db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);

        return logs.Select(l =>
        {
            emps.TryGetValue(l.EmployeeId, out var emp);
            string deptName = emp is not null && depts.TryGetValue(emp.DepartmentId, out var dp) ? dp.DepartmentName : string.Empty;
            string brName = emp is not null && branches.TryGetValue(emp.BranchId, out var br) ? br.BranchName : string.Empty;
            return new DailyAttendanceLogDto
            {
                Id = l.Id,
                EmployeeId = l.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{l.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                DepartmentName = deptName,
                BranchName = brName,
                CompanyId = emp?.CompanyId ?? 1,
                BranchId = emp?.BranchId ?? 1,
                AttendanceDate = IsoDate(l.AttendanceDate),
                ShiftCode = l.ShiftCode,
                ShiftSource = string.IsNullOrWhiteSpace(l.ShiftSource) ? "Default" : l.ShiftSource,
                IsRamadanDay = l.IsRamadanDay,
                IsRestDay = l.IsRestDay,
                ExpectedHours = l.ExpectedHours,
                FirstInTime = l.FirstInTime,
                LastOutTime = l.LastOutTime,
                WorkedHours = l.WorkedHours,
                LateMinutes = l.LateMinutes,
                EarlyLeaveMinutes = l.EarlyLeaveMinutes,
                OvertimeHours = l.OvertimeHours,
                PenaltyDeductionHours = l.PenaltyDeductionHours,
                AttendanceStatus = l.AttendanceStatus,
                MissingPunchFlag = l.MissingPunchFlag,
                IsLocked = l.IsLocked,
                Remarks = l.Remarks
            };
        }).ToList();
    }

    public async Task<List<DailyAttendanceLogDto>> ReprocessDailyAttendanceAsync(string? fromDate, string? toDate, int? employeeId, CancellationToken ct = default)
    {
        var punches = _db.BiometricRawPunches.AsNoTracking().Where(p => !p.IsDuplicateIgnored && p.EmployeeId != null);
        if (!string.IsNullOrWhiteSpace(fromDate) && DateTime.TryParse(fromDate, out var fd))
            punches = punches.Where(p => p.PunchTimeLocal >= fd.Date);
        if (!string.IsNullOrWhiteSpace(toDate) && DateTime.TryParse(toDate, out var td))
            punches = punches.Where(p => p.PunchTimeLocal < td.Date.AddDays(1));
        if (employeeId.HasValue && employeeId.Value > 0)
            punches = punches.Where(p => p.EmployeeId == employeeId.Value);

        var pairs = (await punches.Select(p => new { EmpId = p.EmployeeId!.Value, Date = p.PunchTimeLocal.Date }).ToListAsync(ct))
            .Distinct()
            .ToList();

        foreach (var pair in pairs)
        {
            await PairEmployeeDayAsync(pair.EmpId, pair.Date, ct);
        }

        return await GetDailyAttendanceLogsAsync(fromDate, toDate, employeeId, ct);
    }

    public async Task<List<AttendanceRegularizationDto>> GetRegularizationsAsync(int? employeeId, CancellationToken ct = default)
    {
        var query = _db.AttendanceRegularizationRequests.AsNoTracking().AsQueryable();
        if (employeeId.HasValue && employeeId.Value > 0)
            query = query.Where(r => r.EmployeeId == employeeId.Value);

        var list = await query.OrderByDescending(r => r.RequestedAtUtc).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);

        return list.Select(r =>
        {
            emps.TryGetValue(r.EmployeeId, out var emp);
            return new AttendanceRegularizationDto
            {
                Id = r.Id,
                EmployeeId = r.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{r.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                AttendanceDate = IsoDate(r.AttendanceDate),
                RequestType = r.RequestType,
                RequestedInTime = r.RequestedInTime,
                RequestedOutTime = r.RequestedOutTime,
                Reason = r.Reason,
                Status = r.Status,
                RequestedBy = r.RequestedBy,
                RequestedAtUtc = r.RequestedAtUtc.ToString("O"),
                ReviewedBy = r.ReviewedBy,
                ReviewRemarks = r.ReviewRemarks
            };
        }).ToList();
    }

    public async Task<List<AttendanceRegularizationDto>> CreateRegularizationAsync(CreateRegularizationRequestDto req, string requestedBy, CancellationToken ct = default)
    {
        if (req.EmployeeId <= 0 || string.IsNullOrWhiteSpace(req.Reason))
            throw new InvalidOperationException("Employee and Reason are required.");

        var attDate = ParseDateOrDefault(req.AttendanceDate, DateTime.UtcNow.Date);
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee not found.");

        bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
            l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
            l.PeriodYear == attDate.Year && l.PeriodMonth == attDate.Month, ct);
        if (locked)
            throw new InvalidOperationException($"Attendance period {attDate:yyyy-MM} is locked at Payroll Cut-Off (Req 3.4.10).");

        _db.AttendanceRegularizationRequests.Add(new AttendanceRegularizationRequest
        {
            EmployeeId = req.EmployeeId,
            AttendanceDate = attDate,
            RequestType = string.IsNullOrWhiteSpace(req.RequestType) ? "MissingOUT" : req.RequestType.Trim(),
            RequestedInTime = req.RequestedInTime,
            RequestedOutTime = req.RequestedOutTime,
            Reason = req.Reason.Trim(),
            Status = "Pending",
            RequestedBy = requestedBy,
            RequestedAtUtc = DateTime.UtcNow
        });

        await _db.SaveChangesWithAuditAsync(requestedBy, ct);
        return await GetRegularizationsAsync(null, ct);
    }

    private async Task ApplyApprovedRegularizationPunchesAsync(
        AttendanceRegularizationRequest item,
        EmployeeMaster emp,
        CancellationToken ct)
    {
        string tag = $"Approved Regularization #{item.Id}";
        var existingPunches = await _db.BiometricRawPunches
            .Where(p => p.CaptureSource == "ManualCorrection" && p.DeviceCode == "REGULARIZATION" && p.RawPayloadNote == tag)
            .ToListAsync(ct);
        if (existingPunches.Count > 0)
        {
            _db.BiometricRawPunches.RemoveRange(existingPunches);
            await _db.SaveChangesAsync(ct);
        }

        var ingestList = new List<BiometricPunchIngestItemDto>();
        if (!string.IsNullOrWhiteSpace(item.RequestedInTime) && TimeSpan.TryParse(item.RequestedInTime, out var inTs))
        {
            ingestList.Add(new BiometricPunchIngestItemDto
            {
                DeviceCode = "REGULARIZATION",
                DeviceUserId = emp.EmployeeCode,
                EmployeeCode = emp.EmployeeCode,
                PunchTimeLocal = item.AttendanceDate.Date.Add(inTs).ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                PunchDirection = "IN",
                RawPayloadNote = tag
            });
        }
        if (!string.IsNullOrWhiteSpace(item.RequestedOutTime) && TimeSpan.TryParse(item.RequestedOutTime, out var outTs))
        {
            ingestList.Add(new BiometricPunchIngestItemDto
            {
                DeviceCode = "REGULARIZATION",
                DeviceUserId = emp.EmployeeCode,
                EmployeeCode = emp.EmployeeCode,
                PunchTimeLocal = item.AttendanceDate.Date.Add(outTs).ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
                PunchDirection = "OUT",
                RawPayloadNote = tag
            });
        }
        if (ingestList.Count > 0)
        {
            await IngestPunchesAsync(ingestList, "ManualCorrection", null, ct);
        }
        else
        {
            await PairEmployeeDayAsync(emp.Id, item.AttendanceDate, ct);
        }
    }

    public async Task<List<AttendanceRegularizationDto>> UpdateRegularizationAsync(
        int id,
        CreateRegularizationRequestDto req,
        string actorName,
        string actorRole,
        CancellationToken ct = default)
    {
        bool isSuperOrAdmin = string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(actorRole, "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isSuperOrAdmin)
            throw new InvalidOperationException("Access Denied: Only SuperAdmin or Admin can edit attendance regularization requests.");

        var item = await _db.AttendanceRegularizationRequests.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new InvalidOperationException("Regularization request not found.");

        if (req.EmployeeId <= 0 || string.IsNullOrWhiteSpace(req.Reason))
            throw new InvalidOperationException("Employee and Reason are required.");

        var prevEmpId = item.EmployeeId;
        var prevDate = item.AttendanceDate.Date;
        var nextDate = ParseDateOrDefault(req.AttendanceDate, prevDate);

        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee not found.");

        bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
            l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
            l.PeriodYear == nextDate.Year && l.PeriodMonth == nextDate.Month, ct);
        if (locked && !string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException($"Attendance period {nextDate:yyyy-MM} is locked at Payroll Cut-Off (Req 3.4.10).");

        item.EmployeeId = req.EmployeeId;
        item.AttendanceDate = nextDate;
        item.RequestType = string.IsNullOrWhiteSpace(req.RequestType) ? "MissingOUT" : req.RequestType.Trim();
        item.RequestedInTime = string.IsNullOrWhiteSpace(req.RequestedInTime) ? null : req.RequestedInTime.Trim();
        item.RequestedOutTime = string.IsNullOrWhiteSpace(req.RequestedOutTime) ? null : req.RequestedOutTime.Trim();
        item.Reason = req.Reason.Trim();

        await _db.SaveChangesWithAuditAsync(actorName, ct);

        if (string.Equals(item.Status, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            await ApplyApprovedRegularizationPunchesAsync(item, emp, ct);
            if (prevEmpId != emp.Id || prevDate != nextDate)
            {
                await PairEmployeeDayAsync(prevEmpId, prevDate, ct);
            }
        }

        return await GetRegularizationsAsync(null, ct);
    }

    public async Task<List<AttendanceRegularizationDto>> ReviewRegularizationAsync(
        int id,
        ReviewWorkflowDecisionDto req,
        string reviewedBy,
        string reviewerRole,
        CancellationToken ct = default)
    {
        var item = await _db.AttendanceRegularizationRequests.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new InvalidOperationException("Regularization request not found.");
        if (item.Status != "Pending")
            throw new InvalidOperationException("Request has already been reviewed.");

        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == item.EmployeeId, ct);
        if (emp is not null)
        {
            bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
                l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
                l.PeriodYear == item.AttendanceDate.Year && l.PeriodMonth == item.AttendanceDate.Month, ct);
            if (locked && !string.Equals(reviewerRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase) && !string.Equals(reviewerRole, "PayrollManager", StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("This period is locked at Payroll Cut-Off. Only SuperAdmin or PayrollManager can override.");
        }

        item.Status = req.Approve ? "Approved" : "Rejected";
        item.ReviewedBy = reviewedBy;
        item.ReviewedAtUtc = DateTime.UtcNow;
        item.ReviewRemarks = req.Remarks;
        await _db.SaveChangesWithAuditAsync(reviewedBy, ct);

        if (req.Approve && emp is not null)
        {
            await ApplyApprovedRegularizationPunchesAsync(item, emp, ct);
        }

        return await GetRegularizationsAsync(null, ct);
    }

    public async Task<List<AttendancePeriodLockDto>> GetPeriodLocksAsync(CancellationToken ct = default)
    {
        var locks = await _db.AttendancePeriodLocks.AsNoTracking().OrderByDescending(l => l.PeriodYear).ThenByDescending(l => l.PeriodMonth).ToListAsync(ct);
        var comps = await _db.Companies.AsNoTracking().ToDictionaryAsync(c => c.Id, ct);
        var brs = await _db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);

        return locks.Select(l => new AttendancePeriodLockDto
        {
            Id = l.Id,
            CompanyId = l.CompanyId,
            CompanyName = comps.TryGetValue(l.CompanyId, out var c) ? c.CompanyName : $"Company #{l.CompanyId}",
            BranchId = l.BranchId,
            BranchName = l.BranchId.HasValue && brs.TryGetValue(l.BranchId.Value, out var b) ? b.BranchName : "All Branches",
            PeriodYear = l.PeriodYear,
            PeriodMonth = l.PeriodMonth,
            CutOffDate = IsoDate(l.CutOffDate),
            IsLocked = l.IsLocked,
            LockedBy = l.LockedBy,
            LockedAtUtc = l.LockedAtUtc?.ToString("O"),
            Notes = l.Notes
        }).ToList();
    }

    public async Task<List<AttendancePeriodLockDto>> SavePeriodLockAsync(
        SavePeriodLockRequestDto req,
        string actorName,
        string actorRole,
        CancellationToken ct = default)
    {
        if (!string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(actorRole, "PayrollManager", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(actorRole, "HRManager", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Only SuperAdmin, PayrollManager, or HRManager can manage period locks.");
        }

        var existing = await _db.AttendancePeriodLocks.FirstOrDefaultAsync(l =>
            l.CompanyId == req.CompanyId &&
            l.BranchId == req.BranchId &&
            l.PeriodYear == req.PeriodYear &&
            l.PeriodMonth == req.PeriodMonth, ct);

        if (existing is not null && existing.IsLocked && !req.IsLocked &&
            !string.Equals(actorRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(actorRole, "PayrollManager", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Only SuperAdmin or PayrollManager can unlock an already-locked payroll period (Req 3.4.10).");
        }

        var cutOff = ParseDateOrDefault(req.CutOffDate, new DateTime(req.PeriodYear, req.PeriodMonth, DateTime.DaysInMonth(req.PeriodYear, req.PeriodMonth)));

        if (existing is not null)
        {
            existing.CutOffDate = cutOff;
            existing.IsLocked = req.IsLocked;
            existing.LockedBy = actorName;
            existing.LockedAtUtc = DateTime.UtcNow;
            existing.Notes = req.Notes ?? string.Empty;
        }
        else
        {
            _db.AttendancePeriodLocks.Add(new AttendancePeriodLock
            {
                CompanyId = req.CompanyId,
                BranchId = req.BranchId,
                PeriodYear = req.PeriodYear,
                PeriodMonth = req.PeriodMonth,
                CutOffDate = cutOff,
                IsLocked = req.IsLocked,
                LockedBy = actorName,
                LockedAtUtc = DateTime.UtcNow,
                Notes = req.Notes ?? string.Empty
            });
        }

        await _db.SaveChangesWithAuditAsync(actorName, ct);

        var monthStart = new DateTime(req.PeriodYear, req.PeriodMonth, 1);
        var monthEnd = monthStart.AddMonths(1);
        var targetEmpIds = await _db.Employees.AsNoTracking()
            .Where(e => e.CompanyId == req.CompanyId && (req.BranchId == null || e.BranchId == req.BranchId))
            .Select(e => e.Id)
            .ToListAsync(ct);

        var logsToSync = await _db.DailyAttendanceLogs
            .Where(d => targetEmpIds.Contains(d.EmployeeId) && d.AttendanceDate >= monthStart && d.AttendanceDate < monthEnd)
            .ToListAsync(ct);
        foreach (var l in logsToSync) l.IsLocked = req.IsLocked;
        if (logsToSync.Count > 0) await _db.SaveChangesWithAuditAsync(actorName, ct);

        return await GetPeriodLocksAsync(ct);
    }

    // ========================================================================
    // 4. LEAVE TYPES, PRORATED ACCRUALS, CLASH CALENDAR & MED CERT (REQ 3.4.06-09)
    // ========================================================================

    public async Task<List<LeaveTypeDto>> GetLeaveTypesAsync(CancellationToken ct = default)
    {
        var list = await _db.LeaveTypes.AsNoTracking().OrderBy(l => l.LeaveCode).ToListAsync(ct);
        return list.Select(l => new LeaveTypeDto
        {
            Id = l.Id,
            LeaveCode = l.LeaveCode,
            LeaveName = l.LeaveName,
            LeaveNameAr = l.LeaveNameAr,
            ApplicableJurisdiction = l.ApplicableJurisdiction,
            ApplicableGradeCode = l.ApplicableGradeCode,
            AnnualDaysEntitlement = l.AnnualDaysEntitlement,
            MonthlyAccrualDays = l.MonthlyAccrualDays,
            CarryForwardMaxDays = l.CarryForwardMaxDays,
            CarryForwardExpiryMonths = l.CarryForwardExpiryMonths,
            AllowEncashment = l.AllowEncashment,
            RequiresMedicalCertificateAfterDays = l.RequiresMedicalCertificateAfterDays,
            PayRule = l.PayRule,
            IsPaid = l.IsPaid,
            AllowHalfDay = l.AllowHalfDay,
            IsActive = l.IsActive
        }).ToList();
    }

    public async Task<List<LeaveTypeDto>> SaveLeaveTypeAsync(LeaveTypeDto req, string updatedBy, CancellationToken ct = default)
    {
        var code = (req.LeaveCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(req.LeaveName))
            throw new InvalidOperationException("Leave Code and Leave Name are required.");

        if (await _db.LeaveTypes.AnyAsync(l => l.Id != req.Id && l.LeaveCode == code, ct))
            throw new InvalidOperationException($"Leave Code '{code}' already exists.");

        if (req.Id > 0)
        {
            var e = await _db.LeaveTypes.FirstOrDefaultAsync(l => l.Id == req.Id, ct)
                ?? throw new InvalidOperationException("Leave Type not found.");
            e.LeaveCode = code;
            e.LeaveName = req.LeaveName.Trim();
            e.LeaveNameAr = string.IsNullOrWhiteSpace(req.LeaveNameAr) ? e.LeaveName : req.LeaveNameAr.Trim();
            e.ApplicableJurisdiction = req.ApplicableJurisdiction;
            e.ApplicableGradeCode = req.ApplicableGradeCode;
            e.AnnualDaysEntitlement = Math.Max(0m, req.AnnualDaysEntitlement);
            e.MonthlyAccrualDays = Math.Max(0m, req.MonthlyAccrualDays);
            e.CarryForwardMaxDays = Math.Max(0m, req.CarryForwardMaxDays);
            e.CarryForwardExpiryMonths = Math.Max(0, req.CarryForwardExpiryMonths);
            e.AllowEncashment = req.AllowEncashment;
            e.RequiresMedicalCertificateAfterDays = Math.Max(0, req.RequiresMedicalCertificateAfterDays);
            e.PayRule = req.PayRule;
            e.IsPaid = req.IsPaid;
            e.AllowHalfDay = req.AllowHalfDay;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.LeaveTypes.Add(new LeaveTypeConfig
            {
                LeaveCode = code,
                LeaveName = req.LeaveName.Trim(),
                LeaveNameAr = string.IsNullOrWhiteSpace(req.LeaveNameAr) ? req.LeaveName.Trim() : req.LeaveNameAr.Trim(),
                ApplicableJurisdiction = req.ApplicableJurisdiction,
                ApplicableGradeCode = req.ApplicableGradeCode,
                AnnualDaysEntitlement = Math.Max(0m, req.AnnualDaysEntitlement),
                MonthlyAccrualDays = Math.Max(0m, req.MonthlyAccrualDays),
                CarryForwardMaxDays = Math.Max(0m, req.CarryForwardMaxDays),
                CarryForwardExpiryMonths = Math.Max(0, req.CarryForwardExpiryMonths),
                AllowEncashment = req.AllowEncashment,
                RequiresMedicalCertificateAfterDays = Math.Max(0, req.RequiresMedicalCertificateAfterDays),
                PayRule = string.IsNullOrWhiteSpace(req.PayRule) ? "FullPay" : req.PayRule,
                IsPaid = req.IsPaid,
                AllowHalfDay = req.AllowHalfDay,
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetLeaveTypesAsync(ct);
    }

    public async Task<List<EmployeeLeaveBalanceDto>> GetLeaveBalancesAsync(int? year, int? employeeId, CancellationToken ct = default)
    {
        int yr = year.GetValueOrDefault(DateTime.UtcNow.Year);
        var query = _db.EmployeeLeaveBalances.AsNoTracking().Where(b => b.LeaveYear == yr);
        if (employeeId.HasValue && employeeId.Value > 0)
            query = query.Where(b => b.EmployeeId == employeeId.Value);

        var balances = await query.OrderBy(b => b.EmployeeId).ThenBy(b => b.LeaveTypeId).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);
        var types = await _db.LeaveTypes.AsNoTracking().ToDictionaryAsync(t => t.Id, ct);

        return balances.Select(b =>
        {
            emps.TryGetValue(b.EmployeeId, out var emp);
            types.TryGetValue(b.LeaveTypeId, out var lt);
            return new EmployeeLeaveBalanceDto
            {
                Id = b.Id,
                EmployeeId = b.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{b.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                JoiningDate = emp is null ? string.Empty : IsoDate(emp.JoiningDate),
                LeaveTypeId = b.LeaveTypeId,
                LeaveCode = lt?.LeaveCode ?? string.Empty,
                LeaveName = lt?.LeaveName ?? string.Empty,
                LeaveYear = b.LeaveYear,
                OpeningDays = b.OpeningDays,
                AccruedDays = b.AccruedDays,
                CarryForwardDays = b.CarryForwardDays,
                TakenDays = b.TakenDays,
                ExpiredDays = b.ExpiredDays,
                AdjustmentDays = b.AdjustmentDays,
                AvailableDays = b.AvailableDays,
                LastAccruedMonth = b.LastAccruedMonth
            };
        }).ToList();
    }

    public async Task<List<EmployeeLeaveBalanceDto>> RunMonthlyProratedAccrualAsync(int year, int month, string actorName, CancellationToken ct = default)
    {
        if (month < 1 || month > 12) throw new InvalidOperationException("Month must be between 1 and 12.");
        string monthTag = $"{year}-{month:D2}";
        int daysInMonth = DateTime.DaysInMonth(year, month);
        var monthStart = new DateTime(year, month, 1);
        var monthEnd = monthStart.AddDays(daysInMonth - 1);

        var emps = await _db.Employees.AsNoTracking().Where(e => e.EmploymentStatus != "Exited").ToListAsync(ct);
        var accrualTypes = await _db.LeaveTypes.AsNoTracking().Where(t => t.IsActive && t.MonthlyAccrualDays > 0).ToListAsync(ct);

        foreach (var emp in emps)
        {
            if (emp.JoiningDate.Date > monthEnd) continue;

            decimal prorationFactor = 1m;
            if (emp.JoiningDate.Year == year && emp.JoiningDate.Month == month && emp.JoiningDate.Day > 1)
            {
                int activeDays = daysInMonth - emp.JoiningDate.Day + 1;
                prorationFactor = Math.Round((decimal)activeDays / daysInMonth, 4);
            }

            foreach (var lt in accrualTypes)
            {
                var bal = await _db.EmployeeLeaveBalances.FirstOrDefaultAsync(b =>
                    b.EmployeeId == emp.Id && b.LeaveTypeId == lt.Id && b.LeaveYear == year, ct);

                if (bal is null)
                {
                    bal = new EmployeeLeaveBalance
                    {
                        EmployeeId = emp.Id,
                        LeaveTypeId = lt.Id,
                        LeaveYear = year
                    };
                    _db.EmployeeLeaveBalances.Add(bal);
                }

                if (string.Equals(bal.LastAccruedMonth, monthTag, StringComparison.Ordinal))
                    continue; // Already accrued for this month (idempotent!)

                decimal monthCredit = Math.Round(lt.MonthlyAccrualDays * prorationFactor, 3);
                bal.AccruedDays = Math.Round(bal.AccruedDays + monthCredit, 3);
                bal.AvailableDays = Math.Round(bal.OpeningDays + bal.CarryForwardDays + bal.AccruedDays + bal.AdjustmentDays - bal.TakenDays - bal.ExpiredDays, 3);
                bal.LastAccruedMonth = monthTag;
            }
        }

        await _db.SaveChangesWithAuditAsync(actorName, ct);
        return await GetLeaveBalancesAsync(year, null, ct);
    }

    public async Task<List<EmployeeLeaveBalanceDto>> RunYearEndCarryForwardAsync(int fromYear, string actorName, CancellationToken ct = default)
    {
        int nextYear = fromYear + 1;
        var types = await _db.LeaveTypes.AsNoTracking().ToDictionaryAsync(t => t.Id, ct);
        var sourceBalances = await _db.EmployeeLeaveBalances.Where(b => b.LeaveYear == fromYear).ToListAsync(ct);

        foreach (var src in sourceBalances)
        {
            if (!types.TryGetValue(src.LeaveTypeId, out var lt)) continue;
            decimal remaining = Math.Max(0m, src.AvailableDays);
            decimal carried = Math.Min(remaining, lt.CarryForwardMaxDays);
            decimal expired = Math.Max(0m, remaining - carried);
            src.ExpiredDays = Math.Round(src.ExpiredDays + expired, 3);

            var dest = await _db.EmployeeLeaveBalances.FirstOrDefaultAsync(b =>
                b.EmployeeId == src.EmployeeId && b.LeaveTypeId == src.LeaveTypeId && b.LeaveYear == nextYear, ct);
            if (dest is null)
            {
                dest = new EmployeeLeaveBalance
                {
                    EmployeeId = src.EmployeeId,
                    LeaveTypeId = src.LeaveTypeId,
                    LeaveYear = nextYear,
                    CarryForwardDays = carried,
                    AvailableDays = carried
                };
                _db.EmployeeLeaveBalances.Add(dest);
            }
            else
            {
                dest.CarryForwardDays = carried;
                dest.AvailableDays = Math.Round(dest.OpeningDays + dest.CarryForwardDays + dest.AccruedDays + dest.AdjustmentDays - dest.TakenDays - dest.ExpiredDays, 3);
            }
        }

        await _db.SaveChangesWithAuditAsync(actorName, ct);
        return await GetLeaveBalancesAsync(nextYear, null, ct);
    }

    public async Task<List<LeaveRequestDto>> GetLeaveRequestsAsync(int? employeeId, CancellationToken ct = default)
    {
        var query = _db.LeaveRequests.AsNoTracking().AsQueryable();
        if (employeeId.HasValue && employeeId.Value > 0)
            query = query.Where(r => r.EmployeeId == employeeId.Value);

        var list = await query.OrderByDescending(r => r.RequestedAtUtc).ToListAsync(ct);
        var emps = await _db.Employees.AsNoTracking().ToDictionaryAsync(e => e.Id, ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);

        return list.Select(r =>
        {
            emps.TryGetValue(r.EmployeeId, out var emp);
            string deptName = emp is not null && depts.TryGetValue(emp.DepartmentId, out var d) ? d.DepartmentName : string.Empty;
            return new LeaveRequestDto
            {
                Id = r.Id,
                EmployeeId = r.EmployeeId,
                EmployeeCode = emp?.EmployeeCode ?? $"EMP-{r.EmployeeId}",
                EmployeeName = emp is null ? "Unknown" : $"{emp.FirstName} {emp.LastName}".Trim(),
                DepartmentId = emp?.DepartmentId ?? 0,
                DepartmentName = deptName,
                LeaveTypeId = r.LeaveTypeId,
                LeaveCode = r.LeaveCode,
                LeaveName = r.LeaveName,
                FromDate = IsoDate(r.FromDate),
                ToDate = IsoDate(r.ToDate),
                TotalWorkingDays = r.TotalWorkingDays,
                Reason = r.Reason,
                HasMedicalCertificate = !string.IsNullOrWhiteSpace(r.MedicalCertBase64) || !string.IsNullOrWhiteSpace(r.MedicalCertFileName),
                MedicalCertFileName = r.MedicalCertFileName,
                HasClashWarning = r.HasClashWarning,
                ClashDetails = r.ClashDetails,
                Status = r.Status,
                RequestedBy = r.RequestedBy,
                RequestedAtUtc = r.RequestedAtUtc.ToString("O"),
                ReviewedBy = r.ReviewedBy,
                ReviewRemarks = r.ReviewRemarks
            };
        }).ToList();
    }

    public async Task<List<LeaveRequestDto>> SubmitLeaveRequestAsync(SubmitLeaveRequestDto req, string requestedBy, CancellationToken ct = default)
    {
        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee was not found.");
        var lt = await _db.LeaveTypes.AsNoTracking().FirstOrDefaultAsync(t => t.Id == req.LeaveTypeId, ct)
            ?? throw new InvalidOperationException("Leave Type was not found.");

        var from = ParseDateOrDefault(req.FromDate, DateTime.UtcNow.Date);
        var to = ParseDateOrDefault(req.ToDate, from);
        if (to < from) throw new InvalidOperationException("Leave To Date must be on or after From Date.");

        bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
            l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
            ((l.PeriodYear == from.Year && l.PeriodMonth == from.Month) || (l.PeriodYear == to.Year && l.PeriodMonth == to.Month)), ct);
        if (locked)
            throw new InvalidOperationException("Attendance/Leave period is locked at Payroll Cut-Off (Req 3.4.10).");

        decimal workingDays = 0m;
        if (req.OverrideDays.HasValue && req.OverrideDays.Value > 0)
        {
            workingDays = req.OverrideDays.Value;
        }
        else
        {
            for (var d = from; d <= to; d = d.AddDays(1))
            {
                var (_, restCsvForDay, _, _) = await ResolveEffectiveShiftForDateAsync(emp.Id, emp.DepartmentId, d, ct);
                if (!IsRestDay(d, restCsvForDay)) workingDays += 1m;
            }
            if (workingDays <= 0m) workingDays = (decimal)(to - from).TotalDays + 1m;
        }

        // Team Clash Detection (Req 3.4.08): overlapping approved/pending leaves in same Department or BusinessUnit
        var teamEmpIds = await _db.Employees.AsNoTracking()
            .Where(e => e.Id != emp.Id && (e.DepartmentId == emp.DepartmentId || e.BusinessUnitId == emp.BusinessUnitId))
            .Select(e => new { e.Id, Name = e.FirstName + " " + e.LastName })
            .ToListAsync(ct);
        var teamIdSet = teamEmpIds.Select(x => x.Id).ToHashSet();

        var overlapping = await _db.LeaveRequests.AsNoTracking()
            .Where(r => r.Status != "Rejected" && r.Status != "Cancelled" &&
                        teamIdSet.Contains(r.EmployeeId) &&
                        r.FromDate <= to && r.ToDate >= from)
            .ToListAsync(ct);

        bool hasClash = overlapping.Count > 0;
        string clashDetails = string.Empty;
        if (hasClash)
        {
            var names = overlapping.Select(o => teamEmpIds.FirstOrDefault(t => t.Id == o.EmployeeId)?.Name ?? $"Emp #{o.EmployeeId}").Distinct();
            clashDetails = $"Team Clash Warning: Overlapping leave with {string.Join(", ", names)}";
        }

        _db.LeaveRequests.Add(new LeaveRequest
        {
            EmployeeId = emp.Id,
            LeaveTypeId = lt.Id,
            LeaveCode = lt.LeaveCode,
            LeaveName = lt.LeaveName,
            FromDate = from,
            ToDate = to,
            TotalWorkingDays = workingDays,
            Reason = req.Reason?.Trim() ?? string.Empty,
            MedicalCertFileName = req.MedicalCertFileName,
            MedicalCertContentType = req.MedicalCertContentType,
            MedicalCertBase64 = req.MedicalCertBase64,
            HasClashWarning = hasClash,
            ClashDetails = clashDetails,
            Status = "Pending",
            RequestedBy = requestedBy,
            RequestedAtUtc = DateTime.UtcNow
        });

        await _db.SaveChangesWithAuditAsync(requestedBy, ct);
        return await GetLeaveRequestsAsync(null, ct);
    }

    public async Task<List<LeaveRequestDto>> ReviewLeaveRequestAsync(
        int id,
        ReviewWorkflowDecisionDto req,
        string reviewedBy,
        string reviewerRole,
        CancellationToken ct = default)
    {
        var lr = await _db.LeaveRequests.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new InvalidOperationException("Leave request was not found.");
        if (lr.Status != "Pending")
            throw new InvalidOperationException("Leave request has already been reviewed.");

        var emp = await _db.Employees.AsNoTracking().FirstOrDefaultAsync(e => e.Id == lr.EmployeeId, ct);
        var lt = await _db.LeaveTypes.AsNoTracking().FirstOrDefaultAsync(t => t.Id == lr.LeaveTypeId, ct);

        if (req.Approve)
        {
            if (lt is not null && lt.RequiresMedicalCertificateAfterDays > 0 && lr.TotalWorkingDays >= lt.RequiresMedicalCertificateAfterDays)
            {
                bool hasCert = !string.IsNullOrWhiteSpace(lr.MedicalCertBase64) || !string.IsNullOrWhiteSpace(lr.MedicalCertFileName);
                if (!hasCert)
                {
                    throw new InvalidOperationException(
                        $"Cannot approve {lt.LeaveName}: Medical Certificate attachment is mandatory for >= {lt.RequiresMedicalCertificateAfterDays} day(s) (Req 3.4.09).");
                }
            }

            if (emp is not null)
            {
                bool locked = await _db.AttendancePeriodLocks.AsNoTracking().AnyAsync(l =>
                    l.IsLocked && l.CompanyId == emp.CompanyId && (l.BranchId == null || l.BranchId == emp.BranchId) &&
                    l.PeriodYear == lr.FromDate.Year && l.PeriodMonth == lr.FromDate.Month, ct);
                if (locked && !string.Equals(reviewerRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase) && !string.Equals(reviewerRole, "PayrollManager", StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Cannot approve leave inside a locked Payroll Cut-Off period.");
            }

            var bal = await _db.EmployeeLeaveBalances.FirstOrDefaultAsync(b =>
                b.EmployeeId == lr.EmployeeId && b.LeaveTypeId == lr.LeaveTypeId && b.LeaveYear == lr.FromDate.Year, ct);
            if (bal is not null)
            {
                bal.TakenDays = Math.Round(bal.TakenDays + lr.TotalWorkingDays, 3);
                bal.AvailableDays = Math.Round(bal.OpeningDays + bal.CarryForwardDays + bal.AccruedDays + bal.AdjustmentDays - bal.TakenDays - bal.ExpiredDays, 3);
            }
        }

        lr.Status = req.Approve ? "Approved" : "Rejected";
        lr.ReviewedBy = reviewedBy;
        lr.ReviewedAtUtc = DateTime.UtcNow;
        lr.ReviewRemarks = req.Remarks;
        await _db.SaveChangesWithAuditAsync(reviewedBy, ct);

        if (req.Approve)
        {
            for (var d = lr.FromDate.Date; d <= lr.ToDate.Date; d = d.AddDays(1))
            {
                await PairEmployeeDayAsync(lr.EmployeeId, d, ct);
            }
        }

        return await GetLeaveRequestsAsync(null, ct);
    }
}
