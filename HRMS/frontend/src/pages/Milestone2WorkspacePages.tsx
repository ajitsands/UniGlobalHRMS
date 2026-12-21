import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataColumn,
  DataTable,
  DateCalendar,
  FileUpload,
  Modal,
  NumberInput,
  ScheduleAppointment,
  ScheduleCalendar,
  SelectControl,
  Stakeholder,
  SwitchToggle,
  Tabs,
  TextArea,
  TextInput,
  useTheme,
  useToast,
} from '@controls';
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Layers,
  Lock,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wifi,
  XCircle,
} from 'lucide-react';
import {
  BranchOverviewItem,
  CompanyOptionItem,
  fetchBranchesOverview,
  fetchCompaniesList,
} from '../services/authConfigApi';
import {
  DepartmentItem,
  EmployeeMasterItem,
  fetchDepartmentsApi,
  fetchEmployeesMasterApi,
} from '../services/milestone1Api';
import {
  assignDepartmentShiftApi,
  assignEmployeeShiftApi,
  AttendanceCsvImportResult,
  AttendanceCsvRowItem,
  AttendancePeriodLockItem,
  AttendanceRegularizationItem,
  BiometricDeviceItem,
  BiometricRawPunchItem,
  createRegularizationApi,
  DailyAttendanceLogItem,
  deleteBiometricDeviceApi,
  deleteDepartmentShiftAssignmentApi,
  deleteEmployeeShiftAssignmentApi,
  deleteShiftRosterPlanApi,
  DepartmentShiftAssignmentItem,
  EmployeeDeviceMappingItem,
  EmployeeLeaveBalanceItem,
  EmployeeShiftAssignmentItem,
  fetchBiometricDevicesApi,
  fetchDailyAttendanceApi,
  fetchDepartmentShiftAssignmentsApi,
  fetchDeviceMappingsApi,
  fetchLeaveBalancesApi,
  fetchLeaveRequestsApi,
  fetchLeaveTypesApi,
  fetchPeriodLocksApi,
  fetchRamadanPeriodsApi,
  fetchRecentPunchesApi,
  fetchRegularizationsApi,
  fetchRosterSchedulePreviewApi,
  fetchShiftAssignmentsApi,
  fetchShiftRosterPlansApi,
  fetchShiftsApi,
  importAttendanceCsvApi,
  LeaveRequestItem,
  LeaveTypeItem,
  pollBiometricDeviceNowApi,
  RamadanPeriodItem,
  recordMobileGpsCheckInApi,
  reprocessDailyAttendanceApi,
  reviewLeaveRequestApi,
  reviewRegularizationApi,
  RosterScheduleRowItem,
  runMonthlyAccrualApi,
  runYearEndCarryForwardApi,
  saveBiometricDeviceApi,
  saveDeviceMappingApi,
  saveLeaveTypeApi,
  savePeriodLockApi,
  saveRamadanPeriodApi,
  saveShiftApi,
  saveShiftRosterPlanApi,
  ShiftDefinitionItem,
  ShiftRosterPlanItem,
  simulateDevicePunchesApi,
  submitLeaveRequestApi,
  updateRawPunchApi,
  updateRegularizationApi,
} from '../services/milestone2Api';

/* ============================================================================
 * Shared Helpers
 * ============================================================================ */

function isHrOrAdminRole(rawRole: string): boolean {
  const r = (rawRole || '').trim().toLowerCase();
  return r === 'superadmin' || r === 'admin' || r === 'hrmanager' || r === 'payrollmanager';
}

