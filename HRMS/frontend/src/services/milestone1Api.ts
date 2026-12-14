export interface NavigationMenuDto {
  id: number;
  menuKey: string;
  parentMenuKey?: string | null;
  labelEn: string;
  labelAr: string;
  iconName: string;
  targetModule: string;
  customPageSubtitle?: string | null;
  sortOrder: number;
  allowedRolesCsv: string;
  isSystemCore: boolean;
  isActive: boolean;
  children?: NavigationMenuDto[];
}

export interface SaveNavigationMenuPayload {
  id?: number | null;
  menuKey: string;
  parentMenuKey?: string | null;
  labelEn: string;
  labelAr: string;
  iconName: string;
  targetModule: string;
  customPageSubtitle?: string | null;
  sortOrder: number;
  allowedRolesCsv: string;
  isActive: boolean;
}

export interface MenuReorderSlot {
  menuKey: string;
  parentMenuKey?: string | null;
  sortOrder: number;
}

export interface ChartSeriesPoint {
  label: string;
  value: number;
  color?: string | null;
  extraNote?: string | null;
}

export interface DashboardBlockItem {
  id: number;
  widgetKey: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  widgetKind: 'kpi' | 'chart';
  chartType: 'bar' | 'line' | 'pie' | 'progress' | 'table';
  dataSourceKey: string;
  customDataJson?: string | null;
  unitSuffix: string;
  gridSpan: number;
  sortOrder: number;
  themeAccent: 'surface' | 'brand-hero' | 'emerald' | 'amber' | 'sky' | string;
  iconName: string;
  isActive: boolean;
  kpiFormattedValue: string;
  kpiNumericValue: number;
  kpiTrendText: string;
  series: ChartSeriesPoint[];
}

export interface SaveDashboardWidgetPayload {
  id?: number | null;
  widgetKey?: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  widgetKind: 'kpi' | 'chart';
  chartType: 'bar' | 'line' | 'pie' | 'progress' | 'table';
  dataSourceKey: string;
  customDataJson?: string | null;
  unitSuffix: string;
  gridSpan: number;
  defaultOrder: number;
  themeAccent: string;
  iconName: string;
  isActive: boolean;
}

export interface BusinessUnitItem {
  id: number;
  companyId: number;
  companyName: string;
  unitCode: string;
  unitName: string;
  unitNameAr: string;
  isActive: boolean;
  headcount: number;
}

export interface FunctionClassItem {
  id: number;
  classCode: string;
  className: string;
  classNameAr: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  headcount: number;
}

export interface DepartmentItem {
  id: number;
  departmentCode: string;
  departmentName: string;
  departmentNameAr: string;
  businessUnitId: number;
  businessUnitName: string;
  functionClass: 'FrontLine' | 'BackOffice' | 'Manufacturing' | string;
  isActive: boolean;
  headcount: number;
}

export interface RbacPermissionItem {
  id: number;
  roleName: string;
  moduleKey: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canViewConfidentialSalary: boolean;
  canAccessRestrictedDocs: boolean;
}

