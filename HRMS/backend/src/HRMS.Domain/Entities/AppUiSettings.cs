namespace HRMS.Domain.Entities;

/// <summary>
/// Global Corporate Identity & UI Settings configured by SuperAdmin.
/// Every user who logs in inherits these settings from SQL Server until SuperAdmin changes them.
/// </summary>
public class AppUiSettings
{
    public int Id { get; set; }
    public string ScopeKey { get; set; } = "GLOBAL_CORPORATE";

    // Main Control Theme (Default PROMPT ERP Brand #9E007E per Client CR 1.1)
    public string ThemeMode { get; set; } = "single"; // uniglobal-light | single | gradient
    public string PrimaryColor { get; set; } = "#9E007E";
    public string GradientId { get; set; } = "prompt-maroon-glow";

    // Menu Layout & Behavior
    public string MenuLayout { get; set; } = "vertical"; // vertical | horizontal | docking | minimal
    public bool MenuSticky { get; set; } = true;
    public bool IsMenuLocked { get; set; } = false;
    public string MenuOrderJson { get; set; } = "[\"ui-kit\",\"dashboard\",\"employees\",\"attendance\",\"payroll\",\"audit\",\"manual\"]";
    public string QuickAccessJson { get; set; } = "[\"dashboard\",\"ui-kit\",\"emp-directory\",\"pay-run\"]";

    // Header & Footer Corporate Styling
    public string HeaderFooterStyle { get; set; } = "light"; // light | single | gradient
    public string HeaderFooterColor { get; set; } = "#1B365D";
    public string HfTextColor { get; set; } = "#1B365D";
    public string HfGradStart { get; set; } = "#1B365D";
    public string HfGradEnd { get; set; } = "#B31B34";
    public int HfGradAngle { get; set; } = 135;

    // Menu Background & Font Styling
    public string MenuBgStyle { get; set; } = "light"; // light | single | gradient
    public string MenuBgColor { get; set; } = "#1B365D";
    public string MenuTextColor { get; set; } = "#334155";
    public string MenuGradStart { get; set; } = "#1B365D";
    public string MenuGradEnd { get; set; } = "#0f172a";
    public int MenuGradAngle { get; set; } = 180;

    // Typography, Elevation & Scrollbar
    public string Language { get; set; } = "en";
    public decimal FontSizePx { get; set; } = 13.5m;
    public string FontFamilyId { get; set; } = "inter";
    public int CardShadowLevel { get; set; } = 1;
    public string ScrollbarColor { get; set; } = "#1B365D";

    // Governance: Lock Corporate Identity, Recent-Menu Cache Limit & Session Idle Auto-Lock
    public bool LockCorporateTheme { get; set; } = true;
    public int RecentMenusLimit { get; set; } = 10;
    public bool EnableIdleTimeout { get; set; } = true;
    public int IdleTimeoutMinutes { get; set; } = 20;

    // Global Regional & Gulf Formatting Settings (Default: Kingdom of Bahrain)
    public string DateFormat { get; set; } = "DD-MM-YYYY";
    public string TimeFormat { get; set; } = "12h";
    public string CurrencyCode { get; set; } = "BHD";
    public bool ShowCurrencyCode { get; set; } = true;
    public bool ShowCurrencyOnTotals { get; set; } = true;
    public string TimeZoneId { get; set; } = "Asia/Bahrain";

    // Corporate Company Logo Configuration (SuperAdmin Only: InnerOnly | BothInnerAndLogin)
    public string? CompanyLogoBase64 { get; set; }
    public string? CompanyLogoFileName { get; set; }
    public string CompanyLogoScope { get; set; } = "InnerOnly"; // InnerOnly | BothInnerAndLogin

    // Employee Service Portal Access Policy (AllByDefault | IndividualPermission)
    public string ServicePortalAccessMode { get; set; } = "AllByDefault";

    public string UpdatedBy { get; set; } = "SuperAdmin";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
