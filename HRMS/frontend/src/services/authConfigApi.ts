import { setStoredJwtToken } from './authToken';

export interface SystemDefaultValueItem {
  key: string;
  valueEn: string;
  valueAr: string;
  category: string;
  description: string;
}

export interface LiveSystemCounts {
  activeCompanies: number;
  activeBranches: number;
  activeBusinessUnits: number;
  activeUsers: number;
}

export interface PublicBootstrapConfig {
  defaults: Record<string, SystemDefaultValueItem>;
  counts: LiveSystemCounts;
  companyLogoBase64?: string | null;
  companyLogoScope?: 'InnerOnly' | 'BothInnerAndLogin' | string;
  servicePortalAccessMode?: 'AllByDefault' | 'IndividualPermission' | string;
}

export interface AllocatedBranchItem {
  branchId: number;
  branchCode: string;
  branchName: string;
  branchNameAr: string;
  city: string;
  isHeadOffice: boolean;
  isDefault: boolean;
  companyId: number;
  companyCode: string;
  companyName: string;
  companyNameAr: string;
}

export interface AuthenticatedUserResponse {
  userDbId: number;
  userId: string;
  email: string;
  displayName: string;
  displayNameAr: string;
  role: 'SuperAdmin' | 'HRManager' | 'PayrollManager' | 'Employee' | string;
  roleTitle: string;
  canCustomizeTheme: boolean;
  hasServicePortalAccess?: boolean;
  servicePortalAccessMode?: 'AllByDefault' | 'IndividualPermission' | string;
  preferredColorHex?: string | null;
  preferredBranchId?: number | null;
  lastVisitedMenuId?: string | null;
  accessToken?: string;
  allocatedBranches: AllocatedBranchItem[];
}

export interface OtpIdentifyResponse {
  lookupToken: string;
  maskedStaffId: string;
  maskedMobile: string;
  mobileCountryCode: string;
  maskedEmail: string;
  hasRegisteredMobile: boolean;
  missingMobileMessage?: string | null;
}

export interface OtpSendResponse {
  challengeToken: string;
  maskedDestination: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  deliveryChannel: string;
  testingOtpCode?: string | null;
}

export interface BranchOverviewItem {
  branchId: number;
  branchCode: string;
  branchName: string;
  branchNameAr: string;
  city: string;
  isHeadOffice: boolean;
  isActive: boolean;
  companyId: number;
  companyName: string;
  crNumber: string;
  allocatedStaffCount: number;
  allocatedUserIds?: number[];
  allocatedStaffNames?: string[];
}

export interface CompanyOptionItem {
  companyId: number;
  companyCode: string;
  companyName: string;
  companyNameAr: string;
  crNumber: string;
  isActive: boolean;
}

export interface SaveBranchPayload {
  branchId?: number | null;
  companyId: number;
  branchCode: string;
  branchName: string;
  branchNameAr: string;
  city: string;
  isHeadOffice: boolean;
  isActive: boolean;
}

export interface StaffBranchAssignmentItem {
  userDbId: number;
  staffId: string;
  displayName: string;
  displayNameAr: string;
  email: string;
  mobileNumber?: string | null;
  role: string;
  roleTitle: string;
  canCustomizeTheme?: boolean;
  hasServicePortalAccess?: boolean;
  isActive: boolean;
  defaultBranchId?: number | null;
  allocatedBranchIds: number[];
  allocatedBranchNames: string[];
}

export interface SaveEmployeePayload {
  userDbId?: number | null;
  staffId: string;
  displayName: string;
  displayNameAr: string;
  email: string;
  mobileNumber?: string | null;
  role: string;
  roleTitle: string;
  password?: string | null;
  canCustomizeTheme: boolean;
  hasServicePortalAccess?: boolean;
  isActive: boolean;
  branchIds?: number[];
  defaultBranchId?: number | null;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    if (text) {
      const json = JSON.parse(text) as { message?: string; detail?: string; title?: string };
      if (json?.message) return json.message;
      if (json?.detail) return json.detail;
    }
  } catch {
    // ignore JSON parse failure
  }
  if (res.status === 404) {
    return 'Backend API on port 5050 is running an older build (HTTP 404). Please restart the .NET 8 API or run Start_Local_5173.bat.';
  }
  if (res.status >= 500) {
    return `Cannot reach PROMPT HRMS Backend API / SQL Server (HTTP ${res.status}). Please verify port 5050 and SQL Server are running.`;
  }
  return fallback;
}

