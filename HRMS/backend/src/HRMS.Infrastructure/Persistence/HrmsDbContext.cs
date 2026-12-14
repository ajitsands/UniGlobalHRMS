using System.Text.Json;
using HRMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HRMS.Infrastructure.Persistence;

public class HrmsDbContext : DbContext
{
    public HrmsDbContext(DbContextOptions<HrmsDbContext> options) : base(options) { }

    public DbSet<AppUiSettings> AppUiSettings => Set<AppUiSettings>();
    public DbSet<DataAuditLog> DataAuditLogs => Set<DataAuditLog>();
    public DbSet<UserInteractionLog> UserInteractionLogs => Set<UserInteractionLog>();
    public DbSet<UserRecentMenuState> UserRecentMenuStates => Set<UserRecentMenuState>();
    public DbSet<UserFavoriteMenu> UserFavoriteMenus => Set<UserFavoriteMenu>();
    public DbSet<SystemDefaultValue> SystemDefaultValues => Set<SystemDefaultValue>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<BusinessUnit> BusinessUnits => Set<BusinessUnit>();
    public DbSet<AppUser> AppUsers => Set<AppUser>();
    public DbSet<UserBranchAllocation> UserBranchAllocations => Set<UserBranchAllocation>();
    public DbSet<UserOtpChallenge> UserOtpChallenges => Set<UserOtpChallenge>();

