using System.Data;
using System.Data.Common;
using System.Globalization;
using System.Text.Json;
using Dapper;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using HRMS.Domain.Entities;
using HRMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace HRMS.Infrastructure.Services;

public class Milestone1Service : IMilestone1Service
{
    private readonly HrmsDbContext _db;
    private readonly IDapperConnectionFactory _dapper;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public Milestone1Service(HrmsDbContext db, IDapperConnectionFactory dapper)
    {
        _db = db;
        _dapper = dapper;
    }

    // ========================================================================
    // STATUTORY LOADED HOURLY LABOUR RATE CALCULATOR (SLA D-HRMS-M1)
    // ========================================================================

    public static LoadedLabourRateDto ComputeLoadedRate(
        EmployeeMaster e,
        string crNumber,
        string companyName,
        string buCode,
        string buName,
        string deptName)
    {
        var today = DateTime.UtcNow.Date;
        var tenureDays = Math.Max(0, (today - e.JoiningDate.Date).TotalDays);
        var tenureYears = Math.Round((decimal)(tenureDays / 365.25), 2);

        var allowances = e.HousingAllowanceBhd + e.TransportAllowanceBhd + e.OtherAllowanceBhd;
        var grossCash = e.BasicSalaryBhd + allowances;

        // EOSB Statutory Monthly Provision:
        // - Bahrain Labour Law 2012 Art. 116 (Expat): 15 days/yr first 3 yrs, 30 days/yr thereafter
        // - Kuwait Labour Law No. 6/2010 Art. 51 (Expat): 15 days/yr first 5 yrs, 30 days/yr thereafter
        decimal monthlyEosb = 0m;
        if (!e.IsGccNational)
        {
            var thresholdYears = string.Equals(e.Jurisdiction, "Kuwait", StringComparison.OrdinalIgnoreCase) ? 5m : 3m;
            var annualIndemnity = tenureYears < thresholdYears ? (e.BasicSalaryBhd * 0.5m) : e.BasicSalaryBhd;
            monthlyEosb = Math.Round(annualIndemnity / 12m, 3);
        }

        // Leave Salary Monthly Accrual (Req 3.3.04)
        var leaveDays = e.AnnualLeaveEntitlementDays <= 0 ? 30 : e.AnnualLeaveEntitlementDays;
        var monthlyLeave = Math.Round(((e.BasicSalaryBhd + e.HousingAllowanceBhd) / 30m * leaveDays) / 12m, 3);

        // Air Ticket Monthly Accrual (Req 3.3.05 — supports Annual 1-Yr, Biennial 2-Yr, or Multi-Year cycle)
        var monthlyTicket = e.TicketFrequencyYears > 0 && e.AnnualAirTicketAllowanceBhd > 0
            ? Math.Round(e.AnnualAirTicketAllowanceBhd / (12m * e.TicketFrequencyYears), 3)
            : 0m;

        // Statutory Employer Social Insurance (Bahrain GOSI/SIO vs Kuwait PIFSS)
        decimal monthlyEmployerSi = 0m;
        string schemeLabel;
        if (!e.GosiSioApplicable)
        {
            schemeLabel = "GOSI/SIO Exempt";
        }
        else if (string.Equals(e.Jurisdiction, "Kuwait", StringComparison.OrdinalIgnoreCase))
        {
            if (e.IsGccNational)
            {
                monthlyEmployerSi = Math.Round(grossCash * 0.115m, 3);
                schemeLabel = "Kuwait PIFSS (11.5% Employer)";
            }
            else
            {
                monthlyEmployerSi = 0m;
                schemeLabel = "Kuwait Expat (Art. 51 EOSB)";
            }
        }
        else
        {
            if (e.IsGccNational)
            {
                var sioBase = e.BasicSalaryBhd + e.HousingAllowanceBhd + e.TransportAllowanceBhd;
                monthlyEmployerSi = Math.Round(sioBase * 0.12m, 3);
                schemeLabel = "Bahrain GOSI/SIO National (12% Employer)";
            }
            else
            {
                monthlyEmployerSi = Math.Round(e.BasicSalaryBhd * 0.03m, 3);
                schemeLabel = "Bahrain GOSI/SIO Expat (3% + LMRA + Art. 116)";
            }
        }

        var monthlyLmra = Math.Max(0m, e.LmraMonthlyFeeBhd);

        var totalLoadedMonthly = Math.Round(
            grossCash + monthlyEosb + monthlyLeave + monthlyTicket + monthlyEmployerSi + monthlyLmra,
            3
        );
        var stdHours = e.StandardMonthlyHours <= 0 ? 192m : e.StandardMonthlyHours;
        var baseHourly = Math.Round(grossCash / stdHours, 3);
        var loadedHourly = Math.Round(totalLoadedMonthly / stdHours, 3);

        return new LoadedLabourRateDto
        {
            EmployeeId = e.Id,
            EmployeeCode = e.EmployeeCode,
            EmployeeName = $"{e.FirstName} {e.LastName}".Trim(),
            Jurisdiction = e.Jurisdiction,
            IsGccNational = e.IsGccNational,
            CrNumber = crNumber,
            CompanyName = companyName,
            BusinessUnitCode = buCode,
            BusinessUnitName = buName,
            DepartmentName = deptName,
            FunctionClass = e.FunctionClass,
            JobTitle = e.JobTitle,
            PromptCostCentreCode = e.PromptCostCentreCode,
            TenureYears = tenureYears,
            BasicSalaryBhd = e.BasicSalaryBhd,
            AllowancesBhd = allowances,
            MonthlyGrossCashBhd = grossCash,
            MonthlyEosbIndemnityBhd = monthlyEosb,
            MonthlyLeaveAccrualBhd = monthlyLeave,
            MonthlyAirTicketAccrualBhd = monthlyTicket,
            TicketFrequencyYears = e.TicketFrequencyYears,
            TicketClass = e.TicketClass,
            MonthlyEmployerSioPifssBhd = monthlyEmployerSi,
            MonthlyLmraFeeBhd = monthlyLmra,
            StatutorySchemeLabel = schemeLabel,
            TotalMonthlyLoadedCostBhd = totalLoadedMonthly,
            StandardMonthlyHours = stdHours,
            BaseHourlyRateBhd = baseHourly,
            LoadedHourlyRateBhd = loadedHourly
        };
    }

    // ========================================================================
    // SEEDING (IDEMPOTENT)
    // ========================================================================