export async function fetchPublicBootstrapConfig(): Promise<PublicBootstrapConfig | null> {
  try {
    const res = await fetch(`/api/v1/public-config?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicBootstrapConfig;
  } catch {
    return null;
  }
}

export async function fetchAllDefaultValues(): Promise<SystemDefaultValueItem[]> {
  const res = await fetch(`/api/v1/default-values?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Unable to load System Default Values from SQL Server.');
  return (await res.json()) as SystemDefaultValueItem[];
}

export async function saveAllDefaultValues(
  items: SystemDefaultValueItem[],
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<SystemDefaultValueItem[]> {
  const res = await fetch('/api/v1/default-values', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Role': role,
      'X-User-Name': userName,
    },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to save Default Values to SQL Server.'));
  }
  return (await res.json()) as SystemDefaultValueItem[];
}

export async function fetchBranchesOverview(): Promise<BranchOverviewItem[]> {
  const res = await fetch(`/api/v1/branches?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Unable to load Branches.');
  return (await res.json()) as BranchOverviewItem[];
}

export async function fetchCompaniesList(): Promise<CompanyOptionItem[]> {
  const res = await fetch(`/api/v1/companies?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Unable to load Companies.');
  return (await res.json()) as CompanyOptionItem[];
}

export async function saveBranchApi(
  payload: SaveBranchPayload,
  userName = 'SuperAdmin'
): Promise<BranchOverviewItem[]> {
  const res = await fetch('/api/v1/branches', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to save branch.'));
  }
  return (await res.json()) as BranchOverviewItem[];
}

export async function toggleBranchStatusApi(
  branchId: number,
  isActive: boolean,
  userName = 'SuperAdmin'
): Promise<BranchOverviewItem[]> {
  const res = await fetch(`/api/v1/branches/${branchId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update branch status.'));
  }
  return (await res.json()) as BranchOverviewItem[];
}

export async function deleteBranchApi(
  branchId: number,
  userName = 'SuperAdmin'
): Promise<BranchOverviewItem[]> {
  const res = await fetch(`/api/v1/branches/${branchId}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'X-User-Name': userName,
    },
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete branch.'));
  }
  return (await res.json()) as BranchOverviewItem[];
}

export async function fetchStaffBranchAssignments(): Promise<StaffBranchAssignmentItem[]> {
  const res = await fetch(`/api/v1/branch-assignments?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Unable to load employee branch assignments.');
  return (await res.json()) as StaffBranchAssignmentItem[];
}

export async function saveEmployeeApi(
  payload: SaveEmployeePayload,
  userName = 'SuperAdmin'
): Promise<StaffBranchAssignmentItem[]> {
  const res = await fetch('/api/v1/employees', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to save employee.'));
  }
  return (await res.json()) as StaffBranchAssignmentItem[];
}

export async function toggleEmployeeStatusApi(
  userDbId: number,
  isActive: boolean,
  userName = 'SuperAdmin'
): Promise<StaffBranchAssignmentItem[]> {
  const res = await fetch(`/api/v1/employees/${userDbId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify({ isActive }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update employee status.'));
  }
  return (await res.json()) as StaffBranchAssignmentItem[];
}

export async function deleteEmployeeApi(
  userDbId: number,
  userName = 'SuperAdmin'
): Promise<StaffBranchAssignmentItem[]> {
  const res = await fetch(`/api/v1/employees/${userDbId}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'X-User-Name': userName,
    },
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete employee.'));
  }
  return (await res.json()) as StaffBranchAssignmentItem[];
}

export async function assignEmployeesToBranchApi(
  branchId: number,
  userDbIds: number[],
  userName = 'SuperAdmin'
): Promise<BranchOverviewItem[]> {
  const res = await fetch(`/api/v1/branches/${branchId}/employees`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify({ userDbIds }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to assign employees to branch.'));
  }
  return (await res.json()) as BranchOverviewItem[];
}

export async function assignBranchesToEmployeeApi(
  userDbId: number,
  branchIds: number[],
  defaultBranchId?: number | null,
  userName = 'SuperAdmin'
): Promise<StaffBranchAssignmentItem[]> {
  const res = await fetch(`/api/v1/employees/${userDbId}/branches`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-User-Name': userName,
    },
    body: JSON.stringify({ branchIds, defaultBranchId }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update employee branch assignments.'));
  }
  return (await res.json()) as StaffBranchAssignmentItem[];
}

export async function loginWithPasswordApi(
  identifier: string,
  password: string
): Promise<AuthenticatedUserResponse> {
  const res = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Invalid User ID / Email or Password.'));
  }
  const user = (await res.json()) as AuthenticatedUserResponse;
  if (user?.accessToken) {
    setStoredJwtToken(user.accessToken);
  }
  return user;
}

export async function fetchUserProfileApi(staffId: string): Promise<AuthenticatedUserResponse | null> {
  try {
    const res = await fetch(`/api/v1/auth/users/${encodeURIComponent(staffId)}?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as AuthenticatedUserResponse;
  } catch {
    return null;
  }
}

export async function identifyStaffForOtpApi(identifier: string): Promise<OtpIdentifyResponse> {
  const res = await fetch('/api/v1/auth/otp/identify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ identifier }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'No active staff record was found for that Staff ID or Email.'));
  }
  return (await res.json()) as OtpIdentifyResponse;
}

export async function sendOtpChallengeApi(lookupToken: string): Promise<OtpSendResponse> {
  const res = await fetch('/api/v1/auth/otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ lookupToken }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to send verification code.'));
  }
  return (await res.json()) as OtpSendResponse;
}

export async function verifyOtpChallengeApi(
  challengeToken: string,
  otpCode: string
): Promise<AuthenticatedUserResponse> {
  const res = await fetch('/api/v1/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ challengeToken, otpCode }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Invalid or expired 6-digit verification code.'));
  }
  const user = (await res.json()) as AuthenticatedUserResponse;
  if (user?.accessToken) {
    setStoredJwtToken(user.accessToken);
  }
  return user;
}