    // Milestone 1 (D-HRMS-M1) + Dynamic Menus + Customizable Dashboard
    public DbSet<NavigationMenu> NavigationMenus => Set<NavigationMenu>();
    public DbSet<UserMenuLayout> UserMenuLayouts => Set<UserMenuLayout>();
    public DbSet<DashboardWidgetDef> DashboardWidgets => Set<DashboardWidgetDef>();
    public DbSet<UserDashboardLayout> UserDashboardLayouts => Set<UserDashboardLayout>();
    public DbSet<FunctionClassDef> FunctionClasses => Set<FunctionClassDef>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<RbacRolePermission> RbacRolePermissions => Set<RbacRolePermission>();
    public DbSet<EmployeeMaster> Employees => Set<EmployeeMaster>();
    public DbSet<EmployeeDocument> EmployeeDocuments => Set<EmployeeDocument>();
    public DbSet<EmployeeProfileChangeRequest> EmployeeProfileChangeRequests => Set<EmployeeProfileChangeRequest>();
    public DbSet<EmployeeHistoryEvent> EmployeeHistoryEvents => Set<EmployeeHistoryEvent>();
    public DbSet<MasterNationality> MasterNationalities => Set<MasterNationality>();
    public DbSet<MasterJobTitle> MasterJobTitles => Set<MasterJobTitle>();
    public DbSet<MasterGrade> MasterGrades => Set<MasterGrade>();
    public DbSet<MasterAllowance> MasterAllowances => Set<MasterAllowance>();
    public DbSet<MasterGradeAllowance> MasterGradeAllowances => Set<MasterGradeAllowance>();
    public DbSet<EmployeeAllowanceItem> EmployeeAllowanceItems => Set<EmployeeAllowanceItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AppUiSettings>(e =>
        {
            e.ToTable("AppUiSettings");
            e.HasKey(x => x.Id);
            e.Property(x => x.ScopeKey).HasMaxLength(64).IsRequired();
            e.HasIndex(x => x.ScopeKey).IsUnique();
            e.Property(x => x.FontSizePx).HasPrecision(5, 2);
            e.Property(x => x.DateFormat).HasMaxLength(32);
            e.Property(x => x.TimeFormat).HasMaxLength(16);
            e.Property(x => x.CurrencyCode).HasMaxLength(16);
            e.Property(x => x.TimeZoneId).HasMaxLength(64);
            e.Property(x => x.CompanyLogoFileName).HasMaxLength(160);
            e.Property(x => x.CompanyLogoScope).HasMaxLength(40);
            e.Property(x => x.ServicePortalAccessMode).HasMaxLength(40);
            e.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<DataAuditLog>(e =>
        {
            e.ToTable("DataAuditLogs");
            e.HasKey(x => x.Id);
            e.Property(x => x.EntityName).HasMaxLength(120);
            e.Property(x => x.EntityId).HasMaxLength(64);
            e.Property(x => x.Action).HasMaxLength(20);
            e.Property(x => x.ChangedBy).HasMaxLength(100);
            e.HasIndex(x => x.ChangedAtUtc);
        });

        modelBuilder.Entity<UserInteractionLog>(e =>
        {
            e.ToTable("UserInteractionLogs");
            e.HasKey(x => x.Id);
            e.Property(x => x.UserName).HasMaxLength(100);
            e.Property(x => x.Role).HasMaxLength(50);
            e.Property(x => x.Module).HasMaxLength(100);
            e.Property(x => x.Action).HasMaxLength(120);
            e.Property(x => x.IpAddress).HasMaxLength(64);
            e.HasIndex(x => x.CreatedAtUtc);
        });

        modelBuilder.Entity<UserRecentMenuState>(e =>
        {
            e.ToTable("UserRecentMenuStates");
            e.HasKey(x => x.Id);
            e.Property(x => x.UserId).HasMaxLength(100).IsRequired();
            e.HasIndex(x => x.UserId).IsUnique();
            e.Property(x => x.UserDisplayName).HasMaxLength(150);
        });

        modelBuilder.Entity<UserFavoriteMenu>(e =>
        {
            e.ToTable("UserFavoriteMenus");
            e.HasKey(x => x.Id);
            e.Property(x => x.UserId).HasMaxLength(100).IsRequired();
            e.Property(x => x.MenuId).HasMaxLength(80).IsRequired();
            e.HasIndex(x => new { x.UserId, x.MenuId }).IsUnique();
            e.Property(x => x.Label).HasMaxLength(150);
            e.Property(x => x.LabelAr).HasMaxLength(150);
            e.Property(x => x.ParentLabel).HasMaxLength(150);
        });

        modelBuilder.Entity<SystemDefaultValue>(e =>
        {
            e.ToTable("SystemDefaultValues");
            e.HasKey(x => x.Id);
            e.Property(x => x.DefaultKey).HasMaxLength(80).IsRequired();
            e.HasIndex(x => x.DefaultKey).IsUnique();
            e.Property(x => x.ValueEn).HasMaxLength(600);
            e.Property(x => x.ValueAr).HasMaxLength(600);
            e.Property(x => x.Category).HasMaxLength(60);
            e.Property(x => x.Description).HasMaxLength(300);
            e.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<Company>(e =>
        {
            e.ToTable("Companies");
            e.HasKey(x => x.Id);
            e.Property(x => x.CompanyCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.CompanyCode).IsUnique();
            e.Property(x => x.CompanyName).HasMaxLength(200).IsRequired();
            e.Property(x => x.CompanyNameAr).HasMaxLength(200);
            e.Property(x => x.CrNumber).HasMaxLength(50);
        });

        modelBuilder.Entity<Branch>(e =>
        {
            e.ToTable("Branches");
            e.HasKey(x => x.Id);
            e.Property(x => x.BranchCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.BranchCode).IsUnique();
            e.Property(x => x.BranchName).HasMaxLength(160).IsRequired();
            e.Property(x => x.BranchNameAr).HasMaxLength(160);
            e.Property(x => x.City).HasMaxLength(100);
        });

        modelBuilder.Entity<BusinessUnit>(e =>
        {
            e.ToTable("BusinessUnits");
            e.HasKey(x => x.Id);
            e.Property(x => x.UnitCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.UnitCode).IsUnique();
            e.Property(x => x.UnitName).HasMaxLength(160).IsRequired();
            e.Property(x => x.UnitNameAr).HasMaxLength(160);
        });

        modelBuilder.Entity<AppUser>(e =>
        {
            e.ToTable("AppUsers");
            e.HasKey(x => x.Id);
            e.Property(x => x.StaffId).HasMaxLength(60).IsRequired();
            e.HasIndex(x => x.StaffId).IsUnique();
            e.Property(x => x.Email).HasMaxLength(160).IsRequired();
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.MobileNumber).HasMaxLength(32);
            e.Property(x => x.DisplayName).HasMaxLength(160).IsRequired();
            e.Property(x => x.DisplayNameAr).HasMaxLength(160);
            e.Property(x => x.Role).HasMaxLength(50);
            e.Property(x => x.RoleTitle).HasMaxLength(100);
            e.Property(x => x.PasswordHash).HasMaxLength(256);
            e.Property(x => x.PreferredColorHex).HasMaxLength(20);
            e.Property(x => x.LastVisitedMenuId).HasMaxLength(80);
        });

        modelBuilder.Entity<UserBranchAllocation>(e =>
        {
            e.ToTable("UserBranchAllocations");
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.UserId, x.BranchId }).IsUnique();
        });

        modelBuilder.Entity<UserOtpChallenge>(e =>
        {
            e.ToTable("UserOtpChallenges");
            e.HasKey(x => x.Id);
            e.Property(x => x.ChallengeToken).HasMaxLength(80).IsRequired();
            e.HasIndex(x => x.ChallengeToken).IsUnique();
            e.Property(x => x.OtpCode).HasMaxLength(16).IsRequired();
        });

        modelBuilder.Entity<NavigationMenu>(e =>
        {
            e.ToTable("NavigationMenus");
            e.HasKey(x => x.Id);
            e.Property(x => x.MenuKey).HasMaxLength(80).IsRequired();
            e.HasIndex(x => x.MenuKey).IsUnique();
            e.Property(x => x.ParentMenuKey).HasMaxLength(80);
            e.Property(x => x.LabelEn).HasMaxLength(120).IsRequired();
            e.Property(x => x.LabelAr).HasMaxLength(120);
            e.Property(x => x.IconName).HasMaxLength(60);
            e.Property(x => x.TargetModule).HasMaxLength(80);
            e.Property(x => x.CustomPageSubtitle).HasMaxLength(400);
            e.Property(x => x.AllowedRolesCsv).HasMaxLength(200);
            e.Property(x => x.CreatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<UserMenuLayout>(e =>
        {
            e.ToTable("UserMenuLayouts");
            e.HasKey(x => x.Id);
            e.Property(x => x.StaffId).HasMaxLength(60).IsRequired();
            e.HasIndex(x => x.StaffId).IsUnique();
        });

        modelBuilder.Entity<DashboardWidgetDef>(e =>
        {
            e.ToTable("DashboardWidgets");
            e.HasKey(x => x.Id);
            e.Property(x => x.WidgetKey).HasMaxLength(80).IsRequired();
            e.HasIndex(x => x.WidgetKey).IsUnique();
            e.Property(x => x.TitleEn).HasMaxLength(160).IsRequired();
            e.Property(x => x.TitleAr).HasMaxLength(160);
            e.Property(x => x.SubtitleEn).HasMaxLength(260);
            e.Property(x => x.SubtitleAr).HasMaxLength(260);
            e.Property(x => x.WidgetKind).HasMaxLength(30);
            e.Property(x => x.ChartType).HasMaxLength(30);
            e.Property(x => x.DataSourceKey).HasMaxLength(80);
            e.Property(x => x.UnitSuffix).HasMaxLength(30);
            e.Property(x => x.ThemeAccent).HasMaxLength(40);
            e.Property(x => x.IconName).HasMaxLength(60);
            e.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<UserDashboardLayout>(e =>
        {
            e.ToTable("UserDashboardLayouts");
            e.HasKey(x => x.Id);
            e.Property(x => x.StaffId).HasMaxLength(60).IsRequired();
            e.HasIndex(x => x.StaffId).IsUnique();
        });

        modelBuilder.Entity<FunctionClassDef>(e =>
        {
            e.ToTable("FunctionClasses");
            e.HasKey(x => x.Id);
            e.Property(x => x.ClassCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.ClassCode).IsUnique();
            e.Property(x => x.ClassName).HasMaxLength(160).IsRequired();
            e.Property(x => x.ClassNameAr).HasMaxLength(160);
            e.Property(x => x.Description).HasMaxLength(300);
        });

        modelBuilder.Entity<Department>(e =>
        {
            e.ToTable("Departments");
            e.HasKey(x => x.Id);
            e.Property(x => x.DepartmentCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.DepartmentCode).IsUnique();
            e.Property(x => x.DepartmentName).HasMaxLength(160).IsRequired();
            e.Property(x => x.DepartmentNameAr).HasMaxLength(160);
            e.Property(x => x.FunctionClass).HasMaxLength(40);
        });

        modelBuilder.Entity<RbacRolePermission>(e =>
        {
            e.ToTable("RbacRolePermissions");
            e.HasKey(x => x.Id);
            e.Property(x => x.RoleName).HasMaxLength(50).IsRequired();
            e.Property(x => x.ModuleKey).HasMaxLength(80).IsRequired();
            e.HasIndex(x => new { x.RoleName, x.ModuleKey }).IsUnique();
        });

        modelBuilder.Entity<EmployeeMaster>(e =>
        {
            e.ToTable("Employees");
            e.HasKey(x => x.Id);
            e.Property(x => x.EmployeeCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.EmployeeCode).IsUnique();
            e.Property(x => x.FirstName).HasMaxLength(100).IsRequired();
            e.Property(x => x.LastName).HasMaxLength(100);
            e.Property(x => x.FullNameAr).HasMaxLength(200);
            e.Property(x => x.Gender).HasMaxLength(20);
            e.Property(x => x.Nationality).HasMaxLength(80);
            e.Property(x => x.Jurisdiction).HasMaxLength(30);
            e.Property(x => x.CprOrCivilId).HasMaxLength(40);
            e.Property(x => x.PassportNumber).HasMaxLength(40);
            e.Property(x => x.Email).HasMaxLength(160);
            e.Property(x => x.MobileNumber).HasMaxLength(40);
            e.Property(x => x.Address).HasMaxLength(300);
            e.Property(x => x.FunctionClass).HasMaxLength(40);
            e.Property(x => x.JobTitle).HasMaxLength(140);
            e.Property(x => x.JobTitleAr).HasMaxLength(140);
            e.Property(x => x.Grade).HasMaxLength(20);
            e.Property(x => x.PromptCostCentreCode).HasMaxLength(40);
            e.Property(x => x.EmploymentType).HasMaxLength(40);
            e.Property(x => x.EmploymentStatus).HasMaxLength(40);
            e.Property(x => x.EmergencyContactName).HasMaxLength(140);
            e.Property(x => x.EmergencyContactRelation).HasMaxLength(60);
            e.Property(x => x.EmergencyContactPhone).HasMaxLength(40);
            e.Property(x => x.HighestQualification).HasMaxLength(160);
            e.Property(x => x.PreviousExperienceSummary).HasMaxLength(300);
            e.Property(x => x.PreviousExperienceYears).HasPrecision(6, 2);
            e.Property(x => x.MedicalInsuranceProvider).HasMaxLength(120);
            e.Property(x => x.MedicalPolicyNumber).HasMaxLength(80);
            e.Property(x => x.MedicalCoverCategory).HasMaxLength(80);
            e.Property(x => x.BankName).HasMaxLength(120);
            e.Property(x => x.BankSwiftOrBic).HasMaxLength(30);
            e.Property(x => x.IbanNumber).HasMaxLength(60);
            e.Property(x => x.BasicSalaryBhd).HasPrecision(18, 3);
            e.Property(x => x.HousingAllowanceBhd).HasPrecision(18, 3);
            e.Property(x => x.TransportAllowanceBhd).HasPrecision(18, 3);
            e.Property(x => x.OtherAllowanceBhd).HasPrecision(18, 3);
            e.Property(x => x.AnnualAirTicketAllowanceBhd).HasPrecision(18, 3);
            e.Property(x => x.TicketClass).HasMaxLength(40);
            e.Property(x => x.TicketDestinationSector).HasMaxLength(80);
            e.Property(x => x.GosiSioNumber).HasMaxLength(60);
            e.Property(x => x.LmraPermitNumber).HasMaxLength(60);
            e.Property(x => x.LmraMonthlyFeeBhd).HasPrecision(18, 3);
            e.Property(x => x.StandardMonthlyHours).HasPrecision(10, 2);
            e.Property(x => x.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<EmployeeDocument>(e =>
        {
            e.ToTable("EmployeeDocuments");
            e.HasKey(x => x.Id);
            e.Property(x => x.DocumentType).HasMaxLength(60).IsRequired();
            e.Property(x => x.CustomDocumentTitle).HasMaxLength(160);
            e.Property(x => x.DocumentNumber).HasMaxLength(80);
            e.Property(x => x.HolderType).HasMaxLength(30);
            e.Property(x => x.DependantName).HasMaxLength(140);
            e.Property(x => x.RenewalStatus).HasMaxLength(40);
            e.Property(x => x.RenewalCostBhd).HasPrecision(18, 3);
            e.Property(x => x.FileName).HasMaxLength(200);
            e.Property(x => x.FileContentType).HasMaxLength(100);
            e.Property(x => x.UploadedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<EmployeeProfileChangeRequest>(e =>
        {
            e.ToTable("EmployeeProfileChangeRequests");
            e.HasKey(x => x.Id);
            e.Property(x => x.FieldName).HasMaxLength(60).IsRequired();
            e.Property(x => x.OldValue).HasMaxLength(400);
            e.Property(x => x.RequestedNewValue).HasMaxLength(400);
            e.Property(x => x.Status).HasMaxLength(30);
            e.Property(x => x.RequestedBy).HasMaxLength(100);
            e.Property(x => x.ReviewedBy).HasMaxLength(100);
            e.Property(x => x.ReviewRemarks).HasMaxLength(300);
        });

        modelBuilder.Entity<EmployeeHistoryEvent>(e =>
        {
            e.ToTable("EmployeeHistoryEvents");
            e.HasKey(x => x.Id);
            e.Property(x => x.EventType).HasMaxLength(50).IsRequired();
            e.Property(x => x.EventTitle).HasMaxLength(180).IsRequired();
            e.Property(x => x.EventDescription).HasMaxLength(500);
            e.Property(x => x.RecordedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<MasterNationality>(e =>
        {
            e.ToTable("MasterNationalities");
            e.HasKey(x => x.Id);
            e.Property(x => x.NationalityCode).HasMaxLength(20).IsRequired();
            e.HasIndex(x => x.NationalityCode).IsUnique();
            e.Property(x => x.NationalityName).HasMaxLength(100).IsRequired();
            e.Property(x => x.NationalityNameAr).HasMaxLength(100);
            e.Property(x => x.CountryName).HasMaxLength(120);
            e.Property(x => x.DefaultJurisdiction).HasMaxLength(30);
        });

        modelBuilder.Entity<MasterJobTitle>(e =>
        {
            e.ToTable("MasterJobTitles");
            e.HasKey(x => x.Id);
            e.Property(x => x.JobCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.JobCode).IsUnique();
            e.Property(x => x.JobTitleEn).HasMaxLength(140).IsRequired();
            e.Property(x => x.JobTitleAr).HasMaxLength(140);
            e.Property(x => x.FunctionClass).HasMaxLength(40);
            e.Property(x => x.DefaultGradeCode).HasMaxLength(20);
        });

        modelBuilder.Entity<MasterGrade>(e =>
        {
            e.ToTable("MasterGrades");
            e.HasKey(x => x.Id);
            e.Property(x => x.GradeCode).HasMaxLength(20).IsRequired();
            e.HasIndex(x => x.GradeCode).IsUnique();
            e.Property(x => x.GradeName).HasMaxLength(100).IsRequired();
            e.Property(x => x.GradeNameAr).HasMaxLength(100);
            e.Property(x => x.MinBasicBhd).HasPrecision(18, 3);
            e.Property(x => x.MaxBasicBhd).HasPrecision(18, 3);
        });

        modelBuilder.Entity<MasterAllowance>(e =>
        {
            e.ToTable("MasterAllowances");
            e.HasKey(x => x.Id);
            e.Property(x => x.AllowanceCode).HasMaxLength(40).IsRequired();
            e.HasIndex(x => x.AllowanceCode).IsUnique();
            e.Property(x => x.AllowanceName).HasMaxLength(120).IsRequired();
            e.Property(x => x.AllowanceNameAr).HasMaxLength(120);
            e.Property(x => x.Category).HasMaxLength(30);
            e.Property(x => x.DefaultAmountBhd).HasPrecision(18, 3);
            e.Property(x => x.LeavePolicyNote).HasMaxLength(200);
        });

        modelBuilder.Entity<EmployeeAllowanceItem>(e =>
        {
            e.ToTable("EmployeeAllowanceItems");
            e.HasKey(x => x.Id);
            e.Property(x => x.AllowanceCode).HasMaxLength(40);
            e.Property(x => x.AllowanceName).HasMaxLength(120);
            e.Property(x => x.Category).HasMaxLength(30);
            e.Property(x => x.AmountBhd).HasPrecision(18, 3);
        });

        modelBuilder.Entity<MasterGradeAllowance>(e =>
        {
            e.ToTable("MasterGradeAllowances");
            e.HasKey(x => x.Id);
            e.Property(x => x.GradeCode).HasMaxLength(20).IsRequired();
            e.HasIndex(x => new { x.GradeCode, x.MasterAllowanceId }).IsUnique();
            e.Property(x => x.AmountBhd).HasPrecision(18, 3);
        });
    }

    /// <summary>
    /// Automatically captures Old &amp; New values for every INSERT/UPDATE/DELETE into DataAuditLogs (Req 3.8.02).
    /// </summary>
    public async Task<int> SaveChangesWithAuditAsync(string changedBy, CancellationToken ct = default)
    {
        var pendingAudits = new List<DataAuditLog>();
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.Entity is DataAuditLog || entry.Entity is UserInteractionLog || entry.Entity is UserRecentMenuState) continue;
            if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted)) continue;

            var oldValues = new Dictionary<string, object?>();
            var newValues = new Dictionary<string, object?>();

            foreach (var prop in entry.Properties)
            {
                bool isLargeBlob = prop.Metadata.Name == nameof(EmployeeDocument.FileDataBase64) ||
                                   prop.Metadata.Name == nameof(HRMS.Domain.Entities.AppUiSettings.CompanyLogoBase64);
                object? FormatVal(object? val) =>
                    isLargeBlob && val is string s && s.Length > 0 ? $"[Attached File ({s.Length} chars)]" : val;

                if (entry.State == EntityState.Added)
                {
                    newValues[prop.Metadata.Name] = FormatVal(prop.CurrentValue);
                }
                else if (entry.State == EntityState.Deleted)
                {
                    oldValues[prop.Metadata.Name] = FormatVal(prop.OriginalValue);
                }
                else if (prop.IsModified && !Equals(prop.OriginalValue, prop.CurrentValue))
                {
                    oldValues[prop.Metadata.Name] = FormatVal(prop.OriginalValue);
                    newValues[prop.Metadata.Name] = FormatVal(prop.CurrentValue);
                }
            }

            if (entry.State == EntityState.Modified && newValues.Count == 0) continue;

            var keyProp = entry.Properties.FirstOrDefault(p => p.Metadata.IsPrimaryKey());
            pendingAudits.Add(new DataAuditLog
            {
                EntityName = entry.Metadata.ClrType.Name,
                EntityId = keyProp?.CurrentValue?.ToString() ?? "0",
                Action = entry.State switch
                {
                    EntityState.Added => "INSERT",
                    EntityState.Modified => "UPDATE",
                    _ => "DELETE"
                },
                OldValuesJson = oldValues.Count > 0 ? JsonSerializer.Serialize(oldValues) : null,
                NewValuesJson = newValues.Count > 0 ? JsonSerializer.Serialize(newValues) : null,
                ChangedBy = changedBy,
                ChangedAtUtc = DateTime.UtcNow
            });
        }

        if (pendingAudits.Count > 0)
        {
            DataAuditLogs.AddRange(pendingAudits);
        }

        return await base.SaveChangesAsync(ct);
    }
}
