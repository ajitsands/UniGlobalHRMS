using HRMS.API.BackgroundServices;
using HRMS.API.Security;
using HRMS.Application.Interfaces;
using HRMS.Infrastructure.Persistence;
using HRMS.Infrastructure.Security;
using HRMS.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// EF Core (CRUD, Transactions, Automatic Data Audit)
builder.Services.AddDbContext<HrmsDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// Dapper (High-Performance Reports & Fast SQL Queries)
builder.Services.AddSingleton<IDapperConnectionFactory, DapperConnectionFactory>();

// Application Services & JWT Security
builder.Services.AddSingleton<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IUiSettingsService, UiSettingsService>();
builder.Services.AddScoped<IAuditReportService, AuditReportService>();
builder.Services.AddScoped<IRecentMenusService, RecentMenusService>();
builder.Services.AddScoped<ISystemAuthConfigService, SystemAuthConfigService>();
builder.Services.AddScoped<IMilestone1Service, Milestone1Service>();
builder.Services.AddScoped<IMilestone2Service, Milestone2Service>();
builder.Services.AddHostedService<BiometricSyncHostedService>();

builder.Services.AddAuthentication("Bearer")
    .AddScheme<AuthenticationSchemeOptions, JwtBearerAuthHandler>("Bearer", _ => { });
