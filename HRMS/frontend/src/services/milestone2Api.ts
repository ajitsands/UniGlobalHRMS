import { getJwtAuthHeaders } from './authToken';

export interface ShiftDefinitionItem {
  id: number;
  shiftCode: string;
  shiftName: string;
  shiftNameAr: string;
  shiftType: 'Fixed' | 'Rotating' | 'Split' | string;
  startTime: string;
  endTime: string;
  splitSecondStartTime?: string | null;
  splitSecondEndTime?: string | null;
  breakMinutes: number;
  workingHoursPerDay: number;
  workingWeekPreset: 'SunThu' | 'SatThu' | 'Custom' | string;
  restDaysCsv: string;
  graceInMinutes: number;
  graceOutMinutes: number;
  overtimeAfterMinutes: number;
  latePenaltyPerHourFactor: number;
  ramadanReducedHours: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface EmployeeShiftAssignmentItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  shiftId: number;
  shiftCode: string;
  shiftName: string;
  workingWeekPreset: string;
  restDaysCsv: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  ramadanEligible: boolean;
}

export interface DepartmentShiftAssignmentItem {
  id: number;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  shiftId: number;
  shiftCode: string;
  shiftName: string;
  workingWeekPreset: string;
  restDaysCsv: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  ramadanEligible: boolean;
  activeEmployeeCount: number;
}

export interface ShiftRosterPlanItem {
  id: number;
  rosterCode: string;
  rosterName: string;
  departmentId?: number | null;
  departmentName: string;
  startDate: string;
  endDate: string;
  rotationIntervalDays: number;
  shiftSequenceIds: number[];
  shiftSequenceLabels: string[];
  weeklyOffDaysCsv: string;
  ramadanEligible: boolean;
  isActive: boolean;
  employeeIds: number[];
  employeeLabels: string[];
  updatedBy: string;
}

export interface RosterScheduleRowItem {
  id: number;
  cycleNumber: number;
  cycleLabel: string;
  fromDate: string;
  toDate: string;
  shiftId: number;
  shiftCode: string;
  shiftName: string;
  shiftTiming: string;
  weeklyOffDaysCsv: string;
  employeeSummary: string;
}

export interface RamadanPeriodItem {
  id: number;
  year: number;
  title: string;
  startDate: string;
  endDate: string;
  dailyCapHours: number;
  weeklyCapHours: number;
  isActive: boolean;
}

export interface BiometricDeviceItem {
  id: number;
  deviceCode: string;
  deviceName: string;
  brandMake: 'ZKTeco' | 'Hikvision' | 'Suprema' | 'Generic' | string;
  modelName: string;
  connectorMode:
    | 'ZKTeco_ADMS_Push'
    | 'Hikvision_ISAPI_Pull'
    | 'Suprema_BioStar_Pull'
    | 'Middleware_CSV_JSON_Push'
    | string;
  connectionProtocol: 'Push' | 'Pull' | 'Webhook' | 'CsvMiddleware' | string;
  ipAddress: string;
  port: number;
  apiEndpointUrl: string;
  apiSecretKey: string;
  branchId: number;
  branchName: string;
  locationLabel: string;
  pollIntervalMinutes: number;
  dedupWindowSeconds: number;
  isActive: boolean;
  lastSyncAtUtc?: string | null;
  lastSyncStatus: string;
}

export interface EmployeeDeviceMappingItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  biometricDeviceId?: number | null;
  deviceCode: string;
  deviceUserId: string;
  isActive: boolean;
}

export interface BiometricRawPunchItem {
  id: number;
  deviceCode: string;
  deviceUserId: string;
  employeeId?: number | null;
  employeeCode: string;
  employeeName: string;
  punchTimeLocal: string;
  punchDirection: string;
  captureSource: string;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel: string;
  isDuplicateIgnored: boolean;
  duplicateReason: string;
  processedStatus: string;
  rawPayloadNote?: string;
}

export interface AttendanceCsvRowItem {
  rowNumber: number;
  employeeCode: string;
  deviceUserId: string;
  deviceCode: string;
  attendanceDate: string;
  inTime: string;
  outTime: string;
  punchDirection: string;
  remarks: string;
}

export interface AttendanceCsvImportResult {
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
  importedPunchesCount: number;
  ignoredDuplicatesCount: number;
  statusMessage: string;
  errors: {
    rowNumber: number;
    employeeCode: string;
    fieldName: string;
    errorMessage: string;
  }[];
}