    public async Task EnsureMilestone1SeededAsync(CancellationToken ct = default)
    {
        // 1. Seed Dynamic NavigationMenus
        if (!await _db.NavigationMenus.AnyAsync(ct))
        {
            var menus = new List<NavigationMenu>
            {
                new() { MenuKey = "dashboard", ParentMenuKey = null, LabelEn = "Dashboard", LabelAr = "لوحة التحكم", IconName = "LayoutDashboard", TargetModule = "dashboard", SortOrder = 10, IsSystemCore = true },
                new() { MenuKey = "employees", ParentMenuKey = null, LabelEn = "Employees & Org", LabelAr = "الموظفون والهيكل", IconName = "Users", TargetModule = "emp-directory", SortOrder = 20, IsSystemCore = true },
                new() { MenuKey = "emp-directory", ParentMenuKey = "employees", LabelEn = "Employee Master & Directory", LabelAr = "سجل ودليل الموظفين", IconName = "Users", TargetModule = "emp-directory", SortOrder = 10, IsSystemCore = true },
                new() { MenuKey = "emp-loaded-rates", ParentMenuKey = "employees", LabelEn = "Loaded Hourly Labour Rates", LabelAr = "تكلفة الساعة المحملة", IconName = "Calculator", TargetModule = "emp-loaded-rates", SortOrder = 20, IsSystemCore = false },
                new() { MenuKey = "emp-bulk-import", ParentMenuKey = "employees", LabelEn = "Bulk Spreadsheet Import", LabelAr = "استيراد وفحص ملفات الموظفين", IconName = "FileSpreadsheet", TargetModule = "emp-bulk-import", SortOrder = 30, IsSystemCore = false },
                new() { MenuKey = "emp-documents", ParentMenuKey = "employees", LabelEn = "Documents, Expiry & ESS", LabelAr = "الوثائق والانتهاء والخدمة الذاتية", IconName = "FileCheck2", TargetModule = "emp-documents", SortOrder = 40, IsSystemCore = false },
                new() { MenuKey = "org-rbac", ParentMenuKey = "employees", LabelEn = "Org Structure & RBAC", LabelAr = "وحدات الأعمال والفروع والصلاحيات", IconName = "Building2", TargetModule = "org-rbac", SortOrder = 50, IsSystemCore = false },
                new() { MenuKey = "emp-letters", ParentMenuKey = "employees", LabelEn = "HR Letters & Assets", LabelAr = "الخطابات والعهد", IconName = "FileText", TargetModule = "emp-letters", SortOrder = 60, IsSystemCore = false },

                new() { MenuKey = "attendance", ParentMenuKey = null, LabelEn = "Attendance & Leave", LabelAr = "الحضور والإجازات", IconName = "Clock", TargetModule = "att-biometric", SortOrder = 30, IsSystemCore = false },
                new() { MenuKey = "att-biometric", ParentMenuKey = "attendance", LabelEn = "Attendance Check-In & Biometrics", LabelAr = "تسجيل الحضور والبصمة", IconName = "Clock", TargetModule = "att-biometric", SortOrder = 10, IsSystemCore = false },
                new() { MenuKey = "att-leave", ParentMenuKey = "attendance", LabelEn = "Leave Requests", LabelAr = "طلبات الإجازة", IconName = "Calendar", TargetModule = "att-leave", SortOrder = 20, IsSystemCore = false },

                new() { MenuKey = "payroll", ParentMenuKey = null, LabelEn = "Payroll & EOSB", LabelAr = "الرواتب والمكافآت", IconName = "Coins", TargetModule = "pay-run", SortOrder = 40, IsSystemCore = false },
                new() { MenuKey = "pay-run", ParentMenuKey = "payroll", LabelEn = "Monthly Payroll Run", LabelAr = "مسير الرواتب الشهري", IconName = "Calculator", TargetModule = "pay-run", SortOrder = 10, IsSystemCore = false },
                new() { MenuKey = "pay-eosb", ParentMenuKey = "payroll", LabelEn = "EOSB & Final Settlement", LabelAr = "مكافأة نهاية الخدمة", IconName = "FileText", TargetModule = "pay-eosb", SortOrder = 20, IsSystemCore = false },

                new() { MenuKey = "development", ParentMenuKey = null, LabelEn = "Development", LabelAr = "التطوير", IconName = "Code2", TargetModule = "menu-builder", SortOrder = 50, IsSystemCore = true },
                new() { MenuKey = "menu-builder", ParentMenuKey = "development", LabelEn = "Dynamic Menu Builder", LabelAr = "إدارة القوائم الديناميكية", IconName = "FolderKanban", TargetModule = "menu-builder", SortOrder = 10, IsSystemCore = true },
                new() { MenuKey = "ui-kit", ParentMenuKey = "development", LabelEn = "Common Controls", LabelAr = "مكتبة العناصر", IconName = "Layers", TargetModule = "ui-kit", SortOrder = 20, IsSystemCore = false },
                new() { MenuKey = "releases", ParentMenuKey = "development", LabelEn = "Release Timeline", LabelAr = "سجل الإصدارات", IconName = "GitCommitHorizontal", TargetModule = "releases", SortOrder = 30, IsSystemCore = false },
                new() { MenuKey = "audit", ParentMenuKey = "development", LabelEn = "Audit & Logs", LabelAr = "سجلات التدقيق", IconName = "ShieldCheck", TargetModule = "audit", SortOrder = 40, IsSystemCore = false },

                new() { MenuKey = "app-settings", ParentMenuKey = null, LabelEn = "Application Settings", LabelAr = "إعدادات النظام العامة", IconName = "Settings", TargetModule = "app-settings", SortOrder = 60, IsSystemCore = true },
                new() { MenuKey = "manual", ParentMenuKey = null, LabelEn = "User Manual", LabelAr = "دليل المستخدم", IconName = "BookOpen", TargetModule = "manual", SortOrder = 70, IsSystemCore = false }
            };
            _db.NavigationMenus.AddRange(menus);
            await _db.SaveChangesAsync(ct);
        }
        else
        {
            var legacyOrgMenu = await _db.NavigationMenus.FirstOrDefaultAsync(m => m.MenuKey == "org-rbac" && m.LabelEn.Contains("(5 BUs)"), ct);
            if (legacyOrgMenu is not null)
            {
                legacyOrgMenu.LabelEn = "Org Structure & RBAC";
                await _db.SaveChangesAsync(ct);
            }
        }

        // 1b. Seed Function Classes (Req 3.6.01 — 100% DB-driven, Add/Edit/Deactivate/Delete)
        if (!await _db.FunctionClasses.AnyAsync(ct))
        {
            _db.FunctionClasses.AddRange(
                new FunctionClassDef
                {
                    ClassCode = "FrontLine",
                    ClassName = "Front Line (Sales / Consulting / Delivery)",
                    ClassNameAr = "الخطوط الأمامية (المبيعات والاستشارات والتسليم)",
                    Description = "Direct revenue-generating consulting, sales, and ERP delivery staff",
                    SortOrder = 10,
                    IsActive = true
                },
                new FunctionClassDef
                {
                    ClassCode = "BackOffice",
                    ClassName = "Shared Back Office (HR / Finance / IT / Admin)",
                    ClassNameAr = "الخدمات المساندة المشتركة (الموارد البشرية والمالية وتقنية المعلومات)",
                    Description = "Shared corporate overhead & statutory support functions",
                    SortOrder = 20,
                    IsActive = true
                },
                new FunctionClassDef
                {
                    ClassCode = "Manufacturing",
                    ClassName = "Operations / Manufacturing",
                    ClassNameAr = "العمليات الميدانية والتشغيل",
                    Description = "Managed workforce and field operations teams",
                    SortOrder = 30,
                    IsActive = true
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        // 2. Seed Departments across the Business Units
        if (!await _db.Departments.AnyAsync(ct))
        {
            var bus = await _db.BusinessUnits.OrderBy(x => x.Id).ToListAsync(ct);
            int bu1 = bus.ElementAtOrDefault(0)?.Id ?? 1;
            int bu2 = bus.ElementAtOrDefault(1)?.Id ?? bu1;
            int bu3 = bus.ElementAtOrDefault(2)?.Id ?? bu1;
            int bu4 = bus.ElementAtOrDefault(3)?.Id ?? bu1;
            int bu5 = bus.ElementAtOrDefault(4)?.Id ?? bu1;

            _db.Departments.AddRange(
                new Department { DepartmentCode = "DEPT-CONS", DepartmentName = "Enterprise Advisory & Strategy", DepartmentNameAr = "الاستشارات المؤسسية", BusinessUnitId = bu1, FunctionClass = "FrontLine" },
                new Department { DepartmentCode = "DEPT-SALES", DepartmentName = "Commercial & Client Solutions", DepartmentNameAr = "المبيعات وحلول العملاء", BusinessUnitId = bu1, FunctionClass = "FrontLine" },
                new Department { DepartmentCode = "DEPT-FIN", DepartmentName = "Finance, Accounts & WPS Payroll", DepartmentNameAr = "المالية والرواتب", BusinessUnitId = bu2, FunctionClass = "BackOffice" },
                new Department { DepartmentCode = "DEPT-HR", DepartmentName = "Group HR & Legal Compliance", DepartmentNameAr = "الموارد البشرية والامتثال", BusinessUnitId = bu3, FunctionClass = "BackOffice" },
                new Department { DepartmentCode = "DEPT-OPS", DepartmentName = "Field & Managed Operations", DepartmentNameAr = "العمليات الميدانية", BusinessUnitId = bu4, FunctionClass = "Manufacturing" },
                new Department { DepartmentCode = "DEPT-ERP", DepartmentName = "PROMPT ERP & Software Engineering", DepartmentNameAr = "هندسة البرمجيات و ERP", BusinessUnitId = bu5, FunctionClass = "FrontLine" },
                new Department { DepartmentCode = "DEPT-IT", DepartmentName = "Shared IT & Administration", DepartmentNameAr = "تقنية المعلومات والإدارة", BusinessUnitId = bu3, FunctionClass = "BackOffice" }
            );
            await _db.SaveChangesAsync(ct);
        }

        // 3. Seed Multi-Tenant RBAC Matrix (Req 3.8.01 Field-Level Salary Confidentiality)
        if (!await _db.RbacRolePermissions.AnyAsync(ct))
        {
            var roles = new[]
            {
                ("SuperAdmin", true, true, true, true, true, true),
                ("HRManager", true, true, true, false, true, true),
                ("PayrollManager", true, false, true, false, true, true),
                ("LineManager", true, false, false, false, true, false), // Cannot view team salary! (Req 3.8.01)
                ("Employee", true, false, false, false, false, false)    // Self-service only; no team salary!
            };

            foreach (var (rName, view, create, edit, del, approve, seeSalary) in roles)
            {
                _db.RbacRolePermissions.Add(new RbacRolePermission
                {
                    RoleName = rName,
                    ModuleKey = "EmployeeMaster",
                    CanView = view,
                    CanCreate = create,
                    CanEdit = edit,
                    CanDelete = del,
                    CanApprove = approve,
                    CanViewConfidentialSalary = seeSalary,
                    CanAccessRestrictedDocs = seeSalary
                });
            }
            await _db.SaveChangesAsync(ct);
        }

        // 4. Seed Employee Master Configurations (Nationalities, Job Titles, Grades, Allowances + Leave Policy)
        await SeedEmployeeMasterConfigurationsAsync(ct);

        // 5. Sync existing dbo.AppUsers + Active Branches AND Seed Rich Milestone 1 Sample Data
        await SyncAppUsersIntoEmployeeMasterAsync(ct);
        await SeedAdditionalMilestone1SampleDataAsync(ct);
        await BackfillStatutoryGosiLmraAndOtherDocsAsync(ct);
        await BackfillEmployeeAllowanceItemsAsync(ct);

        // 6. Seed Customizable Dashboard KPIs & Graphs (dbo.DashboardWidgets)
        if (!await _db.DashboardWidgets.AnyAsync(ct))
        {
            _db.DashboardWidgets.AddRange(
                new DashboardWidgetDef
                {
                    WidgetKey = "kpi-headcount", TitleEn = "Total Active Headcount", TitleAr = "إجمالي الموظفين النشطين",
                    SubtitleEn = "Across Legal Entities, Profit Centres & Branches", SubtitleAr = "عبر السجلات التجارية ووحدات الأعمال والفروع",
                    WidgetKind = "kpi", ChartType = "bar", DataSourceKey = "KPI_ACTIVE_HEADCOUNT",
                    GridSpan = 3, DefaultOrder = 10, ThemeAccent = "brand-hero", IconName = "Users"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "kpi-monthly-payroll", TitleEn = "Monthly Gross Payroll", TitleAr = "إجمالي الرواتب الشهرية",
                    SubtitleEn = "Active Employee Master Contracts", SubtitleAr = "عقود الموظفين النشطة",
                    WidgetKind = "kpi", ChartType = "bar", DataSourceKey = "KPI_MONTHLY_PAYROLL_BHD", UnitSuffix = " BHD",
                    GridSpan = 3, DefaultOrder = 20, ThemeAccent = "surface", IconName = "Coins"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "kpi-loaded-rate", TitleEn = "Avg Loaded Hourly Rate", TitleAr = "متوسط تكلفة الساعة المحملة",
                    SubtitleEn = "Base + EOSB + Leave + SIO/PIFSS", SubtitleAr = "الأساسي + نهاية الخدمة + الإجازات + التأمينات",
                    WidgetKind = "kpi", ChartType = "bar", DataSourceKey = "KPI_AVG_LOADED_HOURLY_BHD", UnitSuffix = " BHD/hr",
                    GridSpan = 3, DefaultOrder = 30, ThemeAccent = "emerald", IconName = "Calculator"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "kpi-expiring-docs", TitleEn = "Expiring Docs & Alerts", TitleAr = "تنبيهات انتهاء الوثائق",
                    SubtitleEn = "Within configurable lead window", SubtitleAr = "ضمن فترة التنبيه المسبقة",
                    WidgetKind = "kpi", ChartType = "bar", DataSourceKey = "KPI_EXPIRING_DOCS_COUNT",
                    GridSpan = 3, DefaultOrder = 40, ThemeAccent = "amber", IconName = "FileCheck2"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-bu-headcount", TitleEn = "Headcount by Business Unit (Profit Centres)", TitleAr = "توزيع الموظفين حسب وحدات الأعمال",
                    SubtitleEn = "Live SQL Server aggregation across Profit Centres", SubtitleAr = "توزيع حي من قاعدة البيانات لوحدات الأعمال",
                    WidgetKind = "chart", ChartType = "bar", DataSourceKey = "CHART_HEADCOUNT_BY_BU",
                    GridSpan = 6, DefaultOrder = 50, ThemeAccent = "surface", IconName = "BarChart3"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-branch-headcount", TitleEn = "Headcount by Active Branch", TitleAr = "توزيع الموظفين حسب الفروع النشطة",
                    SubtitleEn = "Live staff distribution across Active Branches", SubtitleAr = "توزيع الموظفين عبر الفروع النشطة",
                    WidgetKind = "chart", ChartType = "bar", DataSourceKey = "CHART_HEADCOUNT_BY_BRANCH",
                    GridSpan = 6, DefaultOrder = 55, ThemeAccent = "surface", IconName = "Building2"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-bu-loaded-cost", TitleEn = "Monthly Loaded Cost by Profit Centre (BHD)", TitleAr = "التكلفة الشهرية المحملة حسب مركز الربحية",
                    SubtitleEn = "Includes Gross Cash + Statutory EOSB + Leave + SIO/PIFSS", SubtitleAr = "شامل الرواتب ومخصصات نهاية الخدمة والإجازات والتأمينات",
                    WidgetKind = "chart", ChartType = "line", DataSourceKey = "CHART_LOADED_COST_BY_BU", UnitSuffix = " BHD",
                    GridSpan = 6, DefaultOrder = 60, ThemeAccent = "surface", IconName = "Calculator"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-national-quota", TitleEn = "National vs Expatriate Workforce", TitleAr = "المواطنون مقابل الوافدين",
                    SubtitleEn = "Bahraini / Kuwaiti Nationals vs Expatriates (Req 3.7.07)", SubtitleAr = "نسبة التوطين حسب الجنسية",
                    WidgetKind = "chart", ChartType = "pie", DataSourceKey = "CHART_NATIONAL_VS_EXPAT",
                    GridSpan = 6, DefaultOrder = 70, ThemeAccent = "surface", IconName = "Users"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-cr-headcount", TitleEn = "Headcount by Legal Entity (CR)", TitleAr = "الموظفون حسب السجل التجاري",
                    SubtitleEn = "Commercial Registration payroll & SIO grouping", SubtitleAr = "توزيع السجلات التجارية",
                    WidgetKind = "chart", ChartType = "progress", DataSourceKey = "CHART_HEADCOUNT_BY_CR",
                    GridSpan = 6, DefaultOrder = 80, ThemeAccent = "surface", IconName = "Building2"
                },
                new DashboardWidgetDef
                {
                    WidgetKey = "chart-doc-status", TitleEn = "Document Compliance & Expiry Status", TitleAr = "حالة صلاحية الوثائق الرسمية",
                    SubtitleEn = "CPR, Passport, LMRA Permit, Visa & Medical", SubtitleAr = "البطاقة السكانية والجواز وتصاريح العمل",
                    WidgetKind = "chart", ChartType = "bar", DataSourceKey = "CHART_DOC_EXPIRY_STATUS",
                    GridSpan = 6, DefaultOrder = 90, ThemeAccent = "surface", IconName = "ShieldCheck"
                }
            );
            await _db.SaveChangesAsync(ct);
        }
        else
        {
            var staleWidgets = await _db.DashboardWidgets
                .Where(w => w.TitleEn.Contains("(5 Profit Centres)") || w.TitleEn.Contains("(Profit Centres & Branches)") || w.TitleEn.Contains("(4 CRs)") || w.SubtitleEn.Contains("4 CRs & 5 Business Units"))
                .ToListAsync(ct);
            if (staleWidgets.Count > 0)
            {
                foreach (var sw in staleWidgets)
                {
                    sw.TitleEn = sw.TitleEn
                        .Replace("(5 Profit Centres)", "(Profit Centres)")
                        .Replace("(Profit Centres & Branches)", "(Profit Centres)")
                        .Replace("(4 CRs)", "(CR)");
                    sw.SubtitleEn = sw.SubtitleEn
                        .Replace("Across 4 CRs & 5 Business Units", "Across Legal Entities, Profit Centres & Branches")
                        .Replace("Live SQL Server aggregation across BU-01 to BU-05", "Live SQL Server aggregation across Profit Centres");
                }
                await _db.SaveChangesAsync(ct);
            }
        }
    }

    private async Task SyncAppUsersIntoEmployeeMasterAsync(CancellationToken ct = default)
    {
        var appUsers = await _db.AppUsers.AsNoTracking().OrderBy(u => u.Id).ToListAsync(ct);
        if (appUsers.Count == 0) return;

        var companies = await _db.Companies.AsNoTracking().OrderBy(c => c.Id).ToListAsync(ct);
        var branches = await _db.Branches.AsNoTracking().OrderBy(b => b.Id).ToListAsync(ct);
        var allocations = await _db.UserBranchAllocations.AsNoTracking().ToListAsync(ct);
        var bus = await _db.BusinessUnits.AsNoTracking().OrderBy(b => b.Id).ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().OrderBy(d => d.Id).ToListAsync(ct);

        if (companies.Count == 0 || branches.Count == 0 || bus.Count == 0 || depts.Count == 0)
            return;

        var branchMap = branches.ToDictionary(b => b.Id);
        var existingEmps = await _db.Employees.ToListAsync(ct);
        var byCode = existingEmps.ToDictionary(e => e.EmployeeCode, StringComparer.OrdinalIgnoreCase);
        var byEmail = existingEmps
            .Where(e => !string.IsNullOrWhiteSpace(e.Email))
            .GroupBy(e => e.Email.Trim(), StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        int fallbackBranchId = branches.FirstOrDefault(b => b.IsActive)?.Id ?? branches[0].Id;
        int fallbackCompId = companies.FirstOrDefault(c => c.IsActive)?.Id ?? companies[0].Id;

        int buCons = bus.FirstOrDefault(b => b.UnitCode == "BU-01")?.Id ?? bus[0].Id;
        int buFin = bus.FirstOrDefault(b => b.UnitCode == "BU-02")?.Id ?? bus[0].Id;
        int buHr = bus.FirstOrDefault(b => b.UnitCode == "BU-03")?.Id ?? bus[0].Id;
        int buOps = bus.FirstOrDefault(b => b.UnitCode == "BU-04")?.Id ?? bus[0].Id;
        int buErp = bus.FirstOrDefault(b => b.UnitCode == "BU-05")?.Id ?? bus[0].Id;

        int dCons = depts.FirstOrDefault(d => d.DepartmentCode == "DEPT-CONS")?.Id ?? depts[0].Id;
        int dFin = depts.FirstOrDefault(d => d.DepartmentCode == "DEPT-FIN")?.Id ?? depts[0].Id;
        int dHr = depts.FirstOrDefault(d => d.DepartmentCode == "DEPT-HR")?.Id ?? depts[0].Id;
        int dOps = depts.FirstOrDefault(d => d.DepartmentCode == "DEPT-OPS")?.Id ?? depts[0].Id;
        int dErp = depts.FirstOrDefault(d => d.DepartmentCode == "DEPT-ERP")?.Id ?? depts[0].Id;

        bool changed = false;

        foreach (var u in appUsers)
        {
            var userAllocs = allocations
                .Where(a => a.UserId == u.Id)
                .OrderByDescending(a => a.IsDefault)
                .ThenBy(a => a.Id)
                .ToList();

            Branch? primaryBranch = null;
            foreach (var al in userAllocs)
            {
                if (branchMap.TryGetValue(al.BranchId, out var br) && br.IsActive)
                {
                    primaryBranch = br;
                    break;
                }
            }
            primaryBranch ??= branchMap.TryGetValue(fallbackBranchId, out var fbBr) ? fbBr : branches[0];
            int resolvedBranchId = primaryBranch.Id;
            int resolvedCompId = primaryBranch.CompanyId > 0 ? primaryBranch.CompanyId : fallbackCompId;

            if (byCode.TryGetValue(u.StaffId, out var existingByCode))
            {
                string targetStatus = u.IsActive
                    ? (existingByCode.EmploymentStatus == "Exited" ? "Active" : existingByCode.EmploymentStatus)
                    : "Exited";
                if (existingByCode.EmploymentStatus != targetStatus)
                {
                    existingByCode.EmploymentStatus = targetStatus;
                    changed = true;
                }
                continue;
            }

            if (!string.IsNullOrWhiteSpace(u.Email) && byEmail.TryGetValue(u.Email.Trim(), out var existingByEmail))
            {
                if (!byCode.ContainsKey(u.StaffId))
                {
                    existingByEmail.EmployeeCode = u.StaffId;
                    existingByEmail.BranchId = resolvedBranchId;
                    existingByEmail.CompanyId = resolvedCompId;
                    byCode[u.StaffId] = existingByEmail;
                    changed = true;
                }
                continue;
            }

            var nameParts = (u.DisplayName ?? u.StaffId).Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            string fName = nameParts.Length > 0 ? nameParts[0] : u.StaffId;
            string lName = nameParts.Length > 1 ? nameParts[1] : "";

            // Role & StaffId tailored defaults so existing AppUsers look authentic in Employee Master
            int targetBu = buCons;
            int targetDept = dCons;
            string funcClass = "FrontLine";
            decimal basic = 1050.000m, housing = 250.000m, transport = 90.000m, other = 0m, ticket = 0m;
            bool isGcc = true;
            string nationality = "Bahraini";
            string gender = "Male";
            string grade = "G3";
            string cpr = $"{890100000 + (u.Id * 1347)}";
            string passport = $"BH55{10200 + u.Id}";
            string bank = "National Bank of Bahrain (NBB)";
            string iban = $"BH67NBOB0000129940{1000 + u.Id}";
            DateTime joinDate = new DateTime(2022, 5, 1);

            if (string.Equals(u.StaffId, "ADMIN-01", StringComparison.OrdinalIgnoreCase))
            {
                targetBu = buErp; targetDept = dErp; funcClass = "FrontLine";
                isGcc = false; nationality = "Indian"; gender = "Male"; grade = "G1";
                basic = 2200.000m; housing = 500.000m; transport = 150.000m; other = 150.000m; ticket = 320.000m;
                cpr = "850412883"; passport = "Z3910482"; bank = "Ahli United Bank (AUB)"; iban = "BH11AUBB00018877000101";
                joinDate = new DateTime(2020, 2, 1);
            }
            else if (string.Equals(u.StaffId, "HR-102", StringComparison.OrdinalIgnoreCase) || u.Role == "HRManager")
            {
                targetBu = buHr; targetDept = dHr; funcClass = "BackOffice";
                isGcc = true; nationality = "Bahraini"; gender = "Female"; grade = "G1";
                basic = 1850.000m; housing = 450.000m; transport = 150.000m; other = 100.000m;
                cpr = "880514231"; passport = "BH4491022"; bank = "National Bank of Bahrain (NBB)"; iban = "BH67NBOB00001299401122";
                joinDate = new DateTime(2021, 3, 1);
            }
            else if (string.Equals(u.StaffId, "PAY-204", StringComparison.OrdinalIgnoreCase) || u.Role == "PayrollManager")
            {
                targetBu = buFin; targetDept = dFin; funcClass = "BackOffice";
                isGcc = true; nationality = "Bahraini"; gender = "Male"; grade = "G2";
                basic = 1400.000m; housing = 350.000m; transport = 120.000m; other = 50.000m;
                cpr = "900902418"; passport = "BH5182201"; bank = "Bank of Bahrain and Kuwait (BBK)"; iban = "BH29BBKU00100098221144";
                joinDate = new DateTime(2022, 6, 15);
            }
            else if (string.Equals(u.StaffId, "EMP-1012", StringComparison.OrdinalIgnoreCase))
            {
                targetBu = buCons; targetDept = dCons; funcClass = "FrontLine";
                isGcc = true; nationality = "Bahraini"; gender = "Female"; grade = "G3";
                basic = 1150.000m; housing = 250.000m; transport = 100.000m;
                cpr = "940408115"; passport = "BH6629100"; bank = "National Bank of Bahrain (NBB)"; iban = "BH82NBOB00004411882200";
                joinDate = new DateTime(2023, 9, 1);
            }
            else if (string.Equals(u.StaffId, "EMP-1015", StringComparison.OrdinalIgnoreCase))
            {
                targetBu = buOps; targetDept = dOps; funcClass = "Manufacturing";
                isGcc = true; nationality = "Bahraini"; gender = "Male"; grade = "G4";
                basic = 920.000m; housing = 220.000m; transport = 80.000m;
                cpr = "931118502"; passport = "BH6120944"; bank = "Al Salam Bank Bahrain"; iban = "BH54ALSA00012900441122";
                joinDate = new DateTime(2023, 1, 15);
            }
            else if (string.Equals(u.StaffId, "EMP-1099", StringComparison.OrdinalIgnoreCase))
            {
                targetBu = buCons; targetDept = dCons; funcClass = "FrontLine";
                isGcc = true; nationality = "Bahraini"; gender = "Female"; grade = "G4";
                basic = 880.000m; housing = 200.000m; transport = 80.000m;
                cpr = "960722319"; passport = "BH7109231"; bank = "National Bank of Bahrain (NBB)"; iban = "BH19NBOB00007722119900";
                joinDate = new DateTime(2024, 2, 1);
            }

            var mobileFormatted = string.IsNullOrWhiteSpace(u.MobileNumber)
                ? "+973 39001100"
                : (u.MobileNumber.StartsWith("+") ? u.MobileNumber : $"+973 {u.MobileNumber}");

            var newEmp = new EmployeeMaster
            {
                EmployeeCode = u.StaffId,
                FirstName = fName,
                LastName = lName,
                FullNameAr = string.IsNullOrWhiteSpace(u.DisplayNameAr) ? (u.DisplayName ?? u.StaffId) : u.DisplayNameAr,
                Gender = gender,
                DateOfBirth = new DateTime(1990, 5, 14),
                Nationality = nationality,
                IsGccNational = isGcc,
                Jurisdiction = "Bahrain",
                CprOrCivilId = cpr,
                PassportNumber = passport,
                Email = u.Email,
                MobileNumber = mobileFormatted,
                Address = $"{primaryBranch.City}, Kingdom of Bahrain",
                CompanyId = resolvedCompId,
                BranchId = resolvedBranchId,
                BusinessUnitId = targetBu,
                DepartmentId = targetDept,
                FunctionClass = funcClass,
                JobTitle = string.IsNullOrWhiteSpace(u.RoleTitle) ? u.Role : u.RoleTitle,
                JobTitleAr = string.IsNullOrWhiteSpace(u.DisplayNameAr) ? u.RoleTitle : u.RoleTitle,
                Grade = grade,
                PromptCostCentreCode = $"CC-{primaryBranch.BranchCode.Replace("BR-", "")}",
                EmploymentType = isGcc ? "Permanent" : "FixedTerm",
                JoiningDate = joinDate,
                ContractStartDate = joinDate,
                ContractEndDate = isGcc ? null : DateTime.UtcNow.Date.AddDays(365),
                EmploymentStatus = u.IsActive ? "Active" : "Exited",
                EmergencyContactName = $"{(lName.Length > 0 ? lName : fName)} Family",
                EmergencyContactRelation = "Spouse",
                EmergencyContactPhone = "+973 39440099",
                HighestQualification = "Bachelor / Professional Certification",
                PreviousExperienceSummary = "GCC Enterprise Operations",
                PreviousExperienceYears = 6,
                MedicalInsuranceProvider = "GIG Gulf Takaful",
                MedicalPolicyNumber = $"GIG-BH-{99100 + u.Id}",
                MedicalCoverCategory = "VIP Family",
                MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(180),
                BankName = bank,
                BankSwiftOrBic = "NBOBBHBM",
                IbanNumber = iban,
                BasicSalaryBhd = basic,
                HousingAllowanceBhd = housing,
                TransportAllowanceBhd = transport,
                OtherAllowanceBhd = other,
                AnnualLeaveEntitlementDays = 30,
                AnnualAirTicketAllowanceBhd = ticket,
                StandardMonthlyHours = 192m,
                PolicyAcknowledged = u.Id % 2 == 1,
                PolicyAcknowledgedAtUtc = u.Id % 2 == 1 ? DateTime.UtcNow : null
            };

            _db.Employees.Add(newEmp);
            byCode[u.StaffId] = newEmp;
            changed = true;
        }

        if (changed)
        {
            await _db.SaveChangesAsync(ct);
        }
    }

    private async Task SeedAdditionalMilestone1SampleDataAsync(CancellationToken ct = default)
    {
        var companies = await _db.Companies.AsNoTracking().OrderBy(x => x.Id).ToListAsync(ct);
        var branches = await _db.Branches.AsNoTracking().OrderBy(x => x.Id).ToListAsync(ct);
        var bus = await _db.BusinessUnits.AsNoTracking().OrderBy(x => x.Id).ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().OrderBy(x => x.Id).ToListAsync(ct);
        if (companies.Count == 0 || branches.Count == 0 || bus.Count == 0 || depts.Count == 0)
            return;

        var existingCodes = (await _db.Employees.AsNoTracking().Select(e => e.EmployeeCode).ToListAsync(ct))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        int c1 = companies.ElementAtOrDefault(0)?.Id ?? 1;
        int c2 = companies.ElementAtOrDefault(1)?.Id ?? c1;
        int c3 = companies.ElementAtOrDefault(2)?.Id ?? c1;
        int c4 = companies.ElementAtOrDefault(3)?.Id ?? c1;

        int brHq = branches.FirstOrDefault(b => b.BranchCode == "BR-MANAMA-HQ")?.Id ?? branches[0].Id;
        int brSeef = branches.FirstOrDefault(b => b.BranchCode == "BR-SEEF")?.Id ?? branches.ElementAtOrDefault(1)?.Id ?? brHq;
        int brMuharraq = branches.FirstOrDefault(b => b.BranchCode == "BR-MUHARRAQ")?.Id ?? branches.ElementAtOrDefault(2)?.Id ?? brHq;
        int brRiffa = branches.FirstOrDefault(b => b.BranchCode == "BR-RIFFA")?.Id ?? branches.ElementAtOrDefault(3)?.Id ?? brHq;
        int brDiplomatic = branches.FirstOrDefault(b => b.BranchCode == "BR-DIPLOMATIC")?.Id ?? branches.ElementAtOrDefault(4)?.Id ?? brHq;

        int bu1 = bus.ElementAtOrDefault(0)?.Id ?? 1;
        int bu2 = bus.ElementAtOrDefault(1)?.Id ?? bu1;
        int bu3 = bus.ElementAtOrDefault(2)?.Id ?? bu1;
        int bu4 = bus.ElementAtOrDefault(3)?.Id ?? bu1;
        int bu5 = bus.ElementAtOrDefault(4)?.Id ?? bu1;

        int dCons = depts.ElementAtOrDefault(0)?.Id ?? 1;
        int dSales = depts.ElementAtOrDefault(1)?.Id ?? dCons;
        int dFin = depts.ElementAtOrDefault(2)?.Id ?? dCons;
        int dOps = depts.ElementAtOrDefault(4)?.Id ?? dCons;
        int dErp = depts.ElementAtOrDefault(5)?.Id ?? dCons;

        var sampleCandidates = new List<EmployeeMaster>
        {
            new()
            {
                EmployeeCode = "EMP-1021", FirstName = "Rajesh", LastName = "Nair", FullNameAr = "راجيش ناير",
                Gender = "Male", DateOfBirth = new DateTime(1989, 11, 20), Nationality = "Indian", IsGccNational = false, Jurisdiction = "Bahrain",
                CprOrCivilId = "891120664", PassportNumber = "Z4829104", Email = "rajesh.nair@uniglobal.bh", MobileNumber = "+973 36119988",
                Address = "Bldg 210, Juffair, Manama", CompanyId = c4, BranchId = brDiplomatic, BusinessUnitId = bu5, DepartmentId = dErp,
                FunctionClass = "FrontLine", JobTitle = "Principal PROMPT ERP Architect", JobTitleAr = "مهندس معماري أول لنظام ERP", Grade = "G2",
                PromptCostCentreCode = "CC-TRN-ERP05", EmploymentType = "FixedTerm", JoiningDate = new DateTime(2020, 1, 10), ContractStartDate = new DateTime(2025, 1, 10),
                ContractEndDate = DateTime.UtcNow.Date.AddDays(42), EmploymentStatus = "Active", EmergencyContactName = "Priya Nair", EmergencyContactRelation = "Spouse", EmergencyContactPhone = "+973 36119989",
                HighestQualification = "M.Tech Software Systems", PreviousExperienceSummary = "12 yrs Enterprise ERP Architecture", PreviousExperienceYears = 12,
                MedicalInsuranceProvider = "Solidarity Bahrain", MedicalPolicyNumber = "SOL-BH-44109", MedicalCoverCategory = "Executive", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(22),
                BankName = "Ahli United Bank (AUB)", BankSwiftOrBic = "AUBBBHBM", IbanNumber = "BH11AUBB00018877229900",
                BasicSalaryBhd = 1600.000m, HousingAllowanceBhd = 400.000m, TransportAllowanceBhd = 100.000m, OtherAllowanceBhd = 80.000m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 280.000m, StandardMonthlyHours = 192m, PolicyAcknowledged = true, PolicyAcknowledgedAtUtc = DateTime.UtcNow
            },
            new()
            {
                EmployeeCode = "EMP-1022", FirstName = "Faisal", LastName = "Al-Mutairi", FullNameAr = "فيصل المطيري",
                Gender = "Male", DateOfBirth = new DateTime(1991, 7, 19), Nationality = "Kuwaiti", IsGccNational = true, Jurisdiction = "Kuwait",
                CprOrCivilId = "291071900412", PassportNumber = "KW9928172", Email = "faisal.kw@uniglobal.bh", MobileNumber = "+965 99114422",
                Address = "Sharq Block 4, Kuwait City", CompanyId = c1, BranchId = brSeef, BusinessUnitId = bu1, DepartmentId = dSales,
                FunctionClass = "FrontLine", JobTitle = "Kuwait Country Commercial Lead", JobTitleAr = "مدير تطوير الأعمال - الكويت", Grade = "G2",
                PromptCostCentreCode = "CC-KW-SAL01", EmploymentType = "Permanent", JoiningDate = new DateTime(2022, 2, 1), ContractStartDate = new DateTime(2022, 2, 1),
                EmploymentStatus = "Active", EmergencyContactName = "Bader Al-Mutairi", EmergencyContactRelation = "Brother", EmergencyContactPhone = "+965 99881100",
                HighestQualification = "B.BA Marketing (Kuwait University)", PreviousExperienceSummary = "8 yrs Enterprise SaaS Sales", PreviousExperienceYears = 8,
                MedicalInsuranceProvider = "Gulf Insurance Group Kuwait", MedicalPolicyNumber = "GIG-KW-55012", MedicalCoverCategory = "VIP Family", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(150),
                BankName = "National Bank of Kuwait (NBK)", BankSwiftOrBic = "NBOKKWKW", IbanNumber = "KW81NBOK0000000000002019448811",
                BasicSalaryBhd = 1550.000m, HousingAllowanceBhd = 380.000m, TransportAllowanceBhd = 120.000m, OtherAllowanceBhd = 100.000m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 0m, StandardMonthlyHours = 192m, PolicyAcknowledged = false
            },
            new()
            {
                EmployeeCode = "EMP-1023", FirstName = "Mark", LastName = "Davies", FullNameAr = "مارك ديفيز",
                Gender = "Male", DateOfBirth = new DateTime(1986, 2, 25), Nationality = "British", IsGccNational = false, Jurisdiction = "Bahrain",
                CprOrCivilId = "860225901", PassportNumber = "GBR5582910", Email = "mark.davies@uniglobal.bh", MobileNumber = "+973 33991144",
                Address = "Amwaj Islands, Muharraq", CompanyId = c3, BranchId = brRiffa, BusinessUnitId = bu4, DepartmentId = dOps,
                FunctionClass = "Manufacturing", JobTitle = "Managed Workforce Operations Head", JobTitleAr = "مدير عمليات القوى العاملة", Grade = "G2",
                PromptCostCentreCode = "CC-OUT-OPS04", EmploymentType = "FixedTerm", JoiningDate = new DateTime(2024, 4, 1), ContractStartDate = new DateTime(2024, 4, 1),
                ContractEndDate = DateTime.UtcNow.Date.AddDays(380), EmploymentStatus = "Active", EmergencyContactName = "Claire Davies", EmergencyContactRelation = "Spouse", EmergencyContactPhone = "+973 33991145",
                HighestQualification = "B.Eng Industrial Operations", PreviousExperienceSummary = "14 yrs GCC Workforce Outsourcing", PreviousExperienceYears = 14,
                MedicalInsuranceProvider = "Bupa Global", MedicalPolicyNumber = "BUPA-88412", MedicalCoverCategory = "International Gold", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(130),
                BankName = "Standard Chartered Bahrain", BankSwiftOrBic = "SCBLBHBM", IbanNumber = "BH45SCBL00001099228833",
                BasicSalaryBhd = 1700.000m, HousingAllowanceBhd = 450.000m, TransportAllowanceBhd = 150.000m, OtherAllowanceBhd = 0m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 480.000m, StandardMonthlyHours = 192m, PolicyAcknowledged = true, PolicyAcknowledgedAtUtc = DateTime.UtcNow
            },
            new()
            {
                EmployeeCode = "EMP-1024", FirstName = "Maria", LastName = "Santos", FullNameAr = "ماريا سانتوس",
                Gender = "Female", DateOfBirth = new DateTime(1996, 8, 12), Nationality = "Filipino", IsGccNational = false, Jurisdiction = "Bahrain",
                CprOrCivilId = "960812773", PassportNumber = "P8829104A", Email = "maria.santos@uniglobal.bh", MobileNumber = "+973 35110099",
                Address = "Adliya Block 338, Manama", CompanyId = c3, BranchId = brRiffa, BusinessUnitId = bu4, DepartmentId = dOps,
                FunctionClass = "FrontLine", JobTitle = "Client Operations Coordinator", JobTitleAr = "منسقة عمليات العملاء", Grade = "G5",
                PromptCostCentreCode = "CC-OUT-OPS04", EmploymentType = "FixedTerm", JoiningDate = DateTime.UtcNow.Date.AddDays(-65), ContractStartDate = DateTime.UtcNow.Date.AddDays(-65),
                ContractEndDate = DateTime.UtcNow.Date.AddDays(665), ProbationEndDate = DateTime.UtcNow.Date.AddDays(25), EmploymentStatus = "Probation",
                EmergencyContactName = "Elena Santos", EmergencyContactRelation = "Mother", EmergencyContactPhone = "+63 9178829100",
                HighestQualification = "B.Sc Business Administration", PreviousExperienceSummary = "4 yrs Operations Support", PreviousExperienceYears = 4,
                MedicalInsuranceProvider = "Solidarity Bahrain", MedicalPolicyNumber = "SOL-BH-44180", MedicalCoverCategory = "Standard", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(300),
                BankName = "ILA Bank / ABC", BankSwiftOrBic = "ABCOBHBM", IbanNumber = "BH90ABCO00008811223344",
                BasicSalaryBhd = 550.000m, HousingAllowanceBhd = 150.000m, TransportAllowanceBhd = 60.000m, OtherAllowanceBhd = 0m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 240.000m, StandardMonthlyHours = 208m, PolicyAcknowledged = false
            },
            new()
            {
                EmployeeCode = "EMP-1025", FirstName = "Tariq", LastName = "Al-Zoubi", FullNameAr = "طارق الزعبي",
                Gender = "Male", DateOfBirth = new DateTime(1992, 12, 3), Nationality = "Jordanian", IsGccNational = false, Jurisdiction = "Kuwait",
                CprOrCivilId = "292120301884", PassportNumber = "J0948211", Email = "tariq.kw@uniglobal.bh", MobileNumber = "+965 66228811",
                Address = "Salmiya Block 10, Kuwait", CompanyId = c4, BranchId = brDiplomatic, BusinessUnitId = bu5, DepartmentId = dErp,
                FunctionClass = "FrontLine", JobTitle = "ERP Implementation Consultant", JobTitleAr = "مستشار تنفيذ أنظمة ERP", Grade = "G3",
                PromptCostCentreCode = "CC-KW-ERP05", EmploymentType = "FixedTerm", JoiningDate = new DateTime(2019, 10, 1), ContractStartDate = new DateTime(2024, 10, 1),
                ContractEndDate = DateTime.UtcNow.Date.AddDays(300), EmploymentStatus = "Active", EmergencyContactName = "Rania Al-Zoubi", EmergencyContactRelation = "Spouse", EmergencyContactPhone = "+965 66228812",
                HighestQualification = "B.Sc Computer Science", PreviousExperienceSummary = "9 yrs ERP Financials & HRMS", PreviousExperienceYears = 9,
                MedicalInsuranceProvider = "GIG Kuwait", MedicalPolicyNumber = "GIG-KW-55099", MedicalCoverCategory = "Executive", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(190),
                BankName = "Kuwait Finance House (KFH)", BankSwiftOrBic = "KFHOKWKW", IbanNumber = "KW44KFHO0000000000051029384756",
                BasicSalaryBhd = 1100.000m, HousingAllowanceBhd = 280.000m, TransportAllowanceBhd = 90.000m, OtherAllowanceBhd = 50.000m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 220.000m, StandardMonthlyHours = 192m, PolicyAcknowledged = true, PolicyAcknowledgedAtUtc = DateTime.UtcNow
            },
            new()
            {
                EmployeeCode = "EMP-1026", FirstName = "Layla", LastName = "Al-Mannai", FullNameAr = "ليلى المناعي",
                Gender = "Female", DateOfBirth = new DateTime(1993, 6, 11), Nationality = "Bahraini", IsGccNational = true, Jurisdiction = "Bahrain",
                CprOrCivilId = "930611409", PassportNumber = "BH6811209", Email = "layla.mannai@uniglobal.bh", MobileNumber = "+973 39664411",
                Address = "Busaiteen, Muharraq", CompanyId = c2, BranchId = brMuharraq, BusinessUnitId = bu2, DepartmentId = dFin,
                FunctionClass = "BackOffice", JobTitle = "Senior WPS & Treasury Accountant", JobTitleAr = "محاسبة أولى للخزينة وحماية الأجور", Grade = "G3",
                PromptCostCentreCode = "CC-ADV-FIN03", EmploymentType = "Permanent", JoiningDate = new DateTime(2022, 11, 1), ContractStartDate = new DateTime(2022, 11, 1),
                EmploymentStatus = "Active", EmergencyContactName = "Rashid Al-Mannai", EmergencyContactRelation = "Father", EmergencyContactPhone = "+973 39660011",
                HighestQualification = "ACCA / B.Sc Finance", PreviousExperienceSummary = "6 yrs GCC Corporate Treasury", PreviousExperienceYears = 6,
                MedicalInsuranceProvider = "GIG Gulf Takaful", MedicalPolicyNumber = "GIG-BH-99260", MedicalCoverCategory = "VIP Individual", MedicalExpiryDate = DateTime.UtcNow.Date.AddDays(240),
                BankName = "Bank of Bahrain and Kuwait (BBK)", BankSwiftOrBic = "BBKUBHBM", IbanNumber = "BH61BBKU00100044119922",
                BasicSalaryBhd = 1180.000m, HousingAllowanceBhd = 260.000m, TransportAllowanceBhd = 90.000m, OtherAllowanceBhd = 0m,
                AnnualLeaveEntitlementDays = 30, AnnualAirTicketAllowanceBhd = 0m, StandardMonthlyHours = 192m, PolicyAcknowledged = true, PolicyAcknowledgedAtUtc = DateTime.UtcNow
            }
        };

        var missingSamples = sampleCandidates.Where(s => !existingCodes.Contains(s.EmployeeCode)).ToList();
        if (missingSamples.Count > 0)
        {
            _db.Employees.AddRange(missingSamples);
            await _db.SaveChangesAsync(ct);
        }

        // Seed Documents, ESS Change Requests, and Timeline History if empty
        if (!await _db.EmployeeDocuments.AnyAsync(ct))
        {
            var allEmps = await _db.Employees.AsNoTracking().ToListAsync(ct);
            EmployeeMaster? FindEmp(string code) => allEmps.FirstOrDefault(x => string.Equals(x.EmployeeCode, code, StringComparison.OrdinalIgnoreCase));

            var hrEmp = FindEmp("HR-102") ?? allEmps.First();
            var adminEmp = FindEmp("ADMIN-01") ?? hrEmp;
            var rajesh = FindEmp("EMP-1021") ?? hrEmp;
            var mark = FindEmp("EMP-1023") ?? hrEmp;
            var fatima = FindEmp("EMP-1012") ?? hrEmp;
            var khalid = FindEmp("PAY-204") ?? hrEmp;

            var today = DateTime.UtcNow.Date;
            var archivedPermit = new EmployeeDocument
            {
                EmployeeId = adminEmp.Id, DocumentType = "LMRA_WorkPermit", DocumentNumber = "LMRA-774100",
                IssueDate = today.AddYears(-4), ExpiryDate = today.AddYears(-2), AlertLeadDays = 60,
                VersionNumber = 1, IsCurrentVersion = false, RenewalStatus = "Superseded", FileName = "Ajit_LMRA_v1.pdf"
            };
            _db.EmployeeDocuments.Add(archivedPermit);
            await _db.SaveChangesAsync(ct);

            _db.EmployeeDocuments.AddRange(
                new EmployeeDocument { EmployeeId = adminEmp.Id, DocumentType = "LMRA_WorkPermit", DocumentNumber = "LMRA-889210", IssueDate = today.AddYears(-2), ExpiryDate = today.AddDays(45), AlertLeadDays = 60, VersionNumber = 2, PreviousVersionId = archivedPermit.Id, IsCurrentVersion = true, RenewalStatus = "AlertTriggered", RenewalCostBhd = 172.000m, FileName = "Ajit_LMRA_v2.pdf" },
                new EmployeeDocument { EmployeeId = adminEmp.Id, DocumentType = "CPR_CivilID", DocumentNumber = adminEmp.CprOrCivilId, IssueDate = today.AddYears(-3), ExpiryDate = today.AddYears(2), AlertLeadDays = 60, RenewalStatus = "Valid", FileName = "Ajit_CPR.pdf" },
                new EmployeeDocument { EmployeeId = adminEmp.Id, DocumentType = "Passport", DocumentNumber = adminEmp.PassportNumber, IssueDate = today.AddYears(-5), ExpiryDate = today.AddYears(5), AlertLeadDays = 90, RenewalStatus = "Valid", FileName = "Ajit_Passport.pdf" },
                new EmployeeDocument { EmployeeId = adminEmp.Id, DocumentType = "Visa_Residence", DocumentNumber = "RES-BH-1001", IssueDate = today.AddYears(-2), ExpiryDate = today.AddDays(45), AlertLeadDays = 60, RenewalStatus = "AlertTriggered", FileName = "Ajit_Visa.pdf" },
                new EmployeeDocument { EmployeeId = adminEmp.Id, DocumentType = "EmploymentContract", DocumentNumber = "CNT-ADMIN-01", IssueDate = new DateTime(2020, 2, 1), ExpiryDate = today.AddYears(2), AlertLeadDays = 60, RenewalStatus = "Valid", IsConfidential = true, FileName = "Ajit_Contract.pdf" },

                new EmployeeDocument { EmployeeId = hrEmp.Id, DocumentType = "CPR_CivilID", DocumentNumber = hrEmp.CprOrCivilId, IssueDate = today.AddYears(-3), ExpiryDate = today.AddYears(2), AlertLeadDays = 60, RenewalStatus = "Valid", FileName = "Amina_CPR.pdf" },
                new EmployeeDocument { EmployeeId = hrEmp.Id, DocumentType = "Passport", DocumentNumber = hrEmp.PassportNumber, IssueDate = today.AddYears(-4), ExpiryDate = today.AddYears(6), AlertLeadDays = 90, RenewalStatus = "Valid", FileName = "Amina_Passport.pdf" },
                new EmployeeDocument { EmployeeId = hrEmp.Id, DocumentType = "EmploymentContract", DocumentNumber = "CNT-HR-102", IssueDate = new DateTime(2021, 3, 1), ExpiryDate = today.AddYears(3), AlertLeadDays = 60, RenewalStatus = "Valid", IsConfidential = true, FileName = "Amina_Contract.pdf" },

                new EmployeeDocument { EmployeeId = khalid.Id, DocumentType = "CPR_CivilID", DocumentNumber = khalid.CprOrCivilId, IssueDate = today.AddYears(-2), ExpiryDate = today.AddYears(3), AlertLeadDays = 60, RenewalStatus = "Valid", FileName = "Khalid_CPR.pdf" },
                new EmployeeDocument { EmployeeId = khalid.Id, DocumentType = "Passport", DocumentNumber = khalid.PassportNumber, IssueDate = today.AddYears(-3), ExpiryDate = today.AddYears(7), AlertLeadDays = 90, RenewalStatus = "Valid", FileName = "Khalid_Passport.pdf" },
                new EmployeeDocument { EmployeeId = khalid.Id, DocumentType = "EmploymentContract", DocumentNumber = "CNT-PAY-204", IssueDate = new DateTime(2022, 6, 15), ExpiryDate = today.AddYears(2), AlertLeadDays = 60, RenewalStatus = "Valid", IsConfidential = true, FileName = "Khalid_Contract.pdf" },

                new EmployeeDocument { EmployeeId = rajesh.Id, DocumentType = "LMRA_WorkPermit", DocumentNumber = "LMRA-992014", IssueDate = today.AddYears(-2), ExpiryDate = today.AddDays(8), AlertLeadDays = 60, RenewalStatus = "RenewalSubmitted", RenewalCostBhd = 172.000m, FileName = "Rajesh_LMRA_Permit.pdf" },
                new EmployeeDocument { EmployeeId = rajesh.Id, DocumentType = "Passport", DocumentNumber = "Z4829104", IssueDate = today.AddYears(-9), ExpiryDate = today.AddDays(21), AlertLeadDays = 90, RenewalStatus = "AlertTriggered", FileName = "Rajesh_Passport.pdf" },
                new EmployeeDocument { EmployeeId = rajesh.Id, DocumentType = "Visa_Residence", DocumentNumber = "RES-BH-4412", HolderType = "Dependant", DependantName = "Priya Nair (Spouse)", IssueDate = today.AddYears(-2), ExpiryDate = today.AddDays(-4), AlertLeadDays = 60, RenewalStatus = "EscalatedToHR", RenewalCostBhd = 90.000m, FileName = "Priya_Dependant_Visa.pdf" },

                new EmployeeDocument { EmployeeId = mark.Id, DocumentType = "Visa_Residence", DocumentNumber = "RES-BH-8821", IssueDate = today.AddYears(-1), ExpiryDate = today.AddDays(13), AlertLeadDays = 60, RenewalStatus = "AlertTriggered", FileName = "Mark_Residence_Permit.pdf" },
                new EmployeeDocument { EmployeeId = mark.Id, DocumentType = "Passport", DocumentNumber = "GBR5582910", IssueDate = today.AddYears(-3), ExpiryDate = today.AddYears(7), AlertLeadDays = 90, RenewalStatus = "Valid", FileName = "Mark_Passport.pdf" }
            );

            _db.EmployeeProfileChangeRequests.AddRange(
                new EmployeeProfileChangeRequest
                {
                    EmployeeId = fatima.Id, FieldName = "Address",
                    OldValue = fatima.Address,
                    RequestedNewValue = "Villa 19, Block 512, Saar, Kingdom of Bahrain",
                    Status = "Pending", RequestedBy = $"Fatima Hassan ({fatima.EmployeeCode})", RequestedAtUtc = DateTime.UtcNow.AddHours(-6)
                },
                new EmployeeProfileChangeRequest
                {
                    EmployeeId = rajesh.Id, FieldName = "EmergencyContactPhone",
                    OldValue = "+973 36119989",
                    RequestedNewValue = "+973 36778899",
                    Status = "Pending", RequestedBy = $"Rajesh Nair ({rajesh.EmployeeCode})", RequestedAtUtc = DateTime.UtcNow.AddHours(-2)
                },
                new EmployeeProfileChangeRequest
                {
                    EmployeeId = khalid.Id, FieldName = "MobileNumber",
                    OldValue = "+973 39880000",
                    RequestedNewValue = "+973 39887766",
                    Status = "Approved", RequestedBy = $"Khalid Mansoor ({khalid.EmployeeCode})", RequestedAtUtc = DateTime.UtcNow.AddDays(-3),
                    ReviewedBy = "HR-102", ReviewedAtUtc = DateTime.UtcNow.AddDays(-2), ReviewRemarks = "Verified by Group HR"
                }
            );

            _db.EmployeeHistoryEvents.AddRange(
                new EmployeeHistoryEvent { EmployeeId = adminEmp.Id, EventType = "Joining", EventTitle = "Appointed System SuperAdmin & Principal Lead", EventDescription = "Assigned multi-branch governance across HQ Manama, Seef Branch, and Muharraq Branch", EventDate = new DateTime(2020, 2, 1), RecordedBy = "Board" },
                new EmployeeHistoryEvent { EmployeeId = adminEmp.Id, EventType = "DocumentRenewal", EventTitle = "LMRA Work Permit Renewed (v2)", EventDescription = "Prior permit v1 archived automatically; v2 active", EventDate = today.AddYears(-2), RecordedBy = "HR-102" },
                new EmployeeHistoryEvent { EmployeeId = hrEmp.Id, EventType = "Joining", EventTitle = "Appointed Group HR Manager", EventDescription = "Head of HR & Statutory Compliance across Bahrain & Kuwait entities", EventDate = new DateTime(2021, 3, 1), RecordedBy = "Executive Management" },
                new EmployeeHistoryEvent { EmployeeId = rajesh.Id, EventType = "Joining", EventTitle = "Joined UniGlobal Executive Training W.L.L.", EventDescription = "Appointed Senior ERP Specialist in Digital & ERP Solutions", EventDate = new DateTime(2020, 1, 10), RecordedBy = "HR-102" },
                new EmployeeHistoryEvent { EmployeeId = rajesh.Id, EventType = "ProbationConfirmed", EventTitle = "Probation Confirmed", EventDescription = "Successfully completed 3-month statutory probation period", EventDate = new DateTime(2020, 4, 10), RecordedBy = "Amina Al-Bahrani" },
                new EmployeeHistoryEvent { EmployeeId = rajesh.Id, EventType = "Promotion", EventTitle = "Promoted to Principal PROMPT ERP Architect", EventDescription = "Grade upgraded from G3 to G2 with Basic Salary revision to BHD 1,600.000", EventDate = new DateTime(2023, 1, 1), RecordedBy = "Amina Al-Bahrani" },
                new EmployeeHistoryEvent { EmployeeId = rajesh.Id, EventType = "DocumentRenewal", EventTitle = "LMRA Work Permit Renewal Submitted", EventDescription = "2-year LMRA renewal initiated (BHD 172.000)", EventDate = today.AddDays(-2), RecordedBy = "HR Compliance" }
            );

            await _db.SaveChangesAsync(ct);
        }
    }

    private async Task BackfillStatutoryGosiLmraAndOtherDocsAsync(CancellationToken ct = default)
    {
        var emps = await _db.Employees.ToListAsync(ct);
        bool changed = false;
        var today = DateTime.UtcNow.Date;

        foreach (var e in emps)
        {
            if (string.IsNullOrWhiteSpace(e.GosiSioNumber))
            {
                string prefix = string.Equals(e.Jurisdiction, "Kuwait", StringComparison.OrdinalIgnoreCase) ? "PIFSS-KW" : "SIO-BH";
                string suffix = !string.IsNullOrWhiteSpace(e.CprOrCivilId) && e.CprOrCivilId.Length >= 6
                    ? e.CprOrCivilId[..6]
                    : $"{100200 + e.Id}";
                e.GosiSioNumber = $"{prefix}-{suffix}";
                e.GosiSioApplicable = !(string.Equals(e.Jurisdiction, "Kuwait", StringComparison.OrdinalIgnoreCase) && !e.IsGccNational);

                if (e.IsGccNational)
                {
                    e.LmraPermitNumber = "N/A (GCC National)";
                    e.LmraMonthlyFeeBhd = 0m;
                    e.TicketFrequencyYears = 0;
                    e.TicketClass = "Not Applicable";
                    e.TicketDestinationSector = "";
                }
                else
                {
                    bool isKw = string.Equals(e.Jurisdiction, "Kuwait", StringComparison.OrdinalIgnoreCase);
                    e.LmraPermitNumber = isKw ? $"PAM-KW-{88100 + e.Id}" : $"LMRA-{992010 + e.Id}";
                    e.LmraPermitExpiryDate = today.AddDays(e.EmployeeCode == "EMP-1021" ? 8 : 280);
                    e.LmraMonthlyFeeBhd = isKw ? 0m : 10.000m;
                    e.TicketFrequencyYears = (e.Grade == "G1" || e.Grade == "G2") ? 1 : 2;
                    e.TicketClass = e.Grade == "G1" ? "Business" : "Economy";
                    e.TicketDestinationSector = e.Nationality switch
                    {
                        "Indian" => "BAH-COK",
                        "British" => "BAH-LHR",
                        "Filipino" => "BAH-MNL",
                        "Jordanian" => "KWI-AMM",
                        _ => "BAH-DXB"
                    };
                    if (e.AnnualAirTicketAllowanceBhd <= 0)
                    {
                        e.AnnualAirTicketAllowanceBhd = e.TicketClass == "Business" ? 640.000m : 260.000m;
                    }
                }
                changed = true;
            }
        }

        if (changed)
        {
            await _db.SaveChangesAsync(ct);
        }

        // Seed sample "Other" documents with Custom Titles & Sample Verified Attachment if none exist yet
        if (!await _db.EmployeeDocuments.AnyAsync(d => d.DocumentType == "Other", ct))
        {
            var admin = emps.FirstOrDefault(x => x.EmployeeCode == "ADMIN-01") ?? emps.FirstOrDefault();
            var hr = emps.FirstOrDefault(x => x.EmployeeCode == "HR-102") ?? admin;
            if (admin is not null && hr is not null)
            {
                const string sampleCertSvg = "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='380'%3E%3Crect width='100%25' height='100%25' fill='%23fdf4ff' stroke='%239E007E' stroke-width='6'/%3E%3Ctext x='40' y='80' font-family='Arial' font-size='24' font-weight='bold' fill='%239E007E'%3EUNIGLOBAL HRMS — VERIFIED DOCUMENT COPY%3C/text%3E%3Ctext x='40' y='140' font-family='Arial' font-size='18' fill='%231e293b'%3EDocument Type: Other (Custom Title)%3C/text%3E%3Ctext x='40' y='185' font-family='Arial' font-size='16' fill='%23475569'%3EVerified &amp; Archived in SQL Server Document Registry%3C/text%3E%3C/svg%3E";
                _db.EmployeeDocuments.AddRange(
                    new EmployeeDocument
                    {
                        EmployeeId = admin.Id,
                        DocumentType = "Other",
                        CustomDocumentTitle = "Bahrain Driving Licence",
                        IsAvailable = true,
                        DocumentNumber = "GDT-BH-850412",
                        HolderType = "Employee",
                        IssueDate = today.AddYears(-2),
                        ExpiryDate = today.AddYears(3),
                        AlertLeadDays = 60,
                        RenewalStatus = "Valid",
                        FileName = "Ajit_Bahrain_Driving_Licence.svg",
                        FileContentType = "image/svg+xml",
                        FileSizeBytes = sampleCertSvg.Length,
                        FileDataBase64 = sampleCertSvg
                    },
                    new EmployeeDocument
                    {
                        EmployeeId = hr.Id,
                        DocumentType = "Other",
                        CustomDocumentTitle = "CIPD Level 7 Charter Certificate",
                        IsAvailable = true,
                        DocumentNumber = "CIPD-UK-772910",
                        HolderType = "Employee",
                        IssueDate = today.AddYears(-4),
                        ExpiryDate = today.AddYears(6),
                        AlertLeadDays = 90,
                        RenewalStatus = "Valid",
                        FileName = "Amina_CIPD_Charter.svg",
                        FileContentType = "image/svg+xml",
                        FileSizeBytes = sampleCertSvg.Length,
                        FileDataBase64 = sampleCertSvg
                    }
                );
                await _db.SaveChangesAsync(ct);
            }
        }
    }

    // ========================================================================
    // 1. DYNAMIC NAVIGATION MENUS + PER-USER / GLOBAL DRAG-AND-DROP
    // ========================================================================

    public async Task<List<NavigationMenuItemDto>> GetFlatNavigationMenusAsync(CancellationToken ct = default)
    {
        var all = await _db.NavigationMenus
            .AsNoTracking()
            .OrderBy(m => m.ParentMenuKey == null ? 0 : 1)
            .ThenBy(m => m.SortOrder)
            .ThenBy(m => m.Id)
            .ToListAsync(ct);

        return all.Select(MapMenuDto).ToList();
    }

    public async Task<List<NavigationMenuItemDto>> GetNavigationTreeAsync(
        string? staffId,
        string role,
        bool includeInactive = false,
        CancellationToken ct = default)
    {
        var all = await _db.NavigationMenus
            .AsNoTracking()
            .Where(m => includeInactive || m.IsActive)
            .ToListAsync(ct);

        // Apply role filter
        var cleanRole = string.IsNullOrWhiteSpace(role) ? "Employee" : role.Trim();
        all = all.Where(m =>
        {
            if (string.IsNullOrWhiteSpace(m.AllowedRolesCsv) || m.AllowedRolesCsv.Trim() == "*") return true;
            if (string.Equals(cleanRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)) return true;
            var allowed = m.AllowedRolesCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            return allowed.Any(r => string.Equals(r, cleanRole, StringComparison.OrdinalIgnoreCase));
        }).ToList();

        // Apply per-user custom drag-and-drop overrides if present
        Dictionary<string, MenuReorderSlotDto>? userOverrides = null;
        if (!string.IsNullOrWhiteSpace(staffId))
        {
            var layoutRow = await _db.UserMenuLayouts
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.StaffId == staffId.Trim(), ct);
            if (layoutRow is not null && !string.IsNullOrWhiteSpace(layoutRow.MenuOrderJson))
            {
                try
                {
                    var slots = JsonSerializer.Deserialize<List<MenuReorderSlotDto>>(layoutRow.MenuOrderJson, JsonOpts);
                    if (slots is not null && slots.Count > 0)
                    {
                        userOverrides = slots.ToDictionary(s => s.MenuKey, StringComparer.OrdinalIgnoreCase);
                    }
                }
                catch { /* ignore malformed JSON */ }
            }
        }

        var dtos = all.Select(m =>
        {
            var dto = MapMenuDto(m);
            if (userOverrides is not null && userOverrides.TryGetValue(dto.MenuKey, out var ov))
            {
                dto.SortOrder = ov.SortOrder;
                dto.ParentMenuKey = string.IsNullOrWhiteSpace(ov.ParentMenuKey) ? null : ov.ParentMenuKey;
            }
            return dto;
        }).ToList();

        var topLevel = dtos
            .Where(x => string.IsNullOrWhiteSpace(x.ParentMenuKey))
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.Id)
            .ToList();

        var byParent = dtos
            .Where(x => !string.IsNullOrWhiteSpace(x.ParentMenuKey))
            .GroupBy(x => x.ParentMenuKey!, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.OrderBy(c => c.SortOrder).ThenBy(c => c.Id).ToList(), StringComparer.OrdinalIgnoreCase);

        foreach (var p in topLevel)
        {
            if (byParent.TryGetValue(p.MenuKey, out var kids))
            {
                p.Children = kids;
            }
        }

        return topLevel;
    }

    private static NavigationMenuItemDto MapMenuDto(NavigationMenu m) => new()
    {
        Id = m.Id,
        MenuKey = m.MenuKey,
        ParentMenuKey = m.ParentMenuKey,
        LabelEn = m.LabelEn,
        LabelAr = string.IsNullOrWhiteSpace(m.LabelAr) ? m.LabelEn : m.LabelAr,
        IconName = string.IsNullOrWhiteSpace(m.IconName) ? "FolderKanban" : m.IconName,
        TargetModule = string.IsNullOrWhiteSpace(m.TargetModule) ? m.MenuKey : m.TargetModule,
        CustomPageSubtitle = m.CustomPageSubtitle,
        SortOrder = m.SortOrder,
        AllowedRolesCsv = string.IsNullOrWhiteSpace(m.AllowedRolesCsv) ? "*" : m.AllowedRolesCsv,
        IsSystemCore = m.IsSystemCore,
        IsActive = m.IsActive
    };

    public async Task<List<NavigationMenuItemDto>> SaveNavigationMenuAsync(
        SaveNavigationMenuRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var labelEn = (req.LabelEn ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(labelEn))
            throw new InvalidOperationException("Menu English Label is required.");

        var rawKey = string.IsNullOrWhiteSpace(req.MenuKey)
            ? "menu-" + new string(labelEn.ToLowerInvariant().Select(ch => char.IsLetterOrDigit(ch) ? ch : '-').ToArray()).Trim('-')
            : req.MenuKey.Trim().ToLowerInvariant();

        var parentKey = string.IsNullOrWhiteSpace(req.ParentMenuKey) ? null : req.ParentMenuKey.Trim();
        if (string.Equals(parentKey, rawKey, StringComparison.OrdinalIgnoreCase))
            parentKey = null;

        var editId = req.Id.GetValueOrDefault(0);
        var dup = await _db.NavigationMenus.AnyAsync(m => m.Id != editId && m.MenuKey == rawKey, ct);
        if (dup)
            throw new InvalidOperationException($"Menu Key '{rawKey}' already exists.");

        if (editId > 0)
        {
            var existing = await _db.NavigationMenus.FirstOrDefaultAsync(m => m.Id == editId, ct)
                ?? throw new InvalidOperationException("Menu item was not found.");

            var oldKey = existing.MenuKey;
            if (!existing.IsSystemCore)
            {
                existing.MenuKey = rawKey;
            }
            existing.ParentMenuKey = parentKey;
            existing.LabelEn = labelEn;
            existing.LabelAr = string.IsNullOrWhiteSpace(req.LabelAr) ? labelEn : req.LabelAr.Trim();
            existing.IconName = string.IsNullOrWhiteSpace(req.IconName) ? "FolderKanban" : req.IconName.Trim();
            existing.TargetModule = string.IsNullOrWhiteSpace(req.TargetModule) ? existing.MenuKey : req.TargetModule.Trim();
            existing.CustomPageSubtitle = req.CustomPageSubtitle?.Trim();
            existing.SortOrder = req.SortOrder;
            existing.AllowedRolesCsv = string.IsNullOrWhiteSpace(req.AllowedRolesCsv) ? "*" : req.AllowedRolesCsv.Trim();
            existing.IsActive = existing.IsSystemCore && (oldKey == "dashboard" || oldKey == "menu-builder" || oldKey == "development")
                ? true
                : req.IsActive;
            existing.UpdatedAtUtc = DateTime.UtcNow;
        }
        else
        {
            _db.NavigationMenus.Add(new NavigationMenu
            {
                MenuKey = rawKey,
                ParentMenuKey = parentKey,
                LabelEn = labelEn,
                LabelAr = string.IsNullOrWhiteSpace(req.LabelAr) ? labelEn : req.LabelAr.Trim(),
                IconName = string.IsNullOrWhiteSpace(req.IconName) ? "FolderKanban" : req.IconName.Trim(),
                TargetModule = string.IsNullOrWhiteSpace(req.TargetModule) ? "custom-page" : req.TargetModule.Trim(),
                CustomPageSubtitle = req.CustomPageSubtitle?.Trim(),
                SortOrder = req.SortOrder,
                AllowedRolesCsv = string.IsNullOrWhiteSpace(req.AllowedRolesCsv) ? "*" : req.AllowedRolesCsv.Trim(),
                IsSystemCore = false,
                IsActive = req.IsActive,
                CreatedBy = updatedBy,
                UpdatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetFlatNavigationMenusAsync(ct);
    }

    public async Task<List<NavigationMenuItemDto>> DeleteNavigationMenuAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var item = await _db.NavigationMenus.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new InvalidOperationException("Menu item was not found.");

        if (item.IsSystemCore)
            throw new InvalidOperationException($"'{item.LabelEn}' is a protected core system menu. You can rename it or reorder it, or disable non-core menus instead.");

        var children = await _db.NavigationMenus.Where(c => c.ParentMenuKey == item.MenuKey).ToListAsync(ct);
        foreach (var child in children)
        {
            child.ParentMenuKey = null;
        }

        _db.NavigationMenus.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetFlatNavigationMenusAsync(ct);
    }

    public async Task<List<NavigationMenuItemDto>> ReorderNavigationMenusAsync(
        string staffId,
        string role,
        ReorderNavigationMenusRequestDto req,
        CancellationToken ct = default)
    {
        var slots = req.Items ?? new List<MenuReorderSlotDto>();
        if (req.ApplyGlobally && string.Equals(role, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
        {
            var allMenus = await _db.NavigationMenus.ToListAsync(ct);
            var map = allMenus.ToDictionary(x => x.MenuKey, StringComparer.OrdinalIgnoreCase);
            foreach (var slot in slots)
            {
                if (map.TryGetValue(slot.MenuKey, out var entity))
                {
                    entity.SortOrder = slot.SortOrder;
                    entity.ParentMenuKey = string.IsNullOrWhiteSpace(slot.ParentMenuKey) ? null : slot.ParentMenuKey.Trim();
                    entity.UpdatedAtUtc = DateTime.UtcNow;
                }
            }
            await _db.SaveChangesWithAuditAsync(staffId, ct);
        }

        if (!string.IsNullOrWhiteSpace(staffId))
        {
            var cleanStaff = staffId.Trim();
            var userLayout = await _db.UserMenuLayouts.FirstOrDefaultAsync(x => x.StaffId == cleanStaff, ct);
            var json = JsonSerializer.Serialize(slots, JsonOpts);
            if (userLayout is null)
            {
                _db.UserMenuLayouts.Add(new UserMenuLayout
                {
                    StaffId = cleanStaff,
                    MenuOrderJson = json,
                    UpdatedAtUtc = DateTime.UtcNow
                });
            }
            else
            {
                userLayout.MenuOrderJson = json;
                userLayout.UpdatedAtUtc = DateTime.UtcNow;
            }
            await _db.SaveChangesAsync(ct);
        }

        return await GetNavigationTreeAsync(staffId, role, false, ct);
    }

    public async Task ResetUserMenuLayoutAsync(string staffId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(staffId)) return;
        var existing = await _db.UserMenuLayouts.FirstOrDefaultAsync(x => x.StaffId == staffId.Trim(), ct);
        if (existing is not null)
        {
            _db.UserMenuLayouts.Remove(existing);
            await _db.SaveChangesAsync(ct);
        }
    }

    // ========================================================================
    // 2. LIVE DASHBOARD KPI & GRAPH ENGINE + USER DRAG-AND-DROP BLOCKS
    // ========================================================================

    public async Task<List<DashboardBlockResolvedDto>> GetResolvedDashboardAsync(
        string? staffId,
        bool includeInactive = false,
        CancellationToken ct = default,
        int? companyId = null,
        int? branchId = null,
        int? businessUnitId = null,
        string? viewerRole = null)
    {
        var widgets = await _db.DashboardWidgets
            .AsNoTracking()
            .Where(w => includeInactive || w.IsActive)
            .OrderBy(w => w.DefaultOrder)
            .ThenBy(w => w.Id)
            .ToListAsync(ct);

        // Sync any newly added/updated AppUsers into EmployeeMaster automatically
        await SyncAppUsersIntoEmployeeMasterAsync(ct);

        // Resolve effective role & RBAC confidentiality permissions (Follow-up CR 11.1.4)
        var effectiveRole = viewerRole?.Trim();
        if (string.IsNullOrWhiteSpace(effectiveRole) && !string.IsNullOrWhiteSpace(staffId))
        {
            effectiveRole = await _db.AppUsers
                .AsNoTracking()
                .Where(u => u.StaffId == staffId.Trim())
                .Select(u => u.Role)
                .FirstOrDefaultAsync(ct);
        }
        effectiveRole = string.IsNullOrWhiteSpace(effectiveRole) ? "SuperAdmin" : effectiveRole;

        var rbacPerm = await _db.RbacRolePermissions
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RoleName == effectiveRole && r.ModuleKey == "EmployeeMaster", ct);

        bool canSeeSalary = rbacPerm?.CanViewConfidentialSalary
            ?? (string.Equals(effectiveRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
                || string.Equals(effectiveRole, "HRManager", StringComparison.OrdinalIgnoreCase)
                || string.Equals(effectiveRole, "PayrollManager", StringComparison.OrdinalIgnoreCase));

        bool isStandardEmployee = string.Equals(effectiveRole, "Employee", StringComparison.OrdinalIgnoreCase);

        if (!includeInactive)
        {
            var salaryWidgetSources = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "KPI_MONTHLY_PAYROLL_BHD",
                "KPI_AVG_LOADED_HOURLY_BHD",
                "CHART_LOADED_COST_BY_BU"
            };

            widgets = widgets.Where(w =>
            {
                if (!canSeeSalary && (salaryWidgetSources.Contains(w.DataSourceKey) ||
                    w.DataSourceKey.Contains("Payroll", StringComparison.OrdinalIgnoreCase) ||
                    w.DataSourceKey.Contains("Salary", StringComparison.OrdinalIgnoreCase) ||
                    w.DataSourceKey.Contains("Cost", StringComparison.OrdinalIgnoreCase) ||
                    w.DataSourceKey.Contains("Allowance", StringComparison.OrdinalIgnoreCase)))
                    return false;
                if (isStandardEmployee && string.Equals(w.DataSourceKey, "CHART_HEADCOUNT_BY_CR", StringComparison.OrdinalIgnoreCase))
                    return false;
                return true;
            }).ToList();
        }

        // Load live Milestone 1 datasets and dynamically filter by selected Company, Branch & Business Unit (Follow-up CR 11.1.1 & 11.1.2)
        var employeesQuery = _db.Employees.AsNoTracking().Where(e => e.EmploymentStatus != "Exited");
        if (branchId.HasValue && branchId.Value > 0)
        {
            employeesQuery = employeesQuery.Where(e => e.BranchId == branchId.Value);
        }
        else if (companyId.HasValue && companyId.Value > 0)
        {
            employeesQuery = employeesQuery.Where(e => e.CompanyId == companyId.Value);
        }

        if (businessUnitId.HasValue && businessUnitId.Value > 0)
        {
            employeesQuery = employeesQuery.Where(e => e.BusinessUnitId == businessUnitId.Value);
        }

        var employees = await employeesQuery.ToListAsync(ct);
        var filteredEmpIds = employees.Select(e => e.Id).ToHashSet();

        var companies = await _db.Companies.AsNoTracking().Where(c => c.IsActive).ToListAsync(ct);
        var branches = await _db.Branches.AsNoTracking().Where(b => b.IsActive).ToListAsync(ct);
        if (companyId.HasValue && companyId.Value > 0 && (!branchId.HasValue || branchId.Value <= 0))
        {
            branches = branches.Where(b => b.CompanyId == companyId.Value).ToList();
        }

        var bus = await _db.BusinessUnits.AsNoTracking().Where(b => b.IsActive).ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().ToListAsync(ct);
        var allCurrentDocs = await _db.EmployeeDocuments.AsNoTracking().Where(d => d.IsCurrentVersion).ToListAsync(ct);
        var docs = allCurrentDocs.Where(d => filteredEmpIds.Contains(d.EmployeeId)).ToList();

        var allPendingReqs = await _db.EmployeeProfileChangeRequests
            .AsNoTracking()
            .Where(r => r.Status == "Pending")
            .Select(r => r.EmployeeId)
            .ToListAsync(ct);
        var pendingReqs = allPendingReqs.Count(empId => filteredEmpIds.Contains(empId));

        var compMap = companies.ToDictionary(c => c.Id);
        var buMap = bus.ToDictionary(b => b.Id);
        var deptMap = depts.ToDictionary(d => d.Id);

        var loadedRates = employees.Select(e =>
        {
            compMap.TryGetValue(e.CompanyId, out var c);
            buMap.TryGetValue(e.BusinessUnitId, out var b);
            deptMap.TryGetValue(e.DepartmentId, out var d);
            return ComputeLoadedRate(
                e,
                c?.CrNumber ?? "CR",
                c?.CompanyName ?? "UniGlobal",
                b?.UnitCode ?? "BU",
                b?.UnitName ?? "Business Unit",
                d?.DepartmentName ?? "Department"
            );
        }).ToList();

        // Check per-user drag-and-drop block layout
        Dictionary<int, UserDashboardBlockSlotDto>? userSlots = null;
        if (!string.IsNullOrWhiteSpace(staffId))
        {
            var layout = await _db.UserDashboardLayouts
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.StaffId == staffId.Trim(), ct);
            if (layout is not null && !string.IsNullOrWhiteSpace(layout.LayoutJson))
            {
                try
                {
                    var list = JsonSerializer.Deserialize<List<UserDashboardBlockSlotDto>>(layout.LayoutJson, JsonOpts);
                    if (list is not null && list.Count > 0)
                    {
                        userSlots = list.ToDictionary(s => s.WidgetId);
                    }
                }
                catch { /* ignore */ }
            }
        }

        var today = DateTime.UtcNow.Date;
        var palette = new[] { "#9E007E", "#00A76F", "#2563EB", "#F59E0B", "#7C3AED", "#0891B2", "#E11D48" };
        var dbObjects = widgets.Any(w =>
            w.DataSourceKey.StartsWith("DB_SP:", StringComparison.OrdinalIgnoreCase) ||
            w.DataSourceKey.StartsWith("DB_VIEW:", StringComparison.OrdinalIgnoreCase))
            ? await GetDashboardDbObjectsAsync(ct)
            : new List<DashboardDbObjectDto>();

        var resolved = new List<DashboardBlockResolvedDto>();
        foreach (var w in widgets)
        {
            int effectiveOrder = w.DefaultOrder;
            int effectiveSpan = ClampSpan(w.GridSpan);
            if (userSlots is not null && userSlots.TryGetValue(w.Id, out var uSlot))
            {
                effectiveOrder = uSlot.SortOrder;
                if (uSlot.GridSpan > 0) effectiveSpan = ClampSpan(uSlot.GridSpan);
            }

            var block = new DashboardBlockResolvedDto
            {
                Id = w.Id,
                WidgetKey = w.WidgetKey,
                TitleEn = w.TitleEn,
                TitleAr = string.IsNullOrWhiteSpace(w.TitleAr) ? w.TitleEn : w.TitleAr,
                SubtitleEn = w.SubtitleEn,
                SubtitleAr = string.IsNullOrWhiteSpace(w.SubtitleAr) ? w.SubtitleEn : w.SubtitleAr,
                WidgetKind = w.WidgetKind,
                ChartType = w.ChartType,
                DataSourceKey = w.DataSourceKey,
                CustomDataJson = w.CustomDataJson,
                UnitSuffix = w.UnitSuffix,
                GridSpan = effectiveSpan,
                SortOrder = effectiveOrder,
                ThemeAccent = w.ThemeAccent,
                IconName = w.IconName,
                IsActive = w.IsActive
            };

            if (block.DataSourceKey.StartsWith("DB_SP:", StringComparison.OrdinalIgnoreCase) ||
                block.DataSourceKey.StartsWith("DB_VIEW:", StringComparison.OrdinalIgnoreCase))
            {
                await PopulateDbObjectWidgetAsync(block, dbObjects, companyId, branchId, businessUnitId, palette, ct);
            }
            else
            {
                PopulateWidgetData(block, employees, loadedRates, companies, branches, bus, depts, docs, pendingReqs, today, palette);
            }
            resolved.Add(block);
        }

        return resolved.OrderBy(b => b.SortOrder).ThenBy(b => b.Id).ToList();
    }

    private static int ClampSpan(int span) => span switch
    {
        <= 3 => 3,
        4 => 4,
        <= 6 => 6,
        <= 8 => 8,
        _ => 12
    };

    private static void PopulateWidgetData(
        DashboardBlockResolvedDto block,
        List<EmployeeMaster> employees,
        List<LoadedLabourRateDto> loadedRates,
        List<Company> companies,
        List<Branch> branches,
        List<BusinessUnit> bus,
        List<Department> depts,
        List<EmployeeDocument> docs,
        int pendingReqs,
        DateTime today,
        string[] palette)
    {
        switch (block.DataSourceKey)
        {
            case "KPI_ACTIVE_HEADCOUNT":
            {
                var count = employees.Count;
                var probationCount = employees.Count(e => e.EmploymentStatus == "Probation");
                var bahrainCount = employees.Count(e => string.Equals(e.Jurisdiction, "Bahrain", StringComparison.OrdinalIgnoreCase));
                var kuwaitCount = count - bahrainCount;
                block.KpiNumericValue = count;
                block.KpiFormattedValue = count.ToString(CultureInfo.InvariantCulture);
                block.KpiTrendText = $"{bahrainCount} Bahrain • {kuwaitCount} Kuwait • {probationCount} On Probation";
                break;
            }
            case "KPI_MONTHLY_PAYROLL_BHD":
            {
                var grossSum = loadedRates.Sum(r => r.MonthlyGrossCashBhd);
                var loadedSum = loadedRates.Sum(r => r.TotalMonthlyLoadedCostBhd);
                block.KpiNumericValue = grossSum;
                block.KpiFormattedValue = grossSum.ToString("N3", CultureInfo.InvariantCulture);
                block.KpiTrendText = $"Total Loaded w/ Accruals: {loadedSum:N3} BHD";
                break;
            }
            case "KPI_AVG_LOADED_HOURLY_BHD":
            {
                var avgRate = loadedRates.Count > 0 ? Math.Round(loadedRates.Average(r => r.LoadedHourlyRateBhd), 3) : 0m;
                var avgBase = loadedRates.Count > 0 ? Math.Round(loadedRates.Average(r => r.BaseHourlyRateBhd), 3) : 0m;
                block.KpiNumericValue = avgRate;
                block.KpiFormattedValue = avgRate.ToString("N3", CultureInfo.InvariantCulture);
                block.KpiTrendText = $"Base Cash Rate: {avgBase:N3} BHD/hr • CRM Sync Ready";
                break;
            }
            case "KPI_EXPIRING_DOCS_COUNT":
            {
                var expired = docs.Count(d => d.ExpiryDate < today);
                var expiringSoon = docs.Count(d => d.ExpiryDate >= today && (d.ExpiryDate - today).TotalDays <= d.AlertLeadDays);
                var totalAlerts = expired + expiringSoon;
                block.KpiNumericValue = totalAlerts;
                block.KpiFormattedValue = totalAlerts.ToString(CultureInfo.InvariantCulture);
                block.KpiTrendText = $"{expired} Expired • {expiringSoon} Within Lead Days • {pendingReqs} ESS Pending";
                break;
            }
            case "KPI_PENDING_HR_REQUESTS":
            {
                var unackPolicies = employees.Count(e => !e.PolicyAcknowledged);
                var totalAction = pendingReqs + unackPolicies;
                block.KpiNumericValue = totalAction;
                block.KpiFormattedValue = totalAction.ToString(CultureInfo.InvariantCulture);
                block.KpiTrendText = $"{pendingReqs} Profile Change Approvals • {unackPolicies} Unacknowledged Policies";
                break;
            }
            case "KPI_NATIONALIZATION_PCT":
            {
                var pct = employees.Count > 0
                    ? Math.Round((decimal)employees.Count(e => e.IsGccNational) * 100m / employees.Count, 1)
                    : 0m;
                block.KpiNumericValue = pct;
                block.KpiFormattedValue = $"{pct:0.0}%";
                block.KpiTrendText = $"{employees.Count(e => e.IsGccNational)} GCC Nationals of {employees.Count} Staff";
                break;
            }
            case "KPI_CUSTOM_VALUE":
            {
                block.KpiFormattedValue = "0";
                block.KpiTrendText = block.SubtitleEn;
                if (!string.IsNullOrWhiteSpace(block.CustomDataJson))
                {
                    try
                    {
                        using var doc = JsonDocument.Parse(block.CustomDataJson);
                        if (doc.RootElement.TryGetProperty("value", out var v))
                            block.KpiFormattedValue = v.ToString();
                        if (doc.RootElement.TryGetProperty("trend", out var tr))
                            block.KpiTrendText = tr.GetString() ?? block.SubtitleEn;
                    }
                    catch
                    {
                        block.KpiFormattedValue = block.CustomDataJson;
                    }
                }
                break;
            }
            case "CHART_HEADCOUNT_BY_BU":
            {
                block.Series = bus.OrderBy(b => b.Id).Select((b, idx) => new ChartSeriesPointDto
                {
                    Label = b.UnitCode + " • " + (b.UnitName.Length > 18 ? b.UnitName[..18] + "…" : b.UnitName),
                    Value = employees.Count(e => e.BusinessUnitId == b.Id),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_HEADCOUNT_BY_BRANCH":
            {
                block.Series = branches.OrderBy(b => b.Id).Select((b, idx) => new ChartSeriesPointDto
                {
                    Label = b.BranchName,
                    Value = employees.Count(e => e.BranchId == b.Id),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_LOADED_COST_BY_BU":
            {
                block.Series = bus.OrderBy(b => b.Id).Select((b, idx) => new ChartSeriesPointDto
                {
                    Label = b.UnitCode,
                    Value = Math.Round(loadedRates.Where(r => r.BusinessUnitCode == b.UnitCode).Sum(r => r.TotalMonthlyLoadedCostBhd), 3),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_HEADCOUNT_BY_CR":
            {
                block.Series = companies.OrderBy(c => c.Id).Select((c, idx) => new ChartSeriesPointDto
                {
                    Label = $"{c.CompanyCode} ({c.CrNumber})",
                    Value = employees.Count(e => e.CompanyId == c.Id),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_HEADCOUNT_BY_DEPT":
            {
                block.Series = depts.OrderBy(d => d.Id).Select((d, idx) => new ChartSeriesPointDto
                {
                    Label = d.DepartmentCode.Replace("DEPT-", ""),
                    Value = employees.Count(e => e.DepartmentId == d.Id),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_NATIONAL_VS_EXPAT":
            {
                var groups = employees
                    .GroupBy(e => e.IsGccNational ? $"{e.Nationality} (National)" : $"{e.Nationality} (Expat)")
                    .OrderByDescending(g => g.Count())
                    .ToList();
                block.Series = groups.Select((g, idx) => new ChartSeriesPointDto
                {
                    Label = g.Key,
                    Value = g.Count(),
                    Color = palette[idx % palette.Length]
                }).ToList();
                break;
            }
            case "CHART_DOC_EXPIRY_STATUS":
            {
                var expired = docs.Count(d => d.ExpiryDate < today);
                var critical30 = docs.Count(d => d.ExpiryDate >= today && (d.ExpiryDate - today).TotalDays <= 30);
                var lead60 = docs.Count(d => (d.ExpiryDate - today).TotalDays > 30 && (d.ExpiryDate - today).TotalDays <= 90);
                var valid = docs.Count(d => (d.ExpiryDate - today).TotalDays > 90);
                block.Series = new List<ChartSeriesPointDto>
                {
                    new() { Label = "Valid (>90d)", Value = valid, Color = "#00A76F" },
                    new() { Label = "Upcoming (31-90d)", Value = lead60, Color = "#0EA5E9" },
                    new() { Label = "Expiring (≤30d)", Value = critical30, Color = "#F59E0B" },
                    new() { Label = "Expired", Value = expired, Color = "#E11D48" }
                };
                break;
            }
            default:
            {
                // CHART_CUSTOM_SERIES or user-defined JSON series
                if (!string.IsNullOrWhiteSpace(block.CustomDataJson))
                {
                    try
                    {
                        var pts = JsonSerializer.Deserialize<List<ChartSeriesPointDto>>(block.CustomDataJson, JsonOpts);
                        if (pts is not null) block.Series = pts;
                    }
                    catch { /* ignore */ }
                }
                break;
            }
        }
    }

    public async Task<List<DashboardBlockResolvedDto>> SaveDashboardWidgetAsync(
        SaveDashboardWidgetRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var titleEn = (req.TitleEn ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(titleEn))
            throw new InvalidOperationException("Widget Title is required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (editId > 0)
        {
            var existing = await _db.DashboardWidgets.FirstOrDefaultAsync(w => w.Id == editId, ct)
                ?? throw new InvalidOperationException("Dashboard block was not found.");

            existing.TitleEn = titleEn;
            existing.TitleAr = string.IsNullOrWhiteSpace(req.TitleAr) ? titleEn : req.TitleAr.Trim();
            existing.SubtitleEn = req.SubtitleEn?.Trim() ?? string.Empty;
            existing.SubtitleAr = string.IsNullOrWhiteSpace(req.SubtitleAr) ? existing.SubtitleEn : req.SubtitleAr.Trim();
            existing.WidgetKind = string.Equals(req.WidgetKind, "chart", StringComparison.OrdinalIgnoreCase) ? "chart" : "kpi";
            existing.ChartType = string.IsNullOrWhiteSpace(req.ChartType) ? "bar" : req.ChartType.Trim().ToLowerInvariant();
            existing.DataSourceKey = string.IsNullOrWhiteSpace(req.DataSourceKey) ? "KPI_ACTIVE_HEADCOUNT" : req.DataSourceKey.Trim();
            existing.CustomDataJson = req.CustomDataJson;
            existing.UnitSuffix = req.UnitSuffix ?? string.Empty;
            existing.GridSpan = ClampSpan(req.GridSpan);
            existing.DefaultOrder = req.DefaultOrder;
            existing.ThemeAccent = string.IsNullOrWhiteSpace(req.ThemeAccent) ? "surface" : req.ThemeAccent.Trim();
            existing.IconName = string.IsNullOrWhiteSpace(req.IconName) ? "BarChart3" : req.IconName.Trim();
            existing.IsActive = req.IsActive;
            existing.UpdatedBy = updatedBy;
            existing.UpdatedAtUtc = DateTime.UtcNow;
        }
        else
        {
            var key = string.IsNullOrWhiteSpace(req.WidgetKey)
                ? $"wdg-{Guid.NewGuid().ToString("N")[..8]}"
                : req.WidgetKey.Trim().ToLowerInvariant();

            _db.DashboardWidgets.Add(new DashboardWidgetDef
            {
                WidgetKey = key,
                TitleEn = titleEn,
                TitleAr = string.IsNullOrWhiteSpace(req.TitleAr) ? titleEn : req.TitleAr.Trim(),
                SubtitleEn = req.SubtitleEn?.Trim() ?? string.Empty,
                SubtitleAr = string.IsNullOrWhiteSpace(req.SubtitleAr) ? (req.SubtitleEn?.Trim() ?? string.Empty) : req.SubtitleAr.Trim(),
                WidgetKind = string.Equals(req.WidgetKind, "chart", StringComparison.OrdinalIgnoreCase) ? "chart" : "kpi",
                ChartType = string.IsNullOrWhiteSpace(req.ChartType) ? "bar" : req.ChartType.Trim().ToLowerInvariant(),
                DataSourceKey = string.IsNullOrWhiteSpace(req.DataSourceKey) ? "KPI_ACTIVE_HEADCOUNT" : req.DataSourceKey.Trim(),
                CustomDataJson = req.CustomDataJson,
                UnitSuffix = req.UnitSuffix ?? string.Empty,
                GridSpan = ClampSpan(req.GridSpan),
                DefaultOrder = req.DefaultOrder,
                ThemeAccent = string.IsNullOrWhiteSpace(req.ThemeAccent) ? "surface" : req.ThemeAccent.Trim(),
                IconName = string.IsNullOrWhiteSpace(req.IconName) ? "BarChart3" : req.IconName.Trim(),
                IsActive = req.IsActive,
                UpdatedBy = updatedBy,
                UpdatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetResolvedDashboardAsync(updatedBy, false, ct);
    }

    public async Task<List<DashboardBlockResolvedDto>> DeleteDashboardWidgetAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var existing = await _db.DashboardWidgets.FirstOrDefaultAsync(w => w.Id == id, ct)
            ?? throw new InvalidOperationException("Dashboard block was not found.");

        _db.DashboardWidgets.Remove(existing);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetResolvedDashboardAsync(updatedBy, false, ct);
    }

    public async Task<List<DashboardBlockResolvedDto>> SaveUserDashboardLayoutAsync(
        string staffId,
        SaveUserDashboardLayoutRequestDto req,
        CancellationToken ct = default)
    {
        var clean = string.IsNullOrWhiteSpace(staffId) ? "ADMIN-01" : staffId.Trim();
        var json = JsonSerializer.Serialize(req.Slots ?? new(), JsonOpts);
        var existing = await _db.UserDashboardLayouts.FirstOrDefaultAsync(x => x.StaffId == clean, ct);
        if (existing is null)
        {
            _db.UserDashboardLayouts.Add(new UserDashboardLayout
            {
                StaffId = clean,
                LayoutJson = json,
                UpdatedAtUtc = DateTime.UtcNow
            });
        }
        else
        {
            existing.LayoutJson = json;
            existing.UpdatedAtUtc = DateTime.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
        return await GetResolvedDashboardAsync(clean, false, ct);
    }

    public async Task<List<DashboardBlockResolvedDto>> ResetUserDashboardLayoutAsync(
        string staffId,
        CancellationToken ct = default)
    {
        var clean = string.IsNullOrWhiteSpace(staffId) ? "ADMIN-01" : staffId.Trim();
        var existing = await _db.UserDashboardLayouts.FirstOrDefaultAsync(x => x.StaffId == clean, ct);
        if (existing is not null)
        {
            _db.UserDashboardLayouts.Remove(existing);
            await _db.SaveChangesAsync(ct);
        }
        return await GetResolvedDashboardAsync(clean, false, ct);
    }

    // ========================================================================
    // 3. ORG HIERARCHY (5 BUSINESS UNITS + DEPARTMENTS + RBAC MATRIX)
    // ========================================================================

    public async Task<List<BusinessUnitItemDto>> GetBusinessUnitsAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<BusinessUnitItemDto>(@"
            SELECT
                bu.Id,
                bu.CompanyId,
                c.CompanyName,
                bu.UnitCode,
                bu.UnitName,
                bu.UnitNameAr,
                bu.IsActive,
                (SELECT COUNT(*) FROM dbo.Employees e WHERE e.BusinessUnitId = bu.Id AND e.EmploymentStatus <> N'Exited') AS Headcount
            FROM dbo.BusinessUnits bu
            INNER JOIN dbo.Companies c ON c.Id = bu.CompanyId
            ORDER BY bu.Id
        ");
        return rows.ToList();
    }

    public async Task<List<BusinessUnitItemDto>> SaveBusinessUnitAsync(
        SaveBusinessUnitRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        // Req 3.6.04: Allow 6th or additional Business Units to be configured without redesign
        var code = (req.UnitCode ?? string.Empty).Trim().ToUpperInvariant();
        var nameEn = (req.UnitName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(nameEn))
            throw new InvalidOperationException("Business Unit Code and Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.BusinessUnits.AnyAsync(b => b.Id != editId && b.UnitCode == code, ct))
            throw new InvalidOperationException($"Business Unit Code '{code}' already exists.");

        if (editId > 0)
        {
            var bu = await _db.BusinessUnits.FirstOrDefaultAsync(b => b.Id == editId, ct)
                ?? throw new InvalidOperationException("Business Unit not found.");
            bu.CompanyId = req.CompanyId > 0 ? req.CompanyId : bu.CompanyId;
            bu.UnitCode = code;
            bu.UnitName = nameEn;
            bu.UnitNameAr = string.IsNullOrWhiteSpace(req.UnitNameAr) ? nameEn : req.UnitNameAr.Trim();
            bu.IsActive = req.IsActive;
        }
        else
        {
            _db.BusinessUnits.Add(new BusinessUnit
            {
                CompanyId = req.CompanyId > 0 ? req.CompanyId : 1,
                UnitCode = code,
                UnitName = nameEn,
                UnitNameAr = string.IsNullOrWhiteSpace(req.UnitNameAr) ? nameEn : req.UnitNameAr.Trim(),
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBusinessUnitsAsync(ct);
    }

    public async Task<List<BusinessUnitItemDto>> DeleteBusinessUnitAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var bu = await _db.BusinessUnits.FirstOrDefaultAsync(b => b.Id == id, ct)
            ?? throw new InvalidOperationException("Business Unit was not found.");

        int empCount = await _db.Employees.CountAsync(e => e.BusinessUnitId == id, ct);
        int deptCount = await _db.Departments.CountAsync(d => d.BusinessUnitId == id, ct);
        if (empCount > 0 || deptCount > 0)
        {
            throw new InvalidOperationException(
                $"Cannot delete Business Unit '{bu.UnitCode} — {bu.UnitName}' because it has {empCount} employee(s) and {deptCount} department(s) assigned. Deactivate it instead, or reassign them first.");
        }

        _db.BusinessUnits.Remove(bu);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetBusinessUnitsAsync(ct);
    }

    public async Task<List<FunctionClassItemDto>> GetFunctionClassesAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<FunctionClassItemDto>(@"
            SELECT
                fc.Id,
                fc.ClassCode,
                fc.ClassName,
                fc.ClassNameAr,
                fc.Description,
                fc.SortOrder,
                fc.IsActive,
                (SELECT COUNT(*) FROM dbo.Employees e WHERE e.FunctionClass = fc.ClassCode AND e.EmploymentStatus <> N'Exited') AS Headcount
            FROM dbo.FunctionClasses fc
            ORDER BY fc.SortOrder, fc.Id
        ");
        return rows.ToList();
    }

    public async Task<List<FunctionClassItemDto>> SaveFunctionClassAsync(
        SaveFunctionClassRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.ClassCode ?? string.Empty).Trim();
        var nameEn = (req.ClassName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(nameEn))
            throw new InvalidOperationException("Function Class Code and Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.FunctionClasses.AnyAsync(c => c.Id != editId && c.ClassCode == code, ct))
            throw new InvalidOperationException($"Function Class Code '{code}' already exists.");

        if (editId > 0)
        {
            var fc = await _db.FunctionClasses.FirstOrDefaultAsync(c => c.Id == editId, ct)
                ?? throw new InvalidOperationException("Function Class was not found.");

            var oldCode = fc.ClassCode;
            fc.ClassCode = code;
            fc.ClassName = nameEn;
            fc.ClassNameAr = string.IsNullOrWhiteSpace(req.ClassNameAr) ? nameEn : req.ClassNameAr.Trim();
            fc.Description = req.Description?.Trim() ?? string.Empty;
            fc.SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder;
            fc.IsActive = req.IsActive;

            if (!string.Equals(oldCode, code, StringComparison.OrdinalIgnoreCase))
            {
                var emps = await _db.Employees.Where(e => e.FunctionClass == oldCode).ToListAsync(ct);
                foreach (var e in emps) e.FunctionClass = code;
                var depts = await _db.Departments.Where(d => d.FunctionClass == oldCode).ToListAsync(ct);
                foreach (var d in depts) d.FunctionClass = code;
            }
        }
        else
        {
            _db.FunctionClasses.Add(new FunctionClassDef
            {
                ClassCode = code,
                ClassName = nameEn,
                ClassNameAr = string.IsNullOrWhiteSpace(req.ClassNameAr) ? nameEn : req.ClassNameAr.Trim(),
                Description = req.Description?.Trim() ?? string.Empty,
                SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder,
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetFunctionClassesAsync(ct);
    }

    public async Task<List<FunctionClassItemDto>> DeleteFunctionClassAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var fc = await _db.FunctionClasses.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new InvalidOperationException("Function Class was not found.");

        int empCount = await _db.Employees.CountAsync(e => e.FunctionClass == fc.ClassCode, ct);
        int deptCount = await _db.Departments.CountAsync(d => d.FunctionClass == fc.ClassCode, ct);
        if (empCount > 0 || deptCount > 0)
        {
            throw new InvalidOperationException(
                $"Cannot delete Function Class '{fc.ClassCode}' because {empCount} employee(s) and {deptCount} department(s) use it. Deactivate it instead, or reassign them first.");
        }

        _db.FunctionClasses.Remove(fc);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetFunctionClassesAsync(ct);
    }

    public async Task<List<DepartmentItemDto>> GetDepartmentsAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<DepartmentItemDto>(@"
            SELECT
                d.Id,
                d.DepartmentCode,
                d.DepartmentName,
                d.DepartmentNameAr,
                d.BusinessUnitId,
                bu.UnitName AS BusinessUnitName,
                d.FunctionClass,
                d.IsActive,
                (SELECT COUNT(*) FROM dbo.Employees e WHERE e.DepartmentId = d.Id AND e.EmploymentStatus <> N'Exited') AS Headcount
            FROM dbo.Departments d
            INNER JOIN dbo.BusinessUnits bu ON bu.Id = d.BusinessUnitId
            ORDER BY d.Id
        ");
        return rows.ToList();
    }

    public async Task<List<DepartmentItemDto>> SaveDepartmentAsync(
        SaveDepartmentRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.DepartmentCode ?? string.Empty).Trim().ToUpperInvariant();
        var nameEn = (req.DepartmentName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(nameEn))
            throw new InvalidOperationException("Department Code and Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.Departments.AnyAsync(d => d.Id != editId && d.DepartmentCode == code, ct))
            throw new InvalidOperationException($"Department Code '{code}' already exists.");

        if (editId > 0)
        {
            var dep = await _db.Departments.FirstOrDefaultAsync(d => d.Id == editId, ct)
                ?? throw new InvalidOperationException("Department not found.");
            dep.DepartmentCode = code;
            dep.DepartmentName = nameEn;
            dep.DepartmentNameAr = string.IsNullOrWhiteSpace(req.DepartmentNameAr) ? nameEn : req.DepartmentNameAr.Trim();
            dep.BusinessUnitId = req.BusinessUnitId > 0 ? req.BusinessUnitId : dep.BusinessUnitId;
            dep.FunctionClass = string.IsNullOrWhiteSpace(req.FunctionClass) ? "FrontLine" : req.FunctionClass.Trim();
            dep.IsActive = req.IsActive;
        }
        else
        {
            _db.Departments.Add(new Department
            {
                DepartmentCode = code,
                DepartmentName = nameEn,
                DepartmentNameAr = string.IsNullOrWhiteSpace(req.DepartmentNameAr) ? nameEn : req.DepartmentNameAr.Trim(),
                BusinessUnitId = req.BusinessUnitId > 0 ? req.BusinessUnitId : 1,
                FunctionClass = string.IsNullOrWhiteSpace(req.FunctionClass) ? "FrontLine" : req.FunctionClass.Trim(),
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetDepartmentsAsync(ct);
    }

    public async Task<List<DepartmentItemDto>> DeleteDepartmentAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var dep = await _db.Departments.FirstOrDefaultAsync(d => d.Id == id, ct)
            ?? throw new InvalidOperationException("Department was not found.");

        int empCount = await _db.Employees.CountAsync(e => e.DepartmentId == id, ct);
        if (empCount > 0)
        {
            throw new InvalidOperationException(
                $"Cannot delete Department '{dep.DepartmentCode} — {dep.DepartmentName}' because {empCount} employee(s) are assigned to it. Deactivate it instead, or reassign them first.");
        }

        _db.Departments.Remove(dep);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetDepartmentsAsync(ct);
    }

    public async Task<List<RbacPermissionDto>> GetRbacMatrixAsync(CancellationToken ct = default)
    {
        var list = await _db.RbacRolePermissions.AsNoTracking().OrderBy(r => r.Id).ToListAsync(ct);
        return list.Select(r => new RbacPermissionDto
        {
            Id = r.Id,
            RoleName = r.RoleName,
            ModuleKey = r.ModuleKey,
            CanView = r.CanView,
            CanCreate = r.CanCreate,
            CanEdit = r.CanEdit,
            CanDelete = r.CanDelete,
            CanApprove = r.CanApprove,
            CanViewConfidentialSalary = r.CanViewConfidentialSalary,
            CanAccessRestrictedDocs = r.CanAccessRestrictedDocs
        }).ToList();
    }

    public async Task<List<RbacPermissionDto>> SaveRbacMatrixAsync(
        List<RbacPermissionDto> items,
        string updatedBy,
        CancellationToken ct = default)
    {
        var entities = await _db.RbacRolePermissions.ToListAsync(ct);
        var map = entities.ToDictionary(e => e.Id);
        foreach (var dto in items)
        {
            if (map.TryGetValue(dto.Id, out var e))
            {
                e.CanView = dto.CanView;
                e.CanCreate = dto.CanCreate;
                e.CanEdit = dto.CanEdit;
                e.CanDelete = dto.CanDelete;
                e.CanApprove = dto.CanApprove;
                e.CanViewConfidentialSalary = e.RoleName == "SuperAdmin" || dto.CanViewConfidentialSalary;
                e.CanAccessRestrictedDocs = e.RoleName == "SuperAdmin" || dto.CanAccessRestrictedDocs;
            }
        }
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetRbacMatrixAsync(ct);
    }

    // ========================================================================
    // 4. EMPLOYEE MASTER, FIELD-LEVEL RBAC SALARY MASKING & LOADED RATES
    // ========================================================================

    private async Task<bool> CanRoleViewSalaryAsync(string role, CancellationToken ct)
    {
        if (string.Equals(role, "SuperAdmin", StringComparison.OrdinalIgnoreCase)) return true;
        var perm = await _db.RbacRolePermissions
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RoleName == role && r.ModuleKey == "EmployeeMaster", ct);
        if (perm is not null) return perm.CanViewConfidentialSalary;
        return string.Equals(role, "HRManager", StringComparison.OrdinalIgnoreCase) ||
               string.Equals(role, "PayrollManager", StringComparison.OrdinalIgnoreCase);
    }

    public async Task<List<EmployeeMasterDto>> GetEmployeesAsync(string viewerRole, CancellationToken ct = default)
    {
        await SyncAppUsersIntoEmployeeMasterAsync(ct);
        var canSeeSalary = await CanRoleViewSalaryAsync(viewerRole, ct);
        var employees = await _db.Employees.AsNoTracking().OrderBy(e => e.EmployeeCode).ToListAsync(ct);
        var companies = await _db.Companies.AsNoTracking().ToDictionaryAsync(c => c.Id, ct);
        var branches = await _db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);
        var bus = await _db.BusinessUnits.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);
        var docs = await _db.EmployeeDocuments.AsNoTracking().Where(d => d.IsCurrentVersion && d.IsAvailable).ToListAsync(ct);
        var docsByEmp = docs.GroupBy(d => d.EmployeeId).ToDictionary(g => g.Key, g => g.Select(x => x.DocumentType).ToHashSet(StringComparer.OrdinalIgnoreCase));
        var empAllowances = await _db.EmployeeAllowanceItems.AsNoTracking().ToListAsync(ct);
        var allowancesByEmp = empAllowances.GroupBy(a => a.EmployeeId).ToDictionary(g => g.Key, g => g.ToList());
        var empNameMap = employees.ToDictionary(e => e.Id, e => $"{e.FirstName} {e.LastName}".Trim());

        return employees.Select(e =>
        {
            companies.TryGetValue(e.CompanyId, out var c);
            branches.TryGetValue(e.BranchId, out var br);
            bus.TryGetValue(e.BusinessUnitId, out var bu);
            depts.TryGetValue(e.DepartmentId, out var dep);
            allowancesByEmp.TryGetValue(e.Id, out var empAlwList);

            var rate = ComputeLoadedRate(
                e,
                c?.CrNumber ?? "",
                c?.CompanyName ?? "",
                bu?.UnitCode ?? "",
                bu?.UnitName ?? "",
                dep?.DepartmentName ?? ""
            );

            // Req 3.1.07: Required-documents checklist by nationality / jurisdiction
            var requiredDocs = e.IsGccNational
                ? new[] { "CPR_CivilID", "Passport", "EmploymentContract" }
                : new[] { "CPR_CivilID", "Passport", "Visa_Residence", "LMRA_WorkPermit", "EmploymentContract" };

            docsByEmp.TryGetValue(e.Id, out var presentSet);
            var missing = requiredDocs.Where(reqDoc => presentSet is null || !presentSet.Contains(reqDoc)).ToList();

            return new EmployeeMasterDto
            {
                Id = e.Id,
                EmployeeCode = e.EmployeeCode,
                FirstName = e.FirstName,
                LastName = e.LastName,
                FullNameAr = e.FullNameAr,
                Gender = e.Gender,
                DateOfBirth = e.DateOfBirth.ToString("yyyy-MM-dd"),
                Nationality = e.Nationality,
                IsGccNational = e.IsGccNational,
                Jurisdiction = e.Jurisdiction,
                CprOrCivilId = e.CprOrCivilId,
                PassportNumber = e.PassportNumber,
                Email = e.Email,
                MobileNumber = e.MobileNumber,
                Address = e.Address,
                CompanyId = e.CompanyId,
                CompanyName = c?.CompanyName ?? "",
                CrNumber = c?.CrNumber ?? "",
                BranchId = e.BranchId,
                BranchName = br?.BranchName ?? "",
                BusinessUnitId = e.BusinessUnitId,
                BusinessUnitCode = bu?.UnitCode ?? "",
                BusinessUnitName = bu?.UnitName ?? "",
                DepartmentId = e.DepartmentId,
                DepartmentName = dep?.DepartmentName ?? "",
                FunctionClass = e.FunctionClass,
                JobTitle = e.JobTitle,
                JobTitleAr = e.JobTitleAr,
                Grade = e.Grade,
                ManagerEmployeeId = e.ManagerEmployeeId,
                ManagerName = e.ManagerEmployeeId.HasValue && empNameMap.TryGetValue(e.ManagerEmployeeId.Value, out var mgr) ? mgr : null,
                PromptCostCentreCode = e.PromptCostCentreCode,
                EmploymentType = e.EmploymentType,
                JoiningDate = e.JoiningDate.ToString("yyyy-MM-dd"),
                ContractStartDate = e.ContractStartDate.ToString("yyyy-MM-dd"),
                ContractEndDate = e.ContractEndDate?.ToString("yyyy-MM-dd"),
                ProbationEndDate = e.ProbationEndDate?.ToString("yyyy-MM-dd"),
                EmploymentStatus = e.EmploymentStatus,
                EmergencyContactName = e.EmergencyContactName,
                EmergencyContactRelation = e.EmergencyContactRelation,
                EmergencyContactPhone = e.EmergencyContactPhone,
                HighestQualification = e.HighestQualification,
                PreviousExperienceSummary = e.PreviousExperienceSummary,
                PreviousExperienceYears = e.PreviousExperienceYears,
                MedicalInsuranceProvider = e.MedicalInsuranceProvider,
                MedicalPolicyNumber = e.MedicalPolicyNumber,
                MedicalCoverCategory = e.MedicalCoverCategory,
                MedicalExpiryDate = e.MedicalExpiryDate?.ToString("yyyy-MM-dd"),
                BankName = e.BankName,
                BankSwiftOrBic = e.BankSwiftOrBic,
                IbanNumber = canSeeSalary ? e.IbanNumber : MaskConfidentialString(e.IbanNumber),
                SalaryConfidentialMasked = !canSeeSalary,
                BasicSalaryBhd = canSeeSalary ? e.BasicSalaryBhd : null,
                HousingAllowanceBhd = canSeeSalary ? e.HousingAllowanceBhd : null,
                TransportAllowanceBhd = canSeeSalary ? e.TransportAllowanceBhd : null,
                OtherAllowanceBhd = canSeeSalary ? e.OtherAllowanceBhd : null,
                GrossMonthlySalaryBhd = canSeeSalary ? rate.MonthlyGrossCashBhd : null,
                LoadedHourlyRateBhd = canSeeSalary ? rate.LoadedHourlyRateBhd : null,
                AnnualLeaveEntitlementDays = e.AnnualLeaveEntitlementDays,
                AnnualAirTicketAllowanceBhd = canSeeSalary ? e.AnnualAirTicketAllowanceBhd : null,
                TicketFrequencyYears = e.TicketFrequencyYears,
                TicketClass = e.TicketClass,
                TicketDestinationSector = e.TicketDestinationSector,
                GosiSioNumber = e.GosiSioNumber,
                GosiSioApplicable = e.GosiSioApplicable,
                LmraPermitNumber = e.LmraPermitNumber,
                LmraPermitExpiryDate = e.LmraPermitExpiryDate?.ToString("yyyy-MM-dd"),
                LmraMonthlyFeeBhd = e.LmraMonthlyFeeBhd,
                StandardMonthlyHours = e.StandardMonthlyHours,
                PolicyAcknowledged = e.PolicyAcknowledged,
                HasServicePortalAccess = e.HasServicePortalAccess,
                MissingRequiredDocuments = missing,
                Allowances = canSeeSalary && empAlwList is not null
                    ? empAlwList.Select(a => new EmployeeAllowanceItemDto
                    {
                        Id = a.Id,
                        MasterAllowanceId = a.MasterAllowanceId,
                        AllowanceCode = a.AllowanceCode,
                        AllowanceName = a.AllowanceName,
                        Category = a.Category,
                        AmountBhd = a.AmountBhd,
                        ApplicableDuringLeave = a.ApplicableDuringLeave
                    }).ToList()
                    : new List<EmployeeAllowanceItemDto>()
            };
        }).ToList();
    }

    private static string MaskConfidentialString(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw) || raw.Length <= 6) return "••••••••";
        return $"{raw[..4]}••••••••{raw[^4..]}";
    }

    private static DateTime ParseIsoOrDefault(string? iso, DateTime fallback) =>
        !string.IsNullOrWhiteSpace(iso) && DateTime.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt)
            ? dt.Date
            : fallback;

    private static DateTime? ParseNullableIso(string? iso) =>
        !string.IsNullOrWhiteSpace(iso) && DateTime.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt)
            ? dt.Date
            : null;

    public async Task<EmployeeMasterDto> SaveEmployeeMasterAsync(
        SaveEmployeeMasterRequestDto req,
        string updatedBy,
        string viewerRole,
        CancellationToken ct = default)
    {
        var code = (req.EmployeeCode ?? string.Empty).Trim().ToUpperInvariant();
        var firstName = (req.FirstName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(firstName))
            throw new InvalidOperationException("Employee Code and First Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.Employees.AnyAsync(x => x.Id != editId && x.EmployeeCode == code, ct))
            throw new InvalidOperationException($"Employee Code '{code}' already exists.");

        EmployeeMaster emp;
        bool isNew = editId <= 0;
        if (isNew)
        {
            emp = new EmployeeMaster { CreatedAtUtc = DateTime.UtcNow };
            _db.Employees.Add(emp);
        }
        else
        {
            emp = await _db.Employees.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Employee record was not found.");
        }

        var oldSalary = emp.BasicSalaryBhd;

        emp.EmployeeCode = code;
        emp.FirstName = firstName;
        emp.LastName = (req.LastName ?? string.Empty).Trim();
        emp.FullNameAr = string.IsNullOrWhiteSpace(req.FullNameAr) ? $"{firstName} {emp.LastName}".Trim() : req.FullNameAr.Trim();
        emp.Gender = string.IsNullOrWhiteSpace(req.Gender) ? "Male" : req.Gender.Trim();
        emp.DateOfBirth = ParseIsoOrDefault(req.DateOfBirth, new DateTime(1992, 1, 1));
        emp.Nationality = string.IsNullOrWhiteSpace(req.Nationality) ? "Bahraini" : req.Nationality.Trim();
        emp.IsGccNational = req.IsGccNational;
        emp.Jurisdiction = string.IsNullOrWhiteSpace(req.Jurisdiction) ? "Bahrain" : req.Jurisdiction.Trim();
        emp.CprOrCivilId = (req.CprOrCivilId ?? string.Empty).Trim();
        emp.PassportNumber = (req.PassportNumber ?? string.Empty).Trim();
        emp.Email = (req.Email ?? string.Empty).Trim();
        emp.MobileNumber = (req.MobileNumber ?? string.Empty).Trim();
        emp.Address = (req.Address ?? string.Empty).Trim();

        emp.CompanyId = req.CompanyId > 0 ? req.CompanyId : 1;
        emp.BranchId = req.BranchId > 0 ? req.BranchId : 1;
        emp.BusinessUnitId = req.BusinessUnitId > 0 ? req.BusinessUnitId : 1;
        emp.DepartmentId = req.DepartmentId > 0 ? req.DepartmentId : 1;
        emp.FunctionClass = string.IsNullOrWhiteSpace(req.FunctionClass) ? "FrontLine" : req.FunctionClass.Trim();
        emp.JobTitle = (req.JobTitle ?? string.Empty).Trim();
        emp.JobTitleAr = string.IsNullOrWhiteSpace(req.JobTitleAr) ? emp.JobTitle : req.JobTitleAr.Trim();
        emp.Grade = string.IsNullOrWhiteSpace(req.Grade) ? "G4" : req.Grade.Trim();
        emp.ManagerEmployeeId = req.ManagerEmployeeId;
        emp.PromptCostCentreCode = string.IsNullOrWhiteSpace(req.PromptCostCentreCode) ? "CC-UG-100" : req.PromptCostCentreCode.Trim();

        emp.EmploymentType = string.IsNullOrWhiteSpace(req.EmploymentType) ? "Permanent" : req.EmploymentType.Trim();
        emp.JoiningDate = ParseIsoOrDefault(req.JoiningDate, DateTime.UtcNow.Date);
        emp.ContractStartDate = ParseIsoOrDefault(req.ContractStartDate, emp.JoiningDate);
        emp.ContractEndDate = ParseNullableIso(req.ContractEndDate);
        emp.ProbationEndDate = ParseNullableIso(req.ProbationEndDate);
        emp.EmploymentStatus = string.IsNullOrWhiteSpace(req.EmploymentStatus) ? "Active" : req.EmploymentStatus.Trim();

        emp.EmergencyContactName = (req.EmergencyContactName ?? string.Empty).Trim();
        emp.EmergencyContactRelation = (req.EmergencyContactRelation ?? string.Empty).Trim();
        emp.EmergencyContactPhone = (req.EmergencyContactPhone ?? string.Empty).Trim();
        emp.HighestQualification = (req.HighestQualification ?? string.Empty).Trim();
        emp.PreviousExperienceSummary = (req.PreviousExperienceSummary ?? string.Empty).Trim();
        emp.PreviousExperienceYears = req.PreviousExperienceYears;
        emp.MedicalInsuranceProvider = (req.MedicalInsuranceProvider ?? string.Empty).Trim();
        emp.MedicalPolicyNumber = (req.MedicalPolicyNumber ?? string.Empty).Trim();
        emp.MedicalCoverCategory = (req.MedicalCoverCategory ?? string.Empty).Trim();
        emp.MedicalExpiryDate = ParseNullableIso(req.MedicalExpiryDate);

        emp.BankName = (req.BankName ?? string.Empty).Trim();
        emp.BankSwiftOrBic = (req.BankSwiftOrBic ?? string.Empty).Trim();
        emp.IbanNumber = (req.IbanNumber ?? string.Empty).Trim();

        if (await CanRoleViewSalaryAsync(viewerRole, ct))
        {
            emp.BasicSalaryBhd = req.BasicSalaryBhd;
            emp.HousingAllowanceBhd = req.HousingAllowanceBhd;
            emp.TransportAllowanceBhd = req.TransportAllowanceBhd;
            emp.OtherAllowanceBhd = req.OtherAllowanceBhd;
            emp.AnnualAirTicketAllowanceBhd = req.AnnualAirTicketAllowanceBhd;

            if (req.Allowances is not null && req.Allowances.Count > 0)
            {
                var masterAlws = await _db.MasterAllowances.AsNoTracking().ToDictionaryAsync(a => a.Id, ct);
                decimal hSum = 0m, tSum = 0m, oSum = 0m;
                foreach (var inAlw in req.Allowances)
                {
                    if (!masterAlws.TryGetValue(inAlw.MasterAllowanceId, out var ma)) continue;
                    var amt = Math.Max(0m, inAlw.AmountBhd);
                    if (string.Equals(ma.Category, "Housing", StringComparison.OrdinalIgnoreCase)) hSum += amt;
                    else if (string.Equals(ma.Category, "Transport", StringComparison.OrdinalIgnoreCase)) tSum += amt;
                    else oSum += amt;
                }
                emp.HousingAllowanceBhd = hSum;
                emp.TransportAllowanceBhd = tSum;
                emp.OtherAllowanceBhd = oSum;
            }
        }
        emp.AnnualLeaveEntitlementDays = req.AnnualLeaveEntitlementDays <= 0 ? 30 : req.AnnualLeaveEntitlementDays;
        emp.TicketFrequencyYears = Math.Max(0, req.TicketFrequencyYears);
        emp.TicketClass = string.IsNullOrWhiteSpace(req.TicketClass) ? "Economy" : req.TicketClass.Trim();
        emp.TicketDestinationSector = (req.TicketDestinationSector ?? string.Empty).Trim();
        emp.GosiSioNumber = (req.GosiSioNumber ?? string.Empty).Trim();
        emp.GosiSioApplicable = req.GosiSioApplicable;
        emp.LmraPermitNumber = (req.LmraPermitNumber ?? string.Empty).Trim();
        emp.LmraPermitExpiryDate = ParseNullableIso(req.LmraPermitExpiryDate);
        emp.LmraMonthlyFeeBhd = Math.Max(0m, req.LmraMonthlyFeeBhd);
        emp.StandardMonthlyHours = req.StandardMonthlyHours <= 0 ? 192m : req.StandardMonthlyHours;
        emp.PolicyAcknowledged = req.PolicyAcknowledged;
        emp.HasServicePortalAccess = req.HasServicePortalAccess;
        emp.UpdatedAtUtc = DateTime.UtcNow;
        emp.UpdatedBy = updatedBy;

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);

        // Sync Service Portal permission to linked AppUser account (if registered as portal user)
        var linkedAppUser = await _db.AppUsers.FirstOrDefaultAsync(u => u.StaffId == emp.EmployeeCode, ct);
        if (linkedAppUser is not null && linkedAppUser.HasServicePortalAccess != emp.HasServicePortalAccess)
        {
            linkedAppUser.HasServicePortalAccess = emp.HasServicePortalAccess;
            linkedAppUser.UpdatedAtUtc = DateTime.UtcNow;
            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }

        // Save itemized Master Allowances linked to Employee
        if (req.Allowances is not null && await CanRoleViewSalaryAsync(viewerRole, ct))
        {
            var oldItems = await _db.EmployeeAllowanceItems.Where(a => a.EmployeeId == emp.Id).ToListAsync(ct);
            if (oldItems.Count > 0) _db.EmployeeAllowanceItems.RemoveRange(oldItems);

            if (req.Allowances.Count > 0)
            {
                var masterAlws = await _db.MasterAllowances.AsNoTracking().ToDictionaryAsync(a => a.Id, ct);
                foreach (var inAlw in req.Allowances)
                {
                    if (!masterAlws.TryGetValue(inAlw.MasterAllowanceId, out var ma)) continue;
                    _db.EmployeeAllowanceItems.Add(new EmployeeAllowanceItem
                    {
                        EmployeeId = emp.Id,
                        MasterAllowanceId = ma.Id,
                        AllowanceCode = ma.AllowanceCode,
                        AllowanceName = ma.AllowanceName,
                        Category = ma.Category,
                        AmountBhd = Math.Max(0m, inAlw.AmountBhd),
                        ApplicableDuringLeave = inAlw.ApplicableDuringLeave ?? ma.ApplicableDuringLeave
                    });
                }
            }
            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }

        // Save or update inline Employee Master documents (CPR, Passport, Visa, LMRA, GOSI, and Custom-Titled "Other" docs + Avl + Attachments)
        if (req.InlineDocuments is not null && req.InlineDocuments.Count > 0)
        {
            var existingDocs = await _db.EmployeeDocuments
                .Where(d => d.EmployeeId == emp.Id && d.IsCurrentVersion && d.HolderType == "Employee")
                .ToListAsync(ct);

            foreach (var inDoc in req.InlineDocuments)
            {
                var docType = string.IsNullOrWhiteSpace(inDoc.DocumentType) ? "Other" : inDoc.DocumentType.Trim();
                var customTitle = docType == "Other"
                    ? (string.IsNullOrWhiteSpace(inDoc.CustomDocumentTitle) ? "Other Document" : inDoc.CustomDocumentTitle.Trim())
                    : null;

                EmployeeDocument? match = null;
                if (inDoc.Id.GetValueOrDefault(0) > 0)
                {
                    match = existingDocs.FirstOrDefault(x => x.Id == inDoc.Id!.Value);
                }
                match ??= existingDocs.FirstOrDefault(x =>
                    string.Equals(x.DocumentType, docType, StringComparison.OrdinalIgnoreCase) &&
                    (docType != "Other" || string.Equals(x.CustomDocumentTitle ?? "", customTitle ?? "", StringComparison.OrdinalIgnoreCase)));

                var issueDt = ParseIsoOrDefault(inDoc.IssueDate, DateTime.UtcNow.Date);
                var expDt = ParseIsoOrDefault(inDoc.ExpiryDate, DateTime.UtcNow.Date.AddYears(2));

                if (match is not null)
                {
                    match.CustomDocumentTitle = customTitle;
                    match.IsAvailable = inDoc.IsAvailable;
                    match.DocumentNumber = (inDoc.DocumentNumber ?? string.Empty).Trim();
                    match.IssueDate = issueDt;
                    match.ExpiryDate = expDt;
                    if (!string.IsNullOrWhiteSpace(inDoc.FileDataBase64))
                    {
                        match.FileName = string.IsNullOrWhiteSpace(inDoc.FileName) ? $"{docType}.pdf" : inDoc.FileName.Trim();
                        match.FileContentType = inDoc.FileContentType;
                        match.FileSizeBytes = inDoc.FileSizeBytes;
                        match.FileDataBase64 = inDoc.FileDataBase64;
                        match.UploadedAtUtc = DateTime.UtcNow;
                        match.UploadedBy = updatedBy;
                    }
                }
                else if (inDoc.IsAvailable || !string.IsNullOrWhiteSpace(inDoc.DocumentNumber) || !string.IsNullOrWhiteSpace(inDoc.FileDataBase64))
                {
                    _db.EmployeeDocuments.Add(new EmployeeDocument
                    {
                        EmployeeId = emp.Id,
                        DocumentType = docType,
                        CustomDocumentTitle = customTitle,
                        IsAvailable = inDoc.IsAvailable,
                        DocumentNumber = (inDoc.DocumentNumber ?? string.Empty).Trim(),
                        HolderType = "Employee",
                        IssueDate = issueDt,
                        ExpiryDate = expDt,
                        AlertLeadDays = 60,
                        VersionNumber = 1,
                        IsCurrentVersion = true,
                        RenewalStatus = inDoc.IsAvailable ? "Valid" : "PendingCopy",
                        FileName = string.IsNullOrWhiteSpace(inDoc.FileName) ? $"{(customTitle ?? docType)}.pdf" : inDoc.FileName.Trim(),
                        FileContentType = inDoc.FileContentType,
                        FileSizeBytes = inDoc.FileSizeBytes,
                        FileDataBase64 = inDoc.FileDataBase64,
                        UploadedAtUtc = DateTime.UtcNow,
                        UploadedBy = updatedBy
                    });
                }
            }
            await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        }

        if (isNew)
        {
            _db.EmployeeHistoryEvents.Add(new EmployeeHistoryEvent
            {
                EmployeeId = emp.Id,
                EventType = "Joining",
                EventTitle = $"Onboarded — {emp.JobTitle}",
                EventDescription = $"Employee {emp.EmployeeCode} registered in Employee Master.",
                EventDate = emp.JoiningDate,
                RecordedBy = updatedBy
            });
            await _db.SaveChangesAsync(ct);
        }
        else if (oldSalary != emp.BasicSalaryBhd)
        {
            _db.EmployeeHistoryEvents.Add(new EmployeeHistoryEvent
            {
                EmployeeId = emp.Id,
                EventType = "Increment",
                EventTitle = "Compensation Updated",
                EventDescription = $"Basic Salary updated from {oldSalary:N3} BHD to {emp.BasicSalaryBhd:N3} BHD.",
                EventDate = DateTime.UtcNow.Date,
                RecordedBy = updatedBy
            });
            await _db.SaveChangesAsync(ct);
        }

        var all = await GetEmployeesAsync(viewerRole, ct);
        return all.First(x => x.Id == emp.Id);
    }

    public async Task DeleteEmployeeMasterAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var emp = await _db.Employees.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Employee Master record was not found.");

        var docs = await _db.EmployeeDocuments.Where(d => d.EmployeeId == id).ToListAsync(ct);
        if (docs.Count > 0) _db.EmployeeDocuments.RemoveRange(docs);

        var reqs = await _db.EmployeeProfileChangeRequests.Where(r => r.EmployeeId == id).ToListAsync(ct);
        if (reqs.Count > 0) _db.EmployeeProfileChangeRequests.RemoveRange(reqs);

        var evts = await _db.EmployeeHistoryEvents.Where(h => h.EmployeeId == id).ToListAsync(ct);
        if (evts.Count > 0) _db.EmployeeHistoryEvents.RemoveRange(evts);

        _db.Employees.Remove(emp);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
    }

    public async Task AcknowledgePolicyAsync(int employeeId, string updatedBy, CancellationToken ct = default)
    {
        var emp = await _db.Employees.FirstOrDefaultAsync(e => e.Id == employeeId, ct)
            ?? throw new InvalidOperationException("Employee not found.");
        emp.PolicyAcknowledged = true;
        emp.PolicyAcknowledgedAtUtc = DateTime.UtcNow;
        emp.UpdatedAtUtc = DateTime.UtcNow;
        emp.UpdatedBy = updatedBy;
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
    }

    public async Task<List<LoadedLabourRateDto>> GetLoadedLabourRatesAsync(
        int? businessUnitId = null,
        string? jurisdiction = null,
        CancellationToken ct = default)
    {
        await SyncAppUsersIntoEmployeeMasterAsync(ct);
        var query = _db.Employees.AsNoTracking().Where(e => e.EmploymentStatus != "Exited");
        if (businessUnitId.HasValue && businessUnitId.Value > 0)
            query = query.Where(e => e.BusinessUnitId == businessUnitId.Value);
        if (!string.IsNullOrWhiteSpace(jurisdiction))
            query = query.Where(e => e.Jurisdiction == jurisdiction.Trim());

        var employees = await query.OrderBy(e => e.EmployeeCode).ToListAsync(ct);
        var companies = await _db.Companies.AsNoTracking().ToDictionaryAsync(c => c.Id, ct);
        var bus = await _db.BusinessUnits.AsNoTracking().ToDictionaryAsync(b => b.Id, ct);
        var depts = await _db.Departments.AsNoTracking().ToDictionaryAsync(d => d.Id, ct);

        return employees.Select(e =>
        {
            companies.TryGetValue(e.CompanyId, out var c);
            bus.TryGetValue(e.BusinessUnitId, out var bu);
            depts.TryGetValue(e.DepartmentId, out var dep);
            return ComputeLoadedRate(
                e,
                c?.CrNumber ?? "",
                c?.CompanyName ?? "",
                bu?.UnitCode ?? "",
                bu?.UnitName ?? "",
                dep?.DepartmentName ?? ""
            );
        }).ToList();
    }

    public async Task<LoadedLabourRateDto?> GetLoadedLabourRateByCodeAsync(string employeeCode, CancellationToken ct = default)
    {
        var code = (employeeCode ?? string.Empty).Trim().ToUpperInvariant();
        var list = await GetLoadedLabourRatesAsync(null, null, ct);
        return list.FirstOrDefault(r => string.Equals(r.EmployeeCode, code, StringComparison.OrdinalIgnoreCase));
    }

    // ========================================================================
    // BULK SPREADSHEET VALIDATOR & IMPORTER (SLA D-HRMS-M1 + REQ 3.1.10)
    // ========================================================================

    public async Task<BulkEmployeeImportResultDto> ValidateOrImportEmployeesAsync(
        BulkEmployeeImportRequestDto req,
        string uploadedBy,
        CancellationToken ct = default)
    {
        var rows = req.Rows ?? new List<BulkEmployeeImportRowDto>();
        var errors = new List<BulkImportValidationErrorDto>();

        var companies = await _db.Companies.AsNoTracking().ToListAsync(ct);
        var branches = await _db.Branches.AsNoTracking().ToListAsync(ct);
        var bus = await _db.BusinessUnits.AsNoTracking().ToListAsync(ct);
        var depts = await _db.Departments.AsNoTracking().ToListAsync(ct);
        var masterNats = await _db.MasterNationalities.AsNoTracking().ToListAsync(ct);
        var natMap = masterNats.ToDictionary(n => n.NationalityName, StringComparer.OrdinalIgnoreCase);
        var existingCodes = (await _db.Employees.AsNoTracking().Select(e => e.EmployeeCode).ToListAsync(ct))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var compByCode = companies.ToDictionary(c => c.CompanyCode, StringComparer.OrdinalIgnoreCase);
        var branchByCode = branches.ToDictionary(b => b.BranchCode, StringComparer.OrdinalIgnoreCase);
        var buByCode = bus.ToDictionary(b => b.UnitCode, StringComparer.OrdinalIgnoreCase);
        var deptByCode = depts.ToDictionary(d => d.DepartmentCode, StringComparer.OrdinalIgnoreCase);

        var seenInBatch = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var validEntities = new List<EmployeeMaster>();

        for (int idx = 0; idx < rows.Count; idx++)
        {
            var r = rows[idx];
            int rowNum = r.RowNumber > 0 ? r.RowNumber : idx + 2;
            string code = (r.EmployeeCode ?? string.Empty).Trim().ToUpperInvariant();
            string fullName = $"{r.FirstName} {r.LastName}".Trim();
            int errBefore = errors.Count;

            if (string.IsNullOrWhiteSpace(code))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "EmployeeCode", ErrorMessage = "EmployeeCode is required." });
            else if (existingCodes.Contains(code))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "EmployeeCode", ErrorMessage = $"EmployeeCode '{code}' already exists in SQL Server." });
            else if (!seenInBatch.Add(code))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "EmployeeCode", ErrorMessage = $"Duplicate EmployeeCode '{code}' within spreadsheet." });

            if (string.IsNullOrWhiteSpace(r.FirstName))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "FirstName", ErrorMessage = "FirstName is required." });

            if (string.IsNullOrWhiteSpace(r.Email) || !r.Email.Contains('@'))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "Email", ErrorMessage = "Valid corporate Email address is required." });

            if (string.IsNullOrWhiteSpace(r.CprOrCivilId) || r.CprOrCivilId.Trim().Length < 8)
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "CprOrCivilId", ErrorMessage = "CPR / Civil ID must be at least 8 digits." });

            if (!compByCode.TryGetValue((r.CompanyCode ?? "").Trim(), out var comp))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "CompanyCode", ErrorMessage = $"Unknown CompanyCode '{r.CompanyCode}'. Valid: {string.Join(", ", compByCode.Keys)}" });

            if (!buByCode.TryGetValue((r.BusinessUnitCode ?? "").Trim(), out var bu))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "BusinessUnitCode", ErrorMessage = $"Unknown BusinessUnitCode '{r.BusinessUnitCode}'. Valid: {string.Join(", ", buByCode.Keys)}" });

            if (!deptByCode.TryGetValue((r.DepartmentCode ?? "").Trim(), out var dep))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "DepartmentCode", ErrorMessage = $"Unknown DepartmentCode '{r.DepartmentCode}'. Valid: {string.Join(", ", deptByCode.Keys)}" });

            if (r.BasicSalaryBhd <= 0)
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "BasicSalaryBhd", ErrorMessage = "BasicSalaryBhd must be greater than 0.000 BHD." });

            if (!DateTime.TryParse(r.JoiningDate, CultureInfo.InvariantCulture, DateTimeStyles.None, out var joinDt))
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "JoiningDate", ErrorMessage = $"Invalid JoiningDate '{r.JoiningDate}' (expected YYYY-MM-DD)." });

            if (!string.IsNullOrWhiteSpace(r.IbanNumber) && r.IbanNumber.Trim().Length < 14)
                errors.Add(new() { RowNumber = rowNum, EmployeeCode = code, EmployeeName = fullName, FieldName = "IbanNumber", ErrorMessage = "IBAN length is invalid (minimum 14 characters)." });

            if (errors.Count == errBefore && comp is not null && bu is not null && dep is not null)
            {
                branchByCode.TryGetValue((r.BranchCode ?? "").Trim(), out var br);
                var nat = string.IsNullOrWhiteSpace(r.Nationality) ? "Bahraini" : r.Nationality.Trim();
                bool isNational = natMap.TryGetValue(nat, out var natDef)
                    ? natDef.IsGccNational
                    : (nat.Equals("Bahraini", StringComparison.OrdinalIgnoreCase)
                       || nat.Equals("Kuwaiti", StringComparison.OrdinalIgnoreCase)
                       || nat.Equals("Saudi", StringComparison.OrdinalIgnoreCase)
                       || nat.Equals("Emirati", StringComparison.OrdinalIgnoreCase)
                       || nat.Equals("Qatari", StringComparison.OrdinalIgnoreCase)
                       || nat.Equals("Omani", StringComparison.OrdinalIgnoreCase));

                validEntities.Add(new EmployeeMaster
                {
                    EmployeeCode = code,
                    FirstName = r.FirstName.Trim(),
                    LastName = (r.LastName ?? "").Trim(),
                    FullNameAr = string.IsNullOrWhiteSpace(r.FullNameAr) ? fullName : r.FullNameAr.Trim(),
                    Email = r.Email.Trim().ToLowerInvariant(),
                    MobileNumber = (r.MobileNumber ?? "").Trim(),
                    Nationality = nat,
                    IsGccNational = isNational,
                    Jurisdiction = string.Equals(r.Jurisdiction?.Trim(), "Kuwait", StringComparison.OrdinalIgnoreCase) ? "Kuwait" : "Bahrain",
                    CprOrCivilId = r.CprOrCivilId.Trim(),
                    PassportNumber = (r.PassportNumber ?? "").Trim(),
                    CompanyId = comp.Id,
                    BranchId = br?.Id ?? branches.FirstOrDefault()?.Id ?? 1,
                    BusinessUnitId = bu.Id,
                    DepartmentId = dep.Id,
                    FunctionClass = string.IsNullOrWhiteSpace(r.FunctionClass) ? dep.FunctionClass : r.FunctionClass.Trim(),
                    JobTitle = string.IsNullOrWhiteSpace(r.JobTitle) ? "Specialist" : r.JobTitle.Trim(),
                    JobTitleAr = string.IsNullOrWhiteSpace(r.JobTitle) ? "أخصائي" : r.JobTitle.Trim(),
                    Grade = string.IsNullOrWhiteSpace(r.Grade) ? "G4" : r.Grade.Trim().ToUpperInvariant(),
                    JoiningDate = joinDt.Date,
                    ContractStartDate = joinDt.Date,
                    EmploymentStatus = "Active",
                    BasicSalaryBhd = r.BasicSalaryBhd,
                    HousingAllowanceBhd = r.HousingAllowanceBhd,
                    TransportAllowanceBhd = r.TransportAllowanceBhd,
                    OtherAllowanceBhd = r.OtherAllowanceBhd,
                    IbanNumber = (r.IbanNumber ?? "").Trim(),
                    StandardMonthlyHours = 192m,
                    UpdatedBy = uploadedBy,
                    CreatedAtUtc = DateTime.UtcNow,
                    UpdatedAtUtc = DateTime.UtcNow
                });
            }
        }

