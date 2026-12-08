using System.Text.Json;
using Dapper;
using HRMS.Application.DTOs;
using HRMS.Application.Interfaces;
using HRMS.Domain.Entities;
using HRMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace HRMS.Infrastructure.Services;

/// <summary>
/// Hybrid Write-Behind Recent Menu Service:
/// - Fast Dapper single-row read on user Login (capped at 10 items per user).
/// - Single-row EF Core upsert when the frontend flushes on Page Idle, Tab Hide, Window Close, or Sign-Out.
/// </summary>
public class RecentMenusService : IRecentMenusService
{
    private const int DefaultRecentItems = 10;
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private readonly HrmsDbContext _db;
    private readonly IDapperConnectionFactory _dapper;

    public RecentMenusService(HrmsDbContext db, IDapperConnectionFactory dapper)
    {
        _db = db;
        _dapper = dapper;
    }

    private async Task<int> GetConfiguredLimitAsync()
    {
        try
        {
            using var conn = _dapper.CreateConnection();
            var limit = await conn.QueryFirstOrDefaultAsync<int?>(
                "SELECT TOP 1 RecentMenusLimit FROM dbo.AppUiSettings WHERE ScopeKey = @ScopeKey",
                new { ScopeKey = "GLOBAL_CORPORATE" }
            );
            return Math.Clamp(limit is null or <= 0 ? DefaultRecentItems : limit.Value, 1, 50);
        }
        catch
        {
            return DefaultRecentItems;
        }
    }

    public async Task<UserRecentMenusPayloadDto> GetUserRecentMenusAsync(string userId, CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(userId);
        var maxItems = await GetConfiguredLimitAsync();
        using var conn = _dapper.CreateConnection();
        var row = await conn.QueryFirstOrDefaultAsync<UserRecentMenuState>(
            "SELECT TOP 1 * FROM dbo.UserRecentMenuStates WHERE UserId = @UserId",
            new { UserId = normalizedUser }
        );

        if (row is null)
        {
            return new UserRecentMenusPayloadDto
            {
                UserId = normalizedUser,
                UserDisplayName = normalizedUser,
                Items = new List<RecentMenuEntryDto>(),
                UpdatedAtUtc = DateTime.UtcNow
            };
        }

        return new UserRecentMenusPayloadDto
        {
            UserId = row.UserId,
            UserDisplayName = row.UserDisplayName,
            Items = SafeDeserializeItems(row.RecentMenusJson, maxItems),
            UpdatedAtUtc = row.UpdatedAtUtc
        };
    }

    public async Task<UserRecentMenusPayloadDto> SaveUserRecentMenusAsync(
        string userId,
        UserRecentMenusPayloadDto dto,
        CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(string.IsNullOrWhiteSpace(userId) ? dto.UserId : userId);
        var maxItems = await GetConfiguredLimitAsync();

        // Deduplicate by (MenuId + BranchId), sort newest first, and cap strictly to SuperAdmin's configured limit (CR 10.2)
        var trimmed = (dto.Items ?? new List<RecentMenuEntryDto>())
            .Where(x => !string.IsNullOrWhiteSpace(x.MenuId))
            .GroupBy(x => $"{x.MenuId.Trim().ToLowerInvariant()}::{x.BranchId ?? 0}")
            .Select(g => g.OrderByDescending(i => i.AccessedAtUtc).First())
            .OrderByDescending(i => i.AccessedAtUtc)
            .Take(maxItems)
            .ToList();

        var entity = await _db.UserRecentMenuStates
            .FirstOrDefaultAsync(x => x.UserId == normalizedUser, ct);

        if (entity is null)
        {
            entity = new UserRecentMenuState { UserId = normalizedUser };
            _db.UserRecentMenuStates.Add(entity);
        }

        entity.UserDisplayName = string.IsNullOrWhiteSpace(dto.UserDisplayName)
            ? normalizedUser
            : dto.UserDisplayName.Trim();
        entity.RecentMenusJson = JsonSerializer.Serialize(trimmed, JsonOpts);
        entity.UpdatedAtUtc = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        return new UserRecentMenusPayloadDto
        {
            UserId = entity.UserId,
            UserDisplayName = entity.UserDisplayName,
            Items = trimmed,
            UpdatedAtUtc = entity.UpdatedAtUtc
        };
    }

