using HRMS.Application.DTOs;
using HRMS.Domain.Entities;

namespace HRMS.Application.Interfaces;

public interface IUiSettingsService
{
    Task<AppUiSettingsDto> GetGlobalSettingsAsync(CancellationToken ct = default);
    Task<AppUiSettingsDto> SaveGlobalSettingsAsync(AppUiSettingsDto dto, string updatedBy, CancellationToken ct = default);
}

public interface IAuditReportService
{
    Task LogInteractionAsync(CreateUserInteractionDto dto, string? ipAddress, CancellationToken ct = default);
    Task<IEnumerable<DataAuditLog>> GetRecentDataAuditsAsync(int top = 50, CancellationToken ct = default);
    Task<IEnumerable<UserInteractionLog>> GetRecentInteractionsAsync(int top = 50, CancellationToken ct = default);
}

public interface IRecentMenusService
{
    Task<UserRecentMenusPayloadDto> GetUserRecentMenusAsync(string userId, CancellationToken ct = default);
    Task<UserRecentMenusPayloadDto> SaveUserRecentMenusAsync(string userId, UserRecentMenusPayloadDto dto, CancellationToken ct = default);
    Task ClearUserRecentMenusAsync(string userId, CancellationToken ct = default);

    // Per-User Favorite Menus in SQL Server (Client Follow-up CR 10.1)
    Task<List<FavoriteMenuEntryDto>> GetUserFavoriteMenusAsync(string userId, CancellationToken ct = default);
    Task<List<FavoriteMenuEntryDto>> ToggleUserFavoriteMenuAsync(string userId, ToggleFavoriteMenuRequestDto req, CancellationToken ct = default);
    Task<List<FavoriteMenuEntryDto>> RemoveUserFavoriteMenuAsync(string userId, string menuId, CancellationToken ct = default);
}