export interface EmployeeMasterItem {
  id: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  fullNameAr: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  isGccNational: boolean;
  jurisdiction: 'Bahrain' | 'Kuwait' | string;
  cprOrCivilId: string;
  passportNumber: string;
  email: string;
  mobileNumber: string;
  address: string;
  companyId: number;
  companyName: string;
  crNumber: string;
  branchId: number;
  branchName: string;
  businessUnitId: number;
  businessUnitCode: string;
  businessUnitName: string;
  departmentId: number;
  departmentName: string;
  functionClass: string;
  jobTitle: string;
  jobTitleAr: string;
  grade: string;
  managerEmployeeId?: number | null;
  managerName?: string | null;
  promptCostCentreCode: string;
  employmentType: string;
  joiningDate: string;
  contractStartDate: string;
  contractEndDate?: string | null;
  probationEndDate?: string | null;
  employmentStatus: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  highestQualification: string;
  previousExperienceSummary: string;
  previousExperienceYears: number;
  medicalInsuranceProvider: string;
  medicalPolicyNumber: string;
  medicalCoverCategory: string;
  medicalExpiryDate?: string | null;
  bankName: string;
  bankSwiftOrBic: string;
  ibanNumber: string;
  salaryConfidentialMasked: boolean;
  basicSalaryBhd?: number | null;
  housingAllowanceBhd?: number | null;
  transportAllowanceBhd?: number | null;
  otherAllowanceBhd?: number | null;
  grossMonthlySalaryBhd?: number | null;
  loadedHourlyRateBhd?: number | null;
  annualLeaveEntitlementDays: number;
  annualAirTicketAllowanceBhd?: number | null;
  ticketFrequencyYears: number;
  ticketClass: string;
  ticketDestinationSector: string;
  gosiSioNumber: string;
  gosiSioApplicable: boolean;
  lmraPermitNumber: string;
  lmraPermitExpiryDate?: string | null;
  lmraMonthlyFeeBhd: number;
  standardMonthlyHours: number;
  policyAcknowledged: boolean;
  hasServicePortalAccess?: boolean;
  missingRequiredDocuments: string[];
  allowances?: EmployeeAllowanceItem[];
}

export interface DashboardDbObjectItem {
  objectName: string;
  schemaName: string;
  objectType: 'StoredProcedure' | 'View' | string;
  sourceKey: string;
  displayLabel: string;
  parameters: string[];
}

export interface DashboardDbSourcePreview {
  sourceKey: string;
  kpiFormattedValue: string;
  kpiNumericValue: number;
  kpiTrendText: string;
  series: ChartSeriesPoint[];
  rowCount: number;
}

export interface MasterNationalityItem {
  id: number;
  nationalityCode: string;
  nationalityName: string;
  nationalityNameAr: string;
  countryName: string;
  isGccNational: boolean;
  defaultJurisdiction: 'Bahrain' | 'Kuwait' | string;
  sortOrder: number;
  isActive: boolean;
}

