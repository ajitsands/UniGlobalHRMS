using HRMS.Application.DTOs;

namespace HRMS.Application.Interfaces;

public interface ISystemAuthConfigService
{
    Task EnsureSeededAsync(CancellationToken ct = default);
    Task<PublicBootstrapConfigDto> GetPublicBootstrapConfigAsync(CancellationToken ct = default);
    Task<List<SystemDefaultValueDto>> GetAllDefaultValuesAsync(CancellationToken ct = default);
    Task<List<SystemDefaultValueDto>> SaveDefaultValuesAsync(List<SystemDefaultValueDto> items, string updatedBy, CancellationToken ct = default);
    Task<List<BranchOverviewItemDto>> GetBranchesOverviewAsync(CancellationToken ct = default);
    Task<List<CompanyItemDto>> GetCompaniesAsync(CancellationToken ct = default);
    Task<List<BranchOverviewItemDto>> SaveBranchAsync(SaveBranchRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<BranchOverviewItemDto>> SetBranchActiveStatusAsync(int branchId, bool isActive, string updatedBy, CancellationToken ct = default);
    Task<List<BranchOverviewItemDto>> DeleteBranchAsync(int branchId, string updatedBy, CancellationToken ct = default);

    Task<List<StaffBranchAssignmentItemDto>> GetStaffBranchAssignmentsAsync(CancellationToken ct = default);
    Task<List<StaffBranchAssignmentItemDto>> SaveEmployeeAsync(SaveEmployeeRequestDto req, string updatedBy, CancellationToken ct = default);
    Task<List<StaffBranchAssignmentItemDto>> SetEmployeeActiveStatusAsync(int userDbId, bool isActive, string updatedBy, CancellationToken ct = default);
    Task<List<StaffBranchAssignmentItemDto>> DeleteEmployeeAsync(int userDbId, string updatedBy, CancellationToken ct = default);
    Task<List<BranchOverviewItemDto>> AssignEmployeesToBranchAsync(int branchId, List<int> userDbIds, string updatedBy, CancellationToken ct = default);
    Task<List<StaffBranchAssignmentItemDto>> AssignBranchesToEmployeeAsync(int userDbId, List<int> branchIds, int? defaultBranchId, string updatedBy, CancellationToken ct = default);

    Task<AuthenticatedUserDto?> AuthenticatePasswordAsync(string identifier, string password, CancellationToken ct = default);
    Task<AuthenticatedUserDto?> GetAuthenticatedUserProfileAsync(string staffId, CancellationToken ct = default);
    Task<OtpIdentifyResponseDto?> IdentifyForOtpAsync(string identifier, CancellationToken ct = default);
    Task<OtpSendResponseDto> SendOtpChallengeAsync(string lookupToken, CancellationToken ct = default);
    Task<AuthenticatedUserDto?> VerifyOtpChallengeAsync(string challengeToken, string otpCode, CancellationToken ct = default);

    Task<bool> UpdateUserPreferencesAsync(string staffId, UserSessionPreferencesUpdateDto dto, CancellationToken ct = default);
    Task<AuthenticatedUserDto?> SetUserDefaultBranchAsync(string staffId, int? defaultBranchId, CancellationToken ct = default);
    Task<bool> ChangeUserPasswordAsync(string staffId, string currentPassword, string newPassword, CancellationToken ct = default);
    Task<bool> ResetPasswordWithOtpAsync(string challengeToken, string otpCode, string newPassword, CancellationToken ct = default);
    Task<bool> ResetUserPasswordDirectAsync(string identifier, string newPassword, CancellationToken ct = default);
}