builder.Services.AddAuthorization();

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "PROMPT HRMS — UNIGLOBAL Suite API",
        Version = "v1",
        Description = "Milestone 1 & 2 Enterprise API: JWT Bearer Auth, Shifts, Ramadan 6h Rules, Biometric Devices, CSV Attendance Importer, Leave Accruals & Clash Calendar, Dynamic DB Menus, Dashboard KPIs, Multi-Tenant RBAC, Employee Master, and Loaded Hourly Labour Rates."
    });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Example: 'Bearer {token}'",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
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
            IF OBJECT_ID(N'dbo.UserFavoriteMenus', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserFavoriteMenus (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    UserId NVARCHAR(100) NOT NULL,
                    MenuId NVARCHAR(80) NOT NULL,
                    Label NVARCHAR(150) NOT NULL CONSTRAINT DF_UserFavoriteMenus_Label DEFAULT(N''),
                    LabelAr NVARCHAR(150) NOT NULL CONSTRAINT DF_UserFavoriteMenus_LabelAr DEFAULT(N''),
                    ParentLabel NVARCHAR(150) NULL,
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_UserFavoriteMenus_Created DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_UserFavoriteMenus_User_Menu ON dbo.UserFavoriteMenus(UserId, MenuId);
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
            END

            IF OBJECT_ID(N'dbo.NavigationMenus', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.NavigationMenus (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    MenuKey NVARCHAR(80) NOT NULL,
                    ParentMenuKey NVARCHAR(80) NULL,
                    LabelEn NVARCHAR(120) NOT NULL,
                    LabelAr NVARCHAR(120) NOT NULL CONSTRAINT DF_NavMenus_LabelAr DEFAULT(N''),
                    IconName NVARCHAR(60) NOT NULL CONSTRAINT DF_NavMenus_Icon DEFAULT(N'FolderKanban'),
                    TargetModule NVARCHAR(80) NOT NULL CONSTRAINT DF_NavMenus_Target DEFAULT(N'custom-page'),
                    CustomPageSubtitle NVARCHAR(400) NULL,
                    SortOrder INT NOT NULL CONSTRAINT DF_NavMenus_Sort DEFAULT(100),
                    AllowedRolesCsv NVARCHAR(200) NOT NULL CONSTRAINT DF_NavMenus_Roles DEFAULT(N'*'),
                    IsSystemCore BIT NOT NULL CONSTRAINT DF_NavMenus_Core DEFAULT(0),
                    IsActive BIT NOT NULL CONSTRAINT DF_NavMenus_Active DEFAULT(1),
                    CreatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_NavMenus_By DEFAULT(N'SystemSeed'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_NavMenus_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_NavigationMenus_MenuKey ON dbo.NavigationMenus(MenuKey);
            END

            IF OBJECT_ID(N'dbo.UserMenuLayouts', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserMenuLayouts (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    StaffId NVARCHAR(60) NOT NULL,
                    MenuOrderJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_UserMenuLayouts_Json DEFAULT(N'[]'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_UserMenuLayouts_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_UserMenuLayouts_StaffId ON dbo.UserMenuLayouts(StaffId);
            END

            IF OBJECT_ID(N'dbo.DashboardWidgets', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.DashboardWidgets (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    WidgetKey NVARCHAR(80) NOT NULL,
                    TitleEn NVARCHAR(160) NOT NULL,
                    TitleAr NVARCHAR(160) NOT NULL CONSTRAINT DF_DashWdg_TitleAr DEFAULT(N''),
                    SubtitleEn NVARCHAR(260) NOT NULL CONSTRAINT DF_DashWdg_SubEn DEFAULT(N''),
                    SubtitleAr NVARCHAR(260) NOT NULL CONSTRAINT DF_DashWdg_SubAr DEFAULT(N''),
                    WidgetKind NVARCHAR(30) NOT NULL CONSTRAINT DF_DashWdg_Kind DEFAULT(N'kpi'),
                    ChartType NVARCHAR(30) NOT NULL CONSTRAINT DF_DashWdg_Chart DEFAULT(N'bar'),
                    DataSourceKey NVARCHAR(80) NOT NULL CONSTRAINT DF_DashWdg_Src DEFAULT(N'KPI_ACTIVE_HEADCOUNT'),
                    CustomDataJson NVARCHAR(MAX) NULL,
                    UnitSuffix NVARCHAR(30) NOT NULL CONSTRAINT DF_DashWdg_Unit DEFAULT(N''),
                    GridSpan INT NOT NULL CONSTRAINT DF_DashWdg_Span DEFAULT(4),
                    DefaultOrder INT NOT NULL CONSTRAINT DF_DashWdg_Ord DEFAULT(10),
                    ThemeAccent NVARCHAR(40) NOT NULL CONSTRAINT DF_DashWdg_Theme DEFAULT(N'surface'),
                    IconName NVARCHAR(60) NOT NULL CONSTRAINT DF_DashWdg_Icon DEFAULT(N'BarChart3'),
                    IsActive BIT NOT NULL CONSTRAINT DF_DashWdg_Active DEFAULT(1),
                    UpdatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_DashWdg_By DEFAULT(N'SystemSeed'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_DashWdg_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_DashboardWidgets_WidgetKey ON dbo.DashboardWidgets(WidgetKey);
            END

            IF OBJECT_ID(N'dbo.UserDashboardLayouts', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.UserDashboardLayouts (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    StaffId NVARCHAR(60) NOT NULL,
                    LayoutJson NVARCHAR(MAX) NOT NULL CONSTRAINT DF_UserDashLayouts_Json DEFAULT(N'[]'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_UserDashLayouts_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_UserDashboardLayouts_StaffId ON dbo.UserDashboardLayouts(StaffId);
            END

            IF OBJECT_ID(N'dbo.FunctionClasses', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.FunctionClasses (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    ClassCode NVARCHAR(40) NOT NULL,
                    ClassName NVARCHAR(160) NOT NULL,
                    ClassNameAr NVARCHAR(160) NOT NULL CONSTRAINT DF_FuncClasses_NameAr DEFAULT(N''),
                    Description NVARCHAR(300) NOT NULL CONSTRAINT DF_FuncClasses_Desc DEFAULT(N''),
                    SortOrder INT NOT NULL CONSTRAINT DF_FuncClasses_Sort DEFAULT(10),
                    IsActive BIT NOT NULL CONSTRAINT DF_FuncClasses_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_FunctionClasses_Code ON dbo.FunctionClasses(ClassCode);
            END

            IF OBJECT_ID(N'dbo.Departments', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Departments (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    DepartmentCode NVARCHAR(40) NOT NULL,
                    DepartmentName NVARCHAR(160) NOT NULL,
                    DepartmentNameAr NVARCHAR(160) NOT NULL CONSTRAINT DF_Depts_NameAr DEFAULT(N''),
                    BusinessUnitId INT NOT NULL,
                    FunctionClass NVARCHAR(40) NOT NULL CONSTRAINT DF_Depts_Func DEFAULT(N'FrontLine'),
                    IsActive BIT NOT NULL CONSTRAINT DF_Depts_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_Departments_Code ON dbo.Departments(DepartmentCode);
            END

            IF OBJECT_ID(N'dbo.RbacRolePermissions', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.RbacRolePermissions (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    RoleName NVARCHAR(50) NOT NULL,
                    ModuleKey NVARCHAR(80) NOT NULL,
                    CanView BIT NOT NULL CONSTRAINT DF_Rbac_View DEFAULT(1),
                    CanCreate BIT NOT NULL CONSTRAINT DF_Rbac_Create DEFAULT(0),
                    CanEdit BIT NOT NULL CONSTRAINT DF_Rbac_Edit DEFAULT(0),
                    CanDelete BIT NOT NULL CONSTRAINT DF_Rbac_Del DEFAULT(0),
                    CanApprove BIT NOT NULL CONSTRAINT DF_Rbac_App DEFAULT(0),
                    CanViewConfidentialSalary BIT NOT NULL CONSTRAINT DF_Rbac_Sal DEFAULT(0),
                    CanAccessRestrictedDocs BIT NOT NULL CONSTRAINT DF_Rbac_Doc DEFAULT(0)
                );
                CREATE UNIQUE INDEX IX_RbacRolePermissions_Role_Mod ON dbo.RbacRolePermissions(RoleName, ModuleKey);
            END

            IF OBJECT_ID(N'dbo.Employees', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Employees (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeCode NVARCHAR(40) NOT NULL,
                    FirstName NVARCHAR(100) NOT NULL,
                    LastName NVARCHAR(100) NOT NULL CONSTRAINT DF_Emp_Last DEFAULT(N''),
                    FullNameAr NVARCHAR(200) NOT NULL CONSTRAINT DF_Emp_Ar DEFAULT(N''),
                    Gender NVARCHAR(20) NOT NULL CONSTRAINT DF_Emp_Gen DEFAULT(N'Male'),
                    DateOfBirth DATETIME2 NOT NULL,
                    Nationality NVARCHAR(80) NOT NULL CONSTRAINT DF_Emp_Nat DEFAULT(N'Bahraini'),
                    IsGccNational BIT NOT NULL CONSTRAINT DF_Emp_Gcc DEFAULT(1),
                    Jurisdiction NVARCHAR(30) NOT NULL CONSTRAINT DF_Emp_Jur DEFAULT(N'Bahrain'),
                    CprOrCivilId NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Cpr DEFAULT(N''),
                    PassportNumber NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Pass DEFAULT(N''),
                    Email NVARCHAR(160) NOT NULL CONSTRAINT DF_Emp_Email DEFAULT(N''),
                    MobileNumber NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Mob DEFAULT(N''),
                    Address NVARCHAR(300) NOT NULL CONSTRAINT DF_Emp_Addr DEFAULT(N''),
                    CompanyId INT NOT NULL,
                    BranchId INT NOT NULL,
                    BusinessUnitId INT NOT NULL,
                    DepartmentId INT NOT NULL,
                    FunctionClass NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Func DEFAULT(N'FrontLine'),
                    JobTitle NVARCHAR(140) NOT NULL CONSTRAINT DF_Emp_Job DEFAULT(N''),
                    JobTitleAr NVARCHAR(140) NOT NULL CONSTRAINT DF_Emp_JobAr DEFAULT(N''),
                    Grade NVARCHAR(20) NOT NULL CONSTRAINT DF_Emp_Grade DEFAULT(N'G4'),
                    ManagerEmployeeId INT NULL,
                    PromptCostCentreCode NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Cc DEFAULT(N'CC-UG-100'),
                    EmploymentType NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Type DEFAULT(N'Permanent'),
                    JoiningDate DATETIME2 NOT NULL,
                    ContractStartDate DATETIME2 NOT NULL,
                    ContractEndDate DATETIME2 NULL,
                    ProbationEndDate DATETIME2 NULL,
                    EmploymentStatus NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_Stat DEFAULT(N'Active'),
                    EmergencyContactName NVARCHAR(140) NOT NULL CONSTRAINT DF_Emp_EmName DEFAULT(N''),
                    EmergencyContactRelation NVARCHAR(60) NOT NULL CONSTRAINT DF_Emp_EmRel DEFAULT(N''),
                    EmergencyContactPhone NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_EmPh DEFAULT(N''),
                    HighestQualification NVARCHAR(160) NOT NULL CONSTRAINT DF_Emp_Qual DEFAULT(N''),
                    PreviousExperienceSummary NVARCHAR(300) NOT NULL CONSTRAINT DF_Emp_Exp DEFAULT(N''),
                    PreviousExperienceYears DECIMAL(6,2) NOT NULL CONSTRAINT DF_Emp_ExpY DEFAULT(0),
                    MedicalInsuranceProvider NVARCHAR(120) NOT NULL CONSTRAINT DF_Emp_MedP DEFAULT(N''),
                    MedicalPolicyNumber NVARCHAR(80) NOT NULL CONSTRAINT DF_Emp_MedN DEFAULT(N''),
                    MedicalCoverCategory NVARCHAR(80) NOT NULL CONSTRAINT DF_Emp_MedC DEFAULT(N'VIP Family'),
                    MedicalExpiryDate DATETIME2 NULL,
                    BankName NVARCHAR(120) NOT NULL CONSTRAINT DF_Emp_Bank DEFAULT(N''),
                    BankSwiftOrBic NVARCHAR(30) NOT NULL CONSTRAINT DF_Emp_Swift DEFAULT(N''),
                    IbanNumber NVARCHAR(60) NOT NULL CONSTRAINT DF_Emp_Iban DEFAULT(N''),
                    BasicSalaryBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_Bas DEFAULT(0),
                    HousingAllowanceBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_Hous DEFAULT(0),
                    TransportAllowanceBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_Tran DEFAULT(0),
                    OtherAllowanceBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_Oth DEFAULT(0),
                    AnnualLeaveEntitlementDays INT NOT NULL CONSTRAINT DF_Emp_LvD DEFAULT(30),
                    AnnualAirTicketAllowanceBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_Tkt DEFAULT(0),
                    StandardMonthlyHours DECIMAL(10,2) NOT NULL CONSTRAINT DF_Emp_Hrs DEFAULT(192),
                    PolicyAcknowledged BIT NOT NULL CONSTRAINT DF_Emp_Pol DEFAULT(0),
                    PolicyAcknowledgedAtUtc DATETIME2 NULL,
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Emp_CrAt DEFAULT(SYSUTCDATETIME()),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Emp_UpAt DEFAULT(SYSUTCDATETIME()),
                    UpdatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_Emp_UpBy DEFAULT(N'SystemSeed')
                );
                CREATE UNIQUE INDEX IX_Employees_EmployeeCode ON dbo.Employees(EmployeeCode);
            END

            IF OBJECT_ID(N'dbo.EmployeeDocuments', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeDocuments (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    DocumentType NVARCHAR(60) NOT NULL,
                    DocumentNumber NVARCHAR(80) NOT NULL CONSTRAINT DF_EmpDoc_Num DEFAULT(N''),
                    HolderType NVARCHAR(30) NOT NULL CONSTRAINT DF_EmpDoc_Hold DEFAULT(N'Employee'),
                    DependantName NVARCHAR(140) NULL,
                    IssueDate DATETIME2 NOT NULL,
                    ExpiryDate DATETIME2 NOT NULL,
                    AlertLeadDays INT NOT NULL CONSTRAINT DF_EmpDoc_Lead DEFAULT(60),
                    VersionNumber INT NOT NULL CONSTRAINT DF_EmpDoc_Ver DEFAULT(1),
                    PreviousVersionId INT NULL,
                    IsCurrentVersion BIT NOT NULL CONSTRAINT DF_EmpDoc_Cur DEFAULT(1),
                    RenewalStatus NVARCHAR(40) NOT NULL CONSTRAINT DF_EmpDoc_Ren DEFAULT(N'Valid'),
                    RenewalCostBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_EmpDoc_Cost DEFAULT(0),
                    IsConfidential BIT NOT NULL CONSTRAINT DF_EmpDoc_Conf DEFAULT(0),
                    FileName NVARCHAR(200) NOT NULL CONSTRAINT DF_EmpDoc_File DEFAULT(N''),
                    UploadedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_EmpDoc_UpAt DEFAULT(SYSUTCDATETIME()),
                    UploadedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_EmpDoc_UpBy DEFAULT(N'HR')
                );
            END

            IF OBJECT_ID(N'dbo.EmployeeProfileChangeRequests', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeProfileChangeRequests (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    FieldName NVARCHAR(60) NOT NULL,
                    OldValue NVARCHAR(400) NOT NULL CONSTRAINT DF_EmpChg_Old DEFAULT(N''),
                    RequestedNewValue NVARCHAR(400) NOT NULL CONSTRAINT DF_EmpChg_New DEFAULT(N''),
                    Status NVARCHAR(30) NOT NULL CONSTRAINT DF_EmpChg_Stat DEFAULT(N'Pending'),
                    RequestedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_EmpChg_By DEFAULT(N''),
                    RequestedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_EmpChg_At DEFAULT(SYSUTCDATETIME()),
                    ReviewedBy NVARCHAR(100) NULL,
                    ReviewedAtUtc DATETIME2 NULL,
                    ReviewRemarks NVARCHAR(300) NULL
                );
            END

            IF OBJECT_ID(N'dbo.EmployeeHistoryEvents', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeHistoryEvents (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    EventType NVARCHAR(50) NOT NULL,
                    EventTitle NVARCHAR(180) NOT NULL,
                    EventDescription NVARCHAR(500) NOT NULL CONSTRAINT DF_EmpHist_Desc DEFAULT(N''),
                    EventDate DATETIME2 NOT NULL,
                    RecordedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_EmpHist_By DEFAULT(N'HR')
                );
            END

            -- Idempotent Milestone 1.1 Schema Upgrades (GOSI/SIO, LMRA, Ticket Frequency/Class, Doc Avl, Other Title & File Attachment)
            IF COL_LENGTH(N'dbo.Employees', N'TicketFrequencyYears') IS NULL
                ALTER TABLE dbo.Employees ADD TicketFrequencyYears INT NOT NULL CONSTRAINT DF_Emp_TktFreqY DEFAULT(1);
            IF COL_LENGTH(N'dbo.Employees', N'TicketClass') IS NULL
                ALTER TABLE dbo.Employees ADD TicketClass NVARCHAR(40) NOT NULL CONSTRAINT DF_Emp_TktCls DEFAULT(N'Economy');
            IF COL_LENGTH(N'dbo.Employees', N'TicketDestinationSector') IS NULL
                ALTER TABLE dbo.Employees ADD TicketDestinationSector NVARCHAR(80) NOT NULL CONSTRAINT DF_Emp_TktDest DEFAULT(N'');
            IF COL_LENGTH(N'dbo.Employees', N'GosiSioNumber') IS NULL
                ALTER TABLE dbo.Employees ADD GosiSioNumber NVARCHAR(60) NOT NULL CONSTRAINT DF_Emp_GosiNo DEFAULT(N'');
            IF COL_LENGTH(N'dbo.Employees', N'GosiSioApplicable') IS NULL
                ALTER TABLE dbo.Employees ADD GosiSioApplicable BIT NOT NULL CONSTRAINT DF_Emp_GosiApp DEFAULT(1);
            IF COL_LENGTH(N'dbo.Employees', N'LmraPermitNumber') IS NULL
                ALTER TABLE dbo.Employees ADD LmraPermitNumber NVARCHAR(60) NOT NULL CONSTRAINT DF_Emp_LmraNo DEFAULT(N'');
            IF COL_LENGTH(N'dbo.Employees', N'LmraPermitExpiryDate') IS NULL
                ALTER TABLE dbo.Employees ADD LmraPermitExpiryDate DATETIME2 NULL;
            IF COL_LENGTH(N'dbo.Employees', N'LmraMonthlyFeeBhd') IS NULL
                ALTER TABLE dbo.Employees ADD LmraMonthlyFeeBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_Emp_LmraFee DEFAULT(0);

            IF COL_LENGTH(N'dbo.EmployeeDocuments', N'CustomDocumentTitle') IS NULL
                ALTER TABLE dbo.EmployeeDocuments ADD CustomDocumentTitle NVARCHAR(160) NULL;
            IF COL_LENGTH(N'dbo.EmployeeDocuments', N'IsAvailable') IS NULL
                ALTER TABLE dbo.EmployeeDocuments ADD IsAvailable BIT NOT NULL CONSTRAINT DF_EmpDoc_Avl DEFAULT(1);
            IF COL_LENGTH(N'dbo.EmployeeDocuments', N'FileContentType') IS NULL
                ALTER TABLE dbo.EmployeeDocuments ADD FileContentType NVARCHAR(100) NULL;
            IF COL_LENGTH(N'dbo.EmployeeDocuments', N'FileSizeBytes') IS NULL
                ALTER TABLE dbo.EmployeeDocuments ADD FileSizeBytes BIGINT NOT NULL CONSTRAINT DF_EmpDoc_Size DEFAULT(0);
            IF COL_LENGTH(N'dbo.EmployeeDocuments', N'FileDataBase64') IS NULL
                ALTER TABLE dbo.EmployeeDocuments ADD FileDataBase64 NVARCHAR(MAX) NULL;

            -- Idempotent Schema Upgrades: Company Logo, Service Portal Access & Employee Master Configs
            IF COL_LENGTH(N'dbo.AppUiSettings', N'CompanyLogoBase64') IS NULL
                ALTER TABLE dbo.AppUiSettings ADD CompanyLogoBase64 NVARCHAR(MAX) NULL;
            IF COL_LENGTH(N'dbo.AppUiSettings', N'CompanyLogoFileName') IS NULL
                ALTER TABLE dbo.AppUiSettings ADD CompanyLogoFileName NVARCHAR(160) NULL;
            IF COL_LENGTH(N'dbo.AppUiSettings', N'CompanyLogoScope') IS NULL
                ALTER TABLE dbo.AppUiSettings ADD CompanyLogoScope NVARCHAR(40) NOT NULL CONSTRAINT DF_AppUiSettings_LogoScope DEFAULT(N'InnerOnly');
            IF COL_LENGTH(N'dbo.AppUiSettings', N'ServicePortalAccessMode') IS NULL
                ALTER TABLE dbo.AppUiSettings ADD ServicePortalAccessMode NVARCHAR(40) NOT NULL CONSTRAINT DF_AppUiSettings_PortalMode DEFAULT(N'AllByDefault');

            IF COL_LENGTH(N'dbo.AppUsers', N'HasServicePortalAccess') IS NULL
                ALTER TABLE dbo.AppUsers ADD HasServicePortalAccess BIT NOT NULL CONSTRAINT DF_AppUsers_PortalAccess DEFAULT(1);
            IF COL_LENGTH(N'dbo.Employees', N'HasServicePortalAccess') IS NULL
                ALTER TABLE dbo.Employees ADD HasServicePortalAccess BIT NOT NULL CONSTRAINT DF_Employees_PortalAccess DEFAULT(1);

            IF OBJECT_ID(N'dbo.MasterNationalities', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.MasterNationalities (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    NationalityCode NVARCHAR(20) NOT NULL,
                    NationalityName NVARCHAR(100) NOT NULL,
                    NationalityNameAr NVARCHAR(100) NOT NULL CONSTRAINT DF_MstNat_Ar DEFAULT(N''),
                    CountryName NVARCHAR(120) NOT NULL CONSTRAINT DF_MstNat_Country DEFAULT(N''),
                    IsGccNational BIT NOT NULL CONSTRAINT DF_MstNat_Gcc DEFAULT(0),
                    DefaultJurisdiction NVARCHAR(30) NOT NULL CONSTRAINT DF_MstNat_Jur DEFAULT(N'Bahrain'),
                    SortOrder INT NOT NULL CONSTRAINT DF_MstNat_Sort DEFAULT(10),
                    IsActive BIT NOT NULL CONSTRAINT DF_MstNat_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_MasterNationalities_Code ON dbo.MasterNationalities(NationalityCode);
            END

            IF OBJECT_ID(N'dbo.MasterJobTitles', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.MasterJobTitles (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    JobCode NVARCHAR(40) NOT NULL,
                    JobTitleEn NVARCHAR(140) NOT NULL,
                    JobTitleAr NVARCHAR(140) NOT NULL CONSTRAINT DF_MstJob_Ar DEFAULT(N''),
                    FunctionClass NVARCHAR(40) NOT NULL CONSTRAINT DF_MstJob_Func DEFAULT(N'FrontLine'),
                    DefaultGradeCode NVARCHAR(20) NOT NULL CONSTRAINT DF_MstJob_Grade DEFAULT(N'G4'),
                    SortOrder INT NOT NULL CONSTRAINT DF_MstJob_Sort DEFAULT(10),
                    IsActive BIT NOT NULL CONSTRAINT DF_MstJob_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_MasterJobTitles_Code ON dbo.MasterJobTitles(JobCode);
            END

            IF OBJECT_ID(N'dbo.MasterGrades', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.MasterGrades (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    GradeCode NVARCHAR(20) NOT NULL,
                    GradeName NVARCHAR(100) NOT NULL,
                    GradeNameAr NVARCHAR(100) NOT NULL CONSTRAINT DF_MstGrd_Ar DEFAULT(N''),
                    MinBasicBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_MstGrd_Min DEFAULT(0),
                    MaxBasicBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_MstGrd_Max DEFAULT(0),
                    SortOrder INT NOT NULL CONSTRAINT DF_MstGrd_Sort DEFAULT(10),
                    IsActive BIT NOT NULL CONSTRAINT DF_MstGrd_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_MasterGrades_Code ON dbo.MasterGrades(GradeCode);
            END

            IF OBJECT_ID(N'dbo.MasterAllowances', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.MasterAllowances (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    AllowanceCode NVARCHAR(40) NOT NULL,
                    AllowanceName NVARCHAR(120) NOT NULL,
                    AllowanceNameAr NVARCHAR(120) NOT NULL CONSTRAINT DF_MstAlw_Ar DEFAULT(N''),
                    Category NVARCHAR(30) NOT NULL CONSTRAINT DF_MstAlw_Cat DEFAULT(N'Other'),
                    DefaultAmountBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_MstAlw_DefAmt DEFAULT(0),
                    ApplicableDuringLeave BIT NOT NULL CONSTRAINT DF_MstAlw_Leave DEFAULT(1),
                    LeavePolicyNote NVARCHAR(200) NOT NULL CONSTRAINT DF_MstAlw_Note DEFAULT(N''),
                    SortOrder INT NOT NULL CONSTRAINT DF_MstAlw_Sort DEFAULT(10),
                    IsActive BIT NOT NULL CONSTRAINT DF_MstAlw_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_MasterAllowances_Code ON dbo.MasterAllowances(AllowanceCode);
            END

            IF OBJECT_ID(N'dbo.EmployeeAllowanceItems', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeAllowanceItems (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    MasterAllowanceId INT NOT NULL,
                    AllowanceCode NVARCHAR(40) NOT NULL CONSTRAINT DF_EmpAlw_Code DEFAULT(N''),
                    AllowanceName NVARCHAR(120) NOT NULL CONSTRAINT DF_EmpAlw_Name DEFAULT(N''),
                    Category NVARCHAR(30) NOT NULL CONSTRAINT DF_EmpAlw_Cat DEFAULT(N'Other'),
                    AmountBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_EmpAlw_Amt DEFAULT(0),
                    ApplicableDuringLeave BIT NOT NULL CONSTRAINT DF_EmpAlw_Leave DEFAULT(1)
                );
                CREATE INDEX IX_EmployeeAllowanceItems_EmpId ON dbo.EmployeeAllowanceItems(EmployeeId);
            END

            IF OBJECT_ID(N'dbo.MasterGradeAllowances', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.MasterGradeAllowances (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    GradeCode NVARCHAR(20) NOT NULL,
                    MasterAllowanceId INT NOT NULL,
                    AmountBhd DECIMAL(18,3) NOT NULL CONSTRAINT DF_MstGrdAlw_Amt DEFAULT(0),
                    IsActive BIT NOT NULL CONSTRAINT DF_MstGrdAlw_Active DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_MasterGradeAllowances_GradeAlw ON dbo.MasterGradeAllowances(GradeCode, MasterAllowanceId);
            END

            -- Milestone 2 (D-HRMS-M2): Shifts, Biometrics, Daily Attendance & Leave Tables
            IF OBJECT_ID(N'dbo.ShiftDefinitions', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ShiftDefinitions (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    ShiftCode NVARCHAR(30) NOT NULL,
                    ShiftName NVARCHAR(120) NOT NULL,
                    ShiftNameAr NVARCHAR(120) NOT NULL CONSTRAINT DF_Shift_Ar DEFAULT(N''),
                    ShiftType NVARCHAR(25) NOT NULL CONSTRAINT DF_Shift_Type DEFAULT(N'Fixed'),
                    StartTime NVARCHAR(10) NOT NULL CONSTRAINT DF_Shift_Start DEFAULT(N'08:00'),
                    EndTime NVARCHAR(10) NOT NULL CONSTRAINT DF_Shift_End DEFAULT(N'17:00'),
                    SplitSecondStartTime NVARCHAR(10) NULL,
                    SplitSecondEndTime NVARCHAR(10) NULL,
                    BreakMinutes INT NOT NULL CONSTRAINT DF_Shift_Break DEFAULT(60),
                    WorkingHoursPerDay DECIMAL(6,2) NOT NULL CONSTRAINT DF_Shift_Hrs DEFAULT(8.00),
                    WorkingWeekPreset NVARCHAR(25) NOT NULL CONSTRAINT DF_Shift_Preset DEFAULT(N'SunThu'),
                    RestDaysCsv NVARCHAR(50) NOT NULL CONSTRAINT DF_Shift_Rest DEFAULT(N'Fri,Sat'),
                    GraceInMinutes INT NOT NULL CONSTRAINT DF_Shift_GIn DEFAULT(15),
                    GraceOutMinutes INT NOT NULL CONSTRAINT DF_Shift_GOut DEFAULT(10),
                    OvertimeAfterMinutes INT NOT NULL CONSTRAINT DF_Shift_OT DEFAULT(480),
                    LatePenaltyPerHourFactor DECIMAL(6,2) NOT NULL CONSTRAINT DF_Shift_Pen DEFAULT(1.00),
                    RamadanReducedHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_Shift_Ram DEFAULT(6.00),
                    IsDefault BIT NOT NULL CONSTRAINT DF_Shift_Def DEFAULT(0),
                    IsActive BIT NOT NULL CONSTRAINT DF_Shift_Act DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_ShiftDefinitions_Code ON dbo.ShiftDefinitions(ShiftCode);
            END

            IF OBJECT_ID(N'dbo.EmployeeShiftAssignments', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeShiftAssignments (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    ShiftId INT NOT NULL,
                    EffectiveFrom DATETIME2 NOT NULL,
                    EffectiveTo DATETIME2 NULL,
                    RamadanEligible BIT NOT NULL CONSTRAINT DF_EmpShift_Ram DEFAULT(1),
                    AssignedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_EmpShift_By DEFAULT(N'HR'),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_EmpShift_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE INDEX IX_EmpShiftAssignments_Emp ON dbo.EmployeeShiftAssignments(EmployeeId, EffectiveFrom);
            END

            IF OBJECT_ID(N'dbo.DepartmentShiftAssignments', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.DepartmentShiftAssignments (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    DepartmentId INT NOT NULL,
                    ShiftId INT NOT NULL,
                    EffectiveFrom DATETIME2 NOT NULL,
                    EffectiveTo DATETIME2 NULL,
                    RamadanEligible BIT NOT NULL CONSTRAINT DF_DeptShift_Ram DEFAULT(1),
                    AssignedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_DeptShift_By DEFAULT(N'HR'),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_DeptShift_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE INDEX IX_DeptShiftAssignments_Dept ON dbo.DepartmentShiftAssignments(DepartmentId, EffectiveFrom);
            END

            IF OBJECT_ID(N'dbo.ShiftRosterPlans', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ShiftRosterPlans (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    RosterCode NVARCHAR(40) NOT NULL,
                    RosterName NVARCHAR(150) NOT NULL,
                    DepartmentId INT NULL,
                    StartDate DATETIME2 NOT NULL,
                    EndDate DATETIME2 NOT NULL,
                    RotationIntervalDays INT NOT NULL CONSTRAINT DF_Roster_Int DEFAULT(7),
                    ShiftSequenceJson NVARCHAR(500) NOT NULL CONSTRAINT DF_Roster_Seq DEFAULT(N'[]'),
                    WeeklyOffDaysCsv NVARCHAR(100) NOT NULL CONSTRAINT DF_Roster_Off DEFAULT(N'Friday'),
                    RamadanEligible BIT NOT NULL CONSTRAINT DF_Roster_Ram DEFAULT(1),
                    IsActive BIT NOT NULL CONSTRAINT DF_Roster_Act DEFAULT(1),
                    CreatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_Roster_CBy DEFAULT(N'HR'),
                    UpdatedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_Roster_UBy DEFAULT(N'HR'),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_Roster_UAt DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_ShiftRosterPlans_Code ON dbo.ShiftRosterPlans(RosterCode);
            END

            IF OBJECT_ID(N'dbo.ShiftRosterEmployees', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ShiftRosterEmployees (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    ShiftRosterPlanId INT NOT NULL,
                    EmployeeId INT NOT NULL,
                    PhaseOffsetSteps INT NOT NULL CONSTRAINT DF_RosterEmp_Off DEFAULT(0)
                );
                CREATE UNIQUE INDEX IX_ShiftRosterEmployees_PlanEmp ON dbo.ShiftRosterEmployees(ShiftRosterPlanId, EmployeeId);
            END

            IF OBJECT_ID(N'dbo.RamadanPeriods', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.RamadanPeriods (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    [Year] INT NOT NULL,
                    Title NVARCHAR(120) NOT NULL,
                    StartDate DATETIME2 NOT NULL,
                    EndDate DATETIME2 NOT NULL,
                    DailyCapHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_Ram_Daily DEFAULT(6.00),
                    WeeklyCapHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_Ram_Week DEFAULT(36.00),
                    IsActive BIT NOT NULL CONSTRAINT DF_Ram_Act DEFAULT(1)
                );
            END

            IF OBJECT_ID(N'dbo.BiometricDevices', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.BiometricDevices (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    DeviceCode NVARCHAR(40) NOT NULL,
                    DeviceName NVARCHAR(120) NOT NULL,
                    BrandMake NVARCHAR(40) NOT NULL CONSTRAINT DF_BioDev_Make DEFAULT(N'ZKTeco'),
                    ModelName NVARCHAR(80) NOT NULL CONSTRAINT DF_BioDev_Model DEFAULT(N''),
                    ConnectorMode NVARCHAR(50) NOT NULL CONSTRAINT DF_BioDev_Conn DEFAULT(N'ZKTeco_ADMS_Push'),
                    ConnectionProtocol NVARCHAR(30) NOT NULL CONSTRAINT DF_BioDev_Proto DEFAULT(N'Push'),
                    IpAddress NVARCHAR(64) NOT NULL CONSTRAINT DF_BioDev_Ip DEFAULT(N''),
                    [Port] INT NOT NULL CONSTRAINT DF_BioDev_Port DEFAULT(4370),
                    ApiEndpointUrl NVARCHAR(260) NOT NULL CONSTRAINT DF_BioDev_Url DEFAULT(N''),
                    ApiSecretKey NVARCHAR(120) NOT NULL CONSTRAINT DF_BioDev_Sec DEFAULT(N''),
                    BranchId INT NOT NULL CONSTRAINT DF_BioDev_Br DEFAULT(1),
                    LocationLabel NVARCHAR(120) NOT NULL CONSTRAINT DF_BioDev_Loc DEFAULT(N''),
                    PollIntervalMinutes INT NOT NULL CONSTRAINT DF_BioDev_Poll DEFAULT(5),
                    DedupWindowSeconds INT NOT NULL CONSTRAINT DF_BioDev_Dedup DEFAULT(120),
                    IsActive BIT NOT NULL CONSTRAINT DF_BioDev_Act DEFAULT(1),
                    LastSyncAtUtc DATETIME2 NULL,
                    LastSyncStatus NVARCHAR(160) NOT NULL CONSTRAINT DF_BioDev_Stat DEFAULT(N'Ready')
                );
                CREATE UNIQUE INDEX IX_BiometricDevices_Code ON dbo.BiometricDevices(DeviceCode);
            END

            IF OBJECT_ID(N'dbo.EmployeeDeviceMappings', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeDeviceMappings (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    BiometricDeviceId INT NULL,
                    DeviceUserId NVARCHAR(60) NOT NULL,
                    IsActive BIT NOT NULL CONSTRAINT DF_EmpDev_Act DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_EmployeeDeviceMappings_UserDev ON dbo.EmployeeDeviceMappings(DeviceUserId, BiometricDeviceId);
            END

            IF OBJECT_ID(N'dbo.BiometricRawPunches', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.BiometricRawPunches (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    BiometricDeviceId INT NULL,
                    DeviceCode NVARCHAR(40) NOT NULL CONSTRAINT DF_RawPunch_Dev DEFAULT(N''),
                    DeviceUserId NVARCHAR(60) NOT NULL CONSTRAINT DF_RawPunch_Usr DEFAULT(N''),
                    EmployeeId INT NULL,
                    PunchTimeUtc DATETIME2 NOT NULL,
                    PunchTimeLocal DATETIME2 NOT NULL,
                    PunchDirection NVARCHAR(15) NOT NULL CONSTRAINT DF_RawPunch_Dir DEFAULT(N'Auto'),
                    CaptureSource NVARCHAR(30) NOT NULL CONSTRAINT DF_RawPunch_Src DEFAULT(N'BiometricDevice'),
                    Latitude DECIMAL(10,6) NULL,
                    Longitude DECIMAL(10,6) NULL,
                    LocationLabel NVARCHAR(160) NOT NULL CONSTRAINT DF_RawPunch_Loc DEFAULT(N''),
                    IsDuplicateIgnored BIT NOT NULL CONSTRAINT DF_RawPunch_Dup DEFAULT(0),
                    DuplicateReason NVARCHAR(160) NOT NULL CONSTRAINT DF_RawPunch_DupR DEFAULT(N''),
                    ProcessedStatus NVARCHAR(30) NOT NULL CONSTRAINT DF_RawPunch_Stat DEFAULT(N'Paired'),
                    RawPayloadNote NVARCHAR(300) NOT NULL CONSTRAINT DF_RawPunch_Note DEFAULT(N''),
                    CreatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_RawPunch_At DEFAULT(SYSUTCDATETIME())
                );
                CREATE INDEX IX_BiometricRawPunches_EmpTime ON dbo.BiometricRawPunches(EmployeeId, PunchTimeLocal);
            END

            IF OBJECT_ID(N'dbo.DailyAttendanceLogs', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.DailyAttendanceLogs (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    AttendanceDate DATETIME2 NOT NULL,
                    ShiftId INT NULL,
                    ShiftCode NVARCHAR(30) NOT NULL CONSTRAINT DF_DailyAtt_Shift DEFAULT(N''),
                    IsRamadanDay BIT NOT NULL CONSTRAINT DF_DailyAtt_Ram DEFAULT(0),
                    IsRestDay BIT NOT NULL CONSTRAINT DF_DailyAtt_Rest DEFAULT(0),
                    ExpectedHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_DailyAtt_Exp DEFAULT(8.00),
                    FirstInTime NVARCHAR(10) NULL,
                    LastOutTime NVARCHAR(10) NULL,
                    WorkedHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_DailyAtt_Wrk DEFAULT(0),
                    LateMinutes INT NOT NULL CONSTRAINT DF_DailyAtt_Late DEFAULT(0),
                    EarlyLeaveMinutes INT NOT NULL CONSTRAINT DF_DailyAtt_Early DEFAULT(0),
                    OvertimeHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_DailyAtt_OT DEFAULT(0),
                    PenaltyDeductionHours DECIMAL(6,2) NOT NULL CONSTRAINT DF_DailyAtt_Pen DEFAULT(0),
                    AttendanceStatus NVARCHAR(30) NOT NULL CONSTRAINT DF_DailyAtt_Stat DEFAULT(N'Present'),
                    MissingPunchFlag BIT NOT NULL CONSTRAINT DF_DailyAtt_Miss DEFAULT(0),
                    IsLocked BIT NOT NULL CONSTRAINT DF_DailyAtt_Lock DEFAULT(0),
                    Remarks NVARCHAR(300) NOT NULL CONSTRAINT DF_DailyAtt_Rem DEFAULT(N''),
                    UpdatedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_DailyAtt_Upd DEFAULT(SYSUTCDATETIME())
                );
                CREATE UNIQUE INDEX IX_DailyAttendanceLogs_EmpDate ON dbo.DailyAttendanceLogs(EmployeeId, AttendanceDate);
            END
            IF COL_LENGTH(N'dbo.DailyAttendanceLogs', N'ShiftSource') IS NULL
            BEGIN
                ALTER TABLE dbo.DailyAttendanceLogs
                ADD ShiftSource NVARCHAR(60) NOT NULL CONSTRAINT DF_DailyAtt_Source DEFAULT(N'Default');
            END

            IF OBJECT_ID(N'dbo.AttendanceRegularizationRequests', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.AttendanceRegularizationRequests (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    AttendanceDate DATETIME2 NOT NULL,
                    RequestType NVARCHAR(30) NOT NULL CONSTRAINT DF_AttReg_Type DEFAULT(N'MissingOUT'),
                    RequestedInTime NVARCHAR(10) NULL,
                    RequestedOutTime NVARCHAR(10) NULL,
                    Reason NVARCHAR(400) NOT NULL CONSTRAINT DF_AttReg_Reas DEFAULT(N''),
                    Status NVARCHAR(20) NOT NULL CONSTRAINT DF_AttReg_Stat DEFAULT(N'Pending'),
                    RequestedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_AttReg_By DEFAULT(N''),
                    RequestedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_AttReg_At DEFAULT(SYSUTCDATETIME()),
                    ReviewedBy NVARCHAR(100) NULL,
                    ReviewedAtUtc DATETIME2 NULL,
                    ReviewRemarks NVARCHAR(300) NULL
                );
            END

            IF OBJECT_ID(N'dbo.LeaveTypes', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.LeaveTypes (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    LeaveCode NVARCHAR(30) NOT NULL,
                    LeaveName NVARCHAR(100) NOT NULL,
                    LeaveNameAr NVARCHAR(100) NOT NULL CONSTRAINT DF_LeaveType_Ar DEFAULT(N''),
                    ApplicableJurisdiction NVARCHAR(30) NOT NULL CONSTRAINT DF_LeaveType_Jur DEFAULT(N'All'),
                    ApplicableGradeCode NVARCHAR(20) NOT NULL CONSTRAINT DF_LeaveType_Grd DEFAULT(N'ALL'),
                    AnnualDaysEntitlement DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveType_Ent DEFAULT(30),
                    MonthlyAccrualDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveType_Acc DEFAULT(2.5),
                    CarryForwardMaxDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveType_CF DEFAULT(15),
                    CarryForwardExpiryMonths INT NOT NULL CONSTRAINT DF_LeaveType_Exp DEFAULT(3),
                    AllowEncashment BIT NOT NULL CONSTRAINT DF_LeaveType_Enc DEFAULT(1),
                    RequiresMedicalCertificateAfterDays INT NOT NULL CONSTRAINT DF_LeaveType_Med DEFAULT(0),
                    PayRule NVARCHAR(20) NOT NULL CONSTRAINT DF_LeaveType_Pay DEFAULT(N'FullPay'),
                    IsPaid BIT NOT NULL CONSTRAINT DF_LeaveType_Paid DEFAULT(1),
                    AllowHalfDay BIT NOT NULL CONSTRAINT DF_LeaveType_Half DEFAULT(1),
                    IsActive BIT NOT NULL CONSTRAINT DF_LeaveType_Act DEFAULT(1)
                );
                CREATE UNIQUE INDEX IX_LeaveTypes_Code ON dbo.LeaveTypes(LeaveCode);
            END

            IF OBJECT_ID(N'dbo.EmployeeLeaveBalances', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.EmployeeLeaveBalances (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    LeaveTypeId INT NOT NULL,
                    LeaveYear INT NOT NULL,
                    OpeningDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Open DEFAULT(0),
                    AccruedDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Acc DEFAULT(0),
                    CarryForwardDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_CF DEFAULT(0),
                    TakenDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Tak DEFAULT(0),
                    ExpiredDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Exp DEFAULT(0),
                    AdjustmentDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Adj DEFAULT(0),
                    AvailableDays DECIMAL(8,3) NOT NULL CONSTRAINT DF_LeaveBal_Avl DEFAULT(0),
                    LastAccruedMonth NVARCHAR(12) NOT NULL CONSTRAINT DF_LeaveBal_Mon DEFAULT(N'')
                );
                CREATE UNIQUE INDEX IX_EmployeeLeaveBalances_EmpTypeYr ON dbo.EmployeeLeaveBalances(EmployeeId, LeaveTypeId, LeaveYear);
            END

            IF OBJECT_ID(N'dbo.LeaveRequests', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.LeaveRequests (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    EmployeeId INT NOT NULL,
                    LeaveTypeId INT NOT NULL,
                    LeaveCode NVARCHAR(30) NOT NULL CONSTRAINT DF_LeaveReq_Code DEFAULT(N''),
                    LeaveName NVARCHAR(100) NOT NULL CONSTRAINT DF_LeaveReq_Name DEFAULT(N''),
                    FromDate DATETIME2 NOT NULL,
                    ToDate DATETIME2 NOT NULL,
                    TotalWorkingDays DECIMAL(8,2) NOT NULL CONSTRAINT DF_LeaveReq_Days DEFAULT(1),
                    Reason NVARCHAR(400) NOT NULL CONSTRAINT DF_LeaveReq_Reas DEFAULT(N''),
                    MedicalCertFileName NVARCHAR(200) NULL,
                    MedicalCertContentType NVARCHAR(100) NULL,
                    MedicalCertBase64 NVARCHAR(MAX) NULL,
                    HasClashWarning BIT NOT NULL CONSTRAINT DF_LeaveReq_Clash DEFAULT(0),
                    ClashDetails NVARCHAR(400) NOT NULL CONSTRAINT DF_LeaveReq_ClashD DEFAULT(N''),
                    Status NVARCHAR(20) NOT NULL CONSTRAINT DF_LeaveReq_Stat DEFAULT(N'Pending'),
                    RequestedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_LeaveReq_By DEFAULT(N''),
                    RequestedAtUtc DATETIME2 NOT NULL CONSTRAINT DF_LeaveReq_At DEFAULT(SYSUTCDATETIME()),
                    ReviewedBy NVARCHAR(100) NULL,
                    ReviewedAtUtc DATETIME2 NULL,
                    ReviewRemarks NVARCHAR(300) NULL
                );
            END

            IF OBJECT_ID(N'dbo.AttendancePeriodLocks', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.AttendancePeriodLocks (
                    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    CompanyId INT NOT NULL,
                    BranchId INT NULL,
                    PeriodYear INT NOT NULL,
                    PeriodMonth INT NOT NULL,
                    CutOffDate DATETIME2 NOT NULL,
                    IsLocked BIT NOT NULL CONSTRAINT DF_AttLock_Lock DEFAULT(0),
                    LockedBy NVARCHAR(100) NOT NULL CONSTRAINT DF_AttLock_By DEFAULT(N''),
                    LockedAtUtc DATETIME2 NULL,
                    Notes NVARCHAR(300) NOT NULL CONSTRAINT DF_AttLock_Notes DEFAULT(N'')
                );
                CREATE UNIQUE INDEX IX_AttendancePeriodLocks_CompBrYrMo ON dbo.AttendancePeriodLocks(CompanyId, BranchId, PeriodYear, PeriodMonth);
            END

            -- Predefined Dashboard Views (dash_view_*) & Stored Procedures (dash_sp_*)
            EXEC(N'
                CREATE OR ALTER VIEW dbo.dash_view_ActiveEmployeesByNationality AS
                SELECT
                    Nationality AS Label,
                    COUNT(*) AS [Value],
                    SUM(CAST(IsGccNational AS INT)) AS GccCount,
                    ROUND(SUM(BasicSalaryBhd + HousingAllowanceBhd + TransportAllowanceBhd + OtherAllowanceBhd), 3) AS TotalGrossBhd
                FROM dbo.Employees
                WHERE EmploymentStatus <> N''Exited''
                GROUP BY Nationality
            ');

            EXEC(N'
                CREATE OR ALTER VIEW dbo.dash_view_HeadcountByGrade AS
                SELECT
                    ISNULL(NULLIF(Grade, N''''), N''Unassigned'') AS Label,
                    COUNT(*) AS [Value],
                    ROUND(AVG(BasicSalaryBhd), 3) AS AvgBasicBhd
                FROM dbo.Employees
                WHERE EmploymentStatus <> N''Exited''
                GROUP BY Grade
            ');

            EXEC(N'
                CREATE OR ALTER VIEW dbo.dash_view_MonthlyAllowanceBreakdown AS
                SELECT N''Housing'' AS Label, ROUND(ISNULL(SUM(HousingAllowanceBhd), 0), 3) AS [Value]
                FROM dbo.Employees WHERE EmploymentStatus <> N''Exited''
                UNION ALL
                SELECT N''Transport'' AS Label, ROUND(ISNULL(SUM(TransportAllowanceBhd), 0), 3) AS [Value]
                FROM dbo.Employees WHERE EmploymentStatus <> N''Exited''
                UNION ALL
                SELECT N''Other Fixed'' AS Label, ROUND(ISNULL(SUM(OtherAllowanceBhd), 0), 3) AS [Value]
                FROM dbo.Employees WHERE EmploymentStatus <> N''Exited''
                UNION ALL
                SELECT N''LMRA Expat Fees'' AS Label, ROUND(ISNULL(SUM(LmraMonthlyFeeBhd), 0), 3) AS [Value]
                FROM dbo.Employees WHERE EmploymentStatus <> N''Exited''
            ');

            EXEC(N'
                CREATE OR ALTER VIEW dbo.dash_view_ExpiringDocumentsSummary AS
                SELECT
                    DocumentType AS Label,
                    COUNT(*) AS [Value]
                FROM dbo.EmployeeDocuments
                WHERE IsCurrentVersion = 1
                  AND ExpiryDate <= DATEADD(DAY, AlertLeadDays, GETUTCDATE())
                GROUP BY DocumentType
            ');

            EXEC(N'
                CREATE OR ALTER PROCEDURE dbo.dash_sp_ActiveWorkforceSummary
                    @CompanyId INT = NULL,
                    @BranchId INT = NULL,
                    @BusinessUnitId INT = NULL
                AS
                BEGIN
                    SET NOCOUNT ON;
                    SELECT
                        COUNT(*) AS [Value],
                        CONCAT(
                            SUM(CASE WHEN Jurisdiction = N''Bahrain'' THEN 1 ELSE 0 END), N'' Bahrain • '',
                            SUM(CASE WHEN Jurisdiction = N''Kuwait'' THEN 1 ELSE 0 END), N'' Kuwait • '',
                            SUM(CASE WHEN IsGccNational = 1 THEN 1 ELSE 0 END), N'' GCC''
                        ) AS TrendText
                    FROM dbo.Employees
                    WHERE EmploymentStatus <> N''Exited''
                      AND (@CompanyId IS NULL OR CompanyId = @CompanyId)
                      AND (@BranchId IS NULL OR BranchId = @BranchId)
                      AND (@BusinessUnitId IS NULL OR BusinessUnitId = @BusinessUnitId);
                END
            ');

            EXEC(N'
                CREATE OR ALTER PROCEDURE dbo.dash_sp_PayrollAndCostOverview
                    @CompanyId INT = NULL,
                    @BranchId INT = NULL,
                    @BusinessUnitId INT = NULL
                AS
                BEGIN
                    SET NOCOUNT ON;
                    SELECT
                        ROUND(ISNULL(SUM(BasicSalaryBhd + HousingAllowanceBhd + TransportAllowanceBhd + OtherAllowanceBhd), 0), 3) AS [Value],
                        CONCAT(N''Active Staff: '', COUNT(*), N'' • Avg Gross: '', FORMAT(ISNULL(AVG(BasicSalaryBhd + HousingAllowanceBhd + TransportAllowanceBhd + OtherAllowanceBhd), 0), N''N3''), N'' BHD'') AS TrendText
                    FROM dbo.Employees
                    WHERE EmploymentStatus <> N''Exited''
                      AND (@CompanyId IS NULL OR CompanyId = @CompanyId)
                      AND (@BranchId IS NULL OR BranchId = @BranchId)
                      AND (@BusinessUnitId IS NULL OR BusinessUnitId = @BusinessUnitId);
                END
            ');

            EXEC(N'
                CREATE OR ALTER PROCEDURE dbo.dash_sp_DocumentComplianceAlerts
                    @CompanyId INT = NULL,
                    @BranchId INT = NULL,
                    @BusinessUnitId INT = NULL
                AS
                BEGIN
                    SET NOCOUNT ON;
                    SELECT
                        COUNT(*) AS [Value],
                        CONCAT(
                            SUM(CASE WHEN d.ExpiryDate < CAST(GETUTCDATE() AS DATE) THEN 1 ELSE 0 END), N'' Expired • '',
                            SUM(CASE WHEN d.ExpiryDate >= CAST(GETUTCDATE() AS DATE) THEN 1 ELSE 0 END), N'' Expiring Soon''
                        ) AS TrendText
                    FROM dbo.EmployeeDocuments d
                    INNER JOIN dbo.Employees e ON e.Id = d.EmployeeId
                    WHERE d.IsCurrentVersion = 1
                      AND e.EmploymentStatus <> N''Exited''
                      AND d.ExpiryDate <= DATEADD(DAY, d.AlertLeadDays, CAST(GETUTCDATE() AS DATE))
                      AND (@CompanyId IS NULL OR e.CompanyId = @CompanyId)
                      AND (@BranchId IS NULL OR e.BranchId = @BranchId)
                      AND (@BusinessUnitId IS NULL OR e.BusinessUnitId = @BusinessUnitId);
                END
            ');

            EXEC(N'
                CREATE OR ALTER PROCEDURE dbo.dash_sp_HeadcountByBusinessUnit
                    @CompanyId INT = NULL,
                    @BranchId INT = NULL,
                    @BusinessUnitId INT = NULL
                AS
                BEGIN
                    SET NOCOUNT ON;
                    SELECT
                        bu.UnitCode + N'' — '' + bu.UnitName AS Label,
                        COUNT(e.Id) AS [Value]
                    FROM dbo.BusinessUnits bu
                    LEFT JOIN dbo.Employees e ON e.BusinessUnitId = bu.Id
                        AND e.EmploymentStatus <> N''Exited''
                        AND (@CompanyId IS NULL OR e.CompanyId = @CompanyId)
                        AND (@BranchId IS NULL OR e.BranchId = @BranchId)
                    WHERE bu.IsActive = 1
                      AND (@BusinessUnitId IS NULL OR bu.Id = @BusinessUnitId)
                    GROUP BY bu.Id, bu.UnitCode, bu.UnitName
                    ORDER BY bu.Id;
                END
            ');");

        var authCfg = scope.ServiceProvider.GetRequiredService<ISystemAuthConfigService>();
        await authCfg.EnsureSeededAsync();

        var m1 = scope.ServiceProvider.GetRequiredService<IMilestone1Service>();
        await m1.EnsureMilestone1SeededAsync();

        var m2 = scope.ServiceProvider.GetRequiredService<IMilestone2Service>();
        await m2.EnsureMilestone2SeededAsync();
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

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapFallbackToFile("index.html");

app.Run();