export async function updateUserSessionPreferencesApi(
  staffId: string,
  payload: {
    lastVisitedMenuId?: string;
    preferredBranchId?: number;
    preferredColorHex?: string;
  },
  keepalive = false
): Promise<boolean> {
  try {
    const res = await fetch(`/api/v1/auth/users/${encodeURIComponent(staffId)}/preferences`, {
      method: 'PUT',
      keepalive,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function setUserDefaultBranchApi(
  staffId: string,
  defaultBranchId: number | null
): Promise<AuthenticatedUserResponse> {
  const res = await fetch(`/api/v1/auth/users/${encodeURIComponent(staffId)}/default-branch`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ defaultBranchId }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Unable to update default branch.'));
  }
  const user = (await res.json()) as AuthenticatedUserResponse;
  if (user?.accessToken) {
    setStoredJwtToken(user.accessToken);
  }
  return user;
}

export async function changeUserPasswordApi(
  staffId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await fetch(`/api/v1/auth/users/${encodeURIComponent(staffId)}/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Current password is incorrect.'));
  }
}

export async function resetUserPasswordWithOtpApi(
  challengeToken: string,
  otpCode: string,
  newPassword: string
): Promise<void> {
  const res = await fetch('/api/v1/auth/otp/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeToken, otpCode, newPassword }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Invalid or expired OTP code.'));
  }
}