export interface DailyAttendanceLogItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  branchName: string;
  companyId: number;
  branchId: number;
  attendanceDate: string;
  shiftCode: string;
  shiftSource?: string;
  isRamadanDay: boolean;
  isRestDay: boolean;
  expectedHours: number;
  firstInTime?: string | null;
  lastOutTime?: string | null;
  workedHours: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overtimeHours: number;
  penaltyDeductionHours: number;
  attendanceStatus: string;
  missingPunchFlag: boolean;
  isLocked: boolean;
  remarks: string;
}

export interface AttendanceRegularizationItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  attendanceDate: string;
  requestType: string;
  requestedInTime?: string | null;
  requestedOutTime?: string | null;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  requestedBy: string;
  requestedAtUtc: string;
  reviewedBy?: string | null;
  reviewRemarks?: string | null;
}

export interface LeaveTypeItem {
  id: number;
  leaveCode: string;
  leaveName: string;
  leaveNameAr: string;
  applicableJurisdiction: string;
  applicableGradeCode: string;
  annualDaysEntitlement: number;
  monthlyAccrualDays: number;
  carryForwardMaxDays: number;
  carryForwardExpiryMonths: number;
  allowEncashment: boolean;
  requiresMedicalCertificateAfterDays: number;
  payRule: string;
  isPaid: boolean;
  allowHalfDay: boolean;
  isActive: boolean;
}

export interface EmployeeLeaveBalanceItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  joiningDate: string;
  leaveTypeId: number;
  leaveCode: string;
  leaveName: string;
  leaveYear: number;
  openingDays: number;
  accruedDays: number;
  carryForwardDays: number;
  takenDays: number;
  expiredDays: number;
  adjustmentDays: number;
  availableDays: number;
  lastAccruedMonth: string;
}

export interface LeaveRequestItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentId: number;
  departmentName: string;
  leaveTypeId: number;
  leaveCode: string;
  leaveName: string;
  fromDate: string;
  toDate: string;
  totalWorkingDays: number;
  reason: string;
  hasMedicalCertificate: boolean;
  medicalCertFileName?: string | null;
  hasClashWarning: boolean;
  clashDetails: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' | string;
  requestedBy: string;
  requestedAtUtc: string;
  reviewedBy?: string | null;
  reviewRemarks?: string | null;
}

export interface AttendancePeriodLockItem {
  id: number;
  companyId: number;
  companyName: string;
  branchId?: number | null;
  branchName: string;
  periodYear: number;
  periodMonth: number;
  cutOffDate: string;
  isLocked: boolean;
  lockedBy: string;
  lockedAtUtc?: string | null;
  notes: string;
}

function m2Headers(userName = 'SuperAdmin', role = 'SuperAdmin'): Record<string, string> {
  return getJwtAuthHeaders({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-User-Name': userName,
    'X-User-Role': role,
  });
}

async function readErr(res: Response, fallback: string): Promise<string> {
  try {
    const j = (await res.json()) as { message?: string };
    if (j?.message) return j.message;
  } catch {
    // ignore
  }
  return fallback;
}

