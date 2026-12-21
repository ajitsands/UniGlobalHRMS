using System.Security.Cryptography;
using System.Text;
using Dapper;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using HRMS.Domain.Entities;
using HRMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace HRMS.Infrastructure.Services;

/// <summary>
/// 100% SQL Server-driven Default Values, Live Organization Counts, Password & 3-Step Server-Masked OTP Auth,
/// Allocated Branch Resolution, Permission-Gated User Theme, and Last-Visited Page Persistence.
/// </summary>
public class SystemAuthConfigService : ISystemAuthConfigService
{
    private readonly HrmsDbContext _db;
    private readonly IDapperConnectionFactory _dapper;
    private readonly ILogger<SystemAuthConfigService> _logger;
    private readonly IJwtTokenService _jwt;

    public SystemAuthConfigService(
        HrmsDbContext db,
        IDapperConnectionFactory dapper,
        ILogger<SystemAuthConfigService> logger,
        IJwtTokenService jwt)
    {
        _db = db;
        _dapper = dapper;
        _logger = logger;
        _jwt = jwt;
    }

    public static string HashPassword(string plain)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"PROMPT_HRMS_SALT_V2::{plain}"));
        return Convert.ToHexString(bytes);
    }

    private static bool VerifyPassword(string plain, string storedHash)
    {
        if (string.IsNullOrEmpty(plain) || string.IsNullOrEmpty(storedHash)) return false;
        var candidateHash = HashPassword(plain);
        return string.Equals(candidateHash, storedHash, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Server-side masking per Client CR 3.1:
    /// Staff ID -> XXXXX + last 3 characters (e.g. EMP-1012 -> XXXXX012)
    /// </summary>
    public static string MaskStaffId(string staffId)
    {
        var clean = (staffId ?? string.Empty).Trim();
        if (clean.Length <= 3) return "XXXXX" + clean;
        var suffix = clean[^3..];
        return $"XXXXX{suffix}";
    }

    /// <summary>
    /// Server-side masking per Client CR 3.1:
    /// Registered Mobile -> XXXXX + last 3 digits (e.g. 36550456 -> XXXXX456)
    /// </summary>
    public static string MaskMobileLocal(string? mobile)
    {
        var digits = new string((mobile ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.Length < 3) return string.Empty;
        return $"XXXXX{digits[^3..]}";
    }

    /// <summary>
    /// Server-side masking per Client CR 3.1:
    /// Email -> aj***@u******.bh
    /// </summary>
    public static string MaskEmail(string email)
    {
        var clean = (email ?? string.Empty).Trim();
        var atIdx = clean.IndexOf('@');
        if (atIdx <= 0 || atIdx >= clean.Length - 1) return "***@***.bh";

        var local = clean[..atIdx];
        var domainFull = clean[(atIdx + 1)..];
        var lastDot = domainFull.LastIndexOf('.');
        var domainName = lastDot > 0 ? domainFull[..lastDot] : domainFull;
        var tld = lastDot > 0 ? domainFull[lastDot..] : "";

        var visibleLocal = local.Length >= 2 ? local[..2] : local[..1];
        var visibleDomain = domainName.Length >= 1 ? domainName[..1] : "u";
        return $"{visibleLocal}***@{visibleDomain}******{tld}";
    }

    public async Task EnsureSeededAsync(CancellationToken ct = default)
    {
        // 1. Seed dbo.SystemDefaultValues (All Client CR 1.1, 1.4, 4.1, 4.2 keys)
        var existingKeys = await _db.SystemDefaultValues
            .Select(x => x.DefaultKey)
            .ToListAsync(ct);
        var keySet = new HashSet<string>(existingKeys, StringComparer.OrdinalIgnoreCase);

        var seedDefaults = new List<SystemDefaultValue>
        {
            new()
            {
                DefaultKey = "PRODUCT_NAME",
                ValueEn = "PROMPT HRMS",
                ValueAr = "برومبت للموارد البشرية",
                Category = "Branding",
                Description = "Application product title across Sign-In, Header, and Browser Tab"
            },
            new()
            {
                DefaultKey = "PRODUCT_OWNER",
                ValueEn = "Prompt Solutions",
                ValueAr = "برومبت سوليوشنز",
                Category = "Branding",
                Description = "Product owner name in copyright line (CR 4.1 & 4.2)"
            },
            new()
            {
                DefaultKey = "COMPANY_NAME",
                ValueEn = "UniGlobal Consultancy Services W.L.L.",
                ValueAr = "يوني غلوبال للخدمات الاستشارية ذ.م.م.",
                Category = "Branding",
                Description = "Single consistent client company name everywhere (CR 4.2)"
            },
            new()
            {
                DefaultKey = "VENDOR_NAME",
                ValueEn = "SaNDS Lab Middle East W.L.L.",
                ValueAr = "ساندز لاب الشرق الأوسط ذ.م.م.",
                Category = "Branding",
                Description = "Engineering vendor name in Sign-In and Dashboard footers (CR 4.1)"
            },
            new()
            {
                DefaultKey = "COPYRIGHT_YEAR",
                ValueEn = "2026",
                ValueAr = "2026",
                Category = "Branding",
                Description = "Copyright year in Sign-In and Dashboard footers (CR 4.1)"
            },
            new()
            {
                DefaultKey = "COPYRIGHT_SEPARATOR",
                ValueEn = "·",
                ValueAr = "·",
                Category = "Branding",
                Description = "Consistent separator character across all copyright & subtitle lines (CR 4.2)"
            },
            new()
            {
                DefaultKey = "SUITE_VERSION_LABEL",
                ValueEn = "UG Suite · v2.0",
                ValueAr = "مجموعة UG · الإصدار 2.0",
                Category = "Sign-In Left Panel",
                Description = "Suite & version badge on Sign-In left panel (CR 1.4, 4.1)"
            },
            new()
            {
                DefaultKey = "DASHBOARD_VERSION_LINE",
                ValueEn = "PROMPT HRMS v2.0 · Responsive & Mobile Ready · EN / AR (RTL)",
                ValueAr = "برومبت للموارد البشرية v2.0 · متوافق مع الجوال · EN / AR",
                Category = "Footer",
                Description = "Right-side version line in the Dashboard footer (CR 4.1)"
            },
            new()
            {
                DefaultKey = "SECURITY_BADGE_LINE",
                ValueEn = "TLS 1.3 Encrypted · SQL Server 2022 Audit Ready",
                ValueAr = "تشفير TLS 1.3 · جاهز للتدقيق على SQL Server 2022",
                Category = "Sign-In Left Panel",
                Description = "Security line on Sign-In left panel bottom (CR 1.4, 4.1)"
            },
            new()
            {
                DefaultKey = "FOOTER_LINKS_TEXT",
                ValueEn = "Privacy · SLA Terms · Audit Policy",
                ValueAr = "الخصوصية · شروط الخدمة · سياسة التدقيق",
                Category = "Footer",
                Description = "Footer links text on Sign-In page (CR 4.1)"
            },
            new()
            {
                DefaultKey = "SIGNIN_HERO_EYEBROW",
                ValueEn = "PROMPT HRMS · ENTERPRISE PEOPLE SUITE",
                ValueAr = "برومبت للموارد البشرية · منظومة إدارة الموظفين",
                Category = "Sign-In Left Panel",
                Description = "Eyebrow label above Sign-In left panel headline (CR 1.4)"
            },
            new()
            {
                DefaultKey = "SIGNIN_HERO_HEADLINE",
                ValueEn = "People, pay and attendance – in one place.",
                ValueAr = "الموظفون والرواتب والحضور – في مكان واحد.",
                Category = "Sign-In Left Panel",
                Description = "Main headline on Sign-In left panel and mobile header (CR 1.4, 6.2)"
            },
            new()
            {
                DefaultKey = "SIGNIN_HERO_SUBLINE",
                ValueEn = "Employee records, attendance, leave, payroll and self-service, in English and Arabic. Runs standalone or seamlessly inside PROMPT ERP.",
                ValueAr = "سجلات الموظفين والحضور والإجازات والرواتب والخدمة الذاتية باللغتين العربية والإنجليزية بتكامل سلس مع نظام PROMPT ERP.",
                Category = "Sign-In Left Panel",
                Description = "Sub-description on desktop Sign-In left panel (CR 1.4)"
            },
            new()
            {
                DefaultKey = "DEFAULT_TIMEZONE",
                ValueEn = "Asia/Bahrain",
                ValueAr = "Asia/Bahrain",
                Category = "Regional",
                Description = "Default Time Zone for Sign-In clock & system (CR 2.1, 4.1)"
            },
            new()
            {
                DefaultKey = "DEFAULT_DATE_FORMAT",
                ValueEn = "DD-MM-YYYY",
                ValueAr = "DD-MM-YYYY",
                Category = "Regional",
                Description = "Default Date Format for Sign-In clock & system (CR 2.1, 4.1)"
            },
            new()
            {
                DefaultKey = "MOBILE_COUNTRY_CODE",
                ValueEn = "+973",
                ValueAr = "+973",
                Category = "Security & OTP",
                Description = "Mobile country dialing code for One-Time Code verification (CR 3.1, 4.1)"
            },
            new()
            {
                DefaultKey = "DEFAULT_BRAND_COLOR",
                ValueEn = "#9E007E",
                ValueAr = "#9E007E",
                Category = "Branding",
                Description = "Official PROMPT ERP Maroon brand colour (CR 1.1, 2.7, 4.1, 7.4)"
            },
            new()
            {
                DefaultKey = "DEFAULT_BRAND_DARK_COLOR",
                ValueEn = "#78005F",
                ValueAr = "#78005F",
                Category = "Branding",
                Description = "Official PROMPT ERP primary button hover & pressed dark colour (CR 7.4)"
            },
            new()
            {
                DefaultKey = "DEFAULT_BRAND_GRADIENT_END",
                ValueEn = "#B02E8C",
                ValueAr = "#B02E8C",
                Category = "Branding",
                Description = "WCAG AA (>= 4.5:1) gradient end colour for Sign-In left panel & mobile header (CR 1.1, 12)"
            },
            new()
            {
                DefaultKey = "OTP_TESTING_DISPLAY_ENABLED",
                ValueEn = "true",
                ValueAr = "true",
                Category = "Security & OTP",
                Description = "Internal UAT flag only (locked out of UI & hard-forced false in Production; SMS-only in Production — CR 3.2, 12)"
            }
        };

        var missingDefaults = seedDefaults.Where(d => !keySet.Contains(d.DefaultKey)).ToList();
        if (missingDefaults.Count > 0)
        {
            _db.SystemDefaultValues.AddRange(missingDefaults);
            await _db.SaveChangesAsync(ct);
        }

        // Upgrade legacy #C84AA5 (4.19:1 contrast) to #B02E8C (5.32:1 WCAG AA contrast) per Follow-up Section 12 (1.1)
        var gradEndRow = await _db.SystemDefaultValues.FirstOrDefaultAsync(x => x.DefaultKey == "DEFAULT_BRAND_GRADIENT_END", ct);
        if (gradEndRow is not null && string.Equals(gradEndRow.ValueEn?.Trim(), "#C84AA5", StringComparison.OrdinalIgnoreCase))
        {
            gradEndRow.ValueEn = "#B02E8C";
            gradEndRow.ValueAr = "#B02E8C";
            gradEndRow.Description = "WCAG AA (>= 4.5:1) gradient end colour for Sign-In left panel & mobile header (CR 1.1, 12)";
            await _db.SaveChangesAsync(ct);
        }

        // Ensure Global UI Settings uses #9E007E if still on legacy #1B365D or #A1077E
        var uiRow = await _db.AppUiSettings.FirstOrDefaultAsync(x => x.ScopeKey == "GLOBAL_CORPORATE", ct);
        if (uiRow is not null && (uiRow.PrimaryColor == "#1B365D" || uiRow.PrimaryColor == "#A1077E"))
        {
            uiRow.ThemeMode = "single";
            uiRow.PrimaryColor = "#9E007E";
            uiRow.ScrollbarColor = "#9E007E";
            uiRow.HeaderFooterColor = "#9E007E";
            uiRow.MenuBgColor = "#9E007E";
            await _db.SaveChangesAsync(ct);
        }

        // 2. Seed dbo.Companies, dbo.Branches, dbo.BusinessUnits (100% DB-Driven, Zero Hardcoding)
        if (!await _db.Companies.AnyAsync(ct))
        {
            var c1 = new Company
            {
                CompanyCode = "UG-HQ",
                CompanyName = "UniGlobal Consultancy Services W.L.L.",
                CompanyNameAr = "يوني غلوبال للخدمات الاستشارية ذ.م.م.",
                CrNumber = "CR-102401",
                IsActive = true
            };
            var c2 = new Company
            {
                CompanyCode = "UG-ADV",
                CompanyName = "UniGlobal Advisory & Payroll W.L.L.",
                CompanyNameAr = "يوني غلوبال للاستشارات والرواتب ذ.م.م.",
                CrNumber = "CR-108840",
                IsActive = true
            };
            var c3 = new Company
            {
                CompanyCode = "UG-OUT",
                CompanyName = "UniGlobal Outsourcing Services W.L.L.",
                CompanyNameAr = "يوني غلوبال لخدمات التعهيد ذ.م.م.",
                CrNumber = "CR-114205",
                IsActive = true
            };
            var c4 = new Company
            {
                CompanyCode = "UG-TRN",
                CompanyName = "UniGlobal Executive Training W.L.L.",
                CompanyNameAr = "يوني غلوبال للتدريب التنفيذي ذ.م.م.",
                CrNumber = "CR-119510",
                IsActive = true
            };

            _db.Companies.AddRange(c1, c2, c3, c4);
            await _db.SaveChangesAsync(ct);

            var bHqManama = new Branch
            {
                CompanyId = c1.Id,
                BranchCode = "BR-MANAMA-HQ",
                BranchName = "HQ Manama",
                BranchNameAr = "المقر الرئيسي - المنامة",
                City = "Manama",
                IsHeadOffice = true,
                IsActive = true
            };
            var bSeef = new Branch
            {
                CompanyId = c1.Id,
                BranchCode = "BR-SEEF",
                BranchName = "Seef Branch",
                BranchNameAr = "فرع السيف",
                City = "Seef District",
                IsHeadOffice = false,
                IsActive = true
            };
            var bMuharraq = new Branch
            {
                CompanyId = c2.Id,
                BranchCode = "BR-MUHARRAQ",
                BranchName = "Muharraq Branch",
                BranchNameAr = "فرع المحرق",
                City = "Muharraq",
                IsHeadOffice = false,
                IsActive = true
            };
            var bRiffa = new Branch
            {
                CompanyId = c3.Id,
                BranchCode = "BR-RIFFA",
                BranchName = "Riffa Operations Branch",
                BranchNameAr = "فرع عمليات الرفاع",
                City = "Riffa",
                IsHeadOffice = false,
                IsActive = true
            };
            var bDiplomatic = new Branch
            {
                CompanyId = c4.Id,
                BranchCode = "BR-DIPLOMATIC",
                BranchName = "Diplomatic Area Center",
                BranchNameAr = "مركز المنطقة الدبلوماسية",
                City = "Diplomatic Area",
                IsHeadOffice = false,
                IsActive = true
            };

            _db.Branches.AddRange(bHqManama, bSeef, bMuharraq, bRiffa, bDiplomatic);

            _db.BusinessUnits.AddRange(
                new BusinessUnit { CompanyId = c1.Id, UnitCode = "BU-01", UnitName = "Enterprise Consulting", UnitNameAr = "الاستشارات المؤسسية", IsActive = true },
                new BusinessUnit { CompanyId = c1.Id, UnitCode = "BU-02", UnitName = "Finance & WPS Payroll", UnitNameAr = "المالية ومسير الرواتب", IsActive = true },
                new BusinessUnit { CompanyId = c2.Id, UnitCode = "BU-03", UnitName = "HR & Statutory Compliance", UnitNameAr = "الموارد البشرية والامتثال", IsActive = true },
                new BusinessUnit { CompanyId = c3.Id, UnitCode = "BU-04", UnitName = "Managed Workforce Operations", UnitNameAr = "عمليات القوى العاملة", IsActive = true },
                new BusinessUnit { CompanyId = c4.Id, UnitCode = "BU-05", UnitName = "Digital & ERP Solutions", UnitNameAr = "الحلول الرقمية و ERP", IsActive = true }
            );
            await _db.SaveChangesAsync(ct);

            // 3. Seed dbo.AppUsers & dbo.UserBranchAllocations covering all Client UAT cases!
            var defaultPwHash = HashPassword("Prompt@2026");

            var uAdmin = new AppUser
            {
                StaffId = "ADMIN-01",
                Email = "ajit@uniglobal.bh",
                MobileNumber = "39440100",
                DisplayName = "Ajit Kumar",
                DisplayNameAr = "أجيت كومار",
                Role = "SuperAdmin",
                RoleTitle = "System SuperAdmin",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = true,
                PreferredColorHex = "#9E007E",
                LastVisitedMenuId = "dashboard",
                IsActive = true
            };
            var uHr = new AppUser
            {
                StaffId = "HR-102",
                Email = "amina@uniglobal.bh",
                MobileNumber = "39112233",
                DisplayName = "Amina Al-Bahrani",
                DisplayNameAr = "أمينة البحراني",
                Role = "HRManager",
                RoleTitle = "Group HR Manager",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = true,
                PreferredColorHex = "#9E007E",
                LastVisitedMenuId = "emp-directory",
                IsActive = true
            };
            var uPayroll = new AppUser
            {
                StaffId = "PAY-204",
                Email = "khalid@uniglobal.bh",
                MobileNumber = "39887766",
                DisplayName = "Khalid Mansoor",
                DisplayNameAr = "خالد منصور",
                Role = "PayrollManager",
                RoleTitle = "Payroll & EOSB Specialist",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = false, // Tests CR 5.2 (No colour picker permission)
                LastVisitedMenuId = "pay-run",
                IsActive = true
            };
            var uSingleBranchEmp = new AppUser
            {
                StaffId = "EMP-1012",
                Email = "fatima@uniglobal.bh",
                MobileNumber = "36550456",
                DisplayName = "Fatima Hassan",
                DisplayNameAr = "فاطمة حسن",
                Role = "Employee",
                RoleTitle = "Senior Analyst",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = false, // Tests CR 5.2 (No colour picker permission)
                LastVisitedMenuId = "dashboard",
                IsActive = true
            };
            var uNoMobileEmp = new AppUser
            {
                StaffId = "EMP-1015",
                Email = "yusuf@uniglobal.bh",
                MobileNumber = null, // Tests CR 3.1.6 (No registered mobile on staff record)
                DisplayName = "Yusuf Al-Doseri",
                DisplayNameAr = "يوسف الدوسري",
                Role = "Employee",
                RoleTitle = "Operations Coordinator",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = false,
                LastVisitedMenuId = "dashboard",
                IsActive = true
            };
            var uNoBranchEmp = new AppUser
            {
                StaffId = "EMP-1099",
                Email = "sara@uniglobal.bh",
                MobileNumber = "37770890",
                DisplayName = "Sara Al-Khalifa",
                DisplayNameAr = "سارة آل خليفة",
                Role = "Employee",
                RoleTitle = "Associate Consultant",
                PasswordHash = defaultPwHash,
                CanCustomizeTheme = false,
                LastVisitedMenuId = "dashboard",
                IsActive = true
            };

            _db.AppUsers.AddRange(uAdmin, uHr, uPayroll, uSingleBranchEmp, uNoMobileEmp, uNoBranchEmp);
            await _db.SaveChangesAsync(ct);

            // Allocations:
            // ADMIN-01 -> 3 branches (HQ Manama, Seef Branch, Muharraq Branch) matching Mobile Screen 5!
            // HR-102   -> 2 branches (HQ Manama, Riffa Operations)
            // PAY-204  -> 2 branches (HQ Manama, Muharraq Branch)
            // EMP-1012 -> 1 branch ONLY (HQ Manama) -> Auto-selected & skips Select Branch screen (CR 5.1.2)!
            // EMP-1015 -> 1 branch ONLY (Seef Branch)
            // EMP-1099 -> 0 branches -> Blocked with administrator message (CR 5.1.4)!
            _db.UserBranchAllocations.AddRange(
                new UserBranchAllocation { UserId = uAdmin.Id, BranchId = bHqManama.Id, IsDefault = true },
                new UserBranchAllocation { UserId = uAdmin.Id, BranchId = bSeef.Id, IsDefault = false },
                new UserBranchAllocation { UserId = uAdmin.Id, BranchId = bMuharraq.Id, IsDefault = false },

                new UserBranchAllocation { UserId = uHr.Id, BranchId = bHqManama.Id, IsDefault = true },
                new UserBranchAllocation { UserId = uHr.Id, BranchId = bRiffa.Id, IsDefault = false },

                new UserBranchAllocation { UserId = uPayroll.Id, BranchId = bHqManama.Id, IsDefault = true },
                new UserBranchAllocation { UserId = uPayroll.Id, BranchId = bMuharraq.Id, IsDefault = false },

                new UserBranchAllocation { UserId = uSingleBranchEmp.Id, BranchId = bHqManama.Id, IsDefault = true },
                new UserBranchAllocation { UserId = uNoMobileEmp.Id, BranchId = bSeef.Id, IsDefault = true }
            );
            await _db.SaveChangesAsync(ct);
        }
    }

    public async Task<PublicBootstrapConfigDto> GetPublicBootstrapConfigAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<SystemDefaultValue>(
            "SELECT DefaultKey, ValueEn, ValueAr, Category, Description FROM dbo.SystemDefaultValues WHERE DefaultKey <> 'OTP_TESTING_DISPLAY_ENABLED'"
        );

        var dict = new Dictionary<string, SystemDefaultValueDto>(StringComparer.OrdinalIgnoreCase);
        foreach (var r in rows)
        {
            dict[r.DefaultKey] = new SystemDefaultValueDto
            {
                Key = r.DefaultKey,
                ValueEn = r.ValueEn,
                ValueAr = r.ValueAr,
                Category = r.Category,
                Description = r.Description
            };
        }

        var counts = await conn.QueryFirstOrDefaultAsync<LiveSystemCountsDto>(@"
            SELECT
                (SELECT COUNT(*) FROM dbo.Companies WHERE IsActive = 1) AS ActiveCompanies,
                (SELECT COUNT(*) FROM dbo.Branches WHERE IsActive = 1) AS ActiveBranches,
                (SELECT COUNT(*) FROM dbo.BusinessUnits WHERE IsActive = 1) AS ActiveBusinessUnits,
                (SELECT COUNT(*) FROM dbo.AppUsers WHERE IsActive = 1) AS ActiveUsers
        ") ?? new LiveSystemCountsDto();

        var uiRow = await _db.AppUiSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.ScopeKey == "GLOBAL_CORPORATE", ct);

        var logoScope = string.Equals(uiRow?.CompanyLogoScope, "BothInnerAndLogin", StringComparison.OrdinalIgnoreCase)
            ? "BothInnerAndLogin"
            : "InnerOnly";
        var portalMode = string.Equals(uiRow?.ServicePortalAccessMode, "IndividualPermission", StringComparison.OrdinalIgnoreCase)
            ? "IndividualPermission"
            : "AllByDefault";

        return new PublicBootstrapConfigDto
        {
            Defaults = dict,
            Counts = counts,
            CompanyLogoBase64 = logoScope == "BothInnerAndLogin" ? uiRow?.CompanyLogoBase64 : null,
            CompanyLogoScope = logoScope,
            ServicePortalAccessMode = portalMode
        };
    }

    public async Task<List<SystemDefaultValueDto>> GetAllDefaultValuesAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        // Follow-up Section 12 (3.2): OTP_TESTING_DISPLAY_ENABLED must NEVER be exposed or editable from the Default Values screen
        var rows = await conn.QueryAsync<SystemDefaultValue>(
            "SELECT DefaultKey, ValueEn, ValueAr, Category, Description FROM dbo.SystemDefaultValues WHERE DefaultKey <> 'OTP_TESTING_DISPLAY_ENABLED' ORDER BY Category, DefaultKey"
        );
        return rows.Select(r => new SystemDefaultValueDto
        {
            Key = r.DefaultKey,
            ValueEn = r.ValueEn,
            ValueAr = r.ValueAr,
            Category = r.Category,
            Description = r.Description
        }).ToList();
    }

    public async Task<List<SystemDefaultValueDto>> SaveDefaultValuesAsync(
        List<SystemDefaultValueDto> items,
        string updatedBy,
        CancellationToken ct = default)
    {
        var allEntities = await _db.SystemDefaultValues.ToListAsync(ct);
        var map = allEntities.ToDictionary(x => x.DefaultKey, StringComparer.OrdinalIgnoreCase);

        foreach (var dto in items)
        {
            if (string.IsNullOrWhiteSpace(dto.Key)) continue;
            // Follow-up Section 12 (3.2): Block any UI or API attempt to modify OTP_TESTING_DISPLAY_ENABLED
            if (string.Equals(dto.Key.Trim(), "OTP_TESTING_DISPLAY_ENABLED", StringComparison.OrdinalIgnoreCase))
                continue;

            if (map.TryGetValue(dto.Key.Trim(), out var existing))
            {
                existing.ValueEn = dto.ValueEn ?? string.Empty;
                existing.ValueAr = string.IsNullOrWhiteSpace(dto.ValueAr) ? (dto.ValueEn ?? string.Empty) : dto.ValueAr;
                if (!string.IsNullOrWhiteSpace(dto.Category)) existing.Category = dto.Category;
                if (!string.IsNullOrWhiteSpace(dto.Description)) existing.Description = dto.Description;
                existing.UpdatedBy = updatedBy;
                existing.UpdatedAtUtc = DateTime.UtcNow;
            }
            else
            {
                _db.SystemDefaultValues.Add(new SystemDefaultValue
                {
                    DefaultKey = dto.Key.Trim(),
                    ValueEn = dto.ValueEn ?? string.Empty,
                    ValueAr = string.IsNullOrWhiteSpace(dto.ValueAr) ? (dto.ValueEn ?? string.Empty) : dto.ValueAr,
                    Category = string.IsNullOrWhiteSpace(dto.Category) ? "General" : dto.Category,
                    Description = dto.Description ?? string.Empty,
                    UpdatedBy = updatedBy,
                    UpdatedAtUtc = DateTime.UtcNow
                });
            }
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetAllDefaultValuesAsync(ct);
    }

    public async Task<List<BranchOverviewItemDto>> GetBranchesOverviewAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var branchList = (await conn.QueryAsync<BranchOverviewItemDto>(@"
            SELECT
                b.Id AS BranchId,
                b.BranchCode,
                b.BranchName,
                b.BranchNameAr,
                b.City,
                b.IsHeadOffice,
                b.IsActive,
                c.Id AS CompanyId,
                c.CompanyName,
                c.CrNumber,
                (SELECT COUNT(*) FROM dbo.UserBranchAllocations uba INNER JOIN dbo.AppUsers u ON u.Id = uba.UserId AND u.IsActive = 1 WHERE uba.BranchId = b.Id) AS AllocatedStaffCount
            FROM dbo.Branches b
            INNER JOIN dbo.Companies c ON c.Id = b.CompanyId
            ORDER BY c.Id, b.IsHeadOffice DESC, b.BranchName
        ")).ToList();

        var allocRows = await conn.QueryAsync<(int BranchId, int UserId, string StaffLabel)>(@"
            SELECT
                uba.BranchId,
                u.Id AS UserId,
                CONCAT(u.DisplayName, ' (', u.StaffId, ')') AS StaffLabel
            FROM dbo.UserBranchAllocations uba
            INNER JOIN dbo.AppUsers u ON u.Id = uba.UserId AND u.IsActive = 1
            ORDER BY u.Id
        ");

        var byBranch = allocRows.GroupBy(x => x.BranchId).ToDictionary(g => g.Key, g => g.ToList());
        foreach (var b in branchList)
        {
            if (byBranch.TryGetValue(b.BranchId, out var members))
            {
                b.AllocatedUserIds = members.Select(m => m.UserId).ToList();
                b.AllocatedStaffNames = members.Select(m => m.StaffLabel).ToList();
                b.AllocatedStaffCount = members.Count;
            }
        }

        return branchList;
    }

    public async Task<List<CompanyItemDto>> GetCompaniesAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<CompanyItemDto>(@"
            SELECT
                Id AS CompanyId,
                CompanyCode,
                CompanyName,
                CompanyNameAr,
                CrNumber,
                IsActive
            FROM dbo.Companies
            WHERE IsActive = 1
            ORDER BY Id
        ");
        return rows.ToList();
    }

    public async Task<List<BranchOverviewItemDto>> SaveBranchAsync(
        SaveBranchRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.BranchCode ?? string.Empty).Trim().ToUpperInvariant();
        var nameEn = (req.BranchName ?? string.Empty).Trim();
        var nameAr = string.IsNullOrWhiteSpace(req.BranchNameAr) ? nameEn : req.BranchNameAr.Trim();
        var city = (req.City ?? string.Empty).Trim();

        if (req.CompanyId <= 0)
            throw new InvalidOperationException("Please select a Company.");
        if (string.IsNullOrWhiteSpace(code))
            throw new InvalidOperationException("Branch Code is required.");
        if (string.IsNullOrWhiteSpace(nameEn))
            throw new InvalidOperationException("Branch Name is required.");

        var companyExists = await _db.Companies.AnyAsync(c => c.Id == req.CompanyId, ct);
        if (!companyExists)
            throw new InvalidOperationException("Selected Company was not found.");

        var editId = req.BranchId.GetValueOrDefault(0);
        var duplicateCode = await _db.Branches.AnyAsync(
            b => b.Id != editId && b.BranchCode == code,
            ct
        );
        if (duplicateCode)
            throw new InvalidOperationException($"Branch Code '{code}' already exists.");

        if (editId > 0)
        {
            var existing = await _db.Branches.FirstOrDefaultAsync(b => b.Id == editId, ct)
                ?? throw new InvalidOperationException("Branch record was not found.");

            existing.CompanyId = req.CompanyId;
            existing.BranchCode = code;
            existing.BranchName = nameEn;
            existing.BranchNameAr = nameAr;
            existing.City = string.IsNullOrWhiteSpace(city) ? "Manama" : city;
            existing.IsHeadOffice = req.IsHeadOffice;
            existing.IsActive = req.IsActive;
        }
        else
        {
            _db.Branches.Add(new Branch
            {
                CompanyId = req.CompanyId,
                BranchCode = code,
                BranchName = nameEn,
                BranchNameAr = nameAr,
                City = string.IsNullOrWhiteSpace(city) ? "Manama" : city,
                IsHeadOffice = req.IsHeadOffice,
                IsActive = req.IsActive,
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBranchesOverviewAsync(ct);
    }

    public async Task<List<BranchOverviewItemDto>> SetBranchActiveStatusAsync(
        int branchId,
        bool isActive,
        string updatedBy,
        CancellationToken ct = default)
    {
        var branch = await _db.Branches.FirstOrDefaultAsync(b => b.Id == branchId, ct)
            ?? throw new InvalidOperationException("Branch was not found.");

        branch.IsActive = isActive;
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBranchesOverviewAsync(ct);
    }

    public async Task<List<BranchOverviewItemDto>> DeleteBranchAsync(
        int branchId,
        string updatedBy,
        CancellationToken ct = default)
    {
        var branch = await _db.Branches.FirstOrDefaultAsync(b => b.Id == branchId, ct)
            ?? throw new InvalidOperationException("Branch was not found.");

        var allocs = await _db.UserBranchAllocations
            .Where(x => x.BranchId == branchId)
            .ToListAsync(ct);

        if (allocs.Count > 0)
        {
            _db.UserBranchAllocations.RemoveRange(allocs);
        }

        var usersWithPref = await _db.AppUsers
            .Where(u => u.PreferredBranchId == branchId)
            .ToListAsync(ct);
        foreach (var u in usersWithPref)
        {
            u.PreferredBranchId = null;
        }

        _db.Branches.Remove(branch);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);

        return await GetBranchesOverviewAsync(ct);
    }

    public async Task<List<StaffBranchAssignmentItemDto>> GetStaffBranchAssignmentsAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var users = (await conn.QueryAsync<StaffBranchAssignmentItemDto>(@"
            SELECT
                Id AS UserDbId,
                StaffId,
                DisplayName,
                DisplayNameAr,
                Email,
                MobileNumber,
                Role,
                RoleTitle,
                CanCustomizeTheme,
                HasServicePortalAccess,
                IsActive,
                PreferredBranchId AS DefaultBranchId
            FROM dbo.AppUsers
            ORDER BY IsActive DESC, Id
        ")).ToList();

        var allocs = await conn.QueryAsync<(int UserId, int BranchId, bool IsDefault, string BranchName)>(@"
            SELECT
                uba.UserId,
                uba.BranchId,
                uba.IsDefault,
                b.BranchName
            FROM dbo.UserBranchAllocations uba
            INNER JOIN dbo.Branches b ON b.Id = uba.BranchId
            ORDER BY uba.IsDefault DESC, b.IsHeadOffice DESC, b.BranchName
        ");

        var byUser = allocs.GroupBy(x => x.UserId).ToDictionary(g => g.Key, g => g.ToList());
        foreach (var u in users)
        {
            if (byUser.TryGetValue(u.UserDbId, out var list) && list.Count > 0)
            {
                u.AllocatedBranchIds = list.Select(x => x.BranchId).ToList();
                u.AllocatedBranchNames = list.Select(x => x.BranchName).ToList();
                if (u.DefaultBranchId.HasValue && list.Any(x => x.BranchId == u.DefaultBranchId.Value))
                {
                    // Keep explicit PreferredBranchId
                }
                else
                {
                    var explicitDef = list.FirstOrDefault(x => x.IsDefault);
                    u.DefaultBranchId = explicitDef.BranchId > 0 ? explicitDef.BranchId : null;
                }
            }
            else
            {
                u.DefaultBranchId = null;
            }
        }

        return users;
    }

    public async Task<List<StaffBranchAssignmentItemDto>> SaveEmployeeAsync(
        SaveEmployeeRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var staffId = (req.StaffId ?? string.Empty).Trim().ToUpperInvariant();
        var nameEn = (req.DisplayName ?? string.Empty).Trim();
        var nameAr = string.IsNullOrWhiteSpace(req.DisplayNameAr) ? nameEn : req.DisplayNameAr.Trim();
        var email = (req.Email ?? string.Empty).Trim().ToLowerInvariant();
        var mobile = string.IsNullOrWhiteSpace(req.MobileNumber) ? null : req.MobileNumber.Trim();
        var role = string.IsNullOrWhiteSpace(req.Role) ? "Employee" : req.Role.Trim();
        var roleTitle = string.IsNullOrWhiteSpace(req.RoleTitle) ? role : req.RoleTitle.Trim();

        if (string.IsNullOrWhiteSpace(staffId))
            throw new InvalidOperationException("User / Staff ID (Employee Code) is required.");

        var editId = req.UserDbId.GetValueOrDefault(0);
        var duplicateStaff = await _db.AppUsers.AnyAsync(u => u.Id != editId && u.StaffId == staffId, ct);
        if (duplicateStaff)
            throw new InvalidOperationException($"Employee Code '{staffId}' is already added as an Application User.");

        if (editId <= 0)
        {
            var empMaster = await _db.Employees
                .AsNoTracking()
                .FirstOrDefaultAsync(e => e.EmployeeCode == staffId, ct);
            if (empMaster is null)
            {
                throw new InvalidOperationException(
                    $"Employee Code '{staffId}' was not found in Employee Master. Please add the employee in Employee Master & Directory first using code '{staffId}', then add them as an Application User.");
            }

            var masterNameEn = $"{empMaster.FirstName} {empMaster.LastName}".Trim();
            if (!string.IsNullOrWhiteSpace(masterNameEn))
            {
                nameEn = masterNameEn;
            }
            nameAr = !string.IsNullOrWhiteSpace(empMaster.FullNameAr) ? empMaster.FullNameAr.Trim() : nameEn;

            if (!string.IsNullOrWhiteSpace(empMaster.Email))
            {
                email = empMaster.Email.Trim().ToLowerInvariant();
            }
            if (string.IsNullOrWhiteSpace(mobile) && !string.IsNullOrWhiteSpace(empMaster.MobileNumber))
            {
                mobile = empMaster.MobileNumber.Trim();
            }
            if ((string.IsNullOrWhiteSpace(req.RoleTitle) || req.RoleTitle == "Employee") && !string.IsNullOrWhiteSpace(empMaster.JobTitle))
            {
                roleTitle = empMaster.JobTitle.Trim();
            }
        }

        if (string.IsNullOrWhiteSpace(nameEn))
            throw new InvalidOperationException("User Name is required.");
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            throw new InvalidOperationException("A valid corporate Email is required in Employee Master.");

        var duplicateEmail = await _db.AppUsers.AnyAsync(u => u.Id != editId && u.Email == email, ct);
        if (duplicateEmail)
            throw new InvalidOperationException($"Email '{email}' is already assigned to another Application User.");

        AppUser targetUser;
        if (editId > 0)
        {
            targetUser = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == editId, ct)
                ?? throw new InvalidOperationException("User account was not found.");

            // Prevent disabling or demoting the last active SuperAdmin
            if (targetUser.Role == "SuperAdmin" && (!req.IsActive || role != "SuperAdmin"))
            {
                var otherActiveAdmins = await _db.AppUsers.CountAsync(
                    u => u.Id != editId && u.Role == "SuperAdmin" && u.IsActive,
                    ct
                );
                if (otherActiveAdmins == 0)
                {
                    throw new InvalidOperationException("Cannot disable or demote the last active SuperAdmin account.");
                }
            }

            targetUser.StaffId = staffId;
            targetUser.DisplayName = nameEn;
            targetUser.DisplayNameAr = nameAr;
            targetUser.Email = email;
            targetUser.MobileNumber = mobile;
            targetUser.Role = role;
            targetUser.RoleTitle = roleTitle;
            targetUser.CanCustomizeTheme = req.CanCustomizeTheme;
            targetUser.HasServicePortalAccess = req.HasServicePortalAccess;
            targetUser.IsActive = req.IsActive;
            targetUser.UpdatedAtUtc = DateTime.UtcNow;

            if (!string.IsNullOrWhiteSpace(req.Password))
            {
                if (req.Password.Trim().Length < 6)
                    throw new InvalidOperationException("Password must be at least 6 characters.");
                targetUser.PasswordHash = HashPassword(req.Password.Trim());
            }

            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }
        else
        {
            var rawPw = string.IsNullOrWhiteSpace(req.Password) ? "Prompt@2026" : req.Password.Trim();
            if (rawPw.Length < 6)
                throw new InvalidOperationException("Password must be at least 6 characters.");

            targetUser = new AppUser
            {
                StaffId = staffId,
                DisplayName = nameEn,
                DisplayNameAr = nameAr,
                Email = email,
                MobileNumber = mobile,
                Role = role,
                RoleTitle = roleTitle,
                PasswordHash = HashPassword(rawPw),
                CanCustomizeTheme = req.CanCustomizeTheme,
                HasServicePortalAccess = req.HasServicePortalAccess,
                PreferredColorHex = "#9E007E",
                LastVisitedMenuId = "dashboard",
                IsActive = req.IsActive,
                UpdatedAtUtc = DateTime.UtcNow
            };
            _db.AppUsers.Add(targetUser);
            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }

        if (req.BranchIds is not null)
        {
            await AssignBranchesToEmployeeAsync(targetUser.Id, req.BranchIds, req.DefaultBranchId, updatedBy, ct);
        }

        // Sync Service Portal permission to linked Employee Master record
        var linkedEmp = await _db.Employees.FirstOrDefaultAsync(e => e.EmployeeCode == targetUser.StaffId, ct);
        if (linkedEmp is not null && linkedEmp.HasServicePortalAccess != targetUser.HasServicePortalAccess)
        {
            linkedEmp.HasServicePortalAccess = targetUser.HasServicePortalAccess;
            linkedEmp.UpdatedAtUtc = DateTime.UtcNow;
            linkedEmp.UpdatedBy = updatedBy;
            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }

        return await GetStaffBranchAssignmentsAsync(ct);
    }

    public async Task<List<StaffBranchAssignmentItemDto>> SetEmployeeActiveStatusAsync(
        int userDbId,
        bool isActive,
        string updatedBy,
        CancellationToken ct = default)
    {
        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == userDbId, ct)
            ?? throw new InvalidOperationException("User account was not found.");

        if (!isActive && user.Role == "SuperAdmin")
        {
            var otherActiveAdmins = await _db.AppUsers.CountAsync(
                u => u.Id != userDbId && u.Role == "SuperAdmin" && u.IsActive,
                ct
            );
            if (otherActiveAdmins == 0)
            {
                throw new InvalidOperationException("Cannot disable the last active SuperAdmin account.");
            }
        }

        user.IsActive = isActive;
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetStaffBranchAssignmentsAsync(ct);
    }

    public async Task<List<StaffBranchAssignmentItemDto>> DeleteEmployeeAsync(
        int userDbId,
        string updatedBy,
        CancellationToken ct = default)
    {
        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == userDbId, ct)
            ?? throw new InvalidOperationException("User account was not found.");

        if (user.Role == "SuperAdmin")
        {
            var otherActiveAdmins = await _db.AppUsers.CountAsync(
                u => u.Id != userDbId && u.Role == "SuperAdmin" && u.IsActive,
                ct
            );
            if (otherActiveAdmins == 0)
            {
                throw new InvalidOperationException("Cannot delete the last active SuperAdmin account.");
            }
        }

        var allocs = await _db.UserBranchAllocations.Where(x => x.UserId == userDbId).ToListAsync(ct);
        if (allocs.Count > 0) _db.UserBranchAllocations.RemoveRange(allocs);

        var otps = await _db.UserOtpChallenges.Where(x => x.UserId == userDbId).ToListAsync(ct);
        if (otps.Count > 0) _db.UserOtpChallenges.RemoveRange(otps);

        _db.AppUsers.Remove(user);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetStaffBranchAssignmentsAsync(ct);
    }

    public async Task<List<BranchOverviewItemDto>> AssignEmployeesToBranchAsync(
        int branchId,
        List<int> userDbIds,
        string updatedBy,
        CancellationToken ct = default)
    {
        var branch = await _db.Branches.FirstOrDefaultAsync(b => b.Id == branchId, ct)
            ?? throw new InvalidOperationException("Branch was not found.");

        var desiredUsers = (userDbIds ?? new List<int>()).Where(id => id > 0).Distinct().ToHashSet();
        var currentForBranch = await _db.UserBranchAllocations
            .Where(x => x.BranchId == branch.Id)
            .ToListAsync(ct);

        var currentMap = currentForBranch.ToDictionary(x => x.UserId);
        var toRemove = currentForBranch.Where(x => !desiredUsers.Contains(x.UserId)).ToList();
        if (toRemove.Count > 0)
        {
            _db.UserBranchAllocations.RemoveRange(toRemove);
        }

        var usersToAdd = desiredUsers.Where(uid => !currentMap.ContainsKey(uid)).ToList();
        if (usersToAdd.Count > 0)
        {
            foreach (var uid in usersToAdd)
            {
                _db.UserBranchAllocations.Add(new UserBranchAllocation
                {
                    UserId = uid,
                    BranchId = branch.Id,
                    IsDefault = false
                });
            }
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);

        // Follow-up CR 9.1.6: If a user's saved default branch was removed from their allocation, clear PreferredBranchId
        // so the Branch Selection screen is shown again on their next sign-in.
        if (toRemove.Count > 0)
        {
            var removedUserIds = toRemove.Select(r => r.UserId).Distinct().ToList();
            var affectedUsers = await _db.AppUsers
                .Where(u => removedUserIds.Contains(u.Id) && u.PreferredBranchId == branch.Id)
                .ToListAsync(ct);
            if (affectedUsers.Count > 0)
            {
                foreach (var au in affectedUsers)
                {
                    au.PreferredBranchId = null;
                }
                await _db.SaveChangesAsync(ct);
            }
        }

        return await GetBranchesOverviewAsync(ct);
    }

    public async Task<List<StaffBranchAssignmentItemDto>> AssignBranchesToEmployeeAsync(
        int userDbId,
        List<int> branchIds,
        int? defaultBranchId,
        string updatedBy,
        CancellationToken ct = default)
    {
        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == userDbId, ct)
            ?? throw new InvalidOperationException("User account was not found.");

        var distinctBranches = (branchIds ?? new List<int>()).Where(id => id > 0).Distinct().ToList();
        var existing = await _db.UserBranchAllocations
            .Where(x => x.UserId == user.Id)
            .ToListAsync(ct);

        if (existing.Count > 0)
        {
            _db.UserBranchAllocations.RemoveRange(existing);
        }

        if (distinctBranches.Count > 0)
        {
            int? chosenDefault = null;
            if (defaultBranchId.HasValue && defaultBranchId.Value > 0 && distinctBranches.Contains(defaultBranchId.Value))
            {
                chosenDefault = defaultBranchId.Value;
                user.PreferredBranchId = chosenDefault;
            }
            else
            {
                // Do not auto-assign a default branch when adding/editing; user or admin explicitly chooses default when needed
                user.PreferredBranchId = null;
            }

            foreach (var bid in distinctBranches)
            {
                _db.UserBranchAllocations.Add(new UserBranchAllocation
                {
                    UserId = user.Id,
                    BranchId = bid,
                    IsDefault = chosenDefault.HasValue && bid == chosenDefault.Value
                });
            }
        }
        else
        {
            user.PreferredBranchId = null;
        }

        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetStaffBranchAssignmentsAsync(ct);
    }

    private async Task<List<AllocatedBranchDto>> LoadAllocatedBranchesForUserAsync(int userDbId)
    {
        using var conn = _dapper.CreateConnection();
        var branches = await conn.QueryAsync<AllocatedBranchDto>(@"
            SELECT
                b.Id AS BranchId,
                b.BranchCode,
                b.BranchName,
                b.BranchNameAr,
                b.City,
                b.IsHeadOffice,
                uba.IsDefault,
                c.Id AS CompanyId,
                c.CompanyCode,
                c.CompanyName,
                c.CompanyNameAr
            FROM dbo.UserBranchAllocations uba
            INNER JOIN dbo.Branches b ON b.Id = uba.BranchId AND b.IsActive = 1
            INNER JOIN dbo.Companies c ON c.Id = b.CompanyId AND c.IsActive = 1
            WHERE uba.UserId = @UserId
            ORDER BY uba.IsDefault DESC, b.IsHeadOffice DESC, b.BranchName
        ", new { UserId = userDbId });

        return branches.ToList();
    }

    private async Task<AuthenticatedUserDto> BuildAuthenticatedUserDtoAsync(AppUser user)
    {
        var allocated = await LoadAllocatedBranchesForUserAsync(user.Id);
        // Follow-up CR 9.1 & 9.2: Default branch is active ONLY when user has explicitly saved PreferredBranchId AND it remains allocated
        int? validDefaultId = user.PreferredBranchId.HasValue && allocated.Any(b => b.BranchId == user.PreferredBranchId.Value)
            ? user.PreferredBranchId.Value
            : null;

        foreach (var b in allocated)
        {
            b.IsDefault = validDefaultId.HasValue && b.BranchId == validDefaultId.Value;
        }

        var portalCfg = await _db.AppUiSettings
            .AsNoTracking()
            .Where(x => x.ScopeKey == "GLOBAL_CORPORATE")
            .Select(x => x.ServicePortalAccessMode)
            .FirstOrDefaultAsync();
        var portalMode = string.Equals(portalCfg, "IndividualPermission", StringComparison.OrdinalIgnoreCase)
            ? "IndividualPermission"
            : "AllByDefault";

        return new AuthenticatedUserDto
        {
            UserDbId = user.Id,
            UserId = user.StaffId,
            Email = user.Email,
            DisplayName = user.DisplayName,
            DisplayNameAr = string.IsNullOrWhiteSpace(user.DisplayNameAr) ? user.DisplayName : user.DisplayNameAr,
            Role = user.Role,
            RoleTitle = user.RoleTitle,
            CanCustomizeTheme = user.CanCustomizeTheme,
            HasServicePortalAccess = portalMode == "AllByDefault" || user.HasServicePortalAccess,
            ServicePortalAccessMode = portalMode,
            PreferredColorHex = user.PreferredColorHex,
            PreferredBranchId = validDefaultId,
            LastVisitedMenuId = user.LastVisitedMenuId,
            AccessToken = _jwt.GenerateAccessToken(user.Id, user.StaffId, user.Email, user.DisplayName, user.Role),
            AllocatedBranches = allocated
        };
    }

    private async Task<AppUser?> FindUserByIdentifierAsync(string identifier, CancellationToken ct)
    {
        var clean = (identifier ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(clean)) return null;

        return await _db.AppUsers
            .FirstOrDefaultAsync(
                u => u.IsActive && (u.StaffId == clean || u.Email == clean),
                ct
            );
    }

    private async Task EnsureServicePortalLoginAllowedAsync(AppUser user, CancellationToken ct)
    {
        if (!string.Equals(user.Role, "Employee", StringComparison.OrdinalIgnoreCase))
            return;

        var portalMode = await _db.AppUiSettings
            .AsNoTracking()
            .Where(x => x.ScopeKey == "GLOBAL_CORPORATE")
            .Select(x => x.ServicePortalAccessMode)
            .FirstOrDefaultAsync(ct);

        if (string.Equals(portalMode, "IndividualPermission", StringComparison.OrdinalIgnoreCase) && !user.HasServicePortalAccess)
        {
            throw new InvalidOperationException(
                "Service Portal login access has not been granted for your account. Please ask HR or your System Administrator to enable Service Portal access.");
        }
    }

    public async Task<AuthenticatedUserDto?> AuthenticatePasswordAsync(
        string identifier,
        string password,
        CancellationToken ct = default)
    {
        var user = await FindUserByIdentifierAsync(identifier, ct);
        if (user is null) return null;
        if (!VerifyPassword(password, user.PasswordHash)) return null;

        await EnsureServicePortalLoginAllowedAsync(user, ct);
        return await BuildAuthenticatedUserDtoAsync(user);
    }

    public async Task<AuthenticatedUserDto?> GetAuthenticatedUserProfileAsync(
        string staffId,
        CancellationToken ct = default)
    {
        var user = await FindUserByIdentifierAsync(staffId, ct);
        if (user is null) return null;
        return await BuildAuthenticatedUserDtoAsync(user);
    }

    public async Task<OtpIdentifyResponseDto?> IdentifyForOtpAsync(
        string identifier,
        CancellationToken ct = default)
    {
        var user = await FindUserByIdentifierAsync(identifier, ct);
        if (user is null) return null;

        var countryCodeRow = await _db.SystemDefaultValues
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.DefaultKey == "MOBILE_COUNTRY_CODE", ct);
        var countryCode = string.IsNullOrWhiteSpace(countryCodeRow?.ValueEn) ? "+973" : countryCodeRow!.ValueEn.Trim();

        var maskedMobile = MaskMobileLocal(user.MobileNumber);
        var hasMobile = !string.IsNullOrEmpty(maskedMobile);

        var lookupToken = $"LKP-{Guid.NewGuid():N}";
        _db.UserOtpChallenges.Add(new UserOtpChallenge
        {
            UserId = user.Id,
            ChallengeToken = lookupToken,
            OtpCode = "PENDING",
            ExpiresAtUtc = DateTime.UtcNow.AddMinutes(10),
            IsUsed = false,
            CreatedAtUtc = DateTime.UtcNow
        });
        await _db.SaveChangesAsync(ct);

        return new OtpIdentifyResponseDto
        {
            LookupToken = lookupToken,
            MaskedStaffId = MaskStaffId(user.StaffId),
            MaskedMobile = hasMobile ? maskedMobile : "Not registered",
            MobileCountryCode = countryCode,
            MaskedEmail = MaskEmail(user.Email),
            HasRegisteredMobile = hasMobile,
            MissingMobileMessage = hasMobile
                ? null
                : "No mobile number is registered on your staff record. Please contact HR or use Password sign-in."
        };
    }

    public async Task<OtpSendResponseDto> SendOtpChallengeAsync(
        string lookupToken,
        CancellationToken ct = default)
    {
        var cleanToken = (lookupToken ?? string.Empty).Trim();
        var lookup = await _db.UserOtpChallenges
            .FirstOrDefaultAsync(x => x.ChallengeToken == cleanToken && !x.IsUsed && x.ExpiresAtUtc > DateTime.UtcNow, ct)
            ?? throw new InvalidOperationException("Session expired. Please enter your Staff ID again.");

        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == lookup.UserId && u.IsActive, ct)
            ?? throw new InvalidOperationException("Staff account not found.");

        var maskedMobile = MaskMobileLocal(user.MobileNumber);
        if (string.IsNullOrEmpty(maskedMobile))
        {
            throw new InvalidOperationException("No mobile number is registered on your staff record. Please contact HR or use Password sign-in.");
        }

        var countryCodeRow = await _db.SystemDefaultValues
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.DefaultKey == "MOBILE_COUNTRY_CODE", ct);
        var countryCode = string.IsNullOrWhiteSpace(countryCodeRow?.ValueEn) ? "+973" : countryCodeRow!.ValueEn.Trim();

        // Follow-up Section 12 (3.2): Hard-disable on-screen OTP display in Production environment regardless of DB state
        var envName = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
            ?? Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
            ?? "Development";
        var isProductionEnv = string.Equals(envName, "Production", StringComparison.OrdinalIgnoreCase);

        var testingFlagRow = await _db.SystemDefaultValues
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.DefaultKey == "OTP_TESTING_DISPLAY_ENABLED", ct);
        var showTestingOtp = !isProductionEnv &&
            string.Equals(testingFlagRow?.ValueEn?.Trim(), "true", StringComparison.OrdinalIgnoreCase);

        var otpCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString("D6");
        var challengeToken = $"OTP-{Guid.NewGuid():N}";

        // Keep lookup reusable for "Resend code" while creating a fresh active OTP challenge
        _db.UserOtpChallenges.Add(new UserOtpChallenge
        {
            UserId = user.Id,
            ChallengeToken = challengeToken,
            OtpCode = otpCode,
            ExpiresAtUtc = DateTime.UtcNow.AddMinutes(5),
            IsUsed = false,
            CreatedAtUtc = DateTime.UtcNow
        });
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation(
            "PROMPT HRMS OTP generated for Staff {MaskedStaff} ({Destination}): [OTP stored in dbo.UserOtpChallenges]",
            MaskStaffId(user.StaffId),
            $"{countryCode} {maskedMobile}"
        );

        return new OtpSendResponseDto
        {
            ChallengeToken = challengeToken,
            MaskedDestination = $"{countryCode} {maskedMobile}",
            ExpiresInSeconds = 300,
            ResendCooldownSeconds = 30,
            DeliveryChannel = "SMS",
            TestingOtpCode = showTestingOtp ? otpCode : null
        };
    }

    public async Task<AuthenticatedUserDto?> VerifyOtpChallengeAsync(
        string challengeToken,
        string otpCode,
        CancellationToken ct = default)
    {
        var cleanToken = (challengeToken ?? string.Empty).Trim();
        var cleanCode = new string((otpCode ?? string.Empty).Where(char.IsDigit).ToArray());
        if (string.IsNullOrEmpty(cleanToken) || cleanCode.Length != 6) return null;

        var challenge = await _db.UserOtpChallenges
            .FirstOrDefaultAsync(x => x.ChallengeToken == cleanToken && !x.IsUsed && x.ExpiresAtUtc > DateTime.UtcNow, ct);
        if (challenge is null) return null;

        challenge.AttemptCount += 1;
        if (challenge.AttemptCount > 5)
        {
            challenge.IsUsed = true;
            await _db.SaveChangesAsync(ct);
            return null;
        }

        if (!string.Equals(challenge.OtpCode, cleanCode, StringComparison.Ordinal))
        {
            await _db.SaveChangesAsync(ct);
            return null;
        }

        challenge.IsUsed = true;
        await _db.SaveChangesAsync(ct);

        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == challenge.UserId && u.IsActive, ct);
        if (user is null) return null;

        await EnsureServicePortalLoginAllowedAsync(user, ct);
        return await BuildAuthenticatedUserDtoAsync(user);
    }

    public async Task<bool> UpdateUserPreferencesAsync(
        string staffId,
        UserSessionPreferencesUpdateDto dto,
        CancellationToken ct = default)
    {
        var user = await FindUserByIdentifierAsync(staffId, ct);
        if (user is null) return false;

        if (!string.IsNullOrWhiteSpace(dto.LastVisitedMenuId))
        {
            user.LastVisitedMenuId = dto.LastVisitedMenuId.Trim();
        }
        if (dto.PreferredBranchId.HasValue)
        {
            user.PreferredBranchId = dto.PreferredBranchId.Value > 0 ? dto.PreferredBranchId.Value : null;
        }
        if (dto.PreferredColorHex is not null && user.CanCustomizeTheme)
        {
            user.PreferredColorHex = string.IsNullOrWhiteSpace(dto.PreferredColorHex)
                ? null
                : dto.PreferredColorHex.Trim();
        }

        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<AuthenticatedUserDto?> SetUserDefaultBranchAsync(
        string staffId,
        int? defaultBranchId,
        CancellationToken ct = default)
    {
        var user = await FindUserByIdentifierAsync(staffId, ct);
        if (user is null) return null;

        var userAllocs = await _db.UserBranchAllocations
            .Where(x => x.UserId == user.Id)
            .ToListAsync(ct);

        if (defaultBranchId.HasValue && defaultBranchId.Value > 0)
        {
            var isAllocated = userAllocs.Any(a => a.BranchId == defaultBranchId.Value);
            if (!isAllocated)
            {
                throw new InvalidOperationException("Selected branch is not allocated to your user account.");
            }
            user.PreferredBranchId = defaultBranchId.Value;
        }
        else
        {
            user.PreferredBranchId = null;
        }

        foreach (var al in userAllocs)
        {
            al.IsDefault = user.PreferredBranchId.HasValue && al.BranchId == user.PreferredBranchId.Value;
        }

        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(user.StaffId, ct);
        return await BuildAuthenticatedUserDtoAsync(user);
    }

    public async Task<bool> ChangeUserPasswordAsync(
        string staffId,
        string currentPassword,
        string newPassword,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6) return false;
        var user = await FindUserByIdentifierAsync(staffId, ct);
        if (user is null) return false;
        if (!VerifyPassword(currentPassword, user.PasswordHash)) return false;

        user.PasswordHash = HashPassword(newPassword);
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(user.StaffId, ct);
        return true;
    }

    public async Task<bool> ResetPasswordWithOtpAsync(
        string challengeToken,
        string otpCode,
        string newPassword,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6) return false;
        var verifiedUser = await VerifyOtpChallengeAsync(challengeToken, otpCode, ct);
        if (verifiedUser is null) return false;

        var user = await _db.AppUsers.FirstOrDefaultAsync(u => u.Id == verifiedUser.UserDbId && u.IsActive, ct);
        if (user is null) return false;

        user.PasswordHash = HashPassword(newPassword);
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(user.StaffId, ct);
        return true;
    }

    public async Task<bool> ResetUserPasswordDirectAsync(
        string identifier,
        string newPassword,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6) return false;
        var user = await FindUserByIdentifierAsync(identifier, ct);
        if (user is null) return false;

        user.PasswordHash = HashPassword(newPassword);
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesWithAuditAsync(user.StaffId, ct);
        return true;
    }
}
