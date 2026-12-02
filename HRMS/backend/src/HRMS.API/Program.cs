using HRMS.Application.Interfaces;
using HRMS.Infrastructure.Persistence;
using HRMS.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// EF Core (CRUD, Transactions, Automatic Data Audit)
builder.Services.AddDbContext<HrmsDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Dapper (High-Performance Reports & Fast SQL Queries)
builder.Services.AddSingleton<IDapperConnectionFactory, DapperConnectionFactory>();

// Application Services
builder.Services.AddScoped<IUiSettingsService, UiSettingsService>();
builder.Services.AddScoped<IAuditReportService, AuditReportService>();
builder.Services.AddScoped<IRecentMenusService, RecentMenusService>();
builder.Services.AddScoped<ISystemAuthConfigService, SystemAuthConfigService>();

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "PROMPT HRMS — UNIGLOBAL Suite API",
        Version = "v1",
        Description = "Phase 0 Foundation API: Global Corporate UI Settings (SuperAdmin), Data Audit Logs, User Interaction Logs, and System Health."
    });
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("HrmsCors", policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

// Ensure SQL Server 2022 schema tables exist on startup (safe idempotent EnsureCreated)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<HrmsDbContext>();
    try
    {
        await db.Database.EnsureCreatedAsync();
        await db.Database.ExecuteSqlRawAsync(@"
            IF OBJECT_ID(N'dbo.UserRecentMenuStates', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserRecentMenuStates (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    UserId NVARCHAR(100) NOT NULL,
                    UserDisplayName NVARCHAR(150) NOT NULL CONSTRAINT DF_UserRecentMenuStates_Display DEFAULT(N''),
                    RecentMenusJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_UserRecentMenuStates_Json DEFAULT(N'[]'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_UserRecentMenuStates_Updated DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_UserRecentMenuStates_UserId ON dbo.UserRecentMenuStates(UserId);
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'RecentMenusLimit') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD RecentMenusLimit INT NOT NULL CONSTRAINT DF_AppUiSettings_RecentMenusLimit DEFAULT(10);
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'DateFormat') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD DateFormat NVARCHAR(32) NOT NULL CONSTRAINT DF_AppUiSettings_DateFormat DEFAULT(N'DD-MM-YYYY');
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'TimeFormat') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD TimeFormat NVARCHAR(16) NOT NULL CONSTRAINT DF_AppUiSettings_TimeFormat DEFAULT(N'12h');
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'CurrencyCode') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD CurrencyCode NVARCHAR(16) NOT NULL CONSTRAINT DF_AppUiSettings_CurrencyCode DEFAULT(N'BHD');
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'ShowCurrencyCode') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD ShowCurrencyCode BIT NOT NULL CONSTRAINT DF_AppUiSettings_ShowCurrencyCode DEFAULT(1);
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'ShowCurrencyOnTotals') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD ShowCurrencyOnTotals BIT NOT NULL CONSTRAINT DF_AppUiSettings_ShowCurrencyOnTotals DEFAULT(1);
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'TimeZoneId') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD TimeZoneId NVARCHAR(64) NOT NULL CONSTRAINT DF_AppUiSettings_TimeZoneId DEFAULT(N'Asia/Bahrain');
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'EnableIdleTimeout') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD EnableIdleTimeout BIT NOT NULL CONSTRAINT DF_AppUiSettings_EnableIdleTimeout DEFAULT(1);
            END
            IF COL_LENGTH(N'dbo.AppUiSettings', N'IdleTimeoutMinutes') IS NULL
            BEGIN
                ALTER TABLE dbo.AppUiSettings
                ADD IdleTimeoutMinutes INT NOT NULL CONSTRAINT DF_AppUiSettings_IdleTimeoutMinutes DEFAULT(20);
            END

            IF OBJECT_ID(N'dbo.SystemDefaultValues', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.SystemDefaultValues (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    DefaultKey NVARCHAR(80) NOT NULL,
                    ValueEn NVARCHAR(600) NOT NULL CONSTRAINT DF_SystemDefaultValues_En DEFAULT(N''),
                    ValueAr NVARCHAR(600) NOT NULL CONSTRAINT DF_SystemDefaultValues_Ar DEFAULT(N''),
                    Category NVARCHAR(60) NOT NULL CONSTRAINT DF_SystemDefaultValues_Cat DEFAULT(N'General'),
                    Description NVARCHAR(300) NOT NULL CONSTRAINT DF_SystemDefaultValues_Desc DEFAULT(N''),
                    UpdatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_SystemDefaultValues_By DEFAULT(N'SystemSeed'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_SystemDefaultValues_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_SystemDefaultValues_DefaultKey ON dbo.SystemDefaultValues(DefaultKey);
            END

            IF OBJECT_ID(N'dbo.Companies', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Companies (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    CompanyCode NVARCHAR(40) NOT NULL,
                    CompanyName NVARCHAR(200) NOT NULL,
                    CompanyNameAr NVARCHAR(200) NOT NULL CONSTRAINT DF_Companies_NameAr DEFAULT(N''),
                    CrNumber NVARCHAR(50) NOT NULL CONSTRAINT DF_Companies_Cr DEFAULT(N''),
                    IsActive BIT NOT NULL CONSTRAINT DF_Companies_Active DEFAULT(1),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Companies_Created DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_Companies_CompanyCode ON dbo.Companies(CompanyCode);
            END

            IF OBJECT_ID(N'dbo.Branches', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Branches (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    CompanyId INT NOT NULL,
                    BranchCode NVARCHAR(40) NOT NULL,
                    BranchName NVARCHAR(160) NOT NULL,
                    BranchNameAr NVARCHAR(160) NOT NULL CONSTRAINT DF_Branches_NameAr DEFAULT(N''),
                    City NVARCHAR(100) NOT NULL CONSTRAINT DF_Branches_City DEFAULT(N''),
                    IsHeadOffice BIT NOT NULL CONSTRAINT DF_Branches_HQ DEFAULT(0),
                    IsActive BIT NOT NULL CONSTRAINT DF_Branches_Active DEFAULT(1),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Branches_Created DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_Branches_BranchCode ON dbo.Branches(BranchCode);
            END

            IF OBJECT_ID(N'dbo.BusinessUnits', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.BusinessUnits (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    CompanyId INT NOT NULL,
                    UnitCode NVARCHAR(40) NOT NULL,
                    UnitName NVARCHAR(160) NOT NULL,
                    UnitNameAr NVARCHAR(160) NOT NULL CONSTRAINT DF_BusinessUnits_NameAr DEFAULT(N''),
                    IsActive BIT NOT NULL CONSTRAINT DF_BusinessUnits_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_BusinessUnits_UnitCode ON dbo.BusinessUnits(UnitCode);
            END

            IF OBJECT_ID(N'dbo.AppUsers', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.AppUsers (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    StaffId NVARCHAR(60) NOT NULL,
                    Email NVARCHAR(160) NOT NULL,
                    MobileNumber NVARCHAR(32) NULL,
                    DisplayName NVARCHAR(160) NOT NULL,
                    DisplayNameAr NVARCHAR(160) NOT NULL CONSTRAINT DF_AppUsers_NameAr DEFAULT(N''),
                    Role NVARCHAR(50) NOT NULL CONSTRAINT DF_AppUsers_Role DEFAULT(N'Employee'),
                    RoleTitle NVARCHAR(100) NOT NULL CONSTRAINT DF_AppUsers_RoleTitle DEFAULT(N'Employee'),
                    PasswordHash NVARCHAR(256) NOT NULL,
                    CanCustomizeTheme BIT NOT NULL CONSTRAINT DF_AppUsers_CanCustomize DEFAULT(0),
                    PreferredColorHex NVARCHAR(20) NULL,
                    PreferredBranchId INT NULL,
                    LastVisitedMenuId NVARCHAR(80) NULL,
                    IsActive BIT NOT NULL CONSTRAINT DF_AppUsers_Active DEFAULT(1),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_AppUsers_Updated DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_AppUsers_StaffId ON dbo.AppUsers(StaffId);
                CREATE UNIQUE INDEX IX_AppUsers_Email ON dbo.AppUsers(Email);
            END

            IF OBJECT_ID(N'dbo.UserBranchAllocations', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserBranchAllocations (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    UserId INT NOT NULL,
                    BranchId INT NOT NULL,
                    IsDefault BIT NOT NULL CONSTRAINT DF_UserBranchAllocations_Def DEFAULT(0)
                );
                CREATE UNIQUE INDEX IX_UserBranchAllocations_User_Branch ON dbo.UserBranchAllocations(UserId, BranchId);
            END

            IF OBJECT_ID(N'dbo.UserOtpChallenges', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserOtpChallenges (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    UserId INT NOT NULL,
                    ChallengeToken NVARCHAR(80) NOT NULL,
                    OtpCode NVARCHAR(16) NOT NULL,
                    ExpiresAtUtc DATETIME2 NOT NULL,
                    IsUsed BIT NOT NULL CONSTRAINT DF_UserOtpChallenges_Used DEFAULT(0),
                    AttemptCount INT NOT NULL CONSTRAINT DF_UserOtpChallenges_Attempts DEFAULT(0),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_UserOtpChallenges_Created DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_UserOtpChallenges_Token ON dbo.UserOtpChallenges(ChallengeToken);
            END");

        var authCfg = scope.ServiceProvider.GetRequiredService<ISystemAuthConfigService>();
        await authCfg.EnsureSeededAsync();
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Database EnsureCreated skipped or failed on startup; check connection string.");
    }
}

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "PROMPT HRMS API v1");
    c.RoutePrefix = "swagger";
});

app.UseCors("HrmsCors");

// Prevent Nginx (ea-nginx) & browser caching on dynamic /api/* and index.html
// so SuperAdmin DB changes and deployments take effect immediately for all users.
app.Use(async (context, next) =>
{
    var path = context.Request.Path.Value ?? string.Empty;
    if (path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase) ||
        path.Equals("/", StringComparison.OrdinalIgnoreCase) ||
        path.EndsWith(".html", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
            context.Response.Headers["Pragma"] = "no-cache";
            context.Response.Headers["Expires"] = "0";
            context.Response.Headers["X-Accel-Expires"] = "0";
            return Task.CompletedTask;
        });
    }
    await next();
});

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();
app.MapFallbackToFile("index.html");

app.Run();