export interface MasterJobTitleItem {
  id: number;
  jobCode: string;
  jobTitleEn: string;
  jobTitleAr: string;
  functionClass: string;
  defaultGradeCode: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MasterGradeItem {
  id: number;
  gradeCode: string;
  gradeName: string;
  gradeNameAr: string;
  minBasicBhd: number;
  maxBasicBhd: number;
  sortOrder: number;
  isActive: boolean;
}

export interface MasterAllowanceItem {
  id: number;
  allowanceCode: string;
  allowanceName: string;
  allowanceNameAr: string;
  category: 'Housing' | 'Transport' | 'Other' | string;
  defaultAmountBhd: number;
  applicableDuringLeave: boolean;
  leavePolicyNote: string;
  sortOrder: number;
  isActive: boolean;
}

export interface EmployeeAllowanceItem {
  id?: number | null;
  masterAllowanceId: number;
  allowanceCode: string;
  allowanceName: string;
  category: string;
  amountBhd: number;
  applicableDuringLeave: boolean;
}

export interface MasterGradeAllowanceItem {
  id: number;
  gradeCode: string;
  masterAllowanceId: number;
  allowanceCode: string;
  allowanceName: string;
  category: string;
  amountBhd: number;
  isActive: boolean;
}

export interface EmployeeMasterConfigurationsBundle {
  nationalities: MasterNationalityItem[];
  jobTitles: MasterJobTitleItem[];
  grades: MasterGradeItem[];
  allowances: MasterAllowanceItem[];
  gradeAllowances: MasterGradeAllowanceItem[];
}

export interface EmployeeInlineDocumentInput {
  id?: number | null;
  documentType: string;
  customDocumentTitle?: string | null;
  isAvailable: boolean;
  documentNumber: string;
  issueDate?: string;
  expiryDate?: string;
  fileName?: string;
  fileContentType?: string | null;
  fileSizeBytes?: number;
  fileDataBase64?: string | null;
}

export interface LoadedLabourRateItem {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  jurisdiction: string;
  isGccNational: boolean;
  crNumber: string;
  companyName: string;
  businessUnitCode: string;
  businessUnitName: string;
  departmentName: string;
  functionClass: string;
  jobTitle: string;
  promptCostCentreCode: string;
  tenureYears: number;
  basicSalaryBhd: number;
  allowancesBhd: number;
  monthlyGrossCashBhd: number;
  monthlyEosbIndemnityBhd: number;
  monthlyLeaveAccrualBhd: number;
  monthlyAirTicketAccrualBhd: number;
  ticketFrequencyYears: number;
  ticketClass: string;
  monthlyEmployerSioPifssBhd: number;
  monthlyLmraFeeBhd: number;
  statutorySchemeLabel: string;
  totalMonthlyLoadedCostBhd: number;
  standardMonthlyHours: number;
  baseHourlyRateBhd: number;
  loadedHourlyRateBhd: number;
}

export interface BulkEmployeeImportRow {
  rowNumber: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullNameAr: string;
  email: string;
  mobileNumber: string;
  nationality: string;
  jurisdiction: string;
  cprOrCivilId: string;
  passportNumber: string;
  companyCode: string;
  branchCode: string;
  businessUnitCode: string;
  departmentCode: string;
  functionClass: string;
  jobTitle: string;
  grade?: string;
  joiningDate: string;
  basicSalaryBhd: number;
  housingAllowanceBhd: number;
  transportAllowanceBhd: number;
  otherAllowanceBhd?: number;
  ibanNumber: string;
}

export interface BulkImportValidationError {
  rowNumber: number;
  employeeCode: string;
  employeeName: string;
  fieldName: string;
  errorMessage: string;
}

export interface BulkEmployeeImportResult {
  totalRows: number;
  validRowsCount: number;
  invalidRowsCount: number;
  importedRowsCount: number;
  statusMessage: string;
  errors: BulkImportValidationError[];
}

export interface EmployeeDocumentItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  documentType: string;
  customDocumentTitle?: string | null;
  isAvailable: boolean;
  documentNumber: string;
  holderType: string;
  dependantName?: string | null;
  issueDate: string;
  expiryDate: string;
  daysRemaining: number;
  alertLeadDays: number;
  expirySeverity: 'Expired' | 'Critical' | 'ExpiringSoon' | 'Valid' | string;
  versionNumber: number;
  isCurrentVersion: boolean;
  renewalStatus: string;
  renewalCostBhd: number;
  isConfidential: boolean;
  fileName: string;
  fileContentType?: string | null;
  fileSizeBytes?: number;
  hasAttachment?: boolean;
  fileDataBase64?: string | null;
}

export interface ProfileChangeRequestItem {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  fieldName: string;
  oldValue: string;
  requestedNewValue: string;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  requestedBy: string;
  requestedAtUtc: string;
  reviewedBy?: string | null;
  reviewRemarks?: string | null;
}

export interface EmployeeTimelineEvent {
  id: number;
  employeeId: number;
  eventType: string;
  eventTitle: string;
  eventDescription: string;
  eventDate: string;
  recordedBy: string;
}

function buildHeaders(userName = 'SuperAdmin', role = 'SuperAdmin'): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-User-Name': userName,
    'X-User-Role': role,
  };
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

// ---------------- Menus ----------------