        int importedCount = 0;
        if (req.CommitValidRows && validEntities.Count > 0)
        {
            _db.Employees.AddRange(validEntities);
            await _db.SaveChangesWithAuditAsync(uploadedBy, ct);
            importedCount = validEntities.Count;
        }

        int invalidRowsCount = rows.Count - validEntities.Count;
        return new BulkEmployeeImportResultDto
        {
            TotalRows = rows.Count,
            ValidRowsCount = validEntities.Count,
            InvalidRowsCount = invalidRowsCount,
            ImportedRowsCount = importedCount,
            Errors = errors,
            StatusMessage = req.CommitValidRows
                ? $"Imported {importedCount} valid employee(s) into SQL Server; rejected {invalidRowsCount} row(s) with validation errors."
                : $"Validation complete: {validEntities.Count} valid row(s), {invalidRowsCount} rejected row(s) with {errors.Count} field error(s)."
        };
    }

    // ========================================================================
    // 5. DOCUMENTS (VERSIONING & EXPIRY), ESS CHANGE REQUESTS & TIMELINE
    // ========================================================================

    public async Task<List<EmployeeDocumentItemDto>> GetDocumentsAsync(
        int? employeeId,
        string viewerRole,
        bool includeFileData = false,
        CancellationToken ct = default)
    {
        var canSeeConfidential = await CanRoleViewSalaryAsync(viewerRole, ct);
        var q = _db.EmployeeDocuments.AsNoTracking();
        if (employeeId.HasValue && employeeId.Value > 0)
            q = q.Where(d => d.EmployeeId == employeeId.Value);
        if (!canSeeConfidential)
            q = q.Where(d => !d.IsConfidential);

        var docs = await q.OrderBy(d => d.ExpiryDate).ThenByDescending(d => d.VersionNumber).ToListAsync(ct);
        var empMap = await _db.Employees.AsNoTracking()
            .ToDictionaryAsync(e => e.Id, e => (e.EmployeeCode, Name: $"{e.FirstName} {e.LastName}".Trim()), ct);

        var today = DateTime.UtcNow.Date;
        return docs.Select(d =>
        {
            empMap.TryGetValue(d.EmployeeId, out var emp);
            int daysLeft = (int)(d.ExpiryDate.Date - today).TotalDays;
            string sev = daysLeft < 0
                ? "Expired"
                : daysLeft <= 30
                ? "Critical"
                : daysLeft <= d.AlertLeadDays
                ? "ExpiringSoon"
                : "Valid";

            return new EmployeeDocumentItemDto
            {
                Id = d.Id,
                EmployeeId = d.EmployeeId,
                EmployeeCode = emp.EmployeeCode ?? $"EMP-{d.EmployeeId}",
                EmployeeName = emp.Name ?? "Employee",
                DocumentType = d.DocumentType,
                CustomDocumentTitle = d.CustomDocumentTitle,
                IsAvailable = d.IsAvailable,
                DocumentNumber = d.DocumentNumber,
                HolderType = d.HolderType,
                DependantName = d.DependantName,
                IssueDate = d.IssueDate.ToString("yyyy-MM-dd"),
                ExpiryDate = d.ExpiryDate.ToString("yyyy-MM-dd"),
                DaysRemaining = daysLeft,
                AlertLeadDays = d.AlertLeadDays,
                ExpirySeverity = sev,
                VersionNumber = d.VersionNumber,
                IsCurrentVersion = d.IsCurrentVersion,
                RenewalStatus = d.RenewalStatus,
                RenewalCostBhd = d.RenewalCostBhd,
                IsConfidential = d.IsConfidential,
                FileName = d.FileName,
                FileContentType = d.FileContentType,
                FileSizeBytes = d.FileSizeBytes,
                HasAttachment = !string.IsNullOrWhiteSpace(d.FileDataBase64),
                FileDataBase64 = includeFileData ? d.FileDataBase64 : null
            };
        }).ToList();
    }

    public async Task<EmployeeDocumentItemDto?> GetDocumentAttachmentAsync(
        int docId,
        string viewerRole,
        CancellationToken ct = default)
    {
        var canSeeConfidential = await CanRoleViewSalaryAsync(viewerRole, ct);
        var d = await _db.EmployeeDocuments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == docId, ct);
        if (d is null) return null;
        if (d.IsConfidential && !canSeeConfidential) return null;

        return new EmployeeDocumentItemDto
        {
            Id = d.Id,
            EmployeeId = d.EmployeeId,
            DocumentType = d.DocumentType,
            CustomDocumentTitle = d.CustomDocumentTitle,
            IsAvailable = d.IsAvailable,
            DocumentNumber = d.DocumentNumber,
            FileName = d.FileName,
            FileContentType = d.FileContentType,
            FileSizeBytes = d.FileSizeBytes,
            HasAttachment = !string.IsNullOrWhiteSpace(d.FileDataBase64),
            FileDataBase64 = d.FileDataBase64
        };
    }

    public async Task<List<EmployeeDocumentItemDto>> SaveDocumentWithVersioningAsync(
        SaveEmployeeDocumentRequestDto req,
        string uploadedBy,
        string viewerRole,
        CancellationToken ct = default)
    {
        var docType = string.IsNullOrWhiteSpace(req.DocumentType) ? "Other" : req.DocumentType.Trim();
        var customTitle = docType == "Other"
            ? (string.IsNullOrWhiteSpace(req.CustomDocumentTitle) ? "Other Document" : req.CustomDocumentTitle.Trim())
            : null;

        // Req 3.1.06: Keep earlier versions when a renewed version is uploaded
        var priorCurrent = await _db.EmployeeDocuments
            .Where(d => d.EmployeeId == req.EmployeeId &&
                        d.DocumentType == docType &&
                        (docType != "Other" || (d.CustomDocumentTitle ?? "") == (customTitle ?? "")) &&
                        d.HolderType == req.HolderType &&
                        (d.DependantName ?? "") == (req.DependantName ?? "") &&
                        d.IsCurrentVersion)
            .OrderByDescending(d => d.VersionNumber)
            .FirstOrDefaultAsync(ct);

        int nextVer = 1;
        int? prevId = null;
        if (priorCurrent is not null)
        {
            priorCurrent.IsCurrentVersion = false;
            nextVer = priorCurrent.VersionNumber + 1;
            prevId = priorCurrent.Id;
        }

        var issueDt = ParseIsoOrDefault(req.IssueDate, DateTime.UtcNow.Date);
        var expDt = ParseIsoOrDefault(req.ExpiryDate, DateTime.UtcNow.Date.AddYears(1));
        var displayLabel = customTitle ?? docType;

        _db.EmployeeDocuments.Add(new EmployeeDocument
        {
            EmployeeId = req.EmployeeId,
            DocumentType = docType,
            CustomDocumentTitle = customTitle,
            IsAvailable = req.IsAvailable,
            DocumentNumber = (req.DocumentNumber ?? "").Trim(),
            HolderType = string.IsNullOrWhiteSpace(req.HolderType) ? "Employee" : req.HolderType.Trim(),
            DependantName = string.IsNullOrWhiteSpace(req.DependantName) ? null : req.DependantName.Trim(),
            IssueDate = issueDt,
            ExpiryDate = expDt,
            AlertLeadDays = req.AlertLeadDays <= 0 ? 60 : req.AlertLeadDays,
            VersionNumber = nextVer,
            PreviousVersionId = prevId,
            IsCurrentVersion = true,
            RenewalStatus = string.IsNullOrWhiteSpace(req.RenewalStatus) ? "Completed" : req.RenewalStatus.Trim(),
            RenewalCostBhd = req.RenewalCostBhd,
            IsConfidential = req.IsConfidential,
            FileName = string.IsNullOrWhiteSpace(req.FileName) ? $"{displayLabel}_v{nextVer}.pdf" : req.FileName.Trim(),
            FileContentType = req.FileContentType,
            FileSizeBytes = req.FileSizeBytes,
            FileDataBase64 = req.FileDataBase64,
            UploadedAtUtc = DateTime.UtcNow,
            UploadedBy = uploadedBy
        });

        _db.EmployeeHistoryEvents.Add(new EmployeeHistoryEvent
        {
            EmployeeId = req.EmployeeId,
            EventType = "DocumentRenewal",
            EventTitle = $"{displayLabel} Uploaded (v{nextVer})",
            EventDescription = $"New expiry {expDt:yyyy-MM-dd} (prior version preserved).",
            EventDate = DateTime.UtcNow.Date,
            RecordedBy = uploadedBy
        });

        await _db.SaveChangesWithAuditAsync(uploadedBy, ct);
        return await GetDocumentsAsync(null, viewerRole, false, ct);
    }

    public async Task<List<EmployeeDocumentItemDto>> DeleteDocumentAsync(
        int docId,
        string updatedBy,
        string viewerRole,
        CancellationToken ct = default)
    {
        var doc = await _db.EmployeeDocuments.FirstOrDefaultAsync(d => d.Id == docId, ct)
            ?? throw new InvalidOperationException("Document record was not found.");

        _db.EmployeeDocuments.Remove(doc);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return await GetDocumentsAsync(null, viewerRole, false, ct);
    }

    public async Task<List<ProfileChangeRequestItemDto>> GetProfileChangeRequestsAsync(
        int? employeeId,
        CancellationToken ct = default)
    {
        var q = _db.EmployeeProfileChangeRequests.AsNoTracking();
        if (employeeId.HasValue && employeeId.Value > 0)
            q = q.Where(r => r.EmployeeId == employeeId.Value);

        var list = await q.OrderByDescending(r => r.RequestedAtUtc).ToListAsync(ct);
        var empMap = await _db.Employees.AsNoTracking()
            .ToDictionaryAsync(e => e.Id, e => (e.EmployeeCode, Name: $"{e.FirstName} {e.LastName}".Trim()), ct);

        return list.Select(r =>
        {
            empMap.TryGetValue(r.EmployeeId, out var emp);
            return new ProfileChangeRequestItemDto
            {
                Id = r.Id,
                EmployeeId = r.EmployeeId,
                EmployeeCode = emp.EmployeeCode ?? "",
                EmployeeName = emp.Name ?? "",
                FieldName = r.FieldName,
                OldValue = r.OldValue,
                RequestedNewValue = r.RequestedNewValue,
                Status = r.Status,
                RequestedBy = r.RequestedBy,
                RequestedAtUtc = r.RequestedAtUtc.ToString("yyyy-MM-dd HH:mm"),
                ReviewedBy = r.ReviewedBy,
                ReviewRemarks = r.ReviewRemarks
            };
        }).ToList();
    }

    public async Task<List<ProfileChangeRequestItemDto>> CreateProfileChangeRequestAsync(
        CreateProfileChangeRequestDto req,
        string requestedBy,
        CancellationToken ct = default)
    {
        var emp = await _db.Employees.FirstOrDefaultAsync(e => e.Id == req.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee not found.");

        string oldVal = req.FieldName switch
        {
            "Address" => emp.Address,
            "MobileNumber" => emp.MobileNumber,
            "EmergencyContactPhone" => emp.EmergencyContactPhone,
            "IbanNumber" => emp.IbanNumber,
            _ => ""
        };

        _db.EmployeeProfileChangeRequests.Add(new EmployeeProfileChangeRequest
        {
            EmployeeId = emp.Id,
            FieldName = req.FieldName,
            OldValue = oldVal,
            RequestedNewValue = (req.RequestedNewValue ?? "").Trim(),
            Status = "Pending",
            RequestedBy = requestedBy,
            RequestedAtUtc = DateTime.UtcNow
        });

        await _db.SaveChangesWithAuditAsync(requestedBy, ct);
        return await GetProfileChangeRequestsAsync(null, ct);
    }

    public async Task<List<ProfileChangeRequestItemDto>> ReviewProfileChangeRequestAsync(
        int requestId,
        ReviewProfileChangeRequestDto req,
        string reviewedBy,
        CancellationToken ct = default)
    {
        var changeReq = await _db.EmployeeProfileChangeRequests.FirstOrDefaultAsync(r => r.Id == requestId, ct)
            ?? throw new InvalidOperationException("Profile change request not found.");

        var emp = await _db.Employees.FirstOrDefaultAsync(e => e.Id == changeReq.EmployeeId, ct)
            ?? throw new InvalidOperationException("Employee not found.");

        changeReq.Status = req.Approve ? "Approved" : "Rejected";
        changeReq.ReviewedBy = reviewedBy;
        changeReq.ReviewedAtUtc = DateTime.UtcNow;
        changeReq.ReviewRemarks = req.Remarks;

        // Req 3.1.01: Record changes ONLY after HR approval!
        if (req.Approve)
        {
            switch (changeReq.FieldName)
            {
                case "Address": emp.Address = changeReq.RequestedNewValue; break;
                case "MobileNumber": emp.MobileNumber = changeReq.RequestedNewValue; break;
                case "EmergencyContactPhone": emp.EmergencyContactPhone = changeReq.RequestedNewValue; break;
                case "IbanNumber": emp.IbanNumber = changeReq.RequestedNewValue; break;
            }
            emp.UpdatedAtUtc = DateTime.UtcNow;
            emp.UpdatedBy = reviewedBy;

            _db.EmployeeHistoryEvents.Add(new EmployeeHistoryEvent
            {
                EmployeeId = emp.Id,
                EventType = "ProfileUpdate",
                EventTitle = $"ESS {changeReq.FieldName} Change Approved",
                EventDescription = $"Updated from '{changeReq.OldValue}' to '{changeReq.RequestedNewValue}'.",
                EventDate = DateTime.UtcNow.Date,
                RecordedBy = reviewedBy
            });
        }

        await _db.SaveChangesWithAuditAsync(reviewedBy, ct);
        return await GetProfileChangeRequestsAsync(null, ct);
    }

    public async Task<List<EmployeeTimelineEventDto>> GetEmployeeTimelineAsync(int employeeId, CancellationToken ct = default)
    {
        var events = await _db.EmployeeHistoryEvents
            .AsNoTracking()
            .Where(h => h.EmployeeId == employeeId)
            .OrderByDescending(h => h.EventDate)
            .ThenByDescending(h => h.Id)
            .ToListAsync(ct);

        return events.Select(e => new EmployeeTimelineEventDto
        {
            Id = e.Id,
            EmployeeId = e.EmployeeId,
            EventType = e.EventType,
            EventTitle = e.EventTitle,
            EventDescription = e.EventDescription,
            EventDate = e.EventDate.ToString("yyyy-MM-dd"),
            RecordedBy = e.RecordedBy
        }).ToList();
    }

    // ========================================================================
    // 6. DASHBOARD STORED PROCEDURES (dash_sp*) & VIEWS (dash_view*) ENGINE
    // ========================================================================

    public async Task<List<DashboardDbObjectDto>> GetDashboardDbObjectsAsync(CancellationToken ct = default)
    {
        using var conn = _dapper.CreateConnection();
        var sps = (await conn.QueryAsync<(string SchemaName, string ObjectName, int ObjectId)>(@"
            SELECT
                SCHEMA_NAME(p.schema_id) AS SchemaName,
                p.name AS ObjectName,
                p.object_id AS ObjectId
            FROM sys.procedures p
            WHERE p.is_ms_shipped = 0
              AND p.name LIKE 'dash[_]sp%' ESCAPE '\'
            ORDER BY p.name
        ")).ToList();

        var spParams = (await conn.QueryAsync<(int ObjectId, string ParamName)>(@"
            SELECT prm.object_id AS ObjectId, prm.name AS ParamName
            FROM sys.parameters prm
            INNER JOIN sys.procedures p ON p.object_id = prm.object_id
            WHERE p.is_ms_shipped = 0
              AND p.name LIKE 'dash[_]sp%' ESCAPE '\'
              AND prm.parameter_id > 0
            ORDER BY prm.parameter_id
        ")).ToList();

        var paramByObj = spParams.GroupBy(x => x.ObjectId).ToDictionary(g => g.Key, g => g.Select(x => x.ParamName).ToList());

        var views = (await conn.QueryAsync<(string SchemaName, string ObjectName)>(@"
            SELECT
                SCHEMA_NAME(v.schema_id) AS SchemaName,
                v.name AS ObjectName
            FROM sys.views v
            WHERE v.is_ms_shipped = 0
              AND v.name LIKE 'dash[_]view%' ESCAPE '\'
            ORDER BY v.name
        ")).ToList();

        var result = new List<DashboardDbObjectDto>();
        foreach (var sp in sps)
        {
            paramByObj.TryGetValue(sp.ObjectId, out var prms);
            prms ??= new List<string>();
            result.Add(new DashboardDbObjectDto
            {
                ObjectName = sp.ObjectName,
                SchemaName = sp.SchemaName,
                ObjectType = "StoredProcedure",
                SourceKey = $"DB_SP:{sp.ObjectName}",
                DisplayLabel = prms.Count > 0
                    ? $"SP: {sp.SchemaName}.{sp.ObjectName} ({string.Join(", ", prms)})"
                    : $"SP: {sp.SchemaName}.{sp.ObjectName}",
                Parameters = prms
            });
        }
        foreach (var v in views)
        {
            result.Add(new DashboardDbObjectDto
            {
                ObjectName = v.ObjectName,
                SchemaName = v.SchemaName,
                ObjectType = "View",
                SourceKey = $"DB_VIEW:{v.ObjectName}",
                DisplayLabel = $"View: {v.SchemaName}.{v.ObjectName}",
                Parameters = new List<string>()
            });
        }
        return result;
    }

    public async Task<DashboardDbSourcePreviewDto> PreviewDashboardDbObjectAsync(
        string sourceKey,
        int? companyId = null,
        int? branchId = null,
        int? businessUnitId = null,
        CancellationToken ct = default)
    {
        var dbObjects = await GetDashboardDbObjectsAsync(ct);
        var tempBlock = new DashboardBlockResolvedDto
        {
            WidgetKind = "chart",
            ChartType = "bar",
            DataSourceKey = (sourceKey ?? string.Empty).Trim(),
            SubtitleEn = string.Empty
        };
        var palette = new[] { "#9E007E", "#00A76F", "#2563EB", "#F59E0B", "#7C3AED", "#0891B2", "#E11D48" };
        await PopulateDbObjectWidgetAsync(tempBlock, dbObjects, companyId, branchId, businessUnitId, palette, ct);

        return new DashboardDbSourcePreviewDto
        {
            SourceKey = tempBlock.DataSourceKey,
            KpiFormattedValue = tempBlock.KpiFormattedValue,
            KpiNumericValue = tempBlock.KpiNumericValue,
            KpiTrendText = tempBlock.KpiTrendText,
            Series = tempBlock.Series,
            RowCount = tempBlock.Series.Count
        };
    }

    private async Task PopulateDbObjectWidgetAsync(
        DashboardBlockResolvedDto block,
        List<DashboardDbObjectDto> dbObjects,
        int? companyId,
        int? branchId,
        int? businessUnitId,
        string[] palette,
        CancellationToken ct)
    {
        var rawKey = (block.DataSourceKey ?? string.Empty).Trim();
        bool isSp = rawKey.StartsWith("DB_SP:", StringComparison.OrdinalIgnoreCase);
        bool isView = rawKey.StartsWith("DB_VIEW:", StringComparison.OrdinalIgnoreCase);
        if (!isSp && !isView)
        {
            block.KpiFormattedValue = "0";
            block.KpiTrendText = "Invalid database source";
            return;
        }

        var objName = isSp ? rawKey["DB_SP:".Length..].Trim() : rawKey["DB_VIEW:".Length..].Trim();
        var matched = dbObjects.FirstOrDefault(o =>
            string.Equals(o.ObjectName, objName, StringComparison.OrdinalIgnoreCase) &&
            o.ObjectType == (isSp ? "StoredProcedure" : "View"));

        if (matched is null)
        {
            block.KpiFormattedValue = "—";
            block.KpiTrendText = $"DB object '{objName}' not found (must start with dash_sp or dash_view).";
            block.Series = new List<ChartSeriesPointDto>();
            return;
        }

        static string QuoteIdent(string s) => $"[{s.Replace("]", "]]")}]";

        try
        {
            var conn = _db.Database.GetDbConnection();
            bool shouldClose = conn.State != ConnectionState.Open;
            if (shouldClose) await conn.OpenAsync(ct);

            try
            {
                using var cmd = conn.CreateCommand();
                if (isSp)
                {
                    cmd.CommandType = CommandType.StoredProcedure;
                    cmd.CommandText = $"{QuoteIdent(matched.SchemaName)}.{QuoteIdent(matched.ObjectName)}";
                    foreach (var pName in matched.Parameters)
                    {
                        var p = cmd.CreateParameter();
                        p.ParameterName = pName;
                        if (string.Equals(pName, "@CompanyId", StringComparison.OrdinalIgnoreCase))
                            p.Value = companyId.HasValue && companyId.Value > 0 ? companyId.Value : DBNull.Value;
                        else if (string.Equals(pName, "@BranchId", StringComparison.OrdinalIgnoreCase))
                            p.Value = branchId.HasValue && branchId.Value > 0 ? branchId.Value : DBNull.Value;
                        else if (string.Equals(pName, "@BusinessUnitId", StringComparison.OrdinalIgnoreCase))
                            p.Value = businessUnitId.HasValue && businessUnitId.Value > 0 ? businessUnitId.Value : DBNull.Value;
                        else
                            p.Value = DBNull.Value;
                        cmd.Parameters.Add(p);
                    }
                }
                else
                {
                    cmd.CommandType = CommandType.Text;
                    cmd.CommandText = $"SELECT TOP 200 * FROM {QuoteIdent(matched.SchemaName)}.{QuoteIdent(matched.ObjectName)}";
                }

                var rows = new List<Dictionary<string, object?>>();
                var colNames = new List<string>();
                using (var reader = await cmd.ExecuteReaderAsync(ct))
                {
                    for (int i = 0; i < reader.FieldCount; i++)
                        colNames.Add(reader.GetName(i));

                    while (await reader.ReadAsync(ct))
                    {
                        var dict = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
                        for (int i = 0; i < reader.FieldCount; i++)
                        {
                            dict[colNames[i]] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                        }
                        rows.Add(dict);
                    }
                }

                if (rows.Count == 0)
                {
                    block.KpiNumericValue = 0m;
                    block.KpiFormattedValue = "0";
                    block.KpiTrendText = $"{matched.SchemaName}.{matched.ObjectName} • No matching rows";
                    block.Series = new List<ChartSeriesPointDto>();
                    return;
                }

                static bool TryToDecimal(object? val, out decimal num)
                {
                    num = 0m;
                    if (val is null) return false;
                    switch (val)
                    {
                        case decimal d: num = d; return true;
                        case int i: num = i; return true;
                        case long l: num = l; return true;
                        case short s: num = s; return true;
                        case byte b: num = b; return true;
                        case double db: num = (decimal)db; return true;
                        case float fl: num = (decimal)fl; return true;
                        default:
                            return decimal.TryParse(Convert.ToString(val, CultureInfo.InvariantCulture), NumberStyles.Any, CultureInfo.InvariantCulture, out num);
                    }
                }

                var firstRow = rows[0];
                var preferredValCol = new[] { "Value", "KpiValue", "MetricValue", "Amount", "Total", "Count" }
                    .FirstOrDefault(c => colNames.Contains(c, StringComparer.OrdinalIgnoreCase));
                preferredValCol ??= colNames.FirstOrDefault(c => TryToDecimal(firstRow[c], out _));

                var preferredLabelCol = new[] { "Label", "Category", "Name", "Title", "GroupName" }
                    .FirstOrDefault(c => colNames.Contains(c, StringComparer.OrdinalIgnoreCase));
                preferredLabelCol ??= colNames.FirstOrDefault(c => !string.Equals(c, preferredValCol, StringComparison.OrdinalIgnoreCase) && !TryToDecimal(firstRow[c], out _));

                var preferredTrendCol = new[] { "TrendText", "Trend", "Subtitle", "Description", "Note" }
                    .FirstOrDefault(c => colNames.Contains(c, StringComparer.OrdinalIgnoreCase));

                // Map rows -> Series
                var series = new List<ChartSeriesPointDto>();
                if (rows.Count == 1 && colNames.Count > 1 && preferredLabelCol is null)
                {
                    // Single-row multi-metric result: turn each numeric column into a series point
                    int idx = 0;
                    foreach (var c in colNames)
                    {
                        if (TryToDecimal(firstRow[c], out var numVal))
                        {
                            series.Add(new ChartSeriesPointDto
                            {
                                Label = c,
                                Value = numVal,
                                Color = palette[idx % palette.Length]
                            });
                            idx++;
                        }
                    }
                }
                else
                {
                    for (int i = 0; i < rows.Count; i++)
                    {
                        var r = rows[i];
                        var lbl = preferredLabelCol is not null
                            ? (Convert.ToString(r[preferredLabelCol], CultureInfo.InvariantCulture) ?? $"Row {i + 1}")
                            : $"Row {i + 1}";
                        decimal val = preferredValCol is not null && TryToDecimal(r[preferredValCol], out var parsed)
                            ? parsed
                            : 1m;
                        var clr = r.TryGetValue("Color", out var cObj) && cObj is string cs && !string.IsNullOrWhiteSpace(cs)
                            ? cs
                            : palette[i % palette.Length];
                        series.Add(new ChartSeriesPointDto { Label = lbl, Value = val, Color = clr });
                    }
                }
                block.Series = series;

                // Map KPI headline value & trend
                decimal headlineNum = 0m;
                if (rows.Count == 1 && preferredValCol is not null && TryToDecimal(firstRow[preferredValCol], out var singleVal))
                {
                    headlineNum = singleVal;
                }
                else if (preferredValCol is not null)
                {
                    headlineNum = series.Sum(s => s.Value);
                }
                else
                {
                    headlineNum = rows.Count;
                }

                block.KpiNumericValue = headlineNum;
                block.KpiFormattedValue = headlineNum % 1m == 0m
                    ? ((long)headlineNum).ToString("N0", CultureInfo.InvariantCulture)
                    : headlineNum.ToString("N3", CultureInfo.InvariantCulture);

                if (rows.Count == 1 && preferredTrendCol is not null && firstRow[preferredTrendCol] is not null)
                {
                    block.KpiTrendText = Convert.ToString(firstRow[preferredTrendCol], CultureInfo.InvariantCulture) ?? string.Empty;
                }
                else if (!string.IsNullOrWhiteSpace(block.SubtitleEn))
                {
                    block.KpiTrendText = $"{block.SubtitleEn} • {matched.ObjectName}";
                }
                else
                {
                    block.KpiTrendText = $"Live DB {(isSp ? "SP" : "View")}: {matched.ObjectName} ({rows.Count} row{(rows.Count == 1 ? "" : "s")})";
                }
            }
            finally
            {
                if (shouldClose) await conn.CloseAsync();
            }
        }
        catch (Exception ex)
        {
            block.KpiFormattedValue = "Err";
            block.KpiTrendText = ex.Message;
            block.Series = new List<ChartSeriesPointDto>();
        }
    }

    // ========================================================================
    // 7. EMPLOYEE MASTER CONFIGURATIONS (Nationality, Job Title, Grade, Allowances)
    // ========================================================================

    private async Task SeedEmployeeMasterConfigurationsAsync(CancellationToken ct)
    {
        if (!await _db.MasterNationalities.AnyAsync(ct))
        {
            _db.MasterNationalities.AddRange(
                new MasterNationality { NationalityCode = "BH", NationalityName = "Bahraini", NationalityNameAr = "بحريني", CountryName = "Kingdom of Bahrain", IsGccNational = true, DefaultJurisdiction = "Bahrain", SortOrder = 10 },
                new MasterNationality { NationalityCode = "KW", NationalityName = "Kuwaiti", NationalityNameAr = "كويتي", CountryName = "State of Kuwait", IsGccNational = true, DefaultJurisdiction = "Kuwait", SortOrder = 20 },
                new MasterNationality { NationalityCode = "SA", NationalityName = "Saudi", NationalityNameAr = "سعودي", CountryName = "Saudi Arabia", IsGccNational = true, DefaultJurisdiction = "Bahrain", SortOrder = 30 },
                new MasterNationality { NationalityCode = "AE", NationalityName = "Emirati", NationalityNameAr = "إماراتي", CountryName = "United Arab Emirates", IsGccNational = true, DefaultJurisdiction = "Bahrain", SortOrder = 40 },
                new MasterNationality { NationalityCode = "OM", NationalityName = "Omani", NationalityNameAr = "عماني", CountryName = "Sultanate of Oman", IsGccNational = true, DefaultJurisdiction = "Bahrain", SortOrder = 50 },
                new MasterNationality { NationalityCode = "QA", NationalityName = "Qatari", NationalityNameAr = "قطري", CountryName = "State of Qatar", IsGccNational = true, DefaultJurisdiction = "Bahrain", SortOrder = 60 },
                new MasterNationality { NationalityCode = "IN", NationalityName = "Indian", NationalityNameAr = "هندي", CountryName = "India", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 70 },
                new MasterNationality { NationalityCode = "PH", NationalityName = "Filipino", NationalityNameAr = "فلبيني", CountryName = "Philippines", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 80 },
                new MasterNationality { NationalityCode = "EG", NationalityName = "Egyptian", NationalityNameAr = "مصري", CountryName = "Egypt", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 90 },
                new MasterNationality { NationalityCode = "PK", NationalityName = "Pakistani", NationalityNameAr = "باكستاني", CountryName = "Pakistan", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 100 },
                new MasterNationality { NationalityCode = "JO", NationalityName = "Jordanian", NationalityNameAr = "أردني", CountryName = "Jordan", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 110 },
                new MasterNationality { NationalityCode = "GB", NationalityName = "British", NationalityNameAr = "بريطاني", CountryName = "United Kingdom", IsGccNational = false, DefaultJurisdiction = "Bahrain", SortOrder = 120 }
            );
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.MasterGrades.AnyAsync(ct))
        {
            _db.MasterGrades.AddRange(
                new MasterGrade { GradeCode = "EXEC", GradeName = "Executive Leadership", GradeNameAr = "الإدارة التنفيذية", MinBasicBhd = 3000m, MaxBasicBhd = 6000m, SortOrder = 10 },
                new MasterGrade { GradeCode = "G1", GradeName = "Grade 1 — Director / Head", GradeNameAr = "الدرجة الأولى — مدير إدارة", MinBasicBhd = 1800m, MaxBasicBhd = 3500m, SortOrder = 20 },
                new MasterGrade { GradeCode = "G2", GradeName = "Grade 2 — Manager / Lead", GradeNameAr = "الدرجة الثانية — مدير / قائد فريق", MinBasicBhd = 1200m, MaxBasicBhd = 2200m, SortOrder = 30 },
                new MasterGrade { GradeCode = "G3", GradeName = "Grade 3 — Senior Specialist", GradeNameAr = "الدرجة الثالثة — أخصائي أول", MinBasicBhd = 850m, MaxBasicBhd = 1500m, SortOrder = 40 },
                new MasterGrade { GradeCode = "G4", GradeName = "Grade 4 — Specialist / Analyst", GradeNameAr = "الدرجة الرابعة — أخصائي / محلل", MinBasicBhd = 550m, MaxBasicBhd = 1050m, SortOrder = 50 },
                new MasterGrade { GradeCode = "G5", GradeName = "Grade 5 — Associate / Junior", GradeNameAr = "الدرجة الخامسة — مساعد", MinBasicBhd = 350m, MaxBasicBhd = 650m, SortOrder = 60 }
            );
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.MasterJobTitles.AnyAsync(ct))
        {
            _db.MasterJobTitles.AddRange(
                new MasterJobTitle { JobCode = "SYS-ADMIN", JobTitleEn = "System SuperAdmin", JobTitleAr = "مدير النظام الأعلى", FunctionClass = "BackOffice", DefaultGradeCode = "G1", SortOrder = 10 },
                new MasterJobTitle { JobCode = "HR-MGR", JobTitleEn = "HR Manager", JobTitleAr = "مدير الموارد البشرية", FunctionClass = "BackOffice", DefaultGradeCode = "G1", SortOrder = 20 },
                new MasterJobTitle { JobCode = "PAY-SPEC", JobTitleEn = "Payroll Specialist", JobTitleAr = "أخصائي الرواتب والأجور", FunctionClass = "BackOffice", DefaultGradeCode = "G2", SortOrder = 30 },
                new MasterJobTitle { JobCode = "ADV-CONS", JobTitleEn = "Senior HR Consultant", JobTitleAr = "مستشار موارد بشرية أول", FunctionClass = "FrontLine", DefaultGradeCode = "G3", SortOrder = 40 },
                new MasterJobTitle { JobCode = "ERP-ENG", JobTitleEn = "ERP Solutions Architect", JobTitleAr = "مهندس حلول تخطيط الموارد", FunctionClass = "FrontLine", DefaultGradeCode = "G2", SortOrder = 50 },
                new MasterJobTitle { JobCode = "FIN-ANALYST", JobTitleEn = "Finance & WPS Analyst", JobTitleAr = "محلل المالية ونظام حماية الأجور", FunctionClass = "BackOffice", DefaultGradeCode = "G4", SortOrder = 60 },
                new MasterJobTitle { JobCode = "OPS-SUP", JobTitleEn = "Field Operations Supervisor", JobTitleAr = "مشرف العمليات الميدانية", FunctionClass = "Manufacturing", DefaultGradeCode = "G4", SortOrder = 70 }
            );
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.MasterAllowances.AnyAsync(ct))
        {
            _db.MasterAllowances.AddRange(
                new MasterAllowance
                {
                    AllowanceCode = "HOUSING",
                    AllowanceName = "Housing Allowance",
                    AllowanceNameAr = "بدل السكن",
                    Category = "Housing",
                    DefaultAmountBhd = 250.000m,
                    ApplicableDuringLeave = true,
                    LeavePolicyNote = "Applicable & paid during statutory paid leave periods",
                    SortOrder = 10
                },
                new MasterAllowance
                {
                    AllowanceCode = "TRANSPORT",
                    AllowanceName = "Transport / Commute Allowance",
                    AllowanceNameAr = "بدل المواصلات",
                    Category = "Transport",
                    DefaultAmountBhd = 90.000m,
                    ApplicableDuringLeave = false,
                    LeavePolicyNote = "Suspended during extended leave / non-commuting leave periods",
                    SortOrder = 20
                },
                new MasterAllowance
                {
                    AllowanceCode = "MOBILE",
                    AllowanceName = "Mobile & Telecom Allowance",
                    AllowanceNameAr = "بدل الاتصالات والهاتف",
                    Category = "Other",
                    DefaultAmountBhd = 25.000m,
                    ApplicableDuringLeave = true,
                    LeavePolicyNote = "Applicable during annual leave periods",
                    SortOrder = 30
                },
                new MasterAllowance
                {
                    AllowanceCode = "FOOD",
                    AllowanceName = "Meal & Subsistence Allowance",
                    AllowanceNameAr = "بدل الطعام والإعاشة",
                    Category = "Other",
                    DefaultAmountBhd = 45.000m,
                    ApplicableDuringLeave = false,
                    LeavePolicyNote = "Not applicable during leave periods (active duty days only)",
                    SortOrder = 40
                },
                new MasterAllowance
                {
                    AllowanceCode = "SPECIAL",
                    AllowanceName = "Special Responsibility Allowance",
                    AllowanceNameAr = "علاوة المسؤولية الخاصة",
                    Category = "Other",
                    DefaultAmountBhd = 100.000m,
                    ApplicableDuringLeave = true,
                    LeavePolicyNote = "Continues during paid annual leave",
                    SortOrder = 50
                }
            );
            await _db.SaveChangesAsync(ct);
        }

        if (!await _db.MasterGradeAllowances.AnyAsync(ct))
        {
            var alws = await _db.MasterAllowances.AsNoTracking().ToListAsync(ct);
            var housing = alws.FirstOrDefault(a => a.AllowanceCode == "HOUSING");
            var transport = alws.FirstOrDefault(a => a.AllowanceCode == "TRANSPORT");
            var gradeRates = new (string Grade, decimal HousingBhd, decimal TransportBhd)[]
            {
                ("EXEC", 600.000m, 200.000m),
                ("G1",   450.000m, 150.000m),
                ("G2",   350.000m, 120.000m),
                ("G3",   280.000m, 100.000m),
                ("G4",   200.000m,  80.000m),
                ("G5",   150.000m,  60.000m),
            };
            foreach (var gr in gradeRates)
            {
                if (housing is not null)
                    _db.MasterGradeAllowances.Add(new MasterGradeAllowance { GradeCode = gr.Grade, MasterAllowanceId = housing.Id, AmountBhd = gr.HousingBhd, IsActive = true });
                if (transport is not null)
                    _db.MasterGradeAllowances.Add(new MasterGradeAllowance { GradeCode = gr.Grade, MasterAllowanceId = transport.Id, AmountBhd = gr.TransportBhd, IsActive = true });
            }
            await _db.SaveChangesAsync(ct);
        }
    }

    private async Task BackfillEmployeeAllowanceItemsAsync(CancellationToken ct)
    {
        if (await _db.EmployeeAllowanceItems.AnyAsync(ct)) return;
        var masterAlws = await _db.MasterAllowances.AsNoTracking().ToListAsync(ct);
        var housingM = masterAlws.FirstOrDefault(a => a.Category == "Housing");
        var transportM = masterAlws.FirstOrDefault(a => a.Category == "Transport");
        var otherM = masterAlws.FirstOrDefault(a => a.Category == "Other");

        var employees = await _db.Employees.AsNoTracking().ToListAsync(ct);
        foreach (var e in employees)
        {
            if (e.HousingAllowanceBhd > 0 && housingM is not null)
            {
                _db.EmployeeAllowanceItems.Add(new EmployeeAllowanceItem
                {
                    EmployeeId = e.Id,
                    MasterAllowanceId = housingM.Id,
                    AllowanceCode = housingM.AllowanceCode,
                    AllowanceName = housingM.AllowanceName,
                    Category = housingM.Category,
                    AmountBhd = e.HousingAllowanceBhd,
                    ApplicableDuringLeave = housingM.ApplicableDuringLeave
                });
            }
            if (e.TransportAllowanceBhd > 0 && transportM is not null)
            {
                _db.EmployeeAllowanceItems.Add(new EmployeeAllowanceItem
                {
                    EmployeeId = e.Id,
                    MasterAllowanceId = transportM.Id,
                    AllowanceCode = transportM.AllowanceCode,
                    AllowanceName = transportM.AllowanceName,
                    Category = transportM.Category,
                    AmountBhd = e.TransportAllowanceBhd,
                    ApplicableDuringLeave = transportM.ApplicableDuringLeave
                });
            }
            if (e.OtherAllowanceBhd > 0 && otherM is not null)
            {
                _db.EmployeeAllowanceItems.Add(new EmployeeAllowanceItem
                {
                    EmployeeId = e.Id,
                    MasterAllowanceId = otherM.Id,
                    AllowanceCode = otherM.AllowanceCode,
                    AllowanceName = otherM.AllowanceName,
                    Category = otherM.Category,
                    AmountBhd = e.OtherAllowanceBhd,
                    ApplicableDuringLeave = otherM.ApplicableDuringLeave
                });
            }
        }
        await _db.SaveChangesAsync(ct);
    }

    public async Task<EmployeeMasterConfigurationsBundleDto> GetEmployeeMasterConfigurationsAsync(CancellationToken ct = default)
    {
        await SeedEmployeeMasterConfigurationsAsync(ct);
        var nats = await _db.MasterNationalities.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.NationalityName).ToListAsync(ct);
        var jobs = await _db.MasterJobTitles.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.JobTitleEn).ToListAsync(ct);
        var grades = await _db.MasterGrades.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.GradeCode).ToListAsync(ct);
        var alws = await _db.MasterAllowances.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.AllowanceName).ToListAsync(ct);
        var alwMap = alws.ToDictionary(a => a.Id);
        var gradeAlws = await _db.MasterGradeAllowances.AsNoTracking().OrderBy(x => x.GradeCode).ThenBy(x => x.MasterAllowanceId).ToListAsync(ct);

        return new EmployeeMasterConfigurationsBundleDto
        {
            Nationalities = nats.Select(MapNationality).ToList(),
            JobTitles = jobs.Select(MapJobTitle).ToList(),
            Grades = grades.Select(MapGrade).ToList(),
            Allowances = alws.Select(MapAllowance).ToList(),
            GradeAllowances = gradeAlws.Select(ga => MapGradeAllowance(ga, alwMap.GetValueOrDefault(ga.MasterAllowanceId))).ToList()
        };
    }

    private static MasterGradeAllowanceDto MapGradeAllowance(MasterGradeAllowance x, MasterAllowance? alw) => new()
    {
        Id = x.Id,
        GradeCode = x.GradeCode,
        MasterAllowanceId = x.MasterAllowanceId,
        AllowanceCode = alw?.AllowanceCode ?? string.Empty,
        AllowanceName = alw?.AllowanceName ?? $"Allowance #{x.MasterAllowanceId}",
        Category = alw?.Category ?? "Other",
        AmountBhd = x.AmountBhd,
        IsActive = x.IsActive
    };

    private static MasterNationalityDto MapNationality(MasterNationality x) => new()
    {
        Id = x.Id, NationalityCode = x.NationalityCode, NationalityName = x.NationalityName,
        NationalityNameAr = x.NationalityNameAr, CountryName = x.CountryName,
        IsGccNational = x.IsGccNational, DefaultJurisdiction = x.DefaultJurisdiction,
        SortOrder = x.SortOrder, IsActive = x.IsActive
    };

    private static MasterJobTitleDto MapJobTitle(MasterJobTitle x) => new()
    {
        Id = x.Id, JobCode = x.JobCode, JobTitleEn = x.JobTitleEn, JobTitleAr = x.JobTitleAr,
        FunctionClass = x.FunctionClass, DefaultGradeCode = x.DefaultGradeCode,
        SortOrder = x.SortOrder, IsActive = x.IsActive
    };

    private static MasterGradeDto MapGrade(MasterGrade x) => new()
    {
        Id = x.Id, GradeCode = x.GradeCode, GradeName = x.GradeName, GradeNameAr = x.GradeNameAr,
        MinBasicBhd = x.MinBasicBhd, MaxBasicBhd = x.MaxBasicBhd, SortOrder = x.SortOrder, IsActive = x.IsActive
    };

    private static MasterAllowanceDto MapAllowance(MasterAllowance x) => new()
    {
        Id = x.Id, AllowanceCode = x.AllowanceCode, AllowanceName = x.AllowanceName,
        AllowanceNameAr = x.AllowanceNameAr, Category = x.Category, DefaultAmountBhd = x.DefaultAmountBhd,
        ApplicableDuringLeave = x.ApplicableDuringLeave, LeavePolicyNote = x.LeavePolicyNote,
        SortOrder = x.SortOrder, IsActive = x.IsActive
    };

    public async Task<List<MasterNationalityDto>> SaveMasterNationalityAsync(
        SaveMasterNationalityRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.NationalityCode ?? string.Empty).Trim().ToUpperInvariant();
        var name = (req.NationalityName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
            throw new InvalidOperationException("Nationality Code and Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.MasterNationalities.AnyAsync(x => x.Id != editId && x.NationalityCode == code, ct))
            throw new InvalidOperationException($"Nationality Code '{code}' already exists.");

        if (editId > 0)
        {
            var e = await _db.MasterNationalities.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Nationality was not found.");
            e.NationalityCode = code;
            e.NationalityName = name;
            e.NationalityNameAr = string.IsNullOrWhiteSpace(req.NationalityNameAr) ? name : req.NationalityNameAr.Trim();
            e.CountryName = (req.CountryName ?? string.Empty).Trim();
            e.IsGccNational = req.IsGccNational;
            e.DefaultJurisdiction = string.IsNullOrWhiteSpace(req.DefaultJurisdiction) ? "Bahrain" : req.DefaultJurisdiction.Trim();
            e.SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.MasterNationalities.Add(new MasterNationality
            {
                NationalityCode = code,
                NationalityName = name,
                NationalityNameAr = string.IsNullOrWhiteSpace(req.NationalityNameAr) ? name : req.NationalityNameAr.Trim(),
                CountryName = (req.CountryName ?? string.Empty).Trim(),
                IsGccNational = req.IsGccNational,
                DefaultJurisdiction = string.IsNullOrWhiteSpace(req.DefaultJurisdiction) ? "Bahrain" : req.DefaultJurisdiction.Trim(),
                SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder,
                IsActive = req.IsActive
            });
        }
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterNationalities.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.NationalityName).ToListAsync(ct)).Select(MapNationality).ToList();
    }

    public async Task<List<MasterNationalityDto>> DeleteMasterNationalityAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var item = await _db.MasterNationalities.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Nationality was not found.");
        int usedCount = await _db.Employees.CountAsync(e => e.Nationality == item.NationalityName, ct);
        if (usedCount > 0)
            throw new InvalidOperationException($"Cannot delete Nationality '{item.NationalityName}' because {usedCount} employee(s) use it. Deactivate it instead.");
        _db.MasterNationalities.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterNationalities.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.NationalityName).ToListAsync(ct)).Select(MapNationality).ToList();
    }

    public async Task<List<MasterJobTitleDto>> SaveMasterJobTitleAsync(
        SaveMasterJobTitleRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.JobCode ?? string.Empty).Trim().ToUpperInvariant();
        var titleEn = (req.JobTitleEn ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(titleEn))
            throw new InvalidOperationException("Job Code and Job Title are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.MasterJobTitles.AnyAsync(x => x.Id != editId && x.JobCode == code, ct))
            throw new InvalidOperationException($"Job Code '{code}' already exists.");

        if (editId > 0)
        {
            var e = await _db.MasterJobTitles.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Job Title was not found.");
            e.JobCode = code;
            e.JobTitleEn = titleEn;
            e.JobTitleAr = string.IsNullOrWhiteSpace(req.JobTitleAr) ? titleEn : req.JobTitleAr.Trim();
            e.FunctionClass = string.IsNullOrWhiteSpace(req.FunctionClass) ? "FrontLine" : req.FunctionClass.Trim();
            e.DefaultGradeCode = string.IsNullOrWhiteSpace(req.DefaultGradeCode) ? "G4" : req.DefaultGradeCode.Trim().ToUpperInvariant();
            e.SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.MasterJobTitles.Add(new MasterJobTitle
            {
                JobCode = code,
                JobTitleEn = titleEn,
                JobTitleAr = string.IsNullOrWhiteSpace(req.JobTitleAr) ? titleEn : req.JobTitleAr.Trim(),
                FunctionClass = string.IsNullOrWhiteSpace(req.FunctionClass) ? "FrontLine" : req.FunctionClass.Trim(),
                DefaultGradeCode = string.IsNullOrWhiteSpace(req.DefaultGradeCode) ? "G4" : req.DefaultGradeCode.Trim().ToUpperInvariant(),
                SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder,
                IsActive = req.IsActive
            });
        }
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterJobTitles.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.JobTitleEn).ToListAsync(ct)).Select(MapJobTitle).ToList();
    }

    public async Task<List<MasterJobTitleDto>> DeleteMasterJobTitleAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var item = await _db.MasterJobTitles.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Job Title was not found.");
        int usedCount = await _db.Employees.CountAsync(e => e.JobTitle == item.JobTitleEn, ct);
        if (usedCount > 0)
            throw new InvalidOperationException($"Cannot delete Job Title '{item.JobTitleEn}' because {usedCount} employee(s) hold it. Deactivate it instead.");
        _db.MasterJobTitles.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterJobTitles.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.JobTitleEn).ToListAsync(ct)).Select(MapJobTitle).ToList();
    }

    public async Task<List<MasterGradeDto>> SaveMasterGradeAsync(
        SaveMasterGradeRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.GradeCode ?? string.Empty).Trim().ToUpperInvariant();
        var name = (req.GradeName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
            throw new InvalidOperationException("Grade Code and Grade Name are required.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.MasterGrades.AnyAsync(x => x.Id != editId && x.GradeCode == code, ct))
            throw new InvalidOperationException($"Grade Code '{code}' already exists.");

        if (editId > 0)
        {
            var e = await _db.MasterGrades.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Grade was not found.");
            e.GradeCode = code;
            e.GradeName = name;
            e.GradeNameAr = string.IsNullOrWhiteSpace(req.GradeNameAr) ? name : req.GradeNameAr.Trim();
            e.MinBasicBhd = Math.Max(0m, req.MinBasicBhd);
            e.MaxBasicBhd = Math.Max(0m, req.MaxBasicBhd);
            e.SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.MasterGrades.Add(new MasterGrade
            {
                GradeCode = code,
                GradeName = name,
                GradeNameAr = string.IsNullOrWhiteSpace(req.GradeNameAr) ? name : req.GradeNameAr.Trim(),
                MinBasicBhd = Math.Max(0m, req.MinBasicBhd),
                MaxBasicBhd = Math.Max(0m, req.MaxBasicBhd),
                SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder,
                IsActive = req.IsActive
            });
        }
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterGrades.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.GradeCode).ToListAsync(ct)).Select(MapGrade).ToList();
    }

    public async Task<List<MasterGradeDto>> DeleteMasterGradeAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var item = await _db.MasterGrades.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Grade was not found.");
        int usedCount = await _db.Employees.CountAsync(e => e.Grade == item.GradeCode, ct);
        if (usedCount > 0)
            throw new InvalidOperationException($"Cannot delete Grade '{item.GradeCode}' because {usedCount} employee(s) use it. Deactivate it instead.");
        _db.MasterGrades.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterGrades.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.GradeCode).ToListAsync(ct)).Select(MapGrade).ToList();
    }

    public async Task<List<MasterAllowanceDto>> SaveMasterAllowanceAsync(
        SaveMasterAllowanceRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var code = (req.AllowanceCode ?? string.Empty).Trim().ToUpperInvariant();
        var name = (req.AllowanceName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(name))
            throw new InvalidOperationException("Allowance Code and Name are required.");

        var cat = string.IsNullOrWhiteSpace(req.Category) ? "Other" : req.Category.Trim();
        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.MasterAllowances.AnyAsync(x => x.Id != editId && x.AllowanceCode == code, ct))
            throw new InvalidOperationException($"Allowance Code '{code}' already exists.");

        if (editId > 0)
        {
            var e = await _db.MasterAllowances.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Allowance Policy was not found.");
            e.AllowanceCode = code;
            e.AllowanceName = name;
            e.AllowanceNameAr = string.IsNullOrWhiteSpace(req.AllowanceNameAr) ? name : req.AllowanceNameAr.Trim();
            e.Category = cat;
            e.DefaultAmountBhd = Math.Max(0m, req.DefaultAmountBhd);
            e.ApplicableDuringLeave = req.ApplicableDuringLeave;
            e.LeavePolicyNote = (req.LeavePolicyNote ?? string.Empty).Trim();
            e.SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder;
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.MasterAllowances.Add(new MasterAllowance
            {
                AllowanceCode = code,
                AllowanceName = name,
                AllowanceNameAr = string.IsNullOrWhiteSpace(req.AllowanceNameAr) ? name : req.AllowanceNameAr.Trim(),
                Category = cat,
                DefaultAmountBhd = Math.Max(0m, req.DefaultAmountBhd),
                ApplicableDuringLeave = req.ApplicableDuringLeave,
                LeavePolicyNote = (req.LeavePolicyNote ?? string.Empty).Trim(),
                SortOrder = req.SortOrder <= 0 ? 10 : req.SortOrder,
                IsActive = req.IsActive
            });
        }
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterAllowances.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.AllowanceName).ToListAsync(ct)).Select(MapAllowance).ToList();
    }

    public async Task<List<MasterAllowanceDto>> DeleteMasterAllowanceAsync(int id, string updatedBy, CancellationToken ct = default)
    {
        var item = await _db.MasterAllowances.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Allowance Policy was not found.");
        int usedCount = await _db.EmployeeAllowanceItems.CountAsync(x => x.MasterAllowanceId == id, ct);
        if (usedCount > 0)
            throw new InvalidOperationException($"Cannot delete Allowance '{item.AllowanceName}' because {usedCount} employee allowance record(s) reference it. Deactivate it instead.");
        _db.MasterAllowances.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        return (await _db.MasterAllowances.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.AllowanceName).ToListAsync(ct)).Select(MapAllowance).ToList();
    }

    public async Task<List<MasterGradeAllowanceDto>> SaveMasterGradeAllowanceAsync(
        SaveMasterGradeAllowanceRequestDto req,
        string updatedBy,
        CancellationToken ct = default)
    {
        var gradeCode = (req.GradeCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(gradeCode) || req.MasterAllowanceId <= 0)
            throw new InvalidOperationException("Grade Code and Allowance are required.");

        var masterAlw = await _db.MasterAllowances.AsNoTracking().FirstOrDefaultAsync(x => x.Id == req.MasterAllowanceId, ct)
            ?? throw new InvalidOperationException("Selected Master Allowance was not found.");

        var editId = req.Id.GetValueOrDefault(0);
        if (await _db.MasterGradeAllowances.AnyAsync(x => x.Id != editId && x.GradeCode == gradeCode && x.MasterAllowanceId == req.MasterAllowanceId, ct))
            throw new InvalidOperationException($"A Grade Allowance rule already exists for Grade '{gradeCode}' and Allowance '{masterAlw.AllowanceName}'.");

        if (editId > 0)
        {
            var e = await _db.MasterGradeAllowances.FirstOrDefaultAsync(x => x.Id == editId, ct)
                ?? throw new InvalidOperationException("Grade Allowance mapping was not found.");
            e.GradeCode = gradeCode;
            e.MasterAllowanceId = req.MasterAllowanceId;
            e.AmountBhd = Math.Max(0m, req.AmountBhd);
            e.IsActive = req.IsActive;
        }
        else
        {
            _db.MasterGradeAllowances.Add(new MasterGradeAllowance
            {
                GradeCode = gradeCode,
                MasterAllowanceId = req.MasterAllowanceId,
                AmountBhd = Math.Max(0m, req.AmountBhd),
                IsActive = req.IsActive
            });
        }

        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        var bundle = await GetEmployeeMasterConfigurationsAsync(ct);
        return bundle.GradeAllowances;
    }

    public async Task<List<MasterGradeAllowanceDto>> DeleteMasterGradeAllowanceAsync(
        int id,
        string updatedBy,
        CancellationToken ct = default)
    {
        var item = await _db.MasterGradeAllowances.FirstOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new InvalidOperationException("Grade Allowance mapping was not found.");
        _db.MasterGradeAllowances.Remove(item);
        await _db.SaveChangesWithAuditAsync(updatedBy, ct);
        var bundle = await GetEmployeeMasterConfigurationsAsync(ct);
        return bundle.GradeAllowances;
    }
}
