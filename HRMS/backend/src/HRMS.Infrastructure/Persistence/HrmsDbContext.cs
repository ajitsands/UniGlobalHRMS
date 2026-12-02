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
    public DbSet<SystemDefaultValue> SystemDefaultValues => Set<SystemDefaultValue>();
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<BusinessUnit> BusinessUnits => Set<BusinessUnit>();
    public DbSet<AppUser> AppUsers => Set<AppUser>();
    public DbSet<UserBranchAllocation> UserBranchAllocations => Set<UserBranchAllocation>();
    public DbSet<UserOtpChallenge> UserOtpChallenges => Set<UserOtpChallenge>();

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
                if (entry.State == EntityState.Added)
                {
                    newValues[prop.Metadata.Name] = prop.CurrentValue;
                }
                else if (entry.State == EntityState.Deleted)
                {
                    oldValues[prop.Metadata.Name] = prop.OriginalValue;
                }
                else if (prop.IsModified && !Equals(prop.OriginalValue, prop.CurrentValue))
                {
                    oldValues[prop.Metadata.Name] = prop.OriginalValue;
                    newValues[prop.Metadata.Name] = prop.CurrentValue;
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