export async function fetchNavigationTreeApi(
  staffId?: string,
  role = 'SuperAdmin'
): Promise<NavigationMenuDto[]> {
  const qs = new URLSearchParams({
    role,
    _t: String(Date.now()),
  });
  if (staffId) qs.set('staffId', staffId);
  const res = await fetch(`/api/v1/menus?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Unable to load navigation menus.');
  return (await res.json()) as NavigationMenuDto[];
}

export async function fetchFlatNavigationMenusApi(): Promise<NavigationMenuDto[]> {
  const res = await fetch(`/api/v1/menus/flat?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Unable to load menu registry.');
  return (await res.json()) as NavigationMenuDto[];
}

export async function saveNavigationMenuApi(
  payload: SaveNavigationMenuPayload,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<NavigationMenuDto[]> {
  const res = await fetch('/api/v1/menus', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save menu item.'));
  return (await res.json()) as NavigationMenuDto[];
}

export async function deleteNavigationMenuApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<NavigationMenuDto[]> {
  const res = await fetch(`/api/v1/menus/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete menu item.'));
  return (await res.json()) as NavigationMenuDto[];
}

export async function reorderNavigationMenusApi(
  staffId: string,
  role: string,
  items: MenuReorderSlot[],
  applyGlobally: boolean
): Promise<NavigationMenuDto[]> {
  const res = await fetch(`/api/v1/menus/reorder?staffId=${encodeURIComponent(staffId)}`, {
    method: 'PUT',
    headers: buildHeaders(staffId, role),
    body: JSON.stringify({ items, applyGlobally }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save menu order.'));
  return (await res.json()) as NavigationMenuDto[];
}

export async function resetUserMenuLayoutApi(staffId: string): Promise<void> {
  await fetch(`/api/v1/menus/user-layout/${encodeURIComponent(staffId)}`, { method: 'DELETE' });
}

// ---------------- Dashboard ----------------

export async function fetchResolvedDashboardApi(
  staffId?: string,
  filters?: {
    companyId?: number | null;
    branchId?: number | null;
    businessUnitId?: number | null;
    role?: string;
  }
): Promise<DashboardBlockItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (staffId) qs.set('staffId', staffId);
  if (filters?.role) qs.set('role', filters.role);
  if (filters?.companyId && filters.companyId > 0) qs.set('companyId', String(filters.companyId));
  if (filters?.branchId && filters.branchId > 0) qs.set('branchId', String(filters.branchId));
  if (filters?.businessUnitId && filters.businessUnitId > 0) {
    qs.set('businessUnitId', String(filters.businessUnitId));
  }
  const res = await fetch(`/api/v1/dashboard?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Unable to load dashboard widgets.');
  return (await res.json()) as DashboardBlockItem[];
}

export async function saveDashboardWidgetApi(
  payload: SaveDashboardWidgetPayload,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<DashboardBlockItem[]> {
  const res = await fetch('/api/v1/dashboard/widgets', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save dashboard widget.'));
  return (await res.json()) as DashboardBlockItem[];
}

export async function deleteDashboardWidgetApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<DashboardBlockItem[]> {
  const res = await fetch(`/api/v1/dashboard/widgets/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete dashboard widget.'));
  return (await res.json()) as DashboardBlockItem[];
}

export async function fetchDashboardDbObjectsApi(): Promise<DashboardDbObjectItem[]> {
  const res = await fetch(`/api/v1/dashboard/db-objects?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to discover dash_sp / dash_view database objects.'));
  return (await res.json()) as DashboardDbObjectItem[];
}

export async function previewDashboardDbObjectApi(
  sourceKey: string,
  filters?: { companyId?: number | null; branchId?: number | null; businessUnitId?: number | null; role?: string }
): Promise<DashboardDbSourcePreview> {
  const qs = new URLSearchParams({
    sourceKey,
    role: filters?.role || 'SuperAdmin',
    _t: String(Date.now()),
  });
  if (filters?.companyId && filters.companyId > 0) qs.set('companyId', String(filters.companyId));
  if (filters?.branchId && filters.branchId > 0) qs.set('branchId', String(filters.branchId));
  if (filters?.businessUnitId && filters.businessUnitId > 0) qs.set('businessUnitId', String(filters.businessUnitId));
  const res = await fetch(`/api/v1/dashboard/db-objects/preview?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to preview database source.'));
  return (await res.json()) as DashboardDbSourcePreview;
}

export async function saveUserDashboardLayoutApi(
  staffId: string,
  slots: { widgetId: number; sortOrder: number; gridSpan: number }[]
): Promise<DashboardBlockItem[]> {
  const res = await fetch(`/api/v1/dashboard/layout/${encodeURIComponent(staffId)}`, {
    method: 'PUT',
    headers: buildHeaders(staffId, 'User'),
    body: JSON.stringify({ slots }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save dashboard layout.'));
  return (await res.json()) as DashboardBlockItem[];
}

export async function resetUserDashboardLayoutApi(staffId: string): Promise<DashboardBlockItem[]> {
  const res = await fetch(`/api/v1/dashboard/layout/${encodeURIComponent(staffId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to reset dashboard layout.');
  return (await res.json()) as DashboardBlockItem[];
}

// ---------------- Milestone 1 Org & RBAC ----------------

export async function fetchBusinessUnitsApi(): Promise<BusinessUnitItem[]> {
  const res = await fetch(`/api/v1/milestone1/business-units?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load Business Units.');
  return (await res.json()) as BusinessUnitItem[];
}

export async function saveBusinessUnitApi(
  payload: { id?: number | null; companyId: number; unitCode: string; unitName: string; unitNameAr: string; isActive: boolean },
  userName = 'SuperAdmin'
): Promise<BusinessUnitItem[]> {
  const res = await fetch('/api/v1/milestone1/business-units', {
    method: 'POST',
    headers: buildHeaders(userName, 'SuperAdmin'),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Business Unit.'));
  return (await res.json()) as BusinessUnitItem[];
}

export async function deleteBusinessUnitApi(id: number, userName = 'SuperAdmin'): Promise<BusinessUnitItem[]> {
  const res = await fetch(`/api/v1/milestone1/business-units/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, 'SuperAdmin'),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Business Unit.'));
  return (await res.json()) as BusinessUnitItem[];
}

export async function fetchFunctionClassesApi(): Promise<FunctionClassItem[]> {
  const res = await fetch(`/api/v1/milestone1/function-classes?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load Function Classes.');
  return (await res.json()) as FunctionClassItem[];
}

export async function saveFunctionClassApi(
  payload: {
    id?: number | null;
    classCode: string;
    className: string;
    classNameAr: string;
    description: string;
    sortOrder: number;
    isActive: boolean;
  },
  userName = 'SuperAdmin'
): Promise<FunctionClassItem[]> {
  const res = await fetch('/api/v1/milestone1/function-classes', {
    method: 'POST',
    headers: buildHeaders(userName, 'SuperAdmin'),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Function Class.'));
  return (await res.json()) as FunctionClassItem[];
}

export async function deleteFunctionClassApi(id: number, userName = 'SuperAdmin'): Promise<FunctionClassItem[]> {
  const res = await fetch(`/api/v1/milestone1/function-classes/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, 'SuperAdmin'),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Function Class.'));
  return (await res.json()) as FunctionClassItem[];
}

export async function fetchDepartmentsApi(): Promise<DepartmentItem[]> {
  const res = await fetch(`/api/v1/milestone1/departments?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load Departments.');
  return (await res.json()) as DepartmentItem[];
}

export async function saveDepartmentApi(
  payload: { id?: number | null; departmentCode: string; departmentName: string; departmentNameAr: string; businessUnitId: number; functionClass: string; isActive: boolean },
  userName = 'SuperAdmin'
): Promise<DepartmentItem[]> {
  const res = await fetch('/api/v1/milestone1/departments', {
    method: 'POST',
    headers: buildHeaders(userName, 'SuperAdmin'),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Department.'));
  return (await res.json()) as DepartmentItem[];
}

export async function deleteDepartmentApi(id: number, userName = 'SuperAdmin'): Promise<DepartmentItem[]> {
  const res = await fetch(`/api/v1/milestone1/departments/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, 'SuperAdmin'),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Department.'));
  return (await res.json()) as DepartmentItem[];
}

export async function fetchRbacMatrixApi(): Promise<RbacPermissionItem[]> {
  const res = await fetch(`/api/v1/milestone1/rbac?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load RBAC matrix.');
  return (await res.json()) as RbacPermissionItem[];
}

export async function saveRbacMatrixApi(
  items: RbacPermissionItem[],
  userName = 'SuperAdmin'
): Promise<RbacPermissionItem[]> {
  const res = await fetch('/api/v1/milestone1/rbac', {
    method: 'PUT',
    headers: buildHeaders(userName, 'SuperAdmin'),
    body: JSON.stringify(items),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save RBAC permissions.'));
  return (await res.json()) as RbacPermissionItem[];
}

// ---------------- Milestone 1 Employee Master, Loaded Rates & Import ----------------

export async function fetchEmployeesMasterApi(role = 'SuperAdmin'): Promise<EmployeeMasterItem[]> {
  const res = await fetch(`/api/v1/milestone1/employees?role=${encodeURIComponent(role)}&_t=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'X-User-Role': role },
  });
  if (!res.ok) throw new Error('Failed to load Employee Master.');
  return (await res.json()) as EmployeeMasterItem[];
}

export async function saveEmployeeMasterApi(
  payload: Record<string, unknown>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterItem> {
  const res = await fetch('/api/v1/milestone1/employees', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Employee Master record.'));
  return (await res.json()) as EmployeeMasterItem;
}

export async function deleteEmployeeMasterApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<void> {
  const res = await fetch(`/api/v1/milestone1/employees/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Employee Master record.'));
}

export async function acknowledgeEmployeePolicyApi(employeeId: number, userName: string): Promise<void> {
  await fetch(`/api/v1/milestone1/employees/${employeeId}/acknowledge-policy`, {
    method: 'POST',
    headers: buildHeaders(userName, 'Employee'),
  });
}

export async function fetchLoadedLabourRatesApi(
  businessUnitId?: number,
  jurisdiction?: string
): Promise<LoadedLabourRateItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (businessUnitId) qs.set('businessUnitId', String(businessUnitId));
  if (jurisdiction) qs.set('jurisdiction', jurisdiction);
  const res = await fetch(`/api/v1/milestone1/loaded-rates?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load Loaded Hourly Labour Rates.');
  return (await res.json()) as LoadedLabourRateItem[];
}

export async function validateOrImportSpreadsheetApi(
  rows: BulkEmployeeImportRow[],
  commitValidRows: boolean,
  userName = 'SuperAdmin'
): Promise<BulkEmployeeImportResult> {
  const res = await fetch('/api/v1/milestone1/employees/validate-import', {
    method: 'POST',
    headers: buildHeaders(userName, 'SuperAdmin'),
    body: JSON.stringify({ rows, commitValidRows }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Bulk validation failed.'));
  return (await res.json()) as BulkEmployeeImportResult;
}

// ---------------- Documents, ESS Change Requests & Timeline ----------------

export async function fetchEmployeeDocumentsApi(
  employeeId?: number,
  role = 'SuperAdmin',
  includeFileData = false
): Promise<EmployeeDocumentItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (employeeId) qs.set('employeeId', String(employeeId));
  if (includeFileData) qs.set('includeFileData', 'true');
  const res = await fetch(`/api/v1/milestone1/documents?${qs.toString()}`, {
    cache: 'no-store',
    headers: { 'X-User-Role': role },
  });
  if (!res.ok) throw new Error('Failed to load documents.');
  return (await res.json()) as EmployeeDocumentItem[];
}

export async function fetchDocumentAttachmentApi(
  docId: number,
  role = 'SuperAdmin'
): Promise<EmployeeDocumentItem> {
  const res = await fetch(`/api/v1/milestone1/documents/${docId}/attachment?_t=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'X-User-Role': role },
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to download document attachment.'));
  return (await res.json()) as EmployeeDocumentItem;
}

export async function deleteEmployeeDocumentApi(
  docId: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeDocumentItem[]> {
  const res = await fetch(`/api/v1/milestone1/documents/${docId}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete document.'));
  return (await res.json()) as EmployeeDocumentItem[];
}

export async function saveEmployeeDocumentApi(
  payload: Record<string, unknown>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeDocumentItem[]> {
  const res = await fetch('/api/v1/milestone1/documents', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save document.'));
  return (await res.json()) as EmployeeDocumentItem[];
}

export async function fetchProfileChangeRequestsApi(employeeId?: number): Promise<ProfileChangeRequestItem[]> {
  const qs = new URLSearchParams({ _t: String(Date.now()) });
  if (employeeId) qs.set('employeeId', String(employeeId));
  const res = await fetch(`/api/v1/milestone1/change-requests?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load profile change requests.');
  return (await res.json()) as ProfileChangeRequestItem[];
}

export async function createProfileChangeRequestApi(
  employeeId: number,
  fieldName: string,
  requestedNewValue: string,
  requestedBy: string
): Promise<ProfileChangeRequestItem[]> {
  const res = await fetch('/api/v1/milestone1/change-requests', {
    method: 'POST',
    headers: buildHeaders(requestedBy, 'Employee'),
    body: JSON.stringify({ employeeId, fieldName, requestedNewValue }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to submit change request.'));
  return (await res.json()) as ProfileChangeRequestItem[];
}

export async function reviewProfileChangeRequestApi(
  id: number,
  approve: boolean,
  remarks: string,
  reviewedBy: string
): Promise<ProfileChangeRequestItem[]> {
  const res = await fetch(`/api/v1/milestone1/change-requests/${id}/review`, {
    method: 'POST',
    headers: buildHeaders(reviewedBy, 'HRManager'),
    body: JSON.stringify({ approve, remarks }),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to review request.'));
  return (await res.json()) as ProfileChangeRequestItem[];
}

export async function fetchEmployeeTimelineApi(employeeId: number): Promise<EmployeeTimelineEvent[]> {
  const res = await fetch(`/api/v1/milestone1/employees/${employeeId}/timeline?_t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to load timeline.');
  return (await res.json()) as EmployeeTimelineEvent[];
}

// ---------------- Employee Master Configurations ----------------

export async function fetchMasterConfigurationsApi(): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs?_t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to load Master Configurations.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function saveMasterNationalityApi(
  payload: Partial<MasterNationalityItem>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch('/api/v1/milestone1/master-configs/nationalities', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Nationality master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function deleteMasterNationalityApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs/nationalities/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Nationality master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function saveMasterJobTitleApi(
  payload: Partial<MasterJobTitleItem>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch('/api/v1/milestone1/master-configs/job-titles', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Job Title master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function deleteMasterJobTitleApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs/job-titles/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Job Title master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function saveMasterGradeApi(
  payload: Partial<MasterGradeItem>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch('/api/v1/milestone1/master-configs/grades', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Grade master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function deleteMasterGradeApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs/grades/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Grade master.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function saveMasterAllowanceApi(
  payload: Partial<MasterAllowanceItem>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch('/api/v1/milestone1/master-configs/allowances', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Allowance policy.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function deleteMasterAllowanceApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs/allowances/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Allowance policy.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function saveMasterGradeAllowanceApi(
  payload: Partial<MasterGradeAllowanceItem>,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch('/api/v1/milestone1/master-configs/grade-allowances', {
    method: 'POST',
    headers: buildHeaders(userName, role),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to save Grade Allowance rate.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}

export async function deleteMasterGradeAllowanceApi(
  id: number,
  userName = 'SuperAdmin',
  role = 'SuperAdmin'
): Promise<EmployeeMasterConfigurationsBundle> {
  const res = await fetch(`/api/v1/milestone1/master-configs/grade-allowances/${id}`, {
    method: 'DELETE',
    headers: buildHeaders(userName, role),
  });
  if (!res.ok) throw new Error(await readErr(res, 'Failed to delete Grade Allowance rate.'));
  return (await res.json()) as EmployeeMasterConfigurationsBundle;
}