    public async Task ClearUserRecentMenusAsync(string userId, CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(userId);
        var entity = await _db.UserRecentMenuStates
            .FirstOrDefaultAsync(x => x.UserId == normalizedUser, ct);

        if (entity is not null)
        {
            entity.RecentMenusJson = "[]";
            entity.UpdatedAtUtc = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
        }
    }

    public async Task<List<FavoriteMenuEntryDto>> GetUserFavoriteMenusAsync(string userId, CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(userId);
        using var conn = _dapper.CreateConnection();
        var rows = await conn.QueryAsync<UserFavoriteMenu>(@"
            SELECT Id, UserId, MenuId, Label, LabelAr, ParentLabel, CreatedAtUtc
            FROM dbo.UserFavoriteMenus
            WHERE UserId = @UserId
            ORDER BY CreatedAtUtc ASC, Id ASC
        ", new { UserId = normalizedUser });

        return rows.Select(r => new FavoriteMenuEntryDto
        {
            MenuId = r.MenuId,
            Label = r.Label,
            LabelAr = string.IsNullOrWhiteSpace(r.LabelAr) ? r.Label : r.LabelAr,
            ParentLabel = r.ParentLabel,
            CreatedAtUtc = r.CreatedAtUtc
        }).ToList();
    }

    public async Task<List<FavoriteMenuEntryDto>> ToggleUserFavoriteMenuAsync(
        string userId,
        ToggleFavoriteMenuRequestDto req,
        CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(userId);
        var cleanMenuId = (req.MenuId ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(cleanMenuId))
            return await GetUserFavoriteMenusAsync(normalizedUser, ct);

        var existing = await _db.UserFavoriteMenus
            .FirstOrDefaultAsync(x => x.UserId == normalizedUser && x.MenuId == cleanMenuId, ct);

        if (existing is not null)
        {
            _db.UserFavoriteMenus.Remove(existing);
        }
        else
        {
            var label = string.IsNullOrWhiteSpace(req.Label) ? cleanMenuId : req.Label.Trim();
            _db.UserFavoriteMenus.Add(new UserFavoriteMenu
            {
                UserId = normalizedUser,
                MenuId = cleanMenuId,
                Label = label,
                LabelAr = string.IsNullOrWhiteSpace(req.LabelAr) ? label : req.LabelAr.Trim(),
                ParentLabel = string.IsNullOrWhiteSpace(req.ParentLabel) ? null : req.ParentLabel.Trim(),
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync(ct);
        return await GetUserFavoriteMenusAsync(normalizedUser, ct);
    }

    public async Task<List<FavoriteMenuEntryDto>> RemoveUserFavoriteMenuAsync(
        string userId,
        string menuId,
        CancellationToken ct = default)
    {
        var normalizedUser = NormalizeUserId(userId);
        var cleanMenuId = (menuId ?? string.Empty).Trim();
        if (!string.IsNullOrEmpty(cleanMenuId))
        {
            var existing = await _db.UserFavoriteMenus
                .FirstOrDefaultAsync(x => x.UserId == normalizedUser && x.MenuId == cleanMenuId, ct);
            if (existing is not null)
            {
                _db.UserFavoriteMenus.Remove(existing);
                await _db.SaveChangesAsync(ct);
            }
        }
        return await GetUserFavoriteMenusAsync(normalizedUser, ct);
    }

    private static string NormalizeUserId(string? raw)
        => string.IsNullOrWhiteSpace(raw) ? "ADMIN-01" : raw.Trim().ToUpperInvariant();

    private static List<RecentMenuEntryDto> SafeDeserializeItems(string? json, int maxItems)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<RecentMenuEntryDto>();
        try
        {
            return (JsonSerializer.Deserialize<List<RecentMenuEntryDto>>(json, JsonOpts) ?? new List<RecentMenuEntryDto>())
                .OrderByDescending(x => x.AccessedAtUtc)
                .Take(maxItems)
                .ToList();
        }
        catch
        {
            return new List<RecentMenuEntryDto>();
        }
    }
}