export async function fetchShiftsApi(): Promise<ShiftDefinitionItem[]> {
  const res = await fetch(`/api/v1/milestone2/shifts?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load shifts.'));
  return (await res.json()) as ShiftDefinitionItem[];
}

export async function saveShiftApi(payload: Partial<ShiftDefinitionItem>): Promise<ShiftDefinitionItem[]> {
  const res = await fetch('/api/v1/milestone2/shifts', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save shift.'));
  return (await res.json()) as ShiftDefinitionItem[];
}

export async function fetchShiftAssignmentsApi(): Promise<EmployeeShiftAssignmentItem[]> {
  const res = await fetch(`/api/v1/milestone2/shift-assignments?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load shift assignments.'));
  return (await res.json()) as EmployeeShiftAssignmentItem[];
}

export async function assignEmployeeShiftApi(payload: {
  employeeId: number;
  shiftId: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  ramadanEligible: boolean;
}): Promise<EmployeeShiftAssignmentItem[]> {
  const res = await fetch('/api/v1/milestone2/shift-assignments', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to assign shift.'));
  return (await res.json()) as EmployeeShiftAssignmentItem[];
}

export async function deleteEmployeeShiftAssignmentApi(id: number): Promise<EmployeeShiftAssignmentItem[]> {
  const res = await fetch(`/api/v1/milestone2/shift-assignments/${id}`, {
    method: 'DELETE',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to remove employee shift override.'));
  return (await res.json()) as EmployeeShiftAssignmentItem[];
}

export async function fetchDepartmentShiftAssignmentsApi(): Promise<DepartmentShiftAssignmentItem[]> {
  const res = await fetch(`/api/v1/milestone2/department-shift-assignments?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load department shift assignments.'));
  return (await res.json()) as DepartmentShiftAssignmentItem[];
}

export async function assignDepartmentShiftApi(payload: {
  departmentId: number;
  shiftId: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  ramadanEligible: boolean;
  clearIndividualOverridesInDepartment: boolean;
}): Promise<DepartmentShiftAssignmentItem[]> {
  const res = await fetch('/api/v1/milestone2/department-shift-assignments', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to assign department shift.'));
  return (await res.json()) as DepartmentShiftAssignmentItem[];
}

export async function deleteDepartmentShiftAssignmentApi(id: number): Promise<DepartmentShiftAssignmentItem[]> {
  const res = await fetch(`/api/v1/milestone2/department-shift-assignments/${id}`, {
    method: 'DELETE',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete department shift assignment.'));
  return (await res.json()) as DepartmentShiftAssignmentItem[];
}

export async function fetchShiftRosterPlansApi(): Promise<ShiftRosterPlanItem[]> {
  const res = await fetch(`/api/v1/milestone2/rosters?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load shift rosters.'));
  return (await res.json()) as ShiftRosterPlanItem[];
}

export async function saveShiftRosterPlanApi(payload: {
  id?: number;
  rosterCode: string;
  rosterName: string;
  departmentId?: number | null;
  startDate: string;
  endDate: string;
  rotationIntervalDays: number;
  shiftSequenceIds: number[];
  weeklyOffDaysCsv: string;
  ramadanEligible: boolean;
  isActive: boolean;
  employeeIds: number[];
}): Promise<ShiftRosterPlanItem[]> {
  const res = await fetch('/api/v1/milestone2/rosters', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save shift roster.'));
  return (await res.json()) as ShiftRosterPlanItem[];
}

export async function deleteShiftRosterPlanApi(id: number): Promise<ShiftRosterPlanItem[]> {
  const res = await fetch(`/api/v1/milestone2/rosters/${id}`, {
    method: 'DELETE',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete shift roster.'));
  return (await res.json()) as ShiftRosterPlanItem[];
}

export async function fetchRosterSchedulePreviewApi(rosterId: number): Promise<RosterScheduleRowItem[]> {
  const res = await fetch(`/api/v1/milestone2/rosters/${rosterId}/schedule?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load roster schedule preview.'));
  return (await res.json()) as RosterScheduleRowItem[];
}

export async function fetchRamadanPeriodsApi(): Promise<RamadanPeriodItem[]> {
  const res = await fetch(`/api/v1/milestone2/ramadan-periods?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load Ramadan periods.'));
  return (await res.json()) as RamadanPeriodItem[];
}

export async function saveRamadanPeriodApi(payload: Partial<RamadanPeriodItem>): Promise<RamadanPeriodItem[]> {
  const res = await fetch('/api/v1/milestone2/ramadan-periods', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Ramadan period.'));
  return (await res.json()) as RamadanPeriodItem[];
}

export async function fetchBiometricDevicesApi(): Promise<BiometricDeviceItem[]> {
  const res = await fetch(`/api/v1/milestone2/devices?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load biometric devices.'));
  return (await res.json()) as BiometricDeviceItem[];
}

export async function saveBiometricDeviceApi(payload: Partial<BiometricDeviceItem>): Promise<BiometricDeviceItem[]> {
  const res = await fetch('/api/v1/milestone2/devices', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save biometric device.'));
  return (await res.json()) as BiometricDeviceItem[];
}

export async function deleteBiometricDeviceApi(id: number): Promise<BiometricDeviceItem[]> {
  const res = await fetch(`/api/v1/milestone2/devices/${id}`, {
    method: 'DELETE',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete device.'));
  return (await res.json()) as BiometricDeviceItem[];
}

export async function pollBiometricDeviceNowApi(id: number): Promise<BiometricDeviceItem> {
  const res = await fetch(`/api/v1/milestone2/devices/${id}/poll`, {
    method: 'POST',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Device poll failed.'));
  return (await res.json()) as BiometricDeviceItem;
}

export async function fetchDeviceMappingsApi(): Promise<EmployeeDeviceMappingItem[]> {
  const res = await fetch(`/api/v1/milestone2/device-mappings?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load device mappings.'));
  return (await res.json()) as EmployeeDeviceMappingItem[];
}

export async function saveDeviceMappingApi(payload: {
  id?: number | null;
  employeeId: number;
  biometricDeviceId?: number | null;
  deviceUserId: string;
  isActive: boolean;
}): Promise<EmployeeDeviceMappingItem[]> {
  const res = await fetch('/api/v1/milestone2/device-mappings', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save device mapping.'));
  return (await res.json()) as EmployeeDeviceMappingItem[];
}

export async function fetchRecentPunchesApi(top = 100): Promise<BiometricRawPunchItem[]> {
  const res = await fetch(`/api/v1/milestone2/punches?top=${top}&_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load raw punches.'));
  return (await res.json()) as BiometricRawPunchItem[];
}

export async function simulateDevicePunchesApi(
  punches: {
    deviceCode: string;
    deviceUserId: string;
    employeeCode?: string;
    punchTimeLocal: string;
    punchDirection: string;
    rawPayloadNote?: string;
  }[]
): Promise<BiometricRawPunchItem[]> {
  const res = await fetch('/api/v1/milestone2/punches/simulate', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(punches),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Punch ingestion failed.'));
  return (await res.json()) as BiometricRawPunchItem[];
}

export async function recordMobileGpsCheckInApi(payload: {
  employeeId: number;
  punchDirection: 'IN' | 'OUT' | 'BOTH';
  latitude: number;
  longitude: number;
  locationLabel: string;
  notes?: string;
  attendanceDate?: string;
  fixedInTime?: string;
  fixedOutTime?: string;
}): Promise<BiometricRawPunchItem> {
  const res = await fetch('/api/v1/milestone2/attendance/mobile-checkin', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Mobile check-in failed.'));
  return (await res.json()) as BiometricRawPunchItem;
}

export async function updateRawPunchApi(
  id: number,
  payload: {
    employeeId: number;
    punchDate: string;
    punchTime: string;
    punchDirection: 'IN' | 'OUT' | 'Auto' | string;
    latitude?: number | null;
    longitude?: number | null;
    locationLabel: string;
    notes?: string;
    isDuplicateIgnored?: boolean;
  }
): Promise<BiometricRawPunchItem> {
  const res = await fetch(`/api/v1/milestone2/punches/${id}`, {
    method: 'PUT',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to update punch record.'));
  return (await res.json()) as BiometricRawPunchItem;
}

export async function importAttendanceCsvApi(
  rows: AttendanceCsvRowItem[],
  commitValidRows: boolean
): Promise<AttendanceCsvImportResult> {
  const res = await fetch('/api/v1/milestone2/attendance/import-csv', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify({ rows, commitValidRows }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Attendance CSV import failed.'));
  return (await res.json()) as AttendanceCsvImportResult;
}

export async function fetchDailyAttendanceApi(filters?: {
  fromDate?: string;
  toDate?: string;
  employeeId?: number;
}): Promise<DailyAttendanceLogItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (filters?.fromDate) qs.set('fromDate', filters.fromDate);
  if (filters?.toDate) qs.set('toDate', filters.toDate);
  if (filters?.employeeId) qs.set('employeeId', String(filters.employeeId));
  const res = await fetch(`/api/v1/milestone2/attendance/daily?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load daily attendance.'));
  return (await res.json()) as DailyAttendanceLogItem[];
}

export async function reprocessDailyAttendanceApi(): Promise<DailyAttendanceLogItem[]> {
  const res = await fetch('/api/v1/milestone2/attendance/reprocess', {
    method: 'POST',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Reprocess failed.'));
  return (await res.json()) as DailyAttendanceLogItem[];
}

export async function fetchRegularizationsApi(employeeId?: number): Promise<AttendanceRegularizationItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (employeeId) qs.set('employeeId', String(employeeId));
  const res = await fetch(`/api/v1/milestone2/regularizations?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load regularizations.'));
  return (await res.json()) as AttendanceRegularizationItem[];
}

export async function createRegularizationApi(payload: {
  employeeId: number;
  attendanceDate: string;
  requestType: string;
  requestedInTime?: string;
  requestedOutTime?: string;
  reason: string;
}): Promise<AttendanceRegularizationItem[]> {
  const res = await fetch('/api/v1/milestone2/regularizations', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to submit regularization.'));
  return (await res.json()) as AttendanceRegularizationItem[];
}

export async function updateRegularizationApi(
  id: number,
  payload: {
    employeeId: number;
    attendanceDate: string;
    requestType: string;
    requestedInTime?: string;
    requestedOutTime?: string;
    reason: string;
  }
): Promise<AttendanceRegularizationItem[]> {
  const res = await fetch(`/api/v1/milestone2/regularizations/${id}`, {
    method: 'PUT',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to update regularization.'));
  return (await res.json()) as AttendanceRegularizationItem[];
}

export async function reviewRegularizationApi(
  id: number,
  approve: boolean,
  remarks: string
): Promise<AttendanceRegularizationItem[]> {
  const res = await fetch(`/api/v1/milestone2/regularizations/${id}/review`, {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify({ approve, remarks }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Review failed.'));
  return (await res.json()) as AttendanceRegularizationItem[];
}

export async function fetchPeriodLocksApi(): Promise<AttendancePeriodLockItem[]> {
  const res = await fetch(`/api/v1/milestone2/period-locks?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load period locks.'));
  return (await res.json()) as AttendancePeriodLockItem[];
}

export async function savePeriodLockApi(payload: {
  companyId: number;
  branchId?: number | null;
  periodYear: number;
  periodMonth: number;
  cutOffDate: string;
  isLocked: boolean;
  notes: string;
}): Promise<AttendancePeriodLockItem[]> {
  const res = await fetch('/api/v1/milestone2/period-locks', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save period lock.'));
  return (await res.json()) as AttendancePeriodLockItem[];
}

export async function fetchLeaveTypesApi(): Promise<LeaveTypeItem[]> {
  const res = await fetch(`/api/v1/milestone2/leave-types?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load leave types.'));
  return (await res.json()) as LeaveTypeItem[];
}

export async function saveLeaveTypeApi(payload: Partial<LeaveTypeItem>): Promise<LeaveTypeItem[]> {
  const res = await fetch('/api/v1/milestone2/leave-types', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save leave type.'));
  return (await res.json()) as LeaveTypeItem[];
}

export async function fetchLeaveBalancesApi(year?: number, employeeId?: number): Promise<EmployeeLeaveBalanceItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (year) qs.set('year', String(year));
  if (employeeId) qs.set('employeeId', String(employeeId));
  const res = await fetch(`/api/v1/milestone2/leave-balances?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load leave balances.'));
  return (await res.json()) as EmployeeLeaveBalanceItem[];
}

export async function runMonthlyAccrualApi(year: number, month: number): Promise<EmployeeLeaveBalanceItem[]> {
  const res = await fetch(`/api/v1/milestone2/leave-balances/accrue?year=${year}&month=${month}`, {
    method: 'POST',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to run monthly accrual.'));
  return (await res.json()) as EmployeeLeaveBalanceItem[];
}

export async function runYearEndCarryForwardApi(fromYear: number): Promise<EmployeeLeaveBalanceItem[]> {
  const res = await fetch(`/api/v1/milestone2/leave-balances/carry-forward?fromYear=${fromYear}`, {
    method: 'POST',
    headers: m2Headers(),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to run year-end carry-forward.'));
  return (await res.json()) as EmployeeLeaveBalanceItem[];
}

export async function fetchLeaveRequestsApi(employeeId?: number): Promise<LeaveRequestItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (employeeId) qs.set('employeeId', String(employeeId));
  const res = await fetch(`/api/v1/milestone2/leave-requests?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load leave requests.'));
  return (await res.json()) as LeaveRequestItem[];
}

export async function submitLeaveRequestApi(payload: {
  employeeId: number;
  leaveTypeId: number;
  fromDate: string;
  toDate: string;
  overrideDays?: number | null;
  reason: string;
  medicalCertFileName?: string | null;
  medicalCertContentType?: string | null;
  medicalCertBase64?: string | null;
}): Promise<LeaveRequestItem[]> {
  const res = await fetch('/api/v1/milestone2/leave-requests', {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to submit leave request.'));
  return (await res.json()) as LeaveRequestItem[];
}

export async function reviewLeaveRequestApi(
  id: number,
  approve: boolean,
  remarks: string
): Promise<LeaveRequestItem[]> {
  const res = await fetch(`/api/v1/milestone2/leave-requests/${id}/review`, {
    method: 'POST',
    headers: m2Headers(),
    body: JSON.stringify({ approve, remarks }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Leave review failed.'));
  return (await res.json()) as LeaveRequestItem[];
}