function isSuperOrAdminRole(rawRole: string): boolean {
  const r = (rawRole || '').trim().toLowerCase();
  return r === 'superadmin' || r === 'admin';
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function formatClockTime(rawHm?: string | null, timeFormat: '12h' | '24h' = '12h'): string {
  if (!rawHm) return '—';
  const match = rawHm.match(/[T ](\d{2}:\d{2})/);
  const hm = match ? match[1] : rawHm.slice(0, 5);
  if (timeFormat === '24h') return hm;
  const parts = hm.split(':');
  if (parts.length < 2) return hm;
  const h24 = Number(parts[0]);
  const m = parts[1];
  if (Number.isNaN(h24)) return hm;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${m} ${suffix}`;
}

function formatLocalTimestamp(
  val: string | null | undefined,
  formatDate: (d: string | Date | null | undefined) => string,
  timeFormat: '12h' | '24h' = '12h'
): string {
  if (!val) return '—';
  const datePart = val.slice(0, 10);
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? formatDate(datePart) : val;
  if (val.includes('T') || /[T ]\d{2}:\d{2}/.test(val)) {
    return `${formattedDate} ${formatClockTime(val, timeFormat)}`;
  }
  return formattedDate;
}

function statusBadgeVariant(status: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  switch ((status || '').toLowerCase()) {
    case 'present':
    case 'approved':
    case 'paired':
      return 'success';
    case 'late':
    case 'pending':
    case 'missingpunch':
    case 'warning':
      return 'warning';
    case 'rejected':
    case 'absent':
    case 'duplicateignored':
      return 'danger';
    case 'restday':
    case 'onleave':
      return 'info';
    default:
      return 'primary';
  }
}

const SAMPLE_ATTENDANCE_CSV = [
  'EmployeeCode,DeviceUserId,DeviceCode,AttendanceDate,InTime,OutTime,PunchDirection,Remarks',
  'ADMIN-01,1001,ZK-BH-HQ-01,2026-12-14,08:02,17:10,BOTH,Regular shift on time',
  'EMP-1002,1002,HIK-BH-SEEF-02,2026-12-14,08:40,17:30,BOTH,Late arrival beyond 15m grace',
  'EMP-1003,,SUP-KW-03,2026-12-14,08:00,,IN,Single IN punch — test missing OUT flag',
  'UNKNOWN-999,,ZK-BH-HQ-01,2026-12-14,09:00,17:00,BOTH,Intentional validation check — unknown employee',
].join('\n');

function parseAttendanceCsvText(rawText: string): AttendanceCsvRowItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const hasHeader = lines[0].toLowerCase().includes('employeecode') || lines[0].toLowerCase().includes('attendancedate');
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line, i) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    return {
      rowNumber: i + 1,
      employeeCode: cols[0] ?? '',
      deviceUserId: cols[1] ?? '',
      deviceCode: cols[2] ?? 'CSV-IMPORT',
      attendanceDate: cols[3] ?? todayIso(),
      inTime: cols[4] ?? '',
      outTime: cols[5] ?? '',
      punchDirection: (cols[6] || 'BOTH').toUpperCase(),
      remarks: cols[7] ?? '',
    };
  });
}

function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

const KpiStripCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
  icon: React.ReactNode;
}> = ({ label, value, sub, accent = 'var(--ug-primary)', icon }) => (
  <div
    style={{
      padding: '14px 16px',
      borderRadius: 'var(--ug-radius-md)',
      border: '1px solid var(--ug-border)',
      background: 'var(--ug-surface)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
    }}
  >
    <div>
      <div style={{ fontSize: '0.82rem', color: 'var(--ug-muted)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: '1.45rem', fontWeight: 800, color: accent, marginTop: 2 }}>{value}</div>
      {sub && <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)', marginTop: 2 }}>{sub}</div>}
    </div>
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 10,
        background: 'var(--ug-primary-soft)',
        color: accent,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      {icon}
    </div>
  </div>
);

/* ============================================================================
 * 1) ATTENDANCE, SHIFTS, BIOMETRIC DEVICES & PAYROLL CUT-OFF LOCKS PAGE
 * ============================================================================ */

export const AttendanceAndBiometricsPage: React.FC<{
  staffId: string;
  rawRole: string;
  companyId: number;
  branchId: number;
}> = ({ staffId, rawRole, companyId, branchId }) => {
  const { formatDate, timeFormat } = useTheme();
  const toast = useToast();
  const isAdminOrHr = isHrOrAdminRole(rawRole);
  const canEditRegularization = isSuperOrAdminRole(rawRole);

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeMasterItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [companies, setCompanies] = useState<CompanyOptionItem[]>([]);
  const [branches, setBranches] = useState<BranchOverviewItem[]>([]);
  const [shifts, setShifts] = useState<ShiftDefinitionItem[]>([]);
  const [shiftAssignments, setShiftAssignments] = useState<EmployeeShiftAssignmentItem[]>([]);
  const [deptShiftAssignments, setDeptShiftAssignments] = useState<DepartmentShiftAssignmentItem[]>([]);
  const [rosterPlans, setRosterPlans] = useState<ShiftRosterPlanItem[]>([]);
  const [ramadanPeriods, setRamadanPeriods] = useState<RamadanPeriodItem[]>([]);
  const [devices, setDevices] = useState<BiometricDeviceItem[]>([]);
  const [mappings, setMappings] = useState<EmployeeDeviceMappingItem[]>([]);
  const [rawPunches, setRawPunches] = useState<BiometricRawPunchItem[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyAttendanceLogItem[]>([]);
  const [regularizations, setRegularizations] = useState<AttendanceRegularizationItem[]>([]);
  const [periodLocks, setPeriodLocks] = useState<AttendancePeriodLockItem[]>([]);

  // Filters for Daily Attendance Sheet
  const [fromDate, setFromDate] = useState<string>(monthStartIso());
  const [toDate, setToDate] = useState<string>(todayIso());
  const [filterEmployeeId, setFilterEmployeeId] = useState<string>('');

  // Modal: Mobile GPS Check-In & SuperAdmin/Admin Punch Editor
  const [gpsModalOpen, setGpsModalOpen] = useState(false);
  const [gpsEditPunchId, setGpsEditPunchId] = useState<number>(0);
  const [gpsEmpId, setGpsEmpId] = useState<string>('');
  const [gpsDir, setGpsDir] = useState<'IN' | 'OUT' | 'BOTH'>('IN');
  const [gpsUseFixedTime, setGpsUseFixedTime] = useState<boolean>(false);
  const [gpsDate, setGpsDate] = useState<string>(todayIso());
  const [gpsFixedInTime, setGpsFixedInTime] = useState<string>('08:00');
  const [gpsFixedOutTime, setGpsFixedOutTime] = useState<string>('17:00');
  const [gpsLat, setGpsLat] = useState<number>(26.2285);
  const [gpsLng, setGpsLng] = useState<number>(50.586);
  const [gpsLabel, setGpsLabel] = useState<string>('Manama Diplomatic Area — Remote Client Site');
  const [gpsNotes, setGpsNotes] = useState<string>('');

  // Modal: Biometric Device CRUD
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [deviceDraft, setDeviceDraft] = useState<Partial<BiometricDeviceItem>>({
    brandMake: 'ZKTeco',
    connectorMode: 'ZKTeco_ADMS_Push',
    connectionProtocol: 'Push',
    port: 4370,
    pollIntervalMinutes: 15,
    dedupWindowSeconds: 180,
    isActive: true,
    branchId,
  });

  // Modal: Employee <-> PIN Mapping
  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [mapEmpId, setMapEmpId] = useState<string>('');
  const [mapDeviceId, setMapDeviceId] = useState<string>('');
  const [mapPin, setMapPin] = useState<string>('');

  // Modal: Simulate Hardware Punch
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [simDeviceCode, setSimDeviceCode] = useState<string>('ZK-BH-HQ-01');
  const [simEmpCode, setSimEmpCode] = useState<string>('ADMIN-01');
  const [simPin, setSimPin] = useState<string>('1001');
  const [simPunchTime, setSimPunchTime] = useState<string>(`${todayIso()}T08:04:00`);
  const [simDir, setSimDir] = useState<'IN' | 'OUT'>('IN');

  // Attendance CSV Importer State (Table View vs Raw View)
  const [csvRawText, setCsvRawText] = useState<string>(SAMPLE_ATTENDANCE_CSV);
  const [csvViewMode, setCsvViewMode] = useState<'table' | 'raw'>('table');
  const [csvResult, setCsvResult] = useState<AttendanceCsvImportResult | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  // Modal: Missed Punch Regularization
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regEditId, setRegEditId] = useState<number>(0);
  const [regEmpId, setRegEmpId] = useState<string>('');
  const [regDate, setRegDate] = useState<string>(todayIso());
  const [regType, setRegType] = useState<string>('MissedIn');
  const [regInTime, setRegInTime] = useState<string>('08:00');
  const [regOutTime, setRegOutTime] = useState<string>('17:00');
  const [regReason, setRegReason] = useState<string>('');

  // Modal: Shift CRUD
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftDraft, setShiftDraft] = useState<Partial<ShiftDefinitionItem>>({
    shiftType: 'Fixed',
    workingWeekPreset: 'SunThu',
    restDaysCsv: 'Friday,Saturday',
    startTime: '08:00',
    endTime: '17:00',
    breakMinutes: 60,
    workingHoursPerDay: 8,
    graceInMinutes: 15,
    graceOutMinutes: 10,
    overtimeAfterMinutes: 30,
    latePenaltyPerHourFactor: 1,
    ramadanReducedHours: 6,
    isActive: true,
  });

  // Modal: Assign Employee Shift
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignEmpId, setAssignEmpId] = useState<string>('');
  const [assignShiftId, setAssignShiftId] = useState<string>('');
  const [assignEffectiveFrom, setAssignEffectiveFrom] = useState<string>(todayIso());
  const [assignRamadanEligible, setAssignRamadanEligible] = useState<boolean>(true);

  // Modal: Assign Department Shift
  const [deptAssignModalOpen, setDeptAssignModalOpen] = useState(false);
  const [deptAssignDeptId, setDeptAssignDeptId] = useState<string>('');
  const [deptAssignShiftId, setDeptAssignShiftId] = useState<string>('');
  const [deptAssignEffectiveFrom, setDeptAssignEffectiveFrom] = useState<string>(todayIso());
  const [deptAssignRamadanEligible, setDeptAssignRamadanEligible] = useState<boolean>(true);
  const [deptClearOverrides, setDeptClearOverrides] = useState<boolean>(false);

  // Modal: Rotating Shift Roster Plan
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [rosterEditId, setRosterEditId] = useState<number>(0);
  const [rosterCode, setRosterCode] = useState<string>('ROSTER-3SHIFT-01');
  const [rosterName, setRosterName] = useState<string>('Monthly 3-Shift Rotation (Morning / Evening / Night)');
  const [rosterDeptFilterId, setRosterDeptFilterId] = useState<string>('');
  const [rosterStartDate, setRosterStartDate] = useState<string>(monthStartIso());
  const [rosterEndDate, setRosterEndDate] = useState<string>(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().slice(0, 10));
  const [rosterIntervalDays, setRosterIntervalDays] = useState<number>(7);
  const [rosterSequenceIds, setRosterSequenceIds] = useState<number[]>([]);
  const [rosterWeeklyOffDays, setRosterWeeklyOffDays] = useState<string[]>(['Friday']);
  const [rosterEmployeeIds, setRosterEmployeeIds] = useState<string[]>([]);
  const [rosterRamadanEligible, setRosterRamadanEligible] = useState<boolean>(true);
  const [rosterIsActive, setRosterIsActive] = useState<boolean>(true);

  // Modal: Roster Schedule Preview
  const [schedulePreviewOpen, setSchedulePreviewOpen] = useState(false);
  const [schedulePreviewTitle, setSchedulePreviewTitle] = useState<string>('');
  const [schedulePreviewRows, setSchedulePreviewRows] = useState<RosterScheduleRowItem[]>([]);

  // Modal: Ramadan Period
  const [ramadanModalOpen, setRamadanModalOpen] = useState(false);
  const [ramadanDraft, setRamadanDraft] = useState<Partial<RamadanPeriodItem>>({
    year: new Date().getFullYear(),
    title: 'Ramadan Statutory 6-Hour Reduction',
    startDate: `${new Date().getFullYear()}-02-18`,
    endDate: `${new Date().getFullYear()}-03-19`,
    dailyCapHours: 6,
    weeklyCapHours: 36,
    isActive: true,
  });

  // Modal: Payroll Cut-Off Period Lock
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [lockCompanyId, setLockCompanyId] = useState<string>(String(companyId || ''));
  const [lockBranchId, setLockBranchId] = useState<string>('');
  const [lockYear, setLockYear] = useState<number>(new Date().getFullYear());
  const [lockMonth, setLockMonth] = useState<number>(new Date().getMonth() + 1);
  const [lockCutOffDate, setLockCutOffDate] = useState<string>(todayIso());
  const [lockIsLocked, setLockIsLocked] = useState<boolean>(true);
  const [lockNotes, setLockNotes] = useState<string>('Monthly Payroll Cut-Off Freeze');

  const parsedCsvRows = useMemo(() => parseAttendanceCsvText(csvRawText), [csvRawText]);

  const currentUserEmp = useMemo(
    () => employees.find((e) => e.employeeCode.toLowerCase() === staffId.toLowerCase()),
    [employees, staffId]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        empList,
        deptList,
        compList,
        brList,
        shiftList,
        assignList,
        deptAssignList,
        rosterList,
        ramadanList,
        devList,
        mapList,
        punchList,
        dailyList,
        regList,
        lockList,
      ] = await Promise.all([
        fetchEmployeesMasterApi(rawRole),
        fetchDepartmentsApi().catch(() => [] as DepartmentItem[]),
        fetchCompaniesList().catch(() => [] as CompanyOptionItem[]),
        fetchBranchesOverview().catch(() => [] as BranchOverviewItem[]),
        fetchShiftsApi(),
        fetchShiftAssignmentsApi(),
        fetchDepartmentShiftAssignmentsApi(),
        fetchShiftRosterPlansApi(),
        fetchRamadanPeriodsApi(),
        fetchBiometricDevicesApi(),
        fetchDeviceMappingsApi(),
        fetchRecentPunchesApi(120),
        fetchDailyAttendanceApi({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          employeeId: filterEmployeeId ? Number(filterEmployeeId) : undefined,
        }),
        fetchRegularizationsApi(),
        fetchPeriodLocksApi(),
      ]);
      setEmployees(empList);
      setDepartments(deptList);
      setCompanies(compList);
      setBranches(brList);
      setShifts(shiftList);
      setShiftAssignments(assignList);
      setDeptShiftAssignments(deptAssignList);
      setRosterPlans(rosterList);
      setRamadanPeriods(ramadanList);
      setDevices(devList);
      setMappings(mapList);
      setRawPunches(punchList);
      setDailyLogs(dailyList);
      setRegularizations(regList);
      setPeriodLocks(lockList);

      const defaultEmp = empList.find((e) => e.employeeCode.toLowerCase() === staffId.toLowerCase()) ?? empList[0];
      if (defaultEmp) {
        setGpsEmpId((p) => p || String(defaultEmp.id));
        setRegEmpId((p) => p || String(defaultEmp.id));
        setMapEmpId((p) => p || String(defaultEmp.id));
        setAssignEmpId((p) => p || String(defaultEmp.id));
      }
      if (deptList[0]) {
        setDeptAssignDeptId((p) => p || String(deptList[0].id));
      }
      if (shiftList[0]) {
        setAssignShiftId((p) => p || String(shiftList[0].id));
        setDeptAssignShiftId((p) => p || String(shiftList[0].id));
      }
      if (devList[0]) {
        setMapDeviceId((p) => p || String(devList[0].id));
        setSimDeviceCode((p) => p || devList[0].deviceCode);
      }
      if (compList[0]) {
        setLockCompanyId((p) => p || String(compList[0].companyId));
      }
    } catch (err) {
      toast.danger('Load Failed', err instanceof Error ? err.message : 'Unable to load Milestone 2 attendance data.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, filterEmployeeId, rawRole, staffId, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const reloadDailyOnly = async () => {
    try {
      const daily = await fetchDailyAttendanceApi({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        employeeId: filterEmployeeId ? Number(filterEmployeeId) : undefined,
      });
      setDailyLogs(daily);
    } catch (err) {
      toast.danger('Filter Error', err instanceof Error ? err.message : 'Could not filter attendance.');
    }
  };

  const employeeOptions = useMemo(
    () => employees.map((e) => ({ value: String(e.id), label: `${e.employeeCode} — ${e.fullName}` })),
    [employees]
  );

  const pendingRegCount = regularizations.filter((r) => r.status === 'Pending').length;
  const missingPunchCount = dailyLogs.filter((d) => d.missingPunchFlag).length;
  const lateCount = dailyLogs.filter((d) => d.lateMinutes > 0).length;

  /* ---------- Handlers ---------- */

  const handleCaptureBrowserGps = () => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation Unavailable', 'Browser geolocation is unavailable; enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(Number(pos.coords.latitude.toFixed(6)));
        setGpsLng(Number(pos.coords.longitude.toFixed(6)));
        toast.success('GPS Locked', `Coordinates captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}).`);
      },
      () => toast.warning('Permission Denied', 'Could not read browser GPS; using configured coordinates.')
    );
  };

  const openNewGpsModal = () => {
    setGpsEditPunchId(0);
    setGpsEmpId(String(currentUserEmp?.id || employees[0]?.id || ''));
    setGpsDir('IN');
    setGpsUseFixedTime(canEditRegularization);
    setGpsDate(todayIso());
    setGpsFixedInTime('08:00');
    setGpsFixedOutTime('17:00');
    setGpsLat(26.2285);
    setGpsLng(50.586);
    setGpsLabel('Manama Diplomatic Area — Remote Client Site');
    setGpsNotes('');
    setGpsModalOpen(true);
  };

  const openEditPunchModal = (row: BiometricRawPunchItem) => {
    const timeMatch = (row.punchTimeLocal || '').match(/[T ](\d{2}:\d{2})/);
    const hm = timeMatch ? timeMatch[1] : '08:00';
    const dirUpper = (row.punchDirection || 'IN').toUpperCase();
    const normDir: 'IN' | 'OUT' = dirUpper === 'OUT' ? 'OUT' : 'IN';

    setGpsEditPunchId(row.id);
    setGpsEmpId(row.employeeId ? String(row.employeeId) : String(employees.find((e) => e.employeeCode === row.employeeCode)?.id || ''));
    setGpsDir(normDir);
    setGpsUseFixedTime(true);
    setGpsDate((row.punchTimeLocal || todayIso()).slice(0, 10));
    setGpsFixedInTime(normDir === 'IN' ? hm : '08:00');
    setGpsFixedOutTime(normDir === 'OUT' ? hm : '17:00');
    setGpsLat(row.latitude ?? 26.2285);
    setGpsLng(row.longitude ?? 50.586);
    setGpsLabel(row.locationLabel || 'Manama Diplomatic Area');
    setGpsNotes(row.rawPayloadNote || '');
    setGpsModalOpen(true);
  };

  const handleSaveGpsCheckIn = async () => {
    if (!gpsEmpId) return;
    try {
      if (gpsEditPunchId > 0) {
        const chosenDir: 'IN' | 'OUT' = gpsDir === 'OUT' ? 'OUT' : 'IN';
        await updateRawPunchApi(gpsEditPunchId, {
          employeeId: Number(gpsEmpId),
          punchDate: gpsDate,
          punchTime: chosenDir === 'OUT' ? gpsFixedOutTime : gpsFixedInTime,
          punchDirection: chosenDir,
          latitude: gpsLat,
          longitude: gpsLng,
          locationLabel: gpsLabel,
          notes: gpsNotes,
          isDuplicateIgnored: false,
        });
        toast.success('Punch Updated', 'Recorded punch date/time & GPS location updated and re-paired.');
      } else {
        await recordMobileGpsCheckInApi({
          employeeId: Number(gpsEmpId),
          punchDirection: gpsDir,
          latitude: gpsLat,
          longitude: gpsLng,
          locationLabel: gpsLabel,
          notes: gpsNotes,
          attendanceDate: canEditRegularization && gpsUseFixedTime ? gpsDate : undefined,
          fixedInTime: canEditRegularization && gpsUseFixedTime && (gpsDir === 'IN' || gpsDir === 'BOTH') ? gpsFixedInTime : undefined,
          fixedOutTime: canEditRegularization && gpsUseFixedTime && (gpsDir === 'OUT' || gpsDir === 'BOTH') ? gpsFixedOutTime : undefined,
        });
        toast.success(
          'Mobile Check-In Recorded',
          gpsDir === 'BOTH'
            ? 'GPS Check-IN & Check-OUT punches recorded and paired.'
            : `GPS ${gpsDir} punch recorded and paired.`
        );
      }
      setGpsModalOpen(false);
      setGpsEditPunchId(0);
      await loadAll();
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Unable to save GPS punch.');
    }
  };

  const handleSaveDevice = async () => {
    try {
      const updated = await saveBiometricDeviceApi(deviceDraft);
      setDevices(updated);
      setDeviceModalOpen(false);
      toast.success('Device Saved', 'Biometric connector configuration saved to SQL Server.');
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Unable to save biometric device.');
    }
  };

  const handlePollDevice = async (id: number) => {
    try {
      const res = await pollBiometricDeviceNowApi(id);
      toast.success('Device Polled', `${res.deviceCode}: ${res.lastSyncStatus}`);
      await loadAll();
    } catch (err) {
      toast.danger('Poll Failed', err instanceof Error ? err.message : 'Could not poll device.');
    }
  };

  const handleSaveMapping = async () => {
    if (!mapEmpId || !mapPin.trim()) {
      toast.warning('Missing Input', 'Select an employee and enter their Device User PIN.');
      return;
    }
    try {
      const next = await saveDeviceMappingApi({
        employeeId: Number(mapEmpId),
        biometricDeviceId: mapDeviceId ? Number(mapDeviceId) : null,
        deviceUserId: mapPin.trim(),
        isActive: true,
      });
      setMappings(next);
      setMappingModalOpen(false);
      setMapPin('');
      toast.success('PIN Mapped', 'Employee biometric PIN mapping updated.');
    } catch (err) {
      toast.danger('Mapping Failed', err instanceof Error ? err.message : 'Failed to save mapping.');
    }
  };

  const handleSimulatePunch = async () => {
    try {
      await simulateDevicePunchesApi([
        {
          deviceCode: simDeviceCode,
          deviceUserId: simPin,
          employeeCode: simEmpCode,
          punchTimeLocal: simPunchTime,
          punchDirection: simDir,
          rawPayloadNote: `Simulated ${simDeviceCode} (${simDir})`,
        },
      ]);
      toast.success('Punch Ingested', 'Hardware punch processed through deduplication & pairing engine.');
      setSimModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.danger('Simulation Failed', err instanceof Error ? err.message : 'Could not ingest punch.');
    }
  };

  const handleRunCsv = async (commit: boolean) => {
    if (parsedCsvRows.length === 0) {
      toast.warning('Empty CSV', 'Provide or upload at least one attendance CSV row.');
      return;
    }
    setCsvBusy(true);
    try {
      const result = await importAttendanceCsvApi(parsedCsvRows, commit);
      setCsvResult(result);
      if (commit) {
        toast.success('CSV Imported', result.statusMessage);
        await loadAll();
      } else {
        toast.info('CSV Validated', result.statusMessage);
      }
    } catch (err) {
      toast.danger('CSV Error', err instanceof Error ? err.message : 'CSV validation failed.');
    } finally {
      setCsvBusy(false);
    }
  };

  const openNewRegModal = () => {
    setRegEditId(0);
    setRegEmpId(String(currentUserEmp?.id || employees[0]?.id || ''));
    setRegDate(todayIso());
    setRegType('MissedIn');
    setRegInTime('08:00');
    setRegOutTime('17:00');
    setRegReason('');
    setRegModalOpen(true);
  };

  const openEditRegModal = (row: AttendanceRegularizationItem) => {
    setRegEditId(row.id);
    setRegEmpId(String(row.employeeId));
    setRegDate(row.attendanceDate.slice(0, 10));
    setRegType(row.requestType || 'MissedIn');
    setRegInTime(row.requestedInTime || '');
    setRegOutTime(row.requestedOutTime || '');
    setRegReason(row.reason || '');
    setRegModalOpen(true);
  };

  const handleSaveReg = async () => {
    if (!regEmpId || !regReason.trim()) {
      toast.warning('Incomplete Form', 'Select an employee and enter a reason.');
      return;
    }
    const payload = {
      employeeId: Number(regEmpId),
      attendanceDate: regDate,
      requestType: regType,
      requestedInTime: regInTime || undefined,
      requestedOutTime: regOutTime || undefined,
      reason: regReason.trim(),
    };
    try {
      const next = regEditId > 0
        ? await updateRegularizationApi(regEditId, payload)
        : await createRegularizationApi(payload);
      setRegularizations(next);
      setRegModalOpen(false);
      setRegEditId(0);
      setRegReason('');
      toast.success(
        regEditId > 0 ? 'Regularization Updated' : 'Request Submitted',
        regEditId > 0
          ? 'Regularization request updated.'
          : 'Missed punch regularization request queued for HR/Manager approval.'
      );
      if (regEditId > 0) {
        await loadAll();
      }
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Could not save regularization.');
    }
  };

  const handleReviewReg = async (id: number, approve: boolean) => {
    try {
      const next = await reviewRegularizationApi(id, approve, approve ? 'Approved in portal' : 'Rejected after log check');
      setRegularizations(next);
      toast.success(approve ? 'Regularization Approved' : 'Regularization Rejected', 'Daily attendance log updated.');
      await loadAll();
    } catch (err) {
      toast.danger('Review Failed', err instanceof Error ? err.message : 'Cannot review regularization.');
    }
  };

  const handleSaveShift = async () => {
    if (!shiftDraft.shiftCode?.trim() || !shiftDraft.shiftName?.trim()) {
      toast.warning('Required Fields', 'Shift Code and Shift Name are required.');
      return;
    }
    try {
      const next = await saveShiftApi(shiftDraft);
      setShifts(next);
      setShiftModalOpen(false);
      toast.success('Shift Saved', 'Shift working-week & Ramadan configuration saved.');
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Unable to save shift.');
    }
  };

  const handleAssignShift = async () => {
    if (!assignEmpId || !assignShiftId) return;
    try {
      const next = await assignEmployeeShiftApi({
        employeeId: Number(assignEmpId),
        shiftId: Number(assignShiftId),
        effectiveFrom: assignEffectiveFrom,
        ramadanEligible: assignRamadanEligible,
      });
      setShiftAssignments(next);
      setAssignModalOpen(false);
      toast.success('Employee Shift Assigned', 'Individual shift override saved. Re-Pair Daily Logs to apply to existing dates.');
    } catch (err) {
      toast.danger('Assignment Failed', err instanceof Error ? err.message : 'Unable to assign shift.');
    }
  };

  const handleAssignDepartmentShift = async () => {
    if (!deptAssignDeptId || !deptAssignShiftId) {
      toast.warning('Missing Selection', 'Select both a Department and a Shift.');
      return;
    }
    try {
      const next = await assignDepartmentShiftApi({
        departmentId: Number(deptAssignDeptId),
        shiftId: Number(deptAssignShiftId),
        effectiveFrom: deptAssignEffectiveFrom,
        ramadanEligible: deptAssignRamadanEligible,
        clearIndividualOverridesInDepartment: deptClearOverrides,
      });
      setDeptShiftAssignments(next);
      if (deptClearOverrides) {
        setShiftAssignments(await fetchShiftAssignmentsApi());
      }
      setDeptAssignModalOpen(false);
      toast.success('Department Shift Assigned', 'All employees under this Department inherit this shift unless individually overridden or on a Roster.');
    } catch (err) {
      toast.danger('Department Assignment Failed', err instanceof Error ? err.message : 'Unable to assign department shift.');
    }
  };

  const openCreateRosterModal = () => {
    const morn = shifts.find((s) => s.shiftCode === 'SHIFT-01-MORN');
    const eve = shifts.find((s) => s.shiftCode === 'SHIFT-02-EVE');
    const night = shifts.find((s) => s.shiftCode === 'SHIFT-03-NIGHT');
    const defaultSeq = [morn?.id, eve?.id, night?.id].filter((x): x is number => Boolean(x));
    const now = new Date();
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);

    setRosterEditId(0);
    setRosterCode(`ROSTER-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`);
    setRosterName(`3-Shift Rotation (${start} to ${end})`);
    setRosterDeptFilterId('');
    setRosterStartDate(start);
    setRosterEndDate(end);
    setRosterIntervalDays(7);
    setRosterSequenceIds(defaultSeq.length > 0 ? defaultSeq : shifts.slice(0, 3).map((s) => s.id));
    setRosterWeeklyOffDays(['Friday']);
    setRosterEmployeeIds([]);
    setRosterRamadanEligible(true);
    setRosterIsActive(true);
    setRosterModalOpen(true);
  };

  const openEditRosterModal = (plan: ShiftRosterPlanItem) => {
    setRosterEditId(plan.id);
    setRosterCode(plan.rosterCode);
    setRosterName(plan.rosterName);
    setRosterDeptFilterId(plan.departmentId ? String(plan.departmentId) : '');
    setRosterStartDate(plan.startDate.slice(0, 10));
    setRosterEndDate(plan.endDate.slice(0, 10));
    setRosterIntervalDays(plan.rotationIntervalDays);
    setRosterSequenceIds(plan.shiftSequenceIds);
    setRosterWeeklyOffDays(
      plan.weeklyOffDaysCsv
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    );
    setRosterEmployeeIds(plan.employeeIds.map(String));
    setRosterRamadanEligible(plan.ramadanEligible);
    setRosterIsActive(plan.isActive);
    setRosterModalOpen(true);
  };

  const handleSaveRoster = async () => {
    if (!rosterCode.trim() || !rosterName.trim()) {
      toast.warning('Missing Info', 'Roster Code and Name are required.');
      return;
    }
    if (rosterSequenceIds.length === 0) {
      toast.warning('Shift Sequence Required', 'Add at least 1 shift step (e.g. Morning -> Evening -> Night).');
      return;
    }
    if (rosterEmployeeIds.length === 0) {
      toast.warning('Select Employees', 'Select at least 1 employee to include on this rotating roster.');
      return;
    }
    if (rosterWeeklyOffDays.length === 0) {
      toast.warning('Weekly Off Required', 'Select at least one Weekly Off day on the roster.');
      return;
    }
    try {
      const next = await saveShiftRosterPlanApi({
        id: rosterEditId || undefined,
        rosterCode: rosterCode.trim(),
        rosterName: rosterName.trim(),
        departmentId: rosterDeptFilterId ? Number(rosterDeptFilterId) : null,
        startDate: rosterStartDate,
        endDate: rosterEndDate,
        rotationIntervalDays: rosterIntervalDays,
        shiftSequenceIds: rosterSequenceIds,
        weeklyOffDaysCsv: rosterWeeklyOffDays.join(','),
        ramadanEligible: rosterRamadanEligible,
        isActive: rosterIsActive,
        employeeIds: rosterEmployeeIds.map(Number),
      });
      setRosterPlans(next);
      setRosterModalOpen(false);
      toast.success('Shift Roster Saved', 'Automatic Morning / Evening / Night weekly rotation and Weekly Off rules activated.');
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Unable to save shift roster.');
    }
  };

  const handleViewRosterSchedule = async (plan: ShiftRosterPlanItem) => {
    try {
      const rows = await fetchRosterSchedulePreviewApi(plan.id);
      setSchedulePreviewTitle(`${plan.rosterCode} — ${plan.rosterName} (Weekly Off: ${plan.weeklyOffDaysCsv})`);
      setSchedulePreviewRows(rows);
      setSchedulePreviewOpen(true);
    } catch (err) {
      toast.danger('Preview Failed', err instanceof Error ? err.message : 'Could not load roster schedule.');
    }
  };

  const handleSaveRamadan = async () => {
    try {
      const next = await saveRamadanPeriodApi(ramadanDraft);
      setRamadanPeriods(next);
      setRamadanModalOpen(false);
      toast.success('Ramadan Calendar Saved', 'Statutory 6-hour / 36-hour weekly rules updated.');
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Could not save Ramadan period.');
    }
  };

  const handleSavePeriodLock = async () => {
    try {
      const next = await savePeriodLockApi({
        companyId: Number(lockCompanyId || companyId || 1),
        branchId: lockBranchId ? Number(lockBranchId) : null,
        periodYear: lockYear,
        periodMonth: lockMonth,
        cutOffDate: lockCutOffDate,
        isLocked: lockIsLocked,
        notes: lockNotes,
      });
      setPeriodLocks(next);
      setLockModalOpen(false);
      toast.success(lockIsLocked ? 'Payroll Period Locked' : 'Payroll Period Unlocked', `${lockYear}-${String(lockMonth).padStart(2, '0')} lock status updated.`);
      await loadAll();
    } catch (err) {
      toast.danger('Lock Update Failed', err instanceof Error ? err.message : 'Failed to update payroll cut-off lock.');
    }
  };

  /* ---------- Columns ---------- */

  const dailyCols: DataColumn<DailyAttendanceLogItem>[] = [
    {
      key: 'attendanceDate',
      header: 'Date',
      sortable: true,
      render: (r) => formatDate(r.attendanceDate.slice(0, 10)),
      exportValue: (r) => formatDate(r.attendanceDate.slice(0, 10)),
    },
    {
      key: 'employeeCode',
      header: 'Employee',
      sortable: true,
      render: (r) => (
        <div>
          <strong>{r.employeeCode}</strong> — {r.employeeName}
          <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>{r.departmentName} • {r.branchName}</div>
        </div>
      ),
    },
    {
      key: 'shiftCode',
      header: 'Shift & Rules',
      render: (r) => (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
          <Badge variant="primary">{r.shiftCode || 'STD'}</Badge>
          {r.shiftSource && <Badge variant="info">{r.shiftSource}</Badge>}
          {r.isRamadanDay && <Badge variant="info">Ramadan {r.expectedHours}h</Badge>}
          {r.isRestDay && <Badge variant="info">Rest Day</Badge>}
        </div>
      ),
    },
    { key: 'firstInTime', header: 'First IN', render: (r) => formatClockTime(r.firstInTime, timeFormat) },
    { key: 'lastOutTime', header: 'Last OUT', render: (r) => formatClockTime(r.lastOutTime, timeFormat) },
    { key: 'workedHours', header: 'Worked / Exp (h)', render: (r) => `${r.workedHours.toFixed(2)} / ${r.expectedHours.toFixed(1)}` },
    { key: 'lateMinutes', header: 'Late (m) / OT (h)', render: (r) => `${r.lateMinutes}m / ${r.overtimeHours.toFixed(2)}h` },
    {
      key: 'attendanceStatus',
      header: 'Status',
      render: (r) => (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <Badge variant={statusBadgeVariant(r.attendanceStatus)}>{r.attendanceStatus}</Badge>
          {r.missingPunchFlag && <Badge variant="warning">Missing Punch</Badge>}
          {r.isLocked && <Badge variant="danger">Locked</Badge>}
        </div>
      ),
    },
  ];

  const deviceCols: DataColumn<BiometricDeviceItem>[] = [
    { key: 'deviceCode', header: 'Code', sortable: true },
    {
      key: 'deviceName',
      header: 'Device & Connector',
      render: (r) => (
        <div>
          <strong>{r.deviceName}</strong> ({r.brandMake} {r.modelName})
          <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>{r.connectorMode} • {r.connectionProtocol}</div>
        </div>
      ),
    },
    { key: 'ipAddress', header: 'Endpoint / Host', render: (r) => `${r.ipAddress}:${r.port}` },
    { key: 'branchName', header: 'Branch / Location', render: (r) => `${r.branchName} (${r.locationLabel})` },
    { key: 'dedupWindowSeconds', header: 'Poll / Dedup', render: (r) => `Every ${r.pollIntervalMinutes}m / ${r.dedupWindowSeconds}s` },
    {
      key: 'lastSyncStatus',
      header: 'Last Sync',
      render: (r) => (
        <div>
          <Badge variant={r.isActive ? 'success' : 'danger'}>{r.isActive ? 'Active' : 'Disabled'}</Badge>
          <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)', marginTop: 2 }}>{r.lastSyncStatus || 'Pending'}</div>
        </div>
      ),
    },
  ];

  const punchCols: DataColumn<BiometricRawPunchItem>[] = [
    {
      key: 'punchTimeLocal',
      header: 'Punch Time',
      sortable: true,
      render: (r) => formatLocalTimestamp(r.punchTimeLocal, formatDate, timeFormat),
      exportValue: (r) => formatLocalTimestamp(r.punchTimeLocal, formatDate, timeFormat),
    },
    { key: 'employeeCode', header: 'Employee / PIN', render: (r) => `${r.employeeCode || 'Unmapped'} (${r.deviceUserId}) — ${r.employeeName}` },
    { key: 'deviceCode', header: 'Device / Source', render: (r) => `${r.deviceCode} (${r.captureSource})` },
    { key: 'punchDirection', header: 'Dir', render: (r) => <Badge variant="primary">{r.punchDirection}</Badge> },
    { key: 'locationLabel', header: 'GPS / Location', render: (r) => r.latitude ? `${r.locationLabel} (${r.latitude.toFixed(4)}, ${r.longitude?.toFixed(4)})` : r.locationLabel || '—' },
    {
      key: 'processedStatus',
      header: 'Pipeline Status',
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.isDuplicateIgnored ? 'DuplicateIgnored' : r.processedStatus)}>
          {r.isDuplicateIgnored ? `Duplicate Ignored (${r.duplicateReason})` : r.processedStatus}
        </Badge>
      ),
    },
  ];

  const regCols: DataColumn<AttendanceRegularizationItem>[] = [
    {
      key: 'attendanceDate',
      header: 'Date',
      render: (r) => formatDate(r.attendanceDate.slice(0, 10)),
      exportValue: (r) => formatDate(r.attendanceDate.slice(0, 10)),
    },
    { key: 'employeeCode', header: 'Employee', render: (r) => `${r.employeeCode} — ${r.employeeName}` },
    { key: 'requestType', header: 'Type', render: (r) => <Badge variant="info">{r.requestType}</Badge> },
    {
      key: 'requestedInTime',
      header: 'Requested IN / OUT',
      render: (r) => `${formatClockTime(r.requestedInTime, timeFormat)} / ${formatClockTime(r.requestedOutTime, timeFormat)}`,
    },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status', render: (r) => <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge> },
  ];

  const shiftCols: DataColumn<ShiftDefinitionItem>[] = [
    { key: 'shiftCode', header: 'Code', sortable: true },
    { key: 'shiftName', header: 'Shift Name', render: (r) => `${r.shiftName} (${r.shiftType})` },
    { key: 'startTime', header: 'Timing', render: (r) => `${r.startTime}–${r.endTime}` },
    {
      key: 'workingWeekPreset',
      header: 'Working Week & Rest Days',
      render: (r) => (
        <div>
          <Badge variant="primary">{r.workingWeekPreset}</Badge>
          <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>Rest: {r.restDaysCsv}</div>
        </div>
      ),
    },
    { key: 'workingHoursPerDay', header: 'Daily / Ramadan', render: (r) => `${r.workingHoursPerDay}h / ${r.ramadanReducedHours}h` },
    { key: 'graceInMinutes', header: 'Grace IN/OUT', render: (r) => `${r.graceInMinutes}m / ${r.graceOutMinutes}m` },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header Banner */}
      <Card
        title="Time, Attendance, Biometric Sync & Shift Engine (Milestone 2)"
        subtitle="Req 3.4.01–3.4.05, 3.4.10–3.4.11 • ZKTeco/Hikvision/Suprema Push-Pull, CSV Import, GPS Check-In, Ramadan 6h & Payroll Locks"
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" icon={<MapPin size={15} />} onClick={openNewGpsModal}>
              Mobile GPS Check-In
            </Button>
            {isAdminOrHr && (
              <Button
                variant="primary"
                icon={<RefreshCw size={15} />}
                onClick={async () => {
                  try {
                    const next = await reprocessDailyAttendanceApi();
                    setDailyLogs(next);
                    toast.success('Re-Paired', 'All open attendance dates re-evaluated against active shifts & Ramadan rules.');
                  } catch (err) {
                    toast.danger('Reprocess Failed', err instanceof Error ? err.message : 'Unable to reprocess logs.');
                  }
                }}
              >
                Re-Pair Daily Logs
              </Button>
            )}
          </div>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <KpiStripCard label="Attendance Records (Window)" value={loading ? '...' : dailyLogs.length} sub={`${lateCount} late arrivals • ${missingPunchCount} missing punches`} icon={<Clock size={18} />} />
          <KpiStripCard label="Biometric Connectors" value={devices.filter((d) => d.isActive).length} sub={`${rawPunches.length} recent raw punches captured`} accent="#0284c7" icon={<Cpu size={18} />} />
          <KpiStripCard label="Pending Regularizations" value={pendingRegCount} sub="Missed punch approvals" accent="#d97706" icon={<AlertTriangle size={18} />} />
          <KpiStripCard label="Locked Payroll Periods" value={periodLocks.filter((p) => p.isLocked).length} sub="Cut-off frozen months" accent="#dc2626" icon={<Lock size={18} />} />
        </div>
      </Card>

      <Tabs
        items={[
          {
            id: 'daily',
            label: 'Daily Attendance Sheet',
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Card title="Filter Attendance Window" subtitle="Inspect paired First IN / Last OUT punches, Late Minutes, Overtime & Ramadan 6h Caps">
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, alignItems: 'end' }}>
                    <DateCalendar label="From Date" value={fromDate} onChange={setFromDate} />
                    <DateCalendar label="To Date" value={toDate} onChange={setToDate} />
                    <SelectControl
                      label="Employee"
                      placeholder="All Employees"
                      value={filterEmployeeId}
                      onChange={(v) => setFilterEmployeeId(String(v || ''))}
                      options={employeeOptions}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button variant="primary" icon={<RefreshCw size={14} />} onClick={reloadDailyOnly}>
                        Apply Filter
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setFilterEmployeeId('');
                          setFromDate(monthStartIso());
                          setToDate(todayIso());
                        }}
                      >
                        Reset
                      </Button>
                    </div>
                  </div>
                </Card>
                <DataTable
                  title="Daily Attendance Pairing Log"
                  data={dailyLogs}
                  columns={dailyCols}
                  pageSize={10}
                  exportFileName="milestone2-daily-attendance"
                />
              </div>
            ),
          },
          {
            id: 'devices',
            label: 'Biometric Devices & Raw Punches',
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Card
                  title="Configured Hardware Connectors (Push / Pull / Middleware)"
                  subtitle="Supports ZKTeco ADMS/Push, Hikvision ISAPI Pull, Suprema BioStar Pull, and Generic Middleware CSV/JSON Push"
                  extra={
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Button variant="secondary" icon={<Activity size={14} />} onClick={() => setSimModalOpen(true)}>
                        Simulate Hardware Punch
                      </Button>
                      {isAdminOrHr && (
                        <>
                          <Button variant="secondary" icon={<Plus size={14} />} onClick={() => setMappingModalOpen(true)}>
                            Map Employee PIN
                          </Button>
                          <Button
                            variant="primary"
                            icon={<Plus size={14} />}
                            onClick={() => {
                              setDeviceDraft({
                                brandMake: 'ZKTeco',
                                connectorMode: 'ZKTeco_ADMS_Push',
                                connectionProtocol: 'Push',
                                port: 4370,
                                pollIntervalMinutes: 15,
                                dedupWindowSeconds: 180,
                                isActive: true,
                                branchId,
                              });
                              setDeviceModalOpen(true);
                            }}
                          >
                            Add Device
                          </Button>
                        </>
                      )}
                    </div>
                  }
                >
                  <Alert variant="info" title="Push Webhook Endpoint">
                    Hardware middleware / ADMS Push terminals can POST JSON directly to <code>POST /api/v1/milestone2/devices/push</code> with header <code>X-Device-Key</code> and an array of punches.
                  </Alert>
                </Card>

                <DataTable
                  title="Biometric Terminal Registry"
                  data={devices}
                  columns={deviceCols}
                  pageSize={6}
                  actions={(row) => (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button size="sm" variant="secondary" icon={<Wifi size={13} />} onClick={() => handlePollDevice(row.id)}>
                        Poll Now
                      </Button>
                      {isAdminOrHr && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Pencil size={13} />}
                            onClick={() => {
                              setDeviceDraft({ ...row });
                              setDeviceModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger-ghost"
                            icon={<Trash2 size={13} />}
                            onClick={async () => {
                              try {
                                const next = await deleteBiometricDeviceApi(row.id);
                                setDevices(next);
                                toast.info('Deleted', `Removed ${row.deviceCode}.`);
                              } catch (err) {
                                toast.danger('Delete Failed', err instanceof Error ? err.message : 'Unable to delete device.');
                              }
                            }}
                          >
                            Remove
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                />

                <DataTable
                  title="Employee Biometric PIN Mappings"
                  data={mappings}
                  pageSize={6}
                  columns={[
                    { key: 'employeeCode', header: 'Employee Code', sortable: true },
                    { key: 'employeeName', header: 'Employee Name' },
                    { key: 'deviceUserId', header: 'Device PIN / Card ID', render: (r) => <Badge variant="primary">{r.deviceUserId}</Badge> },
                    { key: 'deviceCode', header: 'Assigned Terminal' },
                    { key: 'isActive', header: 'Active', render: (r) => <Badge variant={r.isActive ? 'success' : 'danger'}>{r.isActive ? 'Yes' : 'No'}</Badge> },
                  ]}
                />

                <DataTable
                  title="Recent Raw Biometric & GPS Punches (Audit Stream)"
                  data={rawPunches}
                  columns={punchCols}
                  pageSize={8}
                  exportFileName="biometric-raw-punches"
                  actions={(row) =>
                    canEditRegularization ? (
                      <Button size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => openEditPunchModal(row)}>
                        Edit
                      </Button>
                    ) : null
                  }
                />
              </div>
            ),
          },
          {
            id: 'csv-import',
            label: 'Attendance CSV Import',
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Card
                  title="Attendance Spreadsheet Importer (CSV)"
                  subtitle="Download the template, upload a .csv file or paste rows, inspect in Table View or Raw CSV View, validate, and commit into Daily Attendance."
                  extra={
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Button
                        variant="secondary"
                        icon={<Download size={14} />}
                        onClick={() => downloadTextFile('prompt-hrms-attendance-template.csv', SAMPLE_ATTENDANCE_CSV)}
                      >
                        Download CSV Template
                      </Button>
                      <Button
                        variant={csvViewMode === 'table' ? 'primary' : 'secondary'}
                        size="sm"
                        icon={<Table2 size={14} />}
                        onClick={() => setCsvViewMode('table')}
                      >
                        Table View
                      </Button>
                      <Button
                        variant={csvViewMode === 'raw' ? 'primary' : 'secondary'}
                        size="sm"
                        icon={<Code2 size={14} />}
                        onClick={() => setCsvViewMode('raw')}
                      >
                        Raw View
                      </Button>
                    </div>
                  }
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <FileUpload
                      label="Upload Completed Attendance CSV (.csv)"
                      accept=".csv,text/csv"
                      multiple={false}
                      files={[]}
                      onChange={async (files) => {
                        const file = files[0];
                        if (!file) return;
                        const text = await file.text();
                        setCsvRawText(text);
                        setCsvResult(null);
                        toast.info('CSV Loaded', `Parsed ${file.name}. Click Validate CSV to check rows.`);
                      }}
                    />

                    {csvViewMode === 'raw' ? (
                      <TextArea
                        label="Raw CSV Content"
                        rows={7}
                        value={csvRawText}
                        onChange={(e) => {
                          setCsvRawText(e.target.value);
                          setCsvResult(null);
                        }}
                      />
                    ) : (
                      <DataTable
                        title={`Parsed CSV Preview (${parsedCsvRows.length} rows)`}
                        data={parsedCsvRows.map((r) => ({ ...r, id: r.rowNumber }))}
                        pageSize={8}
                        searchable={false}
                        columns={[
                          { key: 'rowNumber', header: 'Row #' },
                          { key: 'employeeCode', header: 'Emp Code' },
                          { key: 'deviceUserId', header: 'PIN' },
                          { key: 'deviceCode', header: 'Device Code' },
                          {
                            key: 'attendanceDate',
                            header: 'Date',
                            render: (r) => (/^\d{4}-\d{2}-\d{2}$/.test(r.attendanceDate) ? formatDate(r.attendanceDate) : r.attendanceDate || '—'),
                          },
                          { key: 'inTime', header: 'IN' },
                          { key: 'outTime', header: 'OUT' },
                          { key: 'punchDirection', header: 'Dir' },
                          { key: 'remarks', header: 'Remarks' },
                        ]}
                      />
                    )}

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <Button variant="secondary" disabled={csvBusy} icon={<FileSpreadsheet size={15} />} onClick={() => handleRunCsv(false)}>
                        1. Validate CSV
                      </Button>
                      <Button variant="primary" disabled={csvBusy} icon={<Upload size={15} />} onClick={() => handleRunCsv(true)}>
                        2. Import Valid Punches & Auto-Pair
                      </Button>
                    </div>

                    {csvResult && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <Alert
                          variant={csvResult.invalidRowsCount > 0 ? 'warning' : 'success'}
                          title={csvResult.statusMessage}
                        >
                          Total Rows: <strong>{csvResult.totalRows}</strong> • Valid Rows: <strong>{csvResult.validRowsCount}</strong> • Invalid Rows:{' '}
                          <strong>{csvResult.invalidRowsCount}</strong> • Imported Punches: <strong>{csvResult.importedPunchesCount}</strong> • Ignored Duplicates:{' '}
                          <strong>{csvResult.ignoredDuplicatesCount}</strong>
                        </Alert>

                        {csvResult.errors.length > 0 && (
                          <DataTable
                            title="Row-Level Validation Errors"
                            data={csvResult.errors.map((e, idx) => ({ ...e, id: idx + 1 }))}
                            pageSize={6}
                            exportFileName="attendance-csv-errors"
                            columns={[
                              { key: 'rowNumber', header: 'Row #' },
                              { key: 'employeeCode', header: 'Employee Code' },
                              { key: 'fieldName', header: 'Field' },
                              { key: 'errorMessage', header: 'Validation Error' },
                            ]}
                          />
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            ),
          },
          {
            id: 'regularizations',
            label: `Missed Punch Regularizations (${pendingRegCount})`,
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Card
                  title="Missed Punch & Attendance Regularization Queue (Req 3.4.04)"
                  subtitle="Employees can submit Missed IN / Missed OUT / Both Time Corrections; HR/Manager approval immediately updates Daily Attendance."
                  extra={
                    <Button variant="primary" icon={<Plus size={14} />} onClick={openNewRegModal}>
                      Submit Regularization
                    </Button>
                  }
                >
                  <DataTable
                    title="Regularization Requests"
                    data={regularizations}
                    columns={regCols}
                    pageSize={8}
                    actions={(row) => {
                      const showReview = isAdminOrHr && row.status === 'Pending';
                      if (!canEditRegularization && !showReview) return null;
                      return (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {canEditRegularization && (
                            <Button size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => openEditRegModal(row)}>
                              Edit
                            </Button>
                          )}
                          {showReview && (
                            <>
                              <Button size="sm" variant="primary" icon={<CheckCircle2 size={13} />} onClick={() => handleReviewReg(row.id, true)}>
                                Approve
                              </Button>
                              <Button size="sm" variant="danger-ghost" icon={<XCircle size={13} />} onClick={() => handleReviewReg(row.id, false)}>
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      );
                    }}
                  />
                </Card>
              </div>
            ),
          },
          {
            id: 'shifts',
            label: 'Shifts, Dept & Rotating Rosters',
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Alert variant="info" title="Shift Resolution Priority (Highest → Lowest)">
                  <strong>1) Active Shift Roster</strong> (auto-rotates Morning → Evening → Night with fixed Weekly Off) →{' '}
                  <strong>2) Individual Employee Shift</strong> (overrides Department) →{' '}
                  <strong>3) Department Shift</strong> (all employees under Department inherit automatically) →{' '}
                  <strong>4) Global Default Shift</strong>.
                </Alert>

                <Card
                  title="Shift Definitions & Working Weeks (Req 3.4.05)"
                  subtitle="Includes Morning / Evening / Night (with overnight Midnight crossover), Sun–Thu (Fri,Sat off), Sat–Thu (Fri off), and Ramadan 6h reduction."
                  extra={
                    isAdminOrHr ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Button variant="secondary" icon={<Building2 size={14} />} onClick={() => setDeptAssignModalOpen(true)}>
                          Assign Dept Shift
                        </Button>
                        <Button variant="secondary" icon={<Plus size={14} />} onClick={() => setAssignModalOpen(true)}>
                          Assign Employee Shift
                        </Button>
                        <Button variant="primary" icon={<Layers size={14} />} onClick={openCreateRosterModal}>
                          + Create Rotating Roster
                        </Button>
                        <Button
                          variant="secondary"
                          icon={<Plus size={14} />}
                          onClick={() => {
                            setShiftDraft({
                              shiftType: 'Fixed',
                              workingWeekPreset: 'SunThu',
                              restDaysCsv: 'Friday,Saturday',
                              startTime: '08:00',
                              endTime: '17:00',
                              breakMinutes: 60,
                              workingHoursPerDay: 8,
                              graceInMinutes: 15,
                              graceOutMinutes: 10,
                              overtimeAfterMinutes: 30,
                              latePenaltyPerHourFactor: 1,
                              ramadanReducedHours: 6,
                              isActive: true,
                            });
                            setShiftModalOpen(true);
                          }}
                        >
                          Add Shift
                        </Button>
                      </div>
                    ) : undefined
                  }
                >
                  <DataTable
                    title="Shift Definitions"
                    data={shifts}
                    columns={shiftCols}
                    pageSize={6}
                    actions={(row) =>
                      isAdminOrHr ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Pencil size={13} />}
                          onClick={() => {
                            setShiftDraft({ ...row });
                            setShiftModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      ) : null
                    }
                  />
                </Card>

                {/* Rotating Shift Rosters (Morning / Evening / Night) */}
                <Card
                  title="Rotating Shift Rosters (First / Second / Third Shift Auto-Rotation)"
                  subtitle="Schedules selected employees over a month or multi-month range (e.g., Week 1 Morning → Week 2 Evening → Week 3 Night) with configurable Weekly Off."
                  extra={
                    isAdminOrHr ? (
                      <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openCreateRosterModal}>
                        New Shift Roster
                      </Button>
                    ) : undefined
                  }
                >
                  <DataTable
                    title="Configured Shift Rosters"
                    data={rosterPlans}
                    pageSize={6}
                    columns={[
                      {
                        key: 'rosterCode',
                        header: 'Roster',
                        sortable: true,
                        render: (r) => (
                          <div>
                            <strong>{r.rosterCode}</strong> — {r.rosterName}
                            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
                              {formatDate(r.startDate)} → {formatDate(r.endDate)} • Rotates every {r.rotationIntervalDays} day(s)
                            </div>
                          </div>
                        ),
                      },
                      {
                        key: 'shiftSequenceLabels',
                        header: 'Shift Sequence',
                        render: (r) => (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {r.shiftSequenceLabels.map((lbl, idx) => (
                              <Badge key={idx} variant="primary">{`${idx + 1}. ${lbl}`}</Badge>
                            ))}
                          </div>
                        ),
                      },
                      {
                        key: 'weeklyOffDaysCsv',
                        header: 'Fixed Weekly Off',
                        render: (r) => <Badge variant="info">{r.weeklyOffDaysCsv}</Badge>,
                      },
                      {
                        key: 'employeeIds',
                        header: 'Employees',
                        render: (r) => `${r.employeeIds.length} employee(s)`,
                      },
                      {
                        key: 'isActive',
                        header: 'Status',
                        render: (r) => <Badge variant={r.isActive ? 'success' : 'danger'}>{r.isActive ? 'Active' : 'Paused'}</Badge>,
                      },
                    ]}
                    actions={(row) => (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button size="sm" variant="secondary" icon={<Eye size={13} />} onClick={() => handleViewRosterSchedule(row)}>
                          View Schedule
                        </Button>
                        {isAdminOrHr && (
                          <>
                            <Button size="sm" variant="secondary" icon={<Pencil size={13} />} onClick={() => openEditRosterModal(row)}>
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger-ghost"
                              icon={<Trash2 size={13} />}
                              onClick={async () => {
                                try {
                                  const next = await deleteShiftRosterPlanApi(row.id);
                                  setRosterPlans(next);
                                  toast.info('Roster Removed', `Deleted roster ${row.rosterCode}.`);
                                } catch (err) {
                                  toast.danger('Delete Failed', err instanceof Error ? err.message : 'Unable to delete roster.');
                                }
                              }}
                            >
                              Delete
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  />
                </Card>

                {/* Department Shift Assignments */}
                <Card
                  title="Department Shift Assignments (Auto-Inherited by All Department Employees)"
                  subtitle="Assign a shift at the Department level; employees without an individual override or active Roster automatically use their Department's shift."
                  extra={
                    isAdminOrHr ? (
                      <Button variant="secondary" size="sm" icon={<Building2 size={14} />} onClick={() => setDeptAssignModalOpen(true)}>
                        Assign Department Shift
                      </Button>
                    ) : undefined
                  }
                >
                  <DataTable
                    title="Department Shift Rules"
                    data={deptShiftAssignments}
                    pageSize={6}
                    columns={[
                      { key: 'departmentCode', header: 'Department', render: (r) => `${r.departmentCode} — ${r.departmentName} (${r.activeEmployeeCount} staff)` },
                      { key: 'shiftCode', header: 'Assigned Shift', render: (r) => `${r.shiftCode} — ${r.shiftName}` },
                      { key: 'workingWeekPreset', header: 'Week / Rest Days', render: (r) => `${r.workingWeekPreset} (${r.restDaysCsv})` },
                      {
                        key: 'effectiveFrom',
                        header: 'Effective From',
                        render: (r) => formatDate(r.effectiveFrom.slice(0, 10)),
                        exportValue: (r) => formatDate(r.effectiveFrom.slice(0, 10)),
                      },
                      { key: 'ramadanEligible', header: 'Ramadan Eligible', render: (r) => <Badge variant={r.ramadanEligible ? 'success' : 'info'}>{r.ramadanEligible ? 'Yes (6h)' : 'No'}</Badge> },
                    ]}
                    actions={(row) =>
                      isAdminOrHr ? (
                        <Button
                          size="sm"
                          variant="danger-ghost"
                          icon={<Trash2 size={13} />}
                          onClick={async () => {
                            try {
                              const next = await deleteDepartmentShiftAssignmentApi(row.id);
                              setDeptShiftAssignments(next);
                              toast.info('Removed', `Removed department shift rule for ${row.departmentName}.`);
                            } catch (err) {
                              toast.danger('Delete Failed', err instanceof Error ? err.message : 'Unable to remove department shift.');
                            }
                          }}
                        >
                          Remove
                        </Button>
                      ) : null
                    }
                  />
                </Card>

                {/* Individual Employee Shift Overrides */}
                <DataTable
                  title="Individual Employee Shift Assignments (Overrides Department Shift)"
                  data={shiftAssignments}
                  pageSize={6}
                  columns={[
                    { key: 'employeeCode', header: 'Employee', render: (r) => `${r.employeeCode} — ${r.employeeName}` },
                    { key: 'shiftCode', header: 'Shift', render: (r) => `${r.shiftCode} — ${r.shiftName}` },
                    { key: 'workingWeekPreset', header: 'Week / Rest Days', render: (r) => `${r.workingWeekPreset} (${r.restDaysCsv})` },
                    {
                      key: 'effectiveFrom',
                      header: 'Effective From',
                      render: (r) => formatDate(r.effectiveFrom.slice(0, 10)),
                      exportValue: (r) => formatDate(r.effectiveFrom.slice(0, 10)),
                    },
                    { key: 'ramadanEligible', header: 'Ramadan Eligible', render: (r) => <Badge variant={r.ramadanEligible ? 'success' : 'info'}>{r.ramadanEligible ? 'Yes (6h)' : 'No'}</Badge> },
                  ]}
                  actions={(row) =>
                    isAdminOrHr ? (
                      <Button
                        size="sm"
                        variant="danger-ghost"
                        icon={<Trash2 size={13} />}
                        onClick={async () => {
                          try {
                            const next = await deleteEmployeeShiftAssignmentApi(row.id);
                            setShiftAssignments(next);
                            toast.info('Override Removed', `${row.employeeName} will now inherit Department / Default shift.`);
                          } catch (err) {
                            toast.danger('Remove Failed', err instanceof Error ? err.message : 'Unable to remove assignment.');
                          }
                        }}
                      >
                        Remove Override
                      </Button>
                    ) : null
                  }
                />

                <Card
                  title="Ramadan Statutory Working-Hour Periods"
                  subtitle="Automatically caps daily expected hours (typically 6h/day, 36h/week) for eligible employees during active Ramadan windows."
                  extra={
                    isAdminOrHr ? (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<Plus size={14} />}
                        onClick={() => {
                          const yr = new Date().getFullYear();
                          setRamadanDraft({
                            year: yr,
                            title: `Ramadan ${yr} Statutory 6-Hour Reduction`,
                            startDate: `${yr}-02-18`,
                            endDate: `${yr}-03-19`,
                            dailyCapHours: 6,
                            weeklyCapHours: 36,
                            isActive: true,
                          });
                          setRamadanModalOpen(true);
                        }}
                      >
                        Add Ramadan Window
                      </Button>
                    ) : undefined
                  }
                >
                  <DataTable
                    title="Ramadan Calendar Windows"
                    data={ramadanPeriods}
                    pageSize={5}
                    columns={[
                      { key: 'year', header: 'Year' },
                      { key: 'title', header: 'Title' },
                      { key: 'startDate', header: 'Start Date', render: (r) => formatDate(r.startDate.slice(0, 10)), exportValue: (r) => formatDate(r.startDate.slice(0, 10)) },
                      { key: 'endDate', header: 'End Date', render: (r) => formatDate(r.endDate.slice(0, 10)), exportValue: (r) => formatDate(r.endDate.slice(0, 10)) },
                      { key: 'dailyCapHours', header: 'Caps (Day / Week)', render: (r) => `${r.dailyCapHours}h / ${r.weeklyCapHours}h` },
                      { key: 'isActive', header: 'Active', render: (r) => <Badge variant={r.isActive ? 'success' : 'danger'}>{r.isActive ? 'Active' : 'Inactive'}</Badge> },
                    ]}
                    actions={(row) =>
                      isAdminOrHr ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Pencil size={13} />}
                          onClick={() => {
                            setRamadanDraft({
                              ...row,
                              startDate: row.startDate.slice(0, 10),
                              endDate: row.endDate.slice(0, 10),
                            });
                            setRamadanModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      ) : null
                    }
                  />
                </Card>
              </div>
            ),
          },
          {
            id: 'locks',
            label: 'Payroll Cut-Off Locks',
            content: (
              <Card
                title="Attendance & Leave Payroll Cut-Off Period Locks (Req 3.4.10)"
                subtitle="Freezes attendance punches, regularizations, and leave approvals for locked months unless unlocked by SuperAdmin or Payroll Manager."
                extra={
                  isAdminOrHr ? (
                    <Button variant="primary" icon={<Lock size={14} />} onClick={() => setLockModalOpen(true)}>
                      Lock / Unlock Period
                    </Button>
                  ) : undefined
                }
              >
                <DataTable
                  title="Period Lock Registry"
                  data={periodLocks}
                  pageSize={8}
                  columns={[
                    { key: 'companyName', header: 'Legal Entity / Branch', render: (r) => `${r.companyName} • ${r.branchName}` },
                    { key: 'periodYear', header: 'Period', render: (r) => `${r.periodYear}-${String(r.periodMonth).padStart(2, '0')}` },
                    { key: 'cutOffDate', header: 'Cut-Off Date', render: (r) => formatDate(r.cutOffDate.slice(0, 10)), exportValue: (r) => formatDate(r.cutOffDate.slice(0, 10)) },
                    {
                      key: 'isLocked',
                      header: 'Status',
                      render: (r) => (
                        <Badge variant={r.isLocked ? 'danger' : 'success'}>
                          {r.isLocked ? 'LOCKED FOR PAYROLL' : 'OPEN'}
                        </Badge>
                      ),
                    },
                    { key: 'lockedBy', header: 'Updated By' },
                    { key: 'notes', header: 'Notes' },
                  ]}
                  actions={(row) =>
                    isAdminOrHr ? (
                      <Button
                        size="sm"
                        variant={row.isLocked ? 'secondary' : 'danger-ghost'}
                        icon={row.isLocked ? <Unlock size={13} /> : <Lock size={13} />}
                        onClick={async () => {
                          try {
                            const next = await savePeriodLockApi({
                              companyId: row.companyId,
                              branchId: row.branchId ?? null,
                              periodYear: row.periodYear,
                              periodMonth: row.periodMonth,
                              cutOffDate: row.cutOffDate.slice(0, 10),
                              isLocked: !row.isLocked,
                              notes: row.isLocked ? 'Unlocked for HR adjustment' : 'Re-locked for payroll run',
                            });
                            setPeriodLocks(next);
                            await loadAll();
                          } catch (err) {
                            toast.danger('Lock Toggle Failed', err instanceof Error ? err.message : 'Unable to toggle lock.');
                          }
                        }}
                      >
                        {row.isLocked ? 'Unlock' : 'Lock'}
                      </Button>
                    ) : null
                  }
                />
              </Card>
            ),
          },
        ]}
      />

      {/* ---------- Modal: Mobile GPS Check-In & Admin Punch Editor ---------- */}
      <Modal
        open={gpsModalOpen}
        onClose={() => setGpsModalOpen(false)}
        title={
          gpsEditPunchId > 0
            ? `Edit Recorded Biometric / Mobile GPS Punch (#${gpsEditPunchId})`
            : 'Mobile / Remote GPS Attendance Check-In (Req 3.4.11)'
        }
        size="lg"
        minBodyHeight={430}
        footer={
          <>
            <Button variant="secondary" onClick={() => setGpsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={<MapPin size={14} />} onClick={handleSaveGpsCheckIn}>
              {gpsEditPunchId > 0 ? 'Save Punch Changes' : 'Record GPS Punch'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl label="Employee" value={gpsEmpId} onChange={(v) => setGpsEmpId(String(v || ''))} options={employeeOptions} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <SelectControl
              label="Punch Direction"
              searchable={false}
              clearable={false}
              value={gpsDir}
              onChange={(v) => setGpsDir((v as 'IN' | 'OUT' | 'BOTH') || 'IN')}
              options={
                gpsEditPunchId > 0 || !canEditRegularization
                  ? [
                      { value: 'IN', label: 'Check IN' },
                      { value: 'OUT', label: 'Check OUT' },
                    ]
                  : [
                      { value: 'IN', label: 'Check IN' },
                      { value: 'OUT', label: 'Check OUT' },
                      { value: 'BOTH', label: 'Both IN & OUT (Fix Full Shift)' },
                    ]
              }
            />
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <Button variant="secondary" icon={<MapPin size={14} />} onClick={handleCaptureBrowserGps}>
                Capture Browser GPS Coordinates
              </Button>
            </div>
          </div>

          {canEditRegularization && (
            <div style={{ padding: 12, borderRadius: 'var(--ug-radius-sm)', border: '1px solid var(--ug-border)', background: 'var(--ug-surface-alt)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {gpsEditPunchId === 0 && (
                <SwitchToggle
                  label="Fix Custom Date & IN / OUT Time (SuperAdmin / Admin Override)"
                  checked={gpsUseFixedTime}
                  onChange={setGpsUseFixedTime}
                />
              )}
              {(gpsUseFixedTime || gpsEditPunchId > 0) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                  <DateCalendar label="Punch Date" value={gpsDate} onChange={setGpsDate} />
                  {(gpsDir === 'IN' || gpsDir === 'BOTH') && (
                    <TextInput
                      label="Check-IN Time (HH:mm)"
                      type="time"
                      value={gpsFixedInTime}
                      onChange={(e) => setGpsFixedInTime(e.target.value)}
                    />
                  )}
                  {(gpsDir === 'OUT' || gpsDir === 'BOTH') && (
                    <TextInput
                      label="Check-OUT Time (HH:mm)"
                      type="time"
                      value={gpsFixedOutTime}
                      onChange={(e) => setGpsFixedOutTime(e.target.value)}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <NumberInput label="Latitude" step="0.000001" value={gpsLat} onChange={(e) => setGpsLat(Number(e.target.value))} />
            <NumberInput label="Longitude" step="0.000001" value={gpsLng} onChange={(e) => setGpsLng(Number(e.target.value))} />
          </div>
          <TextInput label="Geo Location Label" value={gpsLabel} onChange={(e) => setGpsLabel(e.target.value)} />
          <TextInput label="Field Notes" value={gpsNotes} onChange={(e) => setGpsNotes(e.target.value)} placeholder="Optional visit / work-from-home note" />
        </div>
      </Modal>

      {/* ---------- Modal: Biometric Device CRUD ---------- */}
      <Modal
        open={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
        title={deviceDraft.id ? `Edit Biometric Connector (${deviceDraft.deviceCode})` : 'Add Biometric Device Connector'}
        size="lg"
        minBodyHeight={430}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeviceModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveDevice}>Save Connector</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <TextInput label="Device Code" required value={deviceDraft.deviceCode ?? ''} onChange={(e) => setDeviceDraft((d) => ({ ...d, deviceCode: e.target.value }))} placeholder="e.g. ZK-HQ-01" />
          <TextInput label="Device Name" required value={deviceDraft.deviceName ?? ''} onChange={(e) => setDeviceDraft((d) => ({ ...d, deviceName: e.target.value }))} />
          <SelectControl
            label="Hardware Brand"
            searchable={false}
            clearable={false}
            value={deviceDraft.brandMake ?? 'ZKTeco'}
            onChange={(v) => setDeviceDraft((d) => ({ ...d, brandMake: String(v || 'ZKTeco') }))}
            options={[
              { value: 'ZKTeco', label: 'ZKTeco' },
              { value: 'Hikvision', label: 'Hikvision' },
              { value: 'Suprema', label: 'Suprema BioStar' },
              { value: 'Generic', label: 'Generic Middleware / CSV-JSON' },
            ]}
          />
          <SelectControl
            label="Connector Driver Mode"
            searchable={false}
            clearable={false}
            value={deviceDraft.connectorMode ?? 'ZKTeco_ADMS_Push'}
            onChange={(v) => {
              const mode = String(v || 'ZKTeco_ADMS_Push');
              const proto = mode.includes('Pull') ? 'Pull' : mode.includes('Middleware') ? 'CsvMiddleware' : 'Push';
              setDeviceDraft((d) => ({ ...d, connectorMode: mode, connectionProtocol: proto }));
            }}
            options={[
              { value: 'ZKTeco_ADMS_Push', label: 'ZKTeco ADMS / Push Listener' },
              { value: 'Hikvision_ISAPI_Pull', label: 'Hikvision ISAPI Scheduled Pull' },
              { value: 'Suprema_BioStar_Pull', label: 'Suprema BioStar 2 REST Pull' },
              { value: 'Middleware_CSV_JSON_Push', label: 'Generic Middleware CSV/JSON Push' },
            ]}
          />
          <TextInput label="Host / IP Address" value={deviceDraft.ipAddress ?? ''} onChange={(e) => setDeviceDraft((d) => ({ ...d, ipAddress: e.target.value }))} />
          <NumberInput label="Port" value={deviceDraft.port ?? 4370} onChange={(e) => setDeviceDraft((d) => ({ ...d, port: Number(e.target.value) }))} />
          <SelectControl
            label="Assigned Branch"
            clearable={false}
            value={String(deviceDraft.branchId ?? branchId)}
            onChange={(v) => setDeviceDraft((d) => ({ ...d, branchId: Number(v || branchId) }))}
            options={branches.map((b) => ({ value: String(b.branchId), label: `${b.branchCode} — ${b.branchName}` }))}
          />
          <TextInput label="Location Label" value={deviceDraft.locationLabel ?? ''} onChange={(e) => setDeviceDraft((d) => ({ ...d, locationLabel: e.target.value }))} />
          <NumberInput label="Poll Interval (Minutes)" value={deviceDraft.pollIntervalMinutes ?? 15} onChange={(e) => setDeviceDraft((d) => ({ ...d, pollIntervalMinutes: Number(e.target.value) }))} />
          <NumberInput label="Deduplication Window (Seconds)" value={deviceDraft.dedupWindowSeconds ?? 180} onChange={(e) => setDeviceDraft((d) => ({ ...d, dedupWindowSeconds: Number(e.target.value) }))} />
          <TextInput label="Webhook / Device Secret Key" value={deviceDraft.apiSecretKey ?? ''} onChange={(e) => setDeviceDraft((d) => ({ ...d, apiSecretKey: e.target.value }))} />
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: 18 }}>
            <SwitchToggle label="Connector Active" checked={Boolean(deviceDraft.isActive ?? true)} onChange={(c) => setDeviceDraft((d) => ({ ...d, isActive: c }))} />
          </div>
        </div>
      </Modal>

      {/* ---------- Modal: Employee Device PIN Mapping ---------- */}
      <Modal
        open={mappingModalOpen}
        onClose={() => setMappingModalOpen(false)}
        title="Map Employee to Biometric Terminal PIN"
        size="lg"
        minBodyHeight={300}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMappingModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveMapping}>Save PIN Mapping</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl label="Employee" value={mapEmpId} onChange={(v) => setMapEmpId(String(v || ''))} options={employeeOptions} />
          <SelectControl
            label="Biometric Terminal (Optional — blank applies globally)"
            value={mapDeviceId}
            onChange={(v) => setMapDeviceId(String(v || ''))}
            options={devices.map((d) => ({ value: String(d.id), label: `${d.deviceCode} — ${d.deviceName}` }))}
          />
          <TextInput label="Biometric PIN / Badge ID" required value={mapPin} onChange={(e) => setMapPin(e.target.value)} placeholder="e.g. 1001" />
        </div>
      </Modal>

      {/* ---------- Modal: Simulate Hardware Punch ---------- */}
      <Modal
        open={simModalOpen}
        onClose={() => setSimModalOpen(false)}
        title="Simulate Biometric Hardware Punch Event"
        size="lg"
        minBodyHeight={340}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSimModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSimulatePunch}>Send Punch Event</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <SelectControl
            label="Biometric Terminal"
            clearable={false}
            value={simDeviceCode}
            onChange={(v) => setSimDeviceCode(String(v || ''))}
            options={devices.map((d) => ({ value: d.deviceCode, label: `${d.deviceCode} (${d.brandMake})` }))}
          />
          <TextInput label="Employee Code" value={simEmpCode} onChange={(e) => setSimEmpCode(e.target.value)} />
          <TextInput label="Device PIN" value={simPin} onChange={(e) => setSimPin(e.target.value)} />
          <SelectControl
            label="Direction"
            searchable={false}
            clearable={false}
            value={simDir}
            onChange={(v) => setSimDir((v as 'IN' | 'OUT') || 'IN')}
            options={[{ value: 'IN', label: 'IN' }, { value: 'OUT', label: 'OUT' }]}
          />
          <TextInput label="Local Timestamp (ISO)" value={simPunchTime} onChange={(e) => setSimPunchTime(e.target.value)} />
        </div>
      </Modal>

      {/* ---------- Modal: Missed Punch Regularization ---------- */}
      <Modal
        open={regModalOpen}
        onClose={() => setRegModalOpen(false)}
        title={
          regEditId > 0
            ? `Edit Missed Punch / Attendance Regularization (#${regEditId})`
            : 'Submit Missed Punch / Attendance Regularization (Req 3.4.04)'
        }
        size="lg"
        minBodyHeight={380}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveReg}>
              {regEditId > 0 ? 'Save Changes' : 'Submit Request'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <SelectControl
            label="Employee"
            value={regEmpId || String(currentUserEmp?.id || '')}
            onChange={(v) => setRegEmpId(String(v || ''))}
            options={employeeOptions}
          />
          <DateCalendar label="Attendance Date" value={regDate} onChange={setRegDate} />
          <SelectControl
            label="Request Type"
            searchable={false}
            clearable={false}
            value={regType}
            onChange={(v) => setRegType(String(v || 'MissedIn'))}
            options={[
              { value: 'MissedIn', label: 'Missed Check-IN Punch' },
              { value: 'MissedOut', label: 'Missed Check-OUT Punch' },
              { value: 'BothCorrection', label: 'Correct Both IN & OUT' },
              { value: 'WorkFromHome', label: 'Remote / Field Override' },
            ]}
          />
          <TextInput label="Requested IN (HH:mm)" value={regInTime} onChange={(e) => setRegInTime(e.target.value)} placeholder="08:00" />
          <TextInput label="Requested OUT (HH:mm)" value={regOutTime} onChange={(e) => setRegOutTime(e.target.value)} placeholder="17:00" />
          <div style={{ gridColumn: '1 / -1' }}>
            <TextArea label="Justification / Reason" required rows={3} value={regReason} onChange={(e) => setRegReason(e.target.value)} placeholder="Describe why biometric punch was missed..." />
          </div>
        </div>
      </Modal>

      {/* ---------- Modal: Shift Definition ---------- */}
      <Modal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title={shiftDraft.id ? `Edit Shift (${shiftDraft.shiftCode})` : 'Configure Shift & Working Week'}
        size="lg"
        minBodyHeight={430}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShiftModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveShift}>Save Shift</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <TextInput label="Shift Code" required value={shiftDraft.shiftCode ?? ''} onChange={(e) => setShiftDraft((s) => ({ ...s, shiftCode: e.target.value }))} />
          <TextInput label="Shift Name" required value={shiftDraft.shiftName ?? ''} onChange={(e) => setShiftDraft((s) => ({ ...s, shiftName: e.target.value }))} />
          <SelectControl
            label="Working Week Preset (Req 3.4.05)"
            searchable={false}
            clearable={false}
            value={shiftDraft.workingWeekPreset ?? 'SunThu'}
            onChange={(v) => {
              const preset = String(v || 'SunThu');
              const rest = preset === 'SatThu' ? 'Friday' : preset === 'SunThu' ? 'Friday,Saturday' : shiftDraft.restDaysCsv ?? 'Friday,Saturday';
              setShiftDraft((s) => ({ ...s, workingWeekPreset: preset, restDaysCsv: rest }));
            }}
            options={[
              { value: 'SunThu', label: 'Sun–Thu (Fri & Sat Off)' },
              { value: 'SatThu', label: 'Sat–Thu (Fri Off — 6-day / Ops)' },
              { value: 'Custom', label: 'Custom Rest Days' },
            ]}
          />
          <TextInput label="Rest Days CSV" value={shiftDraft.restDaysCsv ?? 'Friday,Saturday'} onChange={(e) => setShiftDraft((s) => ({ ...s, restDaysCsv: e.target.value }))} />
          <TextInput label="Start Time (HH:mm)" value={shiftDraft.startTime ?? '08:00'} onChange={(e) => setShiftDraft((s) => ({ ...s, startTime: e.target.value }))} />
          <TextInput label="End Time (HH:mm)" value={shiftDraft.endTime ?? '17:00'} onChange={(e) => setShiftDraft((s) => ({ ...s, endTime: e.target.value }))} />
          <NumberInput label="Standard Daily Hours" step="0.5" value={shiftDraft.workingHoursPerDay ?? 8} onChange={(e) => setShiftDraft((s) => ({ ...s, workingHoursPerDay: Number(e.target.value) }))} />
          <NumberInput label="Ramadan Reduced Hours" step="0.5" value={shiftDraft.ramadanReducedHours ?? 6} onChange={(e) => setShiftDraft((s) => ({ ...s, ramadanReducedHours: Number(e.target.value) }))} />
          <NumberInput label="Grace IN (Minutes)" value={shiftDraft.graceInMinutes ?? 15} onChange={(e) => setShiftDraft((s) => ({ ...s, graceInMinutes: Number(e.target.value) }))} />
          <NumberInput label="Overtime Threshold (Minutes)" value={shiftDraft.overtimeAfterMinutes ?? 30} onChange={(e) => setShiftDraft((s) => ({ ...s, overtimeAfterMinutes: Number(e.target.value) }))} />
        </div>
      </Modal>

      {/* ---------- Modal: Assign Employee Shift ---------- */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Effective-Dated Shift to Employee"
        size="lg"
        minBodyHeight={320}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAssignShift}>Assign Shift</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl label="Employee" value={assignEmpId} onChange={(v) => setAssignEmpId(String(v || ''))} options={employeeOptions} />
          <SelectControl
            label="Shift Definition"
            value={assignShiftId}
            onChange={(v) => setAssignShiftId(String(v || ''))}
            options={shifts.map((s) => ({ value: String(s.id), label: `${s.shiftCode} — ${s.shiftName} (${s.workingWeekPreset})` }))}
          />
          <DateCalendar label="Effective From Date" value={assignEffectiveFrom} onChange={setAssignEffectiveFrom} />
          <SwitchToggle label="Eligible for Ramadan 6-Hour Reduction" checked={assignRamadanEligible} onChange={setAssignRamadanEligible} />
        </div>
      </Modal>

      {/* ---------- Modal: Assign Department Shift ---------- */}
      <Modal
        open={deptAssignModalOpen}
        onClose={() => setDeptAssignModalOpen(false)}
        title="Assign Effective-Dated Shift to Department"
        size="lg"
        minBodyHeight={380}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeptAssignModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={<Building2 size={14} />} onClick={handleAssignDepartmentShift}>Assign Department Shift</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Alert variant="info" title="Automatic Department Inheritance">
            Every active employee under the selected Department will automatically receive this shift unless they have an Individual Employee Shift override or are placed on a Rotating Shift Roster.
          </Alert>
          <SelectControl
            label="Department"
            value={deptAssignDeptId}
            onChange={(v) => setDeptAssignDeptId(String(v || ''))}
            options={departments.map((d) => ({ value: String(d.id), label: `${d.departmentCode} — ${d.departmentName} (${d.headcount} staff)` }))}
          />
          <SelectControl
            label="Shift Definition"
            value={deptAssignShiftId}
            onChange={(v) => setDeptAssignShiftId(String(v || ''))}
            options={shifts.map((s) => ({ value: String(s.id), label: `${s.shiftCode} — ${s.shiftName} (${s.workingWeekPreset})` }))}
          />
          <DateCalendar label="Effective From Date" value={deptAssignEffectiveFrom} onChange={setDeptAssignEffectiveFrom} />
          <SwitchToggle label="Eligible for Ramadan 6-Hour Reduction" checked={deptAssignRamadanEligible} onChange={setDeptAssignRamadanEligible} />
          <SwitchToggle
            label="Clear existing Individual Employee Shift overrides inside this Department (so all staff immediately use the Department Shift)"
            checked={deptClearOverrides}
            onChange={setDeptClearOverrides}
          />
        </div>
      </Modal>

      {/* ---------- Modal: Create / Edit Rotating Shift Roster ---------- */}
      <Modal
        open={rosterModalOpen}
        onClose={() => setRosterModalOpen(false)}
        title={rosterEditId ? `Edit Rotating Shift Roster (${rosterCode})` : 'Create Rotating Shift Roster (Morning / Evening / Night)'}
        size="xl"
        minBodyHeight={520}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRosterModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={<Layers size={14} />} onClick={handleSaveRoster}>Save Rotating Roster</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
            <TextInput label="Roster Code" required value={rosterCode} onChange={(e) => setRosterCode(e.target.value)} disabled={rosterEditId > 0} />
            <TextInput label="Roster Name" required value={rosterName} onChange={(e) => setRosterName(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <DateCalendar label="Start Date (Month / Range Start)" value={rosterStartDate} onChange={setRosterStartDate} />
            <DateCalendar label="End Date (Month / Range End)" value={rosterEndDate} onChange={setRosterEndDate} />
            <NumberInput label="Rotate After Every (Days)" min={1} max={31} value={rosterIntervalDays} onChange={(e) => setRosterIntervalDays(Math.max(1, Number(e.target.value)))} />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const start = new Date(rosterStartDate + 'T00:00:00');
                const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
                setRosterEndDate(end.toISOString().slice(0, 10));
              }}
            >
              Set 1 Month Range
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const start = new Date(rosterStartDate + 'T00:00:00');
                const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
                setRosterEndDate(end.toISOString().slice(0, 10));
              }}
            >
              Set 3 Month Range
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const morn = shifts.find((s) => s.shiftCode === 'SHIFT-01-MORN');
                const eve = shifts.find((s) => s.shiftCode === 'SHIFT-02-EVE');
                const night = shifts.find((s) => s.shiftCode === 'SHIFT-03-NIGHT');
                const seq = [morn?.id, eve?.id, night?.id].filter((x): x is number => Boolean(x));
                if (seq.length > 0) setRosterSequenceIds(seq);
              }}
            >
              Preset: 1st Morning → 2nd Evening → 3rd Night
            </Button>
          </div>

          {/* Shift Rotation Steps Builder */}
          <div style={{ padding: 12, border: '1px solid var(--ug-border)', borderRadius: 'var(--ug-radius-sm)', background: 'var(--ug-surface-alt)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: '0.92rem' }}>Automatic Shift Rotation Sequence (Week / Cycle 1 → 2 → 3...)</strong>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus size={13} />}
                onClick={() => {
                  const nextShiftId = shifts[rosterSequenceIds.length % Math.max(1, shifts.length)]?.id ?? shifts[0]?.id;
                  if (nextShiftId) setRosterSequenceIds((prev) => [...prev, nextShiftId]);
                }}
              >
                Add Shift Step
              </Button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rosterSequenceIds.map((sid, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '140px 1fr auto', gap: 10, alignItems: 'center' }}>
                  <Badge variant="primary">{`${rosterIntervalDays === 7 ? 'Week' : 'Cycle'} ${idx + 1}`}</Badge>
                  <SelectControl
                    clearable={false}
                    value={String(sid)}
                    onChange={(v) => {
                      const val = Number(v || sid);
                      setRosterSequenceIds((prev) => prev.map((x, i) => (i === idx ? val : x)));
                    }}
                    options={shifts.map((s) => ({ value: String(s.id), label: `${s.shiftCode} — ${s.shiftName} (${s.startTime}–${s.endTime})` }))}
                  />
                  <Button
                    size="sm"
                    variant="danger-ghost"
                    icon={<Trash2 size={13} />}
                    disabled={rosterSequenceIds.length <= 1}
                    onClick={() => setRosterSequenceIds((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Fixed Weekly Off Checkboxes */}
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 6 }}>
              Fixed Weekly Off Days on This Roster (SuperAdmin / Admin / HRManager / PayrollManager)
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {WEEKDAY_NAMES.map((dayName) => {
                const selected = rosterWeeklyOffDays.includes(dayName);
                return (
                  <Button
                    key={dayName}
                    size="sm"
                    variant={selected ? 'primary' : 'secondary'}
                    onClick={() =>
                      setRosterWeeklyOffDays((prev) =>
                        prev.includes(dayName) ? prev.filter((x) => x !== dayName) : [...prev, dayName]
                      )
                    }
                  >
                    {dayName}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Department Helper + Multi-select Employees */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end' }}>
            <SelectControl
              label="Optional Department Filter (to quick-add staff)"
              value={rosterDeptFilterId}
              onChange={(v) => setRosterDeptFilterId(String(v || ''))}
              options={departments.map((d) => ({ value: String(d.id), label: `${d.departmentCode} — ${d.departmentName}` }))}
            />
            <Button
              variant="secondary"
              icon={<Users size={14} />}
              disabled={!rosterDeptFilterId}
              onClick={() => {
                const deptEmpIds = employees
                  .filter((e) => String(e.departmentId) === rosterDeptFilterId)
                  .map((e) => String(e.id));
                setRosterEmployeeIds((prev) => Array.from(new Set([...prev, ...deptEmpIds])));
                toast.info('Added Department Staff', `Added ${deptEmpIds.length} employee(s) to the roster.`);
              }}
            >
              Select All in Dept
            </Button>
          </div>

          <SelectControl
            label="Selected Employees on Roster"
            multiple
            value={rosterEmployeeIds}
            onChange={(v) => setRosterEmployeeIds(Array.isArray(v) ? v : v ? [String(v)] : [])}
            options={employeeOptions}
          />

          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <SwitchToggle label="Ramadan 6-Hour Eligible" checked={rosterRamadanEligible} onChange={setRosterRamadanEligible} />
            <SwitchToggle label="Roster Active" checked={rosterIsActive} onChange={setRosterIsActive} />
          </div>
        </div>
      </Modal>

      {/* ---------- Modal: Roster Schedule Preview ---------- */}
      <Modal
        open={schedulePreviewOpen}
        onClose={() => setSchedulePreviewOpen(false)}
        title={`Generated Shift Rotation Schedule — ${schedulePreviewTitle}`}
        size="xl"
        minBodyHeight={400}
        footer={<Button variant="primary" onClick={() => setSchedulePreviewOpen(false)}>Close</Button>}
      >
        <DataTable
          title="Automatic Cycle-by-Cycle Shift Schedule"
          data={schedulePreviewRows}
          pageSize={12}
          exportFileName="shift-roster-schedule"
          columns={[
            { key: 'cycleLabel', header: 'Cycle / Week', render: (r) => <Badge variant="primary">{r.cycleLabel}</Badge> },
            {
              key: 'fromDate',
              header: 'Date Range',
              render: (r) => `${formatDate(r.fromDate)} → ${formatDate(r.toDate)}`,
              exportValue: (r) => `${formatDate(r.fromDate)} → ${formatDate(r.toDate)}`,
            },
            { key: 'shiftCode', header: 'Assigned Shift', render: (r) => `${r.shiftCode} — ${r.shiftName}` },
            { key: 'shiftTiming', header: 'Timing' },
            { key: 'weeklyOffDaysCsv', header: 'Fixed Weekly Off', render: (r) => <Badge variant="info">{r.weeklyOffDaysCsv}</Badge> },
            { key: 'employeeSummary', header: 'Employees Included' },
          ]}
        />
      </Modal>

      {/* ---------- Modal: Ramadan Period ---------- */}
      <Modal
        open={ramadanModalOpen}
        onClose={() => setRamadanModalOpen(false)}
        title={ramadanDraft.id ? `Edit Ramadan Statutory Window (${ramadanDraft.year})` : 'Add Ramadan Statutory Window'}
        size="lg"
        minBodyHeight={340}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRamadanModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveRamadan}>Save Period</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <NumberInput label="Year" value={ramadanDraft.year ?? new Date().getFullYear()} onChange={(e) => setRamadanDraft((p) => ({ ...p, year: Number(e.target.value) }))} />
          <TextInput label="Title" value={ramadanDraft.title ?? ''} onChange={(e) => setRamadanDraft((p) => ({ ...p, title: e.target.value }))} />
          <DateCalendar label="Start Date" value={ramadanDraft.startDate ?? ''} onChange={(iso) => setRamadanDraft((p) => ({ ...p, startDate: iso }))} />
          <DateCalendar label="End Date" value={ramadanDraft.endDate ?? ''} onChange={(iso) => setRamadanDraft((p) => ({ ...p, endDate: iso }))} />
          <NumberInput label="Daily Cap Hours" step="0.5" value={ramadanDraft.dailyCapHours ?? 6} onChange={(e) => setRamadanDraft((p) => ({ ...p, dailyCapHours: Number(e.target.value) }))} />
          <NumberInput label="Weekly Cap Hours" step="0.5" value={ramadanDraft.weeklyCapHours ?? 36} onChange={(e) => setRamadanDraft((p) => ({ ...p, weeklyCapHours: Number(e.target.value) }))} />
          <div style={{ gridColumn: '1 / -1' }}>
            <SwitchToggle
              label="Ramadan Period Active (Automatically applies 6-hour cap between Start Date and End Date)"
              checked={Boolean(ramadanDraft.isActive ?? true)}
              onChange={(c) => setRamadanDraft((p) => ({ ...p, isActive: c }))}
            />
          </div>
        </div>
      </Modal>

      {/* ---------- Modal: Payroll Cut-Off Period Lock ---------- */}
      <Modal
        open={lockModalOpen}
        onClose={() => setLockModalOpen(false)}
        title="Configure Attendance & Leave Payroll Cut-Off Lock (Req 3.4.10)"
        size="lg"
        minBodyHeight={340}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLockModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSavePeriodLock}>Apply Period Lock</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <SelectControl
            label="Legal Entity / Company"
            value={lockCompanyId}
            onChange={(v) => setLockCompanyId(String(v || ''))}
            options={companies.map((c) => ({ value: String(c.companyId), label: `${c.companyCode} — ${c.companyName}` }))}
          />
          <SelectControl
            label="Branch (Optional — blank locks entire Company)"
            value={lockBranchId}
            onChange={(v) => setLockBranchId(String(v || ''))}
            options={branches.map((b) => ({ value: String(b.branchId), label: `${b.branchCode} — ${b.branchName}` }))}
          />
          <NumberInput label="Year" value={lockYear} onChange={(e) => setLockYear(Number(e.target.value))} />
          <NumberInput label="Month (1-12)" min={1} max={12} value={lockMonth} onChange={(e) => setLockMonth(Number(e.target.value))} />
          <DateCalendar label="Cut-Off Date" value={lockCutOffDate} onChange={setLockCutOffDate} />
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: 18 }}>
            <SwitchToggle label="Lock Period (Freeze Punches & Leaves)" checked={lockIsLocked} onChange={setLockIsLocked} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <TextInput label="Lock Audit Notes" value={lockNotes} onChange={(e) => setLockNotes(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
};

/* ============================================================================
 * 2) LEAVE MANAGEMENT, ACCRUALS, MED CERT ENFORCEMENT & CLASH CALENDAR PAGE
 * ============================================================================ */

export const LeaveManagementPage: React.FC<{
  staffId: string;
  rawRole: string;
}> = ({ staffId, rawRole }) => {
  const { formatDate } = useTheme();
  const toast = useToast();
  const isAdminOrHr = isHrOrAdminRole(rawRole);

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeMasterItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [balances, setBalances] = useState<EmployeeLeaveBalanceItem[]>([]);
  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);

  const [balanceYear, setBalanceYear] = useState<number>(new Date().getFullYear());
  const [accrualMonth, setAccrualMonth] = useState<number>(new Date().getMonth() + 1);

  // Modal: Apply Leave Request
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applyEmpId, setApplyEmpId] = useState<string>('');
  const [applyLeaveTypeId, setApplyLeaveTypeId] = useState<string>('');
  const [applyFromDate, setApplyFromDate] = useState<string>(todayIso());
  const [applyToDate, setApplyToDate] = useState<string>(todayIso());
  const [applyReason, setApplyReason] = useState<string>('');
  const [medCertFiles, setMedCertFiles] = useState<File[]>([]);
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Modal: Leave Type Policy CRUD
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [typeDraft, setTypeDraft] = useState<Partial<LeaveTypeItem>>({
    applicableJurisdiction: 'All',
    applicableGradeCode: 'All',
    annualDaysEntitlement: 30,
    monthlyAccrualDays: 2.5,
    carryForwardMaxDays: 10,
    carryForwardExpiryMonths: 3,
    requiresMedicalCertificateAfterDays: 0,
    payRule: 'FullPay',
    isPaid: true,
    allowHalfDay: true,
    isActive: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [empList, typeList, balList, reqList] = await Promise.all([
        fetchEmployeesMasterApi(rawRole),
        fetchLeaveTypesApi(),
        fetchLeaveBalancesApi(balanceYear),
        fetchLeaveRequestsApi(),
      ]);
      setEmployees(empList);
      setLeaveTypes(typeList);
      setBalances(balList);
      setRequests(reqList);

      const cur = empList.find((e) => e.employeeCode.toLowerCase() === staffId.toLowerCase()) ?? empList[0];
      if (cur) setApplyEmpId((p) => p || String(cur.id));
      if (typeList[0]) setApplyLeaveTypeId((p) => p || String(typeList[0].id));
    } catch (err) {
      toast.danger('Load Failed', err instanceof Error ? err.message : 'Unable to load leave management workspace.');
    } finally {
      setLoading(false);
    }
  }, [balanceYear, rawRole, staffId, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((lt) => String(lt.id) === applyLeaveTypeId),
    [leaveTypes, applyLeaveTypeId]
  );

  // Build Team Stakeholders + Appointments for ScheduleCalendar Clash View
  const { stakeholders, calendarAppointments, clashRequests } = useMemo(() => {
    const palette = ['#9E007E', '#0284C7', '#059669', '#D97706', '#7C3AED', '#DC2626'];
    const map = new Map<string, Stakeholder>();
    const appts: ScheduleAppointment[] = [];
    const activeReqs = requests.filter((r) => r.status === 'Pending' || r.status === 'Approved');

    activeReqs.forEach((req, idx) => {
      const key = req.employeeCode;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name: `${req.employeeCode} — ${req.employeeName}`,
          role: req.departmentName || 'Staff',
          color: palette[map.size % palette.length],
        });
      }

      const start = new Date(req.fromDate.slice(0, 10) + 'T00:00:00');
      const end = new Date(req.toDate.slice(0, 10) + 'T00:00:00');
      for (let dt = new Date(start), dayIdx = 0; dt <= end && dayIdx < 15; dt.setDate(dt.getDate() + 1), dayIdx++) {
        const iso = dt.toISOString().slice(0, 10);
        appts.push({
          id: `lv-${req.id}-${dayIdx}`,
          title: `${req.leaveCode} (${req.status})${req.hasClashWarning ? ' • CLASH' : ''}`,
          stakeholderId: key,
          date: iso,
          startHour: 9 + (idx % 3),
          durationHours: 2,
          allDay: true,
          category: req.hasClashWarning ? 'Review' : 'Meeting',
          notes: `${req.reason}${req.clashDetails ? ' | ' + req.clashDetails : ''}`,
        });
      }
    });

    return {
      stakeholders: Array.from(map.values()),
      calendarAppointments: appts,
      clashRequests: activeReqs.filter((r) => r.hasClashWarning),
    };
  }, [requests]);

  const handleSubmitLeave = async () => {
    if (!applyEmpId || !applyLeaveTypeId || !applyReason.trim()) {
      toast.warning('Missing Information', 'Select employee, leave type, and enter reason.');
      return;
    }
    setSubmittingLeave(true);
    try {
      let certName: string | null = null;
      let certType: string | null = null;
      let certBase64: string | null = null;
      if (medCertFiles[0]) {
        certName = medCertFiles[0].name;
        certType = medCertFiles[0].type || 'application/octet-stream';
        certBase64 = await readFileAsBase64(medCertFiles[0]);
      }
      const next = await submitLeaveRequestApi({
        employeeId: Number(applyEmpId),
        leaveTypeId: Number(applyLeaveTypeId),
        fromDate: applyFromDate,
        toDate: applyToDate,
        reason: applyReason.trim(),
        medicalCertFileName: certName,
        medicalCertContentType: certType,
        medicalCertBase64: certBase64,
      });
      setRequests(next);
      setApplyModalOpen(false);
      setApplyReason('');
      setMedCertFiles([]);
      toast.success('Leave Request Submitted', 'Leave balance check and team clash scan completed.');
    } catch (err) {
      toast.danger('Submission Failed', err instanceof Error ? err.message : 'Unable to submit leave request.');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleReviewLeave = async (id: number, approve: boolean) => {
    try {
      const next = await reviewLeaveRequestApi(
        id,
        approve,
        approve ? 'Approved after balance & Medical Certificate verification' : 'Rejected'
      );
      setRequests(next);
      toast.success(approve ? 'Leave Approved' : 'Leave Rejected', 'Employee leave balance updated.');
      await loadAll();
    } catch (err) {
      toast.danger('Approval Blocked', err instanceof Error ? err.message : 'Leave review failed.');
    }
  };

  const handleSaveLeaveType = async () => {
    if (!typeDraft.leaveCode?.trim() || !typeDraft.leaveName?.trim()) {
      toast.warning('Required Fields', 'Leave Code and Name are required.');
      return;
    }
    try {
      const next = await saveLeaveTypeApi(typeDraft);
      setLeaveTypes(next);
      setTypeModalOpen(false);
      toast.success('Leave Policy Saved', 'Entitlement, accrual, carry-forward & Med Cert threshold updated.');
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : 'Unable to save leave type.');
    }
  };

  const pendingLeaves = requests.filter((r) => r.status === 'Pending').length;
  const approvedLeaves = requests.filter((r) => r.status === 'Approved').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card
        title="Leave Policies, Prorated Accruals, Medical Certificates & Team Clash Calendar (Milestone 2)"
        subtitle="Req 3.4.06–3.4.09 • Bahrain & Kuwait Statutory Policies, Mid-Month Proration, Carry-Forward Caps & Mandatory Med Cert Enforcement"
        extra={
          <Button variant="primary" icon={<Plus size={15} />} onClick={() => setApplyModalOpen(true)}>
            Apply for Leave
          </Button>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          <KpiStripCard label="Configured Leave Policies" value={leaveTypes.filter((t) => t.isActive).length} sub="Jurisdiction & grade scoped" icon={<FileCheck2 size={18} />} />
          <KpiStripCard label="Pending Leave Approvals" value={pendingLeaves} sub={`${clashRequests.length} team clash warning(s)`} accent="#d97706" icon={<AlertTriangle size={18} />} />
          <KpiStripCard label="Approved Leave Applications" value={approvedLeaves} sub={`Year ${balanceYear}`} accent="#059669" icon={<CheckCircle2 size={18} />} />
          <KpiStripCard label="Tracked Leave Balances" value={loading ? '...' : balances.length} sub="Prorated & carry-forward enabled" accent="#0284c7" icon={<Calendar size={18} />} />
        </div>
      </Card>

      <Tabs
        items={[
          {
            id: 'requests',
            label: `Leave Requests & Approvals (${pendingLeaves})`,
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {clashRequests.length > 0 && (
                  <Alert variant="warning" title={`Department Leave Clash Detected (${clashRequests.length} overlap)`}>
                    Multiple team members within the same department have overlapping Pending/Approved leave dates. Review the Team Availability Calendar tab before approving.
                  </Alert>
                )}
                <DataTable
                  title="Leave Requests & Statutory Medical Certificate Checks"
                  data={requests}
                  pageSize={8}
                  exportFileName="milestone2-leave-requests"
                  columns={[
                    { key: 'employeeCode', header: 'Employee', render: (r) => `${r.employeeCode} — ${r.employeeName}` },
                    { key: 'departmentName', header: 'Department' },
                    { key: 'leaveCode', header: 'Leave Type', render: (r) => `${r.leaveCode} (${r.leaveName})` },
                    {
                      key: 'fromDate',
                      header: 'Period',
                      render: (r) => `${formatDate(r.fromDate.slice(0, 10))} → ${formatDate(r.toDate.slice(0, 10))}`,
                      exportValue: (r) => `${formatDate(r.fromDate.slice(0, 10))} → ${formatDate(r.toDate.slice(0, 10))}`,
                    },
                    { key: 'totalWorkingDays', header: 'Working Days' },
                    {
                      key: 'hasMedicalCertificate',
                      header: 'Med Cert & Clash',
                      render: (r) => (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {r.hasMedicalCertificate ? (
                            <Badge variant="success">Cert Attached</Badge>
                          ) : (r.leaveCode === 'SICK' || r.leaveCode === 'SL') && r.totalWorkingDays >= 1 ? (
                            <Badge variant="danger">Missing Med Cert</Badge>
                          ) : (
                            <Badge variant="info">N/A</Badge>
                          )}
                          {r.hasClashWarning && <Badge variant="warning">Clash Warning</Badge>}
                        </div>
                      ),
                    },
                    { key: 'status', header: 'Status', render: (r) => <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge> },
                  ]}
                  actions={(row) =>
                    isAdminOrHr && row.status === 'Pending' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button size="sm" variant="primary" icon={<CheckCircle2 size={13} />} onClick={() => handleReviewLeave(row.id, true)}>
                          Approve
                        </Button>
                        <Button size="sm" variant="danger-ghost" icon={<XCircle size={13} />} onClick={() => handleReviewLeave(row.id, false)}>
                          Reject
                        </Button>
                      </div>
                    ) : null
                  }
                />
              </div>
            ),
          },
          {
            id: 'clash-calendar',
            label: 'Team Availability & Clash Calendar',
            content: (
              <Card
                title="Department Availability & Overlap Calendar (Req 3.4.08)"
                subtitle="Visualizes overlapping Pending & Approved leaves across departments to spot resource clashes before approval."
              >
                <ScheduleCalendar
                  title="Team Leave Schedule & Overlap Monitor"
                  stakeholders={stakeholders}
                  appointments={calendarAppointments}
                  defaultView="week"
                  onChange={() => toast.info('Read-Only Calendar', 'Submit or approve requests in the Leave Requests tab to update this schedule.')}
                  onNotify={(msg) => toast.info('Leave Calendar', msg)}
                />
              </Card>
            ),
          },
          {
            id: 'balances',
            label: 'Leave Balances & Monthly Accruals',
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Card
                  title="Prorated Monthly Accrual & Year-End Carry-Forward Engine (Req 3.4.07)"
                  subtitle="Prorates accrual automatically for mid-month joiners/leavers and enforces per-policy carry-forward caps & expiry."
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}>
                    <NumberInput label="Leave Year" value={balanceYear} onChange={(e) => setBalanceYear(Number(e.target.value))} />
                    <NumberInput label="Accrual Month (1-12)" min={1} max={12} value={accrualMonth} onChange={(e) => setAccrualMonth(Number(e.target.value))} />
                    {isAdminOrHr && (
                      <>
                        <Button
                          variant="primary"
                          icon={<RefreshCw size={14} />}
                          onClick={async () => {
                            try {
                              const next = await runMonthlyAccrualApi(balanceYear, accrualMonth);
                              setBalances(next);
                              toast.success('Monthly Accrual Complete', `Prorated accruals posted for ${balanceYear}-${String(accrualMonth).padStart(2, '0')}.`);
                            } catch (err) {
                              toast.danger('Accrual Failed', err instanceof Error ? err.message : 'Unable to post accruals.');
                            }
                          }}
                        >
                          Run Monthly Prorated Accrual
                        </Button>
                        <Button
                          variant="secondary"
                          icon={<ShieldCheck size={14} />}
                          onClick={async () => {
                            try {
                              const next = await runYearEndCarryForwardApi(balanceYear);
                              setBalances(next);
                              toast.success('Carry-Forward Complete', `Carry-forward and expired excess days calculated from ${balanceYear}.`);
                            } catch (err) {
                              toast.danger('Carry-Forward Failed', err instanceof Error ? err.message : 'Unable to run carry-forward.');
                            }
                          }}
                        >
                          Run Year-End Carry-Forward
                        </Button>
                      </>
                    )}
                  </div>
                </Card>

                <DataTable
                  title={`Employee Leave Balances (${balanceYear})`}
                  data={balances}
                  pageSize={10}
                  exportFileName={`leave-balances-${balanceYear}`}
                  columns={[
                    { key: 'employeeCode', header: 'Employee', render: (r) => `${r.employeeCode} — ${r.employeeName}` },
                    {
                      key: 'joiningDate',
                      header: 'Joining Date',
                      render: (r) => formatDate(r.joiningDate.slice(0, 10)),
                      exportValue: (r) => formatDate(r.joiningDate.slice(0, 10)),
                    },
                    { key: 'leaveCode', header: 'Leave Type', render: (r) => `${r.leaveCode} — ${r.leaveName}` },
                    { key: 'openingDays', header: 'Opening' },
                    { key: 'carryForwardDays', header: 'Carry Fwd' },
                    { key: 'accruedDays', header: 'Accrued' },
                    { key: 'takenDays', header: 'Taken' },
                    { key: 'expiredDays', header: 'Expired' },
                    { key: 'availableDays', header: 'Available', render: (r) => <Badge variant={r.availableDays > 2 ? 'success' : 'warning'}>{r.availableDays.toFixed(2)} d</Badge> },
                    { key: 'lastAccruedMonth', header: 'Last Accrued' },
                  ]}
                />
              </div>
            ),
          },
          {
            id: 'policies',
            label: 'Leave Types & Carry-Forward Rules',
            content: (
              <Card
                title="Leave Type Configuration (Req 3.4.06, 3.4.09)"
                subtitle="Configure Annual, Sick, Maternity, Paternity, Hajj, Unpaid entitlements per Jurisdiction/Grade, carry-forward cap, and Medical Certificate rule."
                extra={
                  isAdminOrHr ? (
                    <Button
                      variant="primary"
                      icon={<Plus size={14} />}
                      onClick={() => {
                        setTypeDraft({
                          applicableJurisdiction: 'All',
                          applicableGradeCode: 'All',
                          annualDaysEntitlement: 30,
                          monthlyAccrualDays: 2.5,
                          carryForwardMaxDays: 10,
                          carryForwardExpiryMonths: 3,
                          requiresMedicalCertificateAfterDays: 0,
                          payRule: 'FullPay',
                          isPaid: true,
                          allowHalfDay: true,
                          isActive: true,
                        });
                        setTypeModalOpen(true);
                      }}
                    >
                      Add Leave Type
                    </Button>
                  ) : undefined
                }
              >
                <DataTable
                  title="Leave Policies"
                  data={leaveTypes}
                  pageSize={8}
                  columns={[
                    { key: 'leaveCode', header: 'Code', sortable: true },
                    { key: 'leaveName', header: 'Leave Name', render: (r) => `${r.leaveName} (${r.leaveNameAr})` },
                    { key: 'applicableJurisdiction', header: 'Scope', render: (r) => `${r.applicableJurisdiction} / Grade: ${r.applicableGradeCode}` },
                    { key: 'annualDaysEntitlement', header: 'Annual / Monthly', render: (r) => `${r.annualDaysEntitlement}d / ${r.monthlyAccrualDays}d` },
                    { key: 'carryForwardMaxDays', header: 'Carry Fwd Cap / Exp', render: (r) => `${r.carryForwardMaxDays}d / ${r.carryForwardExpiryMonths}m` },
                    { key: 'payRule', header: 'Pay Rule', render: (r) => <Badge variant="info">{r.payRule}</Badge> },
                    {
                      key: 'requiresMedicalCertificateAfterDays',
                      header: 'Med Cert Rule',
                      render: (r) => (
                        <Badge variant={r.requiresMedicalCertificateAfterDays > 0 ? 'warning' : 'primary'}>
                          {r.requiresMedicalCertificateAfterDays > 0 ? `Mandatory >= ${r.requiresMedicalCertificateAfterDays}d` : 'Optional'}
                        </Badge>
                      ),
                    },
                  ]}
                  actions={(row) =>
                    isAdminOrHr ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Pencil size={13} />}
                        onClick={() => {
                          setTypeDraft({ ...row });
                          setTypeModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    ) : null
                  }
                />
              </Card>
            ),
          },
        ]}
      />

      {/* ---------- Modal: Apply for Leave ---------- */}
      <Modal
        open={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        title="Submit Leave Request (with Med Cert & Clash Check)"
        size="lg"
        minBodyHeight={430}
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyModalOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={submittingLeave} onClick={handleSubmitLeave}>Submit Leave</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <SelectControl
              label="Employee"
              value={applyEmpId}
              onChange={(v) => setApplyEmpId(String(v || ''))}
              options={employees.map((e) => ({ value: String(e.id), label: `${e.employeeCode} — ${e.fullName}` }))}
            />
            <SelectControl
              label="Leave Type"
              value={applyLeaveTypeId}
              onChange={(v) => setApplyLeaveTypeId(String(v || ''))}
              options={leaveTypes.map((lt) => ({ value: String(lt.id), label: `${lt.leaveCode} — ${lt.leaveName}` }))}
            />
            <DateCalendar label="From Date" value={applyFromDate} onChange={setApplyFromDate} />
            <DateCalendar label="To Date" value={applyToDate} onChange={setApplyToDate} />
          </div>

          {selectedLeaveType && selectedLeaveType.requiresMedicalCertificateAfterDays > 0 && (
            <Alert variant="warning" title="Mandatory Medical Certificate Rule (Req 3.4.09)">
              This policy requires a Medical Certificate when requesting {selectedLeaveType.requiresMedicalCertificateAfterDays} or more day(s). Approval will be blocked if missing.
            </Alert>
          )}

          <TextArea label="Reason" required rows={2} value={applyReason} onChange={(e) => setApplyReason(e.target.value)} placeholder="Provide details for manager approval..." />

          <FileUpload
            label="Medical Certificate / Supporting Attachment (PDF, PNG, JPG)"
            accept=".pdf,.png,.jpg,.jpeg"
            multiple={false}
            files={medCertFiles}
            onChange={setMedCertFiles}
          />
        </div>
      </Modal>

      {/* ---------- Modal: Leave Type Policy CRUD ---------- */}
      <Modal
        open={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title={typeDraft.id ? `Edit Leave Policy (${typeDraft.leaveCode})` : 'Configure Leave Type Policy'}
        size="lg"
        minBodyHeight={430}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTypeModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveLeaveType}>Save Policy</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <TextInput label="Leave Code" required value={typeDraft.leaveCode ?? ''} onChange={(e) => setTypeDraft((t) => ({ ...t, leaveCode: e.target.value }))} placeholder="e.g. AL" />
          <TextInput label="Leave Name (English)" required value={typeDraft.leaveName ?? ''} onChange={(e) => setTypeDraft((t) => ({ ...t, leaveName: e.target.value }))} />
          <TextInput label="Leave Name (Arabic)" value={typeDraft.leaveNameAr ?? ''} onChange={(e) => setTypeDraft((t) => ({ ...t, leaveNameAr: e.target.value }))} />
          <SelectControl
            label="Jurisdiction"
            searchable={false}
            clearable={false}
            value={typeDraft.applicableJurisdiction ?? 'All'}
            onChange={(v) => setTypeDraft((t) => ({ ...t, applicableJurisdiction: String(v || 'All') }))}
            options={[{ value: 'All', label: 'All (Bahrain & Kuwait)' }, { value: 'Bahrain', label: 'Bahrain' }, { value: 'Kuwait', label: 'Kuwait' }]}
          />
          <TextInput label="Grade Scope (All or Grade Code)" value={typeDraft.applicableGradeCode ?? 'All'} onChange={(e) => setTypeDraft((t) => ({ ...t, applicableGradeCode: e.target.value }))} />
          <SelectControl
            label="Statutory Pay Rule"
            searchable={false}
            clearable={false}
            value={typeDraft.payRule ?? 'FullPay'}
            onChange={(v) => setTypeDraft((t) => ({ ...t, payRule: String(v || 'FullPay') }))}
            options={[
              { value: 'FullPay', label: 'Full Pay (100%)' },
              { value: 'TieredBahrainSick', label: 'Bahrain Statutory Tiered Sick (15 Full / 20 Half / 20 Unpaid)' },
              { value: 'HalfPay', label: 'Half Pay (50%)' },
              { value: 'Unpaid', label: 'Unpaid' },
            ]}
          />
          <NumberInput label="Annual Days Entitlement" step="0.5" value={typeDraft.annualDaysEntitlement ?? 30} onChange={(e) => setTypeDraft((t) => ({ ...t, annualDaysEntitlement: Number(e.target.value) }))} />
          <NumberInput label="Monthly Accrual Days" step="0.05" value={typeDraft.monthlyAccrualDays ?? 2.5} onChange={(e) => setTypeDraft((t) => ({ ...t, monthlyAccrualDays: Number(e.target.value) }))} />
          <NumberInput label="Carry-Forward Max Days" step="0.5" value={typeDraft.carryForwardMaxDays ?? 10} onChange={(e) => setTypeDraft((t) => ({ ...t, carryForwardMaxDays: Number(e.target.value) }))} />
          <NumberInput label="Carry-Forward Expiry (Months)" value={typeDraft.carryForwardExpiryMonths ?? 3} onChange={(e) => setTypeDraft((t) => ({ ...t, carryForwardExpiryMonths: Number(e.target.value) }))} />
          <NumberInput label="Require Med Cert After (Days, 0 = Off)" value={typeDraft.requiresMedicalCertificateAfterDays ?? 0} onChange={(e) => setTypeDraft((t) => ({ ...t, requiresMedicalCertificateAfterDays: Number(e.target.value) }))} />
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: 18 }}>
            <SwitchToggle label="Allow Leave Encashment" checked={Boolean(typeDraft.allowEncashment)} onChange={(c) => setTypeDraft((t) => ({ ...t, allowEncashment: c }))} />
          </div>
        </div>
      </Modal>
    </div>
  );
};
