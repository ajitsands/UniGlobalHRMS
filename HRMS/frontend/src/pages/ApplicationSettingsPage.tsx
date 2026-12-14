import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppDateFormat,
  AppTimeFormat,
  Badge,
  Button,
  Card,
  Checkbox,
  CurrencyAmount,
  DATE_FORMAT_OPTIONS,
  DataColumn,
  DataTable,
  DateCalendar,
  GULF_COUNTRY_PRESETS,
  GULF_CURRENCIES,
  GULF_TIMEZONES,
  GulfCurrencyCode,
  GulfTimeZoneId,
  Modal,
  NumberInput,
  RadioGroup,
  RangeSlider,
  SelectControl,
  SwitchToggle,
  Tabs,
  TextInput,
  useTheme,
  useToast,
} from '@controls';
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Database,
  Globe2,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  assignBranchesToEmployeeApi,
  assignEmployeesToBranchApi,
  BranchOverviewItem,
  CompanyOptionItem,
  deleteBranchApi,
  deleteEmployeeApi,
  fetchAllDefaultValues,
  fetchBranchesOverview,
  fetchCompaniesList,
  fetchStaffBranchAssignments,
  saveAllDefaultValues,
  saveBranchApi,
  saveEmployeeApi,
  StaffBranchAssignmentItem,
  SystemDefaultValueItem,
  toggleBranchStatusApi,
  toggleEmployeeStatusApi,
} from '../services/authConfigApi';
import { EmployeeMasterItem, fetchEmployeesMasterApi } from '../services/milestone1Api';

function normalizeLocalMobileForOtp(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^\+\d{1,4}\s*/, '')
    .trim();
}

interface SamplePayrollPreviewRow {
  id: number;
  component: string;
  effectiveDate: string;
  baseBhd: number;
}

const SAMPLE_PAYROLL_ROWS: SamplePayrollPreviewRow[] = [
  { id: 1, component: 'Basic Monthly Salary', effectiveDate: '2026-11-01', baseBhd: 1250.5 },
  { id: 2, component: 'Housing & Transport Allowance', effectiveDate: '2026-11-01', baseBhd: 325.0 },
  { id: 3, component: 'Overtime Settlement (14h)', effectiveDate: '2026-11-25', baseBhd: 94.75 },
  { id: 4, component: 'Monthly EOSB Indemnity Provision', effectiveDate: '2026-11-28', baseBhd: 104.208 },
];

export interface ApplicationSettingsPageProps {
  onRequestLockScreen?: () => void;
  onNavigateModule?: (menuId: string) => void;
}

export const ApplicationSettingsPage: React.FC<ApplicationSettingsPageProps> = ({
  onRequestLockScreen,
  onNavigateModule,
}) => {
  const {
    language,
    dateFormat,
    setDateFormat,
    timeFormat,
    setTimeFormat,
    currencyCode,
    setCurrencyCode,
    showCurrencyCode,
    setShowCurrencyCode,
    showCurrencyOnTotals,
    setShowCurrencyOnTotals,
    currencyMeta,
    timeZone,
    setTimeZone,
    applyGulfCountryPreset,
    formatDate,
    formatTime,
    formatDateTime,
    todayIso,
    recentMenusLimit,
    setRecentMenusLimit,
    enableIdleTimeout,
    setEnableIdleTimeout,
    idleTimeoutMinutes,
    setIdleTimeoutMinutes,
    lockCorporateTheme,
    setLockCorporateTheme,
    userRole,
    isSavingToDb,
    dbConnected,
    lastSavedBy,
    lastSavedAtUtc,
    saveGlobalSettingsToDb,
    companyLogoBase64,
    setCompanyLogoBase64,
    companyLogoFileName,
    setCompanyLogoFileName,
    companyLogoScope,
    setCompanyLogoScope,
    servicePortalAccessMode,
    setServicePortalAccessMode,
    refreshPublicConfig,
  } = useTheme();
  const toast = useToast();
  const isAr = language === 'ar';

  const [now, setNow] = useState<Date>(() => new Date());
  const [sandboxDate, setSandboxDate] = useState<string>(() => todayIso());
  const [sandboxAmount, setSandboxAmount] = useState<string>('1250.500');
  const [defaultRows, setDefaultRows] = useState<SystemDefaultValueItem[]>([]);
  const [savingDefaults, setSavingDefaults] = useState<boolean>(false);
  const [branchRows, setBranchRows] = useState<BranchOverviewItem[]>([]);
  const [companies, setCompanies] = useState<CompanyOptionItem[]>([]);
  const [staffAssignments, setStaffAssignments] = useState<StaffBranchAssignmentItem[]>([]);
  const [employeeMasterRows, setEmployeeMasterRows] = useState<EmployeeMasterItem[]>([]);

  // Add / Edit Branch Modal state
  const [branchModalOpen, setBranchModalOpen] = useState<boolean>(false);
  const [savingBranch, setSavingBranch] = useState<boolean>(false);
  const [editingBranchId, setEditingBranchId] = useState<number | null>(null);
  const [formCompanyId, setFormCompanyId] = useState<string>('');
  const [formBranchCode, setFormBranchCode] = useState<string>('');
  const [formBranchName, setFormBranchName] = useState<string>('');
  const [formBranchNameAr, setFormBranchNameAr] = useState<string>('');
  const [formCity, setFormCity] = useState<string>('Manama');
  const [formIsHeadOffice, setFormIsHeadOffice] = useState<boolean>(false);
  const [formIsActive, setFormIsActive] = useState<boolean>(true);

  // Assign Employees to Branch Modal state
  const [assignBranchModalOpen, setAssignBranchModalOpen] = useState<boolean>(false);
  const [savingBranchStaff, setSavingBranchStaff] = useState<boolean>(false);
  const [targetBranchId, setTargetBranchId] = useState<string>('');
  const [selectedUserIdsForBranch, setSelectedUserIdsForBranch] = useState<number[]>([]);
  const [staffFilterQuery, setStaffFilterQuery] = useState<string>('');

  // Assign Branches to Employee Modal state
  const [assignEmployeeModalOpen, setAssignEmployeeModalOpen] = useState<boolean>(false);
  const [savingEmployeeBranches, setSavingEmployeeBranches] = useState<boolean>(false);
  const [targetEmployee, setTargetEmployee] = useState<StaffBranchAssignmentItem | null>(null);
  const [selectedBranchIdsForEmp, setSelectedBranchIdsForEmp] = useState<number[]>([]);
  const [defaultBranchIdForEmp, setDefaultBranchIdForEmp] = useState<number | null>(null);

  // Add / Edit Employee Modal state
  const [empModalOpen, setEmpModalOpen] = useState<boolean>(false);
  const [savingEmp, setSavingEmp] = useState<boolean>(false);
  const [editingEmpId, setEditingEmpId] = useState<number | null>(null);
  const [empStaffId, setEmpStaffId] = useState<string>('');
  const [empNameEn, setEmpNameEn] = useState<string>('');
  const [empNameAr, setEmpNameAr] = useState<string>('');
  const [empEmail, setEmpEmail] = useState<string>('');
  const [empMobile, setEmpMobile] = useState<string>('');
  const [empRole, setEmpRole] = useState<string>('Employee');
  const [empRoleTitle, setEmpRoleTitle] = useState<string>('Employee');
  const [empPassword, setEmpPassword] = useState<string>('');
  const [empCanCustomizeTheme, setEmpCanCustomizeTheme] = useState<boolean>(false);
  const [empHasPortalAccess, setEmpHasPortalAccess] = useState<boolean>(true);
  const [empIsActive, setEmpIsActive] = useState<boolean>(true);
  const [empBranchIds, setEmpBranchIds] = useState<number[]>([]);
  const [empDefaultBranchId, setEmpDefaultBranchId] = useState<number | null>(null);
  const [empLookupAccordionOpen, setEmpLookupAccordionOpen] = useState<boolean>(false);
  const [empLookupQuery, setEmpLookupQuery] = useState<string>('');

  // Delete Confirmation Modal state (for both Branch & Employee)
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<BranchOverviewItem | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<boolean>(false);
  const [deleteEmpTarget, setDeleteEmpTarget] = useState<StaffBranchAssignmentItem | null>(null);
  const [deletingEmp, setDeletingEmp] = useState<boolean>(false);

  const reloadBranchesAndStaff = async () => {
    const [bRes, cRes, sRes, emRes] = await Promise.allSettled([
      fetchBranchesOverview(),
      fetchCompaniesList(),
      fetchStaffBranchAssignments(),
      fetchEmployeesMasterApi('SuperAdmin'),
    ]);
    if (bRes.status === 'fulfilled') setBranchRows(bRes.value);
    if (cRes.status === 'fulfilled') setCompanies(cRes.value);
    if (sRes.status === 'fulfilled') setStaffAssignments(sRes.value);
    if (emRes.status === 'fulfilled') setEmployeeMasterRows(emRes.value);
  };

  useEffect(() => {
    fetchAllDefaultValues()
      .then((rows) =>
        setDefaultRows(
          rows.filter((r) => r.key.trim().toUpperCase() !== 'OTP_TESTING_DISPLAY_ENABLED')
        )
      )
      .catch(() => {});
    reloadBranchesAndStaff();
  }, []);

  const openAddBranchModal = () => {
    setEditingBranchId(null);
    const defaultComp = companies[0]?.companyId ? String(companies[0].companyId) : '1';
    setFormCompanyId(defaultComp);
    setFormBranchCode('');
    setFormBranchName('');
    setFormBranchNameAr('');
    setFormCity('Manama');
    setFormIsHeadOffice(false);
    setFormIsActive(true);
    setBranchModalOpen(true);
  };

  const openEditBranchModal = (b: BranchOverviewItem) => {
    setEditingBranchId(b.branchId);
    setFormCompanyId(String(b.companyId));
    setFormBranchCode(b.branchCode);
    setFormBranchName(b.branchName);
    setFormBranchNameAr(b.branchNameAr || '');
    setFormCity(b.city || 'Manama');
    setFormIsHeadOffice(b.isHeadOffice);
    setFormIsActive(b.isActive);
    setBranchModalOpen(true);
  };

  const handleSaveBranch = async () => {
    if (!formBranchCode.trim() || !formBranchName.trim()) {
      toast.warning(
        isAr ? 'بيانات الفرع مطلوبة' : 'Branch Details Required',
        isAr ? 'يرجى إدخال رمز الفرع واسم الفرع.' : 'Please enter both Branch Code and Branch Name.'
      );
      return;
    }
    setSavingBranch(true);
    try {
      const updated = await saveBranchApi(
        {
          branchId: editingBranchId,
          companyId: Number(formCompanyId) || 1,
          branchCode: formBranchCode.trim().toUpperCase(),
          branchName: formBranchName.trim(),
          branchNameAr: formBranchNameAr.trim() || formBranchName.trim(),
          city: formCity.trim() || 'Manama',
          isHeadOffice: formIsHeadOffice,
          isActive: formIsActive,
        },
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setBranchRows(updated);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      setBranchModalOpen(false);
      toast.success(
        editingBranchId
          ? isAr
            ? 'تم تحديث بيانات الفرع'
            : 'Branch Updated'
          : isAr
          ? 'تمت إضافة الفرع بنجاح'
          : 'New Branch Added',
        `${formBranchCode.trim().toUpperCase()} — ${formBranchName.trim()}`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حفظ الفرع' : 'Unable to Save Branch',
        err instanceof Error ? err.message : 'Please check branch details and try again.'
      );
    } finally {
      setSavingBranch(false);
    }
  };

  const openAssignEmployeesForBranch = (branch?: BranchOverviewItem) => {
    const chosen = branch ?? branchRows[0];
    if (!chosen) {
      toast.warning('No Branches Available', 'Please add a branch first.');
      return;
    }
    setTargetBranchId(String(chosen.branchId));
    const assignedIds =
      chosen.allocatedUserIds && chosen.allocatedUserIds.length > 0
        ? chosen.allocatedUserIds
        : staffAssignments
            .filter((s) => s.allocatedBranchIds.includes(chosen.branchId))
            .map((s) => s.userDbId);
    setSelectedUserIdsForBranch(assignedIds);
    setStaffFilterQuery('');
    setAssignBranchModalOpen(true);
  };

  const handleTargetBranchChange = (branchIdStr: string) => {
    setTargetBranchId(branchIdStr);
    const bid = Number(branchIdStr);
    const branchObj = branchRows.find((b) => b.branchId === bid);
    const assignedIds =
      branchObj?.allocatedUserIds && branchObj.allocatedUserIds.length > 0
        ? branchObj.allocatedUserIds
        : staffAssignments
            .filter((s) => s.allocatedBranchIds.includes(bid))
            .map((s) => s.userDbId);
    setSelectedUserIdsForBranch(assignedIds);
  };

  const handleSaveEmployeesForBranch = async () => {
    const bid = Number(targetBranchId);
    if (!bid) return;
    setSavingBranchStaff(true);
    try {
      const updated = await assignEmployeesToBranchApi(
        bid,
        selectedUserIdsForBranch,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setBranchRows(updated);
      await reloadBranchesAndStaff();
      setAssignBranchModalOpen(false);
      const bName = branchRows.find((x) => x.branchId === bid)?.branchName ?? 'Branch';
      toast.success(
        isAr ? 'تم تحديث تعيين المستخدمين للفرع' : 'Branch Users Updated',
        `${selectedUserIdsForBranch.length} user(s) assigned to ${bName}.`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حفظ التعيينات' : 'Unable to Assign Users',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSavingBranchStaff(false);
    }
  };

  const openAssignBranchesForEmployee = (emp: StaffBranchAssignmentItem) => {
    setTargetEmployee(emp);
    setSelectedBranchIdsForEmp([...emp.allocatedBranchIds]);
    setDefaultBranchIdForEmp(emp.defaultBranchId ?? null);
    setAssignEmployeeModalOpen(true);
  };

  const handleSaveBranchesForEmployee = async () => {
    if (!targetEmployee) return;
    setSavingEmployeeBranches(true);
    try {
      const chosenDefault =
        defaultBranchIdForEmp && selectedBranchIdsForEmp.includes(defaultBranchIdForEmp)
          ? defaultBranchIdForEmp
          : null;
      const updatedStaff = await assignBranchesToEmployeeApi(
        targetEmployee.userDbId,
        selectedBranchIdsForEmp,
        chosenDefault,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setStaffAssignments(updatedStaff);
      await reloadBranchesAndStaff();
      setAssignEmployeeModalOpen(false);
      toast.success(
        isAr ? 'تم تحديث فروع المستخدم' : 'User Branch Access Updated',
        `${targetEmployee.displayName} (${targetEmployee.staffId}) — ${selectedBranchIdsForEmp.length} branch(es) assigned.`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حفظ فروع المستخدم' : 'Unable to Update User Branches',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSavingEmployeeBranches(false);
    }
  };

  const handleToggleBranchStatus = async (branch: BranchOverviewItem) => {
    const nextActive = !branch.isActive;
    try {
      const updated = await toggleBranchStatusApi(
        branch.branchId,
        nextActive,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setBranchRows(updated);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      toast.info(
        nextActive
          ? isAr
            ? 'تم تفعيل الفرع'
            : 'Branch Enabled'
          : isAr
          ? 'تم تعطيل الفرع'
          : 'Branch Disabled',
        `${branch.branchName} (${branch.branchCode})`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر تغيير حالة الفرع' : 'Unable to Change Branch Status',
        err instanceof Error ? err.message : 'Please try again.'
      );
    }
  };

  const handleConfirmDeleteBranch = async () => {
    if (!deleteBranchTarget) return;
    setDeletingBranch(true);
    try {
      const updated = await deleteBranchApi(
        deleteBranchTarget.branchId,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      const removedLabel = `${deleteBranchTarget.branchName} (${deleteBranchTarget.branchCode})`;
      setBranchRows(updated);
      setDeleteBranchTarget(null);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      toast.success(isAr ? 'تم حذف الفرع' : 'Branch Deleted', removedLabel);
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حذف الفرع' : 'Unable to Delete Branch',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setDeletingBranch(false);
    }
  };

  const openAddEmployeeModal = () => {
    setEditingEmpId(null);
    setEmpStaffId('');
    setEmpNameEn('');
    setEmpNameAr('');
    setEmpEmail('');
    setEmpMobile('');
    setEmpRole('Employee');
    setEmpRoleTitle('Employee');
    setEmpPassword('');
    setEmpCanCustomizeTheme(false);
    setEmpHasPortalAccess(servicePortalAccessMode !== 'IndividualPermission');
    setEmpIsActive(true);
    setEmpBranchIds([]);
    setEmpDefaultBranchId(null);
    setEmpLookupAccordionOpen(false);
    setEmpLookupQuery('');
    setEmpModalOpen(true);
    // Refresh Employee Master & Application Users in background so newly added Employee Master rows are immediately recognized
    fetchEmployeesMasterApi('SuperAdmin')
      .then((list) => setEmployeeMasterRows(list))
      .catch(() => {});
  };

  const applyStaffIdLookup = (rawInput: string) => {
    const upper = rawInput.toUpperCase();
    setEmpStaffId(upper);
    if (editingEmpId) return;

    const clean = upper.trim();
    if (!clean) {
      setEmpNameEn('');
      setEmpNameAr('');
      setEmpEmail('');
      setEmpMobile('');
      return;
    }

    const alreadyUser = staffAssignments.some(
      (u) => u.staffId.trim().toUpperCase() === clean
    );
    if (alreadyUser) {
      setEmpNameEn('');
      setEmpNameAr('');
      setEmpEmail('');
      setEmpMobile('');
      return;
    }

    const matchedEmp = employeeMasterRows.find(
      (e) => e.employeeCode.trim().toUpperCase() === clean
    );
    if (matchedEmp) {
      const resolvedNameEn = (
        matchedEmp.fullName || `${matchedEmp.firstName} ${matchedEmp.lastName}`
      ).trim();
      setEmpNameEn(resolvedNameEn);
      setEmpNameAr((matchedEmp.fullNameAr || resolvedNameEn).trim());
      setEmpEmail((matchedEmp.email || '').trim());
      setEmpMobile(normalizeLocalMobileForOtp(matchedEmp.mobileNumber));
      if (matchedEmp.jobTitle?.trim()) {
        setEmpRoleTitle(matchedEmp.jobTitle.trim());
      }
      setEmpHasPortalAccess(
        typeof matchedEmp.hasServicePortalAccess === 'boolean'
          ? matchedEmp.hasServicePortalAccess
          : servicePortalAccessMode !== 'IndividualPermission'
      );
    } else {
      setEmpNameEn('');
      setEmpNameAr('');
      setEmpEmail('');
      setEmpMobile('');
    }
  };

  const openEditEmployeeModal = (emp: StaffBranchAssignmentItem) => {
    setEditingEmpId(emp.userDbId);
    setEmpStaffId(emp.staffId);
    setEmpNameEn(emp.displayName);
    setEmpNameAr(emp.displayNameAr || '');
    setEmpEmail(emp.email);
    setEmpMobile(emp.mobileNumber || '');
    setEmpRole(emp.role || 'Employee');
    setEmpRoleTitle(emp.roleTitle || emp.role || 'Employee');
    setEmpPassword('');
    setEmpCanCustomizeTheme(Boolean(emp.canCustomizeTheme));
    setEmpHasPortalAccess(emp.hasServicePortalAccess ?? true);
    setEmpIsActive(emp.isActive);
    setEmpBranchIds([...(emp.allocatedBranchIds || [])]);
    setEmpDefaultBranchId(emp.defaultBranchId ?? null);
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async () => {
    const cleanCode = empStaffId.trim().toUpperCase();
    if (!editingEmpId) {
      if (!cleanCode) {
        toast.warning(
          isAr ? 'رمز الموظف مطلوب' : 'Employee Code Required',
          isAr
            ? 'يرجى إدخال رمز الموظف المسجل في سجل الموظفين.'
            : 'Please enter an Employee Code from Employee Master.'
        );
        return;
      }
      const existingAppUser = staffAssignments.find(
        (u) => u.staffId.trim().toUpperCase() === cleanCode
      );
      if (existingAppUser) {
        toast.warning(
          isAr ? 'مسجل مسبقاً كمستخدم' : 'Already Added as Application User',
          isAr
            ? `رمز الموظف ${cleanCode} مضاف مسبقاً كمستخدم للنظام.`
            : `Employee Code ${cleanCode} (${existingAppUser.displayName}) is already added as an Application User.`
        );
        return;
      }
      const matchedMaster = employeeMasterRows.find(
        (e) => e.employeeCode.trim().toUpperCase() === cleanCode
      );
      if (!matchedMaster) {
        toast.warning(
          isAr ? 'غير موجود في سجل الموظفين' : 'Not Found in Employee Master',
          isAr
            ? `يرجى إضافة الموظف (${cleanCode}) في سجل الموظفين أولاً ثم إضافته هنا كمستخدم.`
            : `Employee Code ${cleanCode} is not added in Employee Master yet. Please add the employee in Employee Master first using the same Employee Code.`
        );
        return;
      }
    }

    if (!empStaffId.trim() || !empNameEn.trim() || !empEmail.trim()) {
      toast.warning(
        isAr ? 'بيانات المستخدم مطلوبة' : 'User Details Required',
        isAr
          ? 'يرجى إدخال معرف المستخدم والاسم والبريد الإلكتروني.'
          : 'Please enter User / Staff ID, User Name, and Corporate Email.'
      );
      return;
    }
    setSavingEmp(true);
    try {
      const chosenDef =
        empDefaultBranchId && empBranchIds.includes(empDefaultBranchId)
          ? empDefaultBranchId
          : null;

      const updatedStaff = await saveEmployeeApi(
        {
          userDbId: editingEmpId,
          staffId: empStaffId.trim().toUpperCase(),
          displayName: empNameEn.trim(),
          displayNameAr: empNameAr.trim() || empNameEn.trim(),
          email: empEmail.trim().toLowerCase(),
          mobileNumber: empMobile.trim() || null,
          role: empRole,
          roleTitle: empRoleTitle.trim() || empRole,
          password: empPassword.trim() || null,
          canCustomizeTheme: empCanCustomizeTheme,
          hasServicePortalAccess: empHasPortalAccess,
          isActive: empIsActive,
          branchIds: empBranchIds,
          defaultBranchId: chosenDef,
        },
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setStaffAssignments(updatedStaff);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      setEmpModalOpen(false);
      toast.success(
        editingEmpId
          ? isAr
            ? 'تم تحديث بيانات المستخدم'
            : 'User Updated'
          : isAr
          ? 'تمت إضافة المستخدم بنجاح'
          : 'New Application User Added',
        `${empNameEn.trim()} (${empStaffId.trim().toUpperCase()})`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حفظ بيانات المستخدم' : 'Unable to Save User',
        err instanceof Error ? err.message : 'Please check user details and try again.'
      );
    } finally {
      setSavingEmp(false);
    }
  };

  const handleToggleEmployeeStatus = async (emp: StaffBranchAssignmentItem) => {
    const nextActive = !emp.isActive;
    try {
      const updatedStaff = await toggleEmployeeStatusApi(
        emp.userDbId,
        nextActive,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      setStaffAssignments(updatedStaff);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      toast.info(
        nextActive
          ? isAr
            ? 'تم تفعيل حساب المستخدم'
            : 'User Account Enabled'
          : isAr
          ? 'تم تعطيل حساب المستخدم'
          : 'User Account Disabled',
        `${emp.displayName} (${emp.staffId})`
      );
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر تغيير حالة المستخدم' : 'Unable to Change User Status',
        err instanceof Error ? err.message : 'Please try again.'
      );
    }
  };

  const handleConfirmDeleteEmployee = async () => {
    if (!deleteEmpTarget) return;
    setDeletingEmp(true);
    try {
      const updatedStaff = await deleteEmployeeApi(
        deleteEmpTarget.userDbId,
        userRole === 'SuperAdmin' ? 'SuperAdmin' : userRole
      );
      const removedLabel = `${deleteEmpTarget.displayName} (${deleteEmpTarget.staffId})`;
      setStaffAssignments(updatedStaff);
      setDeleteEmpTarget(null);
      await reloadBranchesAndStaff();
      await refreshPublicConfig();
      toast.success(isAr ? 'تم حذف المستخدم' : 'User Deleted', removedLabel);
    } catch (err) {
      toast.danger(
        isAr ? 'تعذر حذف المستخدم' : 'Unable to Delete User',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setDeletingEmp(false);
    }
  };

  const handleSaveDefaultValuesTable = async () => {
    setSavingDefaults(true);
    try {
      const saved = await saveAllDefaultValues(defaultRows, 'SuperAdmin', userRole);
      setDefaultRows(saved);
      await refreshPublicConfig();
      toast.success(
        isAr ? 'تم حفظ جدول القيم الافتراضية' : 'Default Values Table Saved to SQL Server',
        isAr
          ? 'تم تحديث جميع الشاشات فوراً بدون أي تعديل برمجي.'
          : 'Updated dbo.SystemDefaultValues — all screens now reflect the updated values immediately.'
      );
    } catch (err) {
      toast.danger(
        'Unable to Save Default Values',
        err instanceof Error ? err.message : 'Ensure you are signed in as SuperAdmin.'
      );
    } finally {
      setSavingDefaults(false);
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeTzMeta =
    GULF_TIMEZONES.find((t) => t.id === timeZone) ?? GULF_TIMEZONES[0];

  const handleSaveGlobalToDb = async () => {
    const ok = await saveGlobalSettingsToDb();
    if (ok) {
      toast.success(
        isAr ? 'تم حفظ إعدادات النظام بنجاح' : 'Global Application Settings Saved',
        `${dateFormat} • ${timeFormat} • ${currencyCode} (${currencyMeta.decimals} dec) • ${timeZone}`
      );
    } else {
      toast.warning(
        isAr ? 'تم التطبيق محلياً' : 'Applied Locally',
        'Saved in browser storage. Start .NET 8 API (:5050) or sign in as SuperAdmin to persist to SQL Server.'
      );
    }
  };

  const handleResetBahrainDefaults = () => {
    applyGulfCountryPreset('bahrain');
    toast.info(
      isAr ? 'تمت استعادة إعدادات مملكة البحرين الافتراضية' : 'Restored Kingdom of Bahrain Defaults',
      'DD-MM-YYYY • 12-Hour (AM/PM) • BHD (3 decimals) • Asia/Bahrain (UTC+03:00)'
    );
  };

  const previewColumns: DataColumn<SamplePayrollPreviewRow>[] = [
    { key: 'component', header: isAr ? 'البند' : 'Pay Component', sortable: true },
    {
      key: 'effectiveDate',
      header: isAr ? `تاريخ السريان (${dateFormat})` : `Effective Date (${dateFormat})`,
      sortable: true,
      render: (r) => <span>{formatDate(r.effectiveDate)}</span>,
    },
    {
      key: 'baseBhd',
      header: showCurrencyCode
        ? isAr
          ? `القيمة (${currencyCode})`
          : `Converted Amount (${currencyCode})`
        : isAr
        ? 'القيمة'
        : 'Converted Amount',
      sortable: true,
      align: 'end',
      render: (r) => <CurrencyAmount amount={r.baseBhd} convertFromBhd bold />,
    },
  ];

  const earningsSubtotalBhd = SAMPLE_PAYROLL_ROWS.slice(0, 3).reduce((s, r) => s + r.baseBhd, 0);
  const grandTotalBhd = SAMPLE_PAYROLL_ROWS.reduce((s, r) => s + r.baseBhd, 0);

  const normalizedTypedCode = empStaffId.trim().toUpperCase();
  const duplicateAppUserMatch =
    !editingEmpId && normalizedTypedCode
      ? staffAssignments.find((u) => u.staffId.trim().toUpperCase() === normalizedTypedCode)
      : undefined;
  const matchedEmployeeMaster =
    !editingEmpId && normalizedTypedCode && !duplicateAppUserMatch
      ? employeeMasterRows.find((e) => e.employeeCode.trim().toUpperCase() === normalizedTypedCode)
      : undefined;
  const eligibleMasterEmployees = employeeMasterRows.filter(
    (e) =>
      !staffAssignments.some(
        (u) => u.staffId.trim().toUpperCase() === e.employeeCode.trim().toUpperCase()
      )
  );
  // Live search matches when typing in User / Staff ID (before exact code match is completed)
  const typedStaffIdSuggestions =
    !editingEmpId &&
    normalizedTypedCode.length >= 1 &&
    !duplicateAppUserMatch &&
    !matchedEmployeeMaster
      ? eligibleMasterEmployees
          .filter((em) => {
            const q = normalizedTypedCode.toLowerCase();
            const fullName = (em.fullName || `${em.firstName} ${em.lastName}`).toLowerCase();
            return (
              em.employeeCode.toLowerCase().includes(q) ||
              fullName.includes(q) ||
              (em.email || '').toLowerCase().includes(q)
            );
          })
          .slice(0, 8)
      : [];

  // Search results inside the collapsed Accordion (populated ONLY when user types in Accordion search)
  const trimmedAccordionQuery = empLookupQuery.trim().toLowerCase();
  const accordionSearchResults =
    trimmedAccordionQuery.length >= 1
      ? eligibleMasterEmployees
          .filter((em) => {
            const fullName = (em.fullName || `${em.firstName} ${em.lastName}`).toLowerCase();
            return (
              em.employeeCode.toLowerCase().includes(trimmedAccordionQuery) ||
              fullName.includes(trimmedAccordionQuery) ||
              (em.fullNameAr || '').toLowerCase().includes(trimmedAccordionQuery) ||
              (em.email || '').toLowerCase().includes(trimmedAccordionQuery)
            );
          })
          .slice(0, 10)
      : [];

  const blockCreateNewUser =
    !editingEmpId &&
    (!normalizedTypedCode || Boolean(duplicateAppUserMatch) || !matchedEmployeeMaster);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* ====================================================================
          TOP EXECUTIVE STATUS & LIVE REGIONAL CLOCK BANNER
          ==================================================================== */}
      <Card
        title={isAr ? 'إعدادات النظام العامة (Application Settings)' : 'Global Application Settings'}
        subtitle={
          isAr
            ? 'مركز التحكم الموحد لتنسيقات التاريخ والوقت والعملة والمنطقة الزمنية لدول الخليج (الافتراضي: مملكة البحرين)'
            : 'Centralized Gulf regional formatting, currency precision, time zone & governance hub — Default: Kingdom of Bahrain'
        }
        extra={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<RotateCcw size={14} />}
              onClick={handleResetBahrainDefaults}
            >
              {isAr ? 'استعادة افتراضي البحرين' : 'Reset Bahrain Default'}
            </Button>

            {userRole === 'SuperAdmin' && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSavingToDb}
                icon={<Save size={14} />}
                onClick={handleSaveGlobalToDb}
              >
                {isSavingToDb
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving to SQL Server...'
                  : isAr
                  ? 'حفظ الإعدادات لجميع المستخدمين'
                  : 'Save Global Settings to DB'}
              </Button>
            )}
          </div>
        }
      >
        {/* Live Active Settings Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--ug-primary-soft)',
                color: 'var(--ug-primary)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Calendar size={19} />
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)', fontWeight: 700 }}>
                {isAr ? 'تنسيق التاريخ النشط' : 'ACTIVE DATE FORMAT'}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {formatDate(now)}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-primary)', fontWeight: 600 }}>
                {dateFormat}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--ug-primary-soft)',
                color: 'var(--ug-primary)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Clock size={19} />
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)', fontWeight: 700 }}>
                {isAr ? 'الوقت المباشر والمنطقة الزمنية' : 'LIVE CLOCK & TIME ZONE'}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {formatTime(now, true)}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-primary)', fontWeight: 600 }}>
                {timeZone} ({activeTzMeta.utcOffset} • {timeFormat})
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--ug-primary-soft)',
                color: 'var(--ug-primary)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Coins size={19} />
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)', fontWeight: 700 }}>
                {isAr ? 'العملة المعتمدة والدقة العشرية' : 'ACTIVE GULF CURRENCY'}
              </div>
              <div style={{ fontSize: '1.08rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                <CurrencyAmount amount={1250.5} bold />
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ug-primary)', fontWeight: 600 }}>
                {currencyMeta.code} • {currencyMeta.decimals} Decimals ({showCurrencyCode ? 'Code Shown' : showCurrencyOnTotals ? 'Totals Only' : 'Code Hidden'})
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* ====================================================================
          1-CLICK GULF (GCC) COUNTRY JURISDICTION PRESETS (DEFAULT: BAHRAIN)
          ==================================================================== */}
      <Card
        title={isAr ? 'الإعدادات السريعة لدول مجلس التعاون الخليجي' : '1-Click Gulf (GCC) Country Presets'}
        subtitle={
          isAr
            ? 'اختر الدولة لتطبيق المنطقة الزمنية والعملة وتنسيق التاريخ والوقت تلقائياً (مملكة البحرين هي الافتراضي)'
            : 'Click any GCC country to apply its standard Currency, Decimal Precision, Time Zone, Date & Time format instantly'
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: 10,
          }}
        >
          {GULF_COUNTRY_PRESETS.map((preset) => {
            const isActive =
              currencyCode === preset.currency && timeZone === preset.timeZone;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyGulfCountryPreset(preset.id);
                  toast.success(
                    isAr ? `تم تطبيق إعدادات ${preset.countryAr}` : `Applied ${preset.country}`,
                    `${preset.currency} • ${preset.timeZone} • ${preset.dateFormat} • ${preset.timeFormat}`
                  );
                }}
                style={{
                  textAlign: 'start',
                  padding: '12px 14px',
                  borderRadius: 12,
                  border: isActive
                    ? '2px solid var(--ug-primary)'
                    : '1px solid var(--ug-border-strong)',
                  background: isActive ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  transition: 'all 0.16s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.93rem', color: 'var(--ug-text)' }}>
                    {isAr ? preset.countryAr : preset.country}
                  </strong>
                  <Badge variant={isActive ? 'primary' : 'info'}>{preset.badge}</Badge>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                  <strong>{preset.currency}</strong> • {preset.dateFormat} • {preset.timeFormat}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                  Statutory: {preset.statutoryBody}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* ====================================================================
          EXTENSIBLE MODULAR GLOBAL SETTINGS TABS
          ==================================================================== */}
      <Card
        title={isAr ? 'تكوين إعدادات النظام التفصيلية' : 'Detailed Global Configuration Modules'}
        subtitle={
          isAr
            ? 'جميع الشاشات والتقويمات والجداول وحقول الرواتب في النظام تعمل تلقائياً وفق هذه الإعدادات'
            : 'Every Calendar, Schedule, Table, Timestamp, and Currency Input across PROMPT HRMS reacts live to these settings'
        }
      >
        <Tabs
          items={[
            {
              id: 'date-time-tz',
              label: isAr ? '1. التاريخ والوقت والمنطقة الزمنية' : '1. Date, Time & Time Zone',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div className="ug-grid-2">
                    <SelectControl
                      label={isAr ? 'تنسيق التاريخ في النظام' : 'Global Date Format'}
                      required
                      helpText="Controls DateCalendar, ScheduleCalendar, Release Timeline, Audit Logs, and all tables/forms."
                      options={DATE_FORMAT_OPTIONS.map((o) => ({
                        value: o.value,
                        label: `${o.label}`,
                        group: `e.g. ${formatDate(now)}`,
                      }))}
                      value={dateFormat}
                      onChange={(val) => setDateFormat(val as AppDateFormat)}
                      clearable={false}
                    />

                    <SelectControl
                      label={isAr ? 'المنطقة الزمنية (Time Zone)' : 'Application Time Zone'}
                      required
                      helpText="Default: Asia/Bahrain (UTC+03:00). Governs live clocks, Today calculations, and UTC audit timestamp display."
                      options={GULF_TIMEZONES.map((tz) => ({
                        value: tz.id,
                        label: isAr ? tz.labelAr : tz.label,
                        group: tz.utcOffset,
                      }))}
                      value={timeZone}
                      onChange={(val) => setTimeZone(val as GulfTimeZoneId)}
                      clearable={false}
                    />
                  </div>

                  <RadioGroup
                    label={isAr ? 'نظام عرض الوقت (12 ساعة / 24 ساعة)' : 'Global Time Display Format'}
                    name="global-time-format"
                    value={timeFormat}
                    onChange={(val) => setTimeFormat(val as AppTimeFormat)}
                    options={[
                      {
                        value: '12h',
                        label: isAr ? 'نظام 12 ساعة (صباحاً / مساءً — الافتراضي)' : '12-Hour Clock (AM / PM — Default)',
                        description: `Live sample: ${
                          timeFormat === '12h' ? formatTime(now, true) : '02:30:00 PM'
                        }`,
                      },
                      {
                        value: '24h',
                        label: isAr ? 'نظام 24 ساعة (Enterprise / Biometric)' : '24-Hour Clock (00:00 – 23:59)',
                        description: `Live sample: ${
                          timeFormat === '24h' ? formatTime(now, true) : '14:30:00'
                        }`,
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              id: 'currency-precision',
              label: isAr ? '2. العملات الخليجية ودقة الرواتب' : '2. Gulf Currency & Precision',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <SelectControl
                    label={isAr ? 'العملة الأساسية للنظام' : 'Primary Application Currency'}
                    required
                    helpText="BHD, KWD, and OMR automatically enforce 3 decimal places (0.001); SAR, AED, QAR, and USD enforce 2 decimal places (0.01)."
                    options={GULF_CURRENCIES.map((c) => ({
                      value: c.code,
                      label: `${c.code} — ${isAr ? c.nameAr : c.name}`,
                      group: `${c.decimals} Decimals (${c.subUnit})`,
                    }))}
                    value={currencyCode}
                    onChange={(val) => setCurrencyCode(val as GulfCurrencyCode)}
                    clearable={false}
                  />

                  {/* Currency Code Display Policy (Line Items vs Report Totals / Subtotals) */}
                  <div
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: 'var(--ug-surface-alt)',
                      border: '1px solid var(--ug-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ug-text)' }}>
                      {isAr ? 'خيارات إظهار رمز العملة في النظام والتقارير' : 'Currency Code Display Options (Application & Reports)'}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <SwitchToggle
                        checked={showCurrencyCode}
                        onChange={setShowCurrencyCode}
                        label={
                          isAr
                            ? `إظهار رمز العملة (${currencyCode}) في جميع شاشات وحقول النظام`
                            : `Display Currency Code (${currencyCode}) Across Application (Line Items, Inputs & Cards)`
                        }
                        helpText="When ON, displays a refined smaller currency code beside every amount and inside currency inputs. When OFF, hides the currency code across regular rows and inputs."
                      />

                      <SwitchToggle
                        checked={showCurrencyOnTotals}
                        onChange={setShowCurrencyOnTotals}
                        label={
                          isAr
                            ? `إظهار رمز العملة (${currencyCode}) في المجاميع الفرعية والإجماليات داخل التقارير والجداول`
                            : `Display Currency Code (${currencyCode}) on Totals & Subtotals in Reports / Tables`
                        }
                        helpText="Recommended ON: Keeps the currency code visible on Subtotal and Grand Total summary rows in reports even when hidden on individual line items."
                      />
                    </div>

                    {/* Instant Visual Comparison Strip */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: 10,
                        paddingTop: 8,
                        borderTop: '1px dashed var(--ug-border-strong)',
                      }}
                    >
                      <div style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--ug-surface)', border: '1px solid var(--ug-border)' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ug-muted)', fontWeight: 600 }}>
                          {isAr ? 'معاينة بند عادي (Line Item)' : 'Regular Line Item Preview'}
                        </div>
                        <div style={{ fontSize: '1.08rem', marginTop: 2, textAlign: 'end' }}>
                          <CurrencyAmount amount={1250.5} convertFromBhd bold />
                        </div>
                      </div>

                      <div style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--ug-primary-soft)', border: '1px solid var(--ug-primary)' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ug-primary)', fontWeight: 700 }}>
                          {isAr ? 'معاينة المجموع الفرعي / الإجمالي (Subtotal / Total)' : 'Report Subtotal / Grand Total Preview'}
                        </div>
                        <div style={{ fontSize: '1.08rem', marginTop: 2, color: 'var(--ug-primary)', textAlign: 'end' }}>
                          <CurrencyAmount amount={6916.5} convertFromBhd isTotal bold />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: 10,
                    }}
                  >
                    {GULF_CURRENCIES.map((cur) => {
                      const sel = cur.code === currencyCode;
                      return (
                        <button
                          key={cur.code}
                          type="button"
                          onClick={() => setCurrencyCode(cur.code)}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 10,
                            border: sel ? '2px solid var(--ug-primary)' : '1px solid var(--ug-border)',
                            background: sel ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                            textAlign: 'start',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '0.95rem', color: 'var(--ug-text)' }}>{cur.code}</strong>
                            <Badge variant={cur.decimals === 3 ? 'primary' : 'info'}>
                              {cur.decimals} Decimals
                            </Badge>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                            {isAr ? cur.nameAr : cur.name}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                            Step: <code>{cur.step}</code> • {cur.subUnit}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ),
            },
            {
              id: 'cache-governance',
              label: isAr ? '3. الأمان وقفل الجلسة والحوكمة (SuperAdmin)' : '3. Session Auto-Lock & Governance',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {/* Session Auto-Logoff / Idle Lock Screen Policy */}
                  <div
                    style={{
                      padding: '16px 18px',
                      borderRadius: 12,
                      background: 'var(--ug-surface-alt)',
                      border: '1px solid var(--ug-border-strong)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Lock size={18} style={{ color: 'var(--ug-primary)' }} />
                        <div>
                          <strong style={{ fontSize: '0.96rem', color: 'var(--ug-text)' }}>
                            {isAr
                              ? 'الإيقاف التلقائي وقفل الشاشة عند عدم النشاط'
                              : 'Inactive Session Auto-Logoff & Lock Screen Policy'}
                          </strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                            {isAr
                              ? 'يقفل النظام الشاشة تلقائياً بعد فترة الخمول المحددة، وعند إدخال كلمة المرور يعود المستخدم لآخر صفحة مفتوحة.'
                              : 'Automatically locks the screen after inactivity; entering your password resumes your exact last-used page.'}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Badge variant={enableIdleTimeout ? 'primary' : 'warning'}>
                          {enableIdleTimeout
                            ? isAr
                              ? `مفعل (${idleTimeoutMinutes} دقيقة)`
                              : `Active (${idleTimeoutMinutes} min)`
                            : isAr
                            ? 'غير مفعل'
                            : 'Disabled'}
                        </Badge>
                        {onRequestLockScreen && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            icon={<Lock size={14} />}
                            onClick={onRequestLockScreen}
                          >
                            {isAr ? 'قفل الشاشة الآن' : 'Lock Screen Now'}
                          </Button>
                        )}
                      </div>
                    </div>

                    {userRole === 'SuperAdmin' ? (
                      <>
                        <SwitchToggle
                          label={
                            isAr
                              ? 'تفعيل قفل الجلسة التلقائي بعد فترة عدم النشاط لجميع المستخدمين'
                              : 'Enable Automatic Session Logoff / Lock Screen After Inactivity (All Users)'
                          }
                          helpText="Fixed by SuperAdmin in dbo.AppUiSettings. Standard users can also manually lock their screen anytime from their Profile menu."
                          checked={enableIdleTimeout}
                          onChange={setEnableIdleTimeout}
                        />

                        {enableIdleTimeout && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 8, color: 'var(--ug-text-secondary)' }}>
                                {isAr ? 'اختر مدة الخمول بالدقائق (الافتراضي: 20 دقيقة):' : 'Quick Inactivity Timeout Presets (Default: 20 Minutes):'}
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                {[
                                  { mins: 1, label: '1 min (Quick Test)' },
                                  { mins: 5, label: '5 min' },
                                  { mins: 10, label: '10 min' },
                                  { mins: 15, label: '15 min' },
                                  { mins: 20, label: '20 min (Default)' },
                                  { mins: 30, label: '30 min' },
                                  { mins: 45, label: '45 min' },
                                  { mins: 60, label: '60 min' },
                                ].map((opt) => {
                                  const active = idleTimeoutMinutes === opt.mins;
                                  return (
                                    <Button
                                      key={opt.mins}
                                      type="button"
                                      size="sm"
                                      variant={active ? 'primary' : 'secondary'}
                                      onClick={() => setIdleTimeoutMinutes(opt.mins)}
                                    >
                                      {opt.label}
                                    </Button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="ug-grid-2">
                              <RangeSlider
                                label={isAr ? 'مدة عدم النشاط قبل القفل (بالدقائق)' : 'Inactivity Timeout Slider (Minutes)'}
                                min={1}
                                max={120}
                                step={1}
                                unit=" min"
                                value={Math.min(120, idleTimeoutMinutes)}
                                onChange={setIdleTimeoutMinutes}
                              />
                              <NumberInput
                                label={isAr ? 'تحديد الدقائق بدقة (1 - 240 دقيقة)' : 'Exact Timeout Minutes (1 – 240 min)'}
                                min={1}
                                max={240}
                                step={1}
                                value={String(idleTimeoutMinutes)}
                                onChange={(e) => setIdleTimeoutMinutes(Number(e.target.value) || 20)}
                                helpText="Click Save to SQL Server above to enforce across all user sessions."
                              />
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <Alert variant="info" title={isAr ? 'سياسة أمان الجلسة المعتمدة' : 'Corporate Session Timeout Policy'}>
                        <span>
                          {enableIdleTimeout ? (
                            <>
                              Your session automatically locks after <strong>{idleTimeoutMinutes} minutes</strong> of inactivity (configured by{' '}
                              <strong>SuperAdmin</strong>). You can also click <strong>Lock Screen / Logoff</strong> anytime from your top-right Profile icon.
                            </>
                          ) : (
                            <>
                              Automatic inactivity lock is currently disabled by <strong>SuperAdmin</strong>. You can manually lock your screen anytime using{' '}
                              <strong>Lock Screen</strong> in your Profile menu.
                            </>
                          )}
                        </span>
                      </Alert>
                    )}
                  </div>

                  {userRole === 'SuperAdmin' ? (
                    <>
                      <RangeSlider
                        label={isAr ? 'الحد الأقصى للقوائم الأخيرة لكل مستخدم' : 'Recent Menus Cache Limit (Per User, System-Wide)'}
                        helpText="Fixed by SuperAdmin in dbo.AppUiSettings. Governs how many recent menus are cached in Local Storage and SQL Server for all users."
                        min={1}
                        max={30}
                        step={1}
                        unit=" menus"
                        value={Math.min(30, recentMenusLimit)}
                        onChange={setRecentMenusLimit}
                      />

                      <SwitchToggle
                        label={isAr ? 'تثبيت الهوية المؤسسية لجميع المستخدمين' : 'Lock Corporate Identity & Theme for Standard Users'}
                        helpText="When enabled, standard users inherit Corporate Theme & Layout settings fixed by SuperAdmin."
                        checked={lockCorporateTheme}
                        onChange={setLockCorporateTheme}
                      />

                      {/* Employee Service Portal Access Policy (SuperAdmin Only) */}
                      <div
                        style={{
                          padding: 16,
                          borderRadius: 12,
                          border: '1px solid var(--ug-border)',
                          background: 'var(--ug-surface-alt)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ug-text)' }}>
                              {isAr ? 'سياسة وصول بوابة خدمة الموظفين' : 'Employee Login & Service Portal Access Policy'}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--ug-muted)' }}>
                              {isAr
                                ? 'تحديد ما إذا كان جميع الموظفين يحصلون على صلاحية البوابة افتراضياً أم يتم منحها لكل مستخدم بشكل فردي.'
                                : 'Control whether all employees receive Service Portal (ESS) login access automatically, or only when explicitly permitted per user.'}
                            </div>
                          </div>
                          <Badge variant={servicePortalAccessMode === 'AllByDefault' ? 'success' : 'warning'}>
                            {servicePortalAccessMode === 'AllByDefault' ? 'All Employees by Default' : 'Individual Permission'}
                          </Badge>
                        </div>

                        <RadioGroup
                          name="servicePortalAccessMode"
                          label={isAr ? 'وضع منح الوصول للبوابة' : 'Service Portal Access Mode'}
                          direction="row"
                          value={servicePortalAccessMode}
                          onChange={(val) =>
                            setServicePortalAccessMode(val as 'AllByDefault' | 'IndividualPermission')
                          }
                          options={[
                            {
                              value: 'AllByDefault',
                              label: isAr ? 'متاح لجميع الموظفين افتراضياً' : 'All Employees Receive Access by Default',
                            },
                            {
                              value: 'IndividualPermission',
                              label: isAr ? 'منح الصلاحية فردياً لكل موظف/مستخدم' : 'Granted Individually Per User Permission',
                            },
                          ]}
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={isSavingToDb}
                            icon={<Save size={14} />}
                            onClick={async () => {
                              const ok = await saveGlobalSettingsToDb(undefined, {
                                servicePortalAccessMode,
                              });
                              if (ok) {
                                await refreshPublicConfig();
                                toast.success(
                                  'Service Portal Policy Saved',
                                  servicePortalAccessMode === 'AllByDefault'
                                    ? 'All active employees now have Service Portal access by default.'
                                    : 'Only users & employees with individual Service Portal permission can sign in to the portal.'
                                );
                              } else {
                                toast.danger('Save Failed', 'Unable to save Service Portal access policy.');
                              }
                            }}
                          >
                            {isAr ? 'حفظ سياسة البوابة' : 'Save Service Portal Policy'}
                          </Button>
                        </div>
                      </div>

                      {/* Corporate Company Logo Configuration (SuperAdmin Only) */}
                      <div
                        style={{
                          padding: 16,
                          borderRadius: 12,
                          border: '1px solid var(--ug-border)',
                          background: 'var(--ug-surface-alt)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <ImageIcon size={18} style={{ color: 'var(--ug-primary)' }} />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ug-text)' }}>
                                {isAr ? 'شعار الشركة المخصص (المشرف العام فقط)' : 'Company Logo Configuration (SuperAdmin Only)'}
                              </div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--ug-muted)' }}>
                                {isAr
                                  ? 'رفع شعار الشركة والتحكم في ظهوره على الصفحات الداخلية فقط أو في شاشة تسجيل الدخول والصفحات الداخلية معاً.'
                                  : 'Upload a custom company logo (PNG, JPG, SVG, WEBP up to 2 MB) and choose whether it appears only on Inner Pages or on Both Inner & Login Pages.'}
                              </div>
                            </div>
                          </div>
                          <Badge variant={companyLogoBase64 ? 'primary' : 'info'}>
                            {companyLogoBase64
                              ? companyLogoScope === 'BothInnerAndLogin'
                                ? 'Custom: Inner + Login'
                                : 'Custom: Inner Pages Only'
                              : 'Default PROMPT Logo'}
                          </Badge>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 16,
                            flexWrap: 'wrap',
                            padding: 12,
                            borderRadius: 10,
                            border: '1px dashed var(--ug-border-strong)',
                            background: 'var(--ug-surface)',
                          }}
                        >
                          <div
                            style={{
                              minWidth: 160,
                              height: 54,
                              padding: '6px 12px',
                              borderRadius: 8,
                              border: '1px solid var(--ug-border)',
                              background: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={companyLogoBase64 || '/assets/logos/prompt_logo.png'}
                              alt={companyLogoBase64 ? 'Uploaded Company Logo' : 'Default Prompt Logo'}
                              style={{ maxHeight: 40, maxWidth: 180, objectFit: 'contain' }}
                            />
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 220 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ug-text)' }}>
                              {companyLogoBase64
                                ? companyLogoFileName || 'custom-company-logo'
                                : 'Using default PROMPT Solutions vector logo'}
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                              <label
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  padding: '6px 12px',
                                  borderRadius: 8,
                                  background: 'var(--ug-primary)',
                                  color: '#ffffff',
                                  fontSize: '0.82rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                <Upload size={14} />
                                <span>{isAr ? 'رفع شعار الشركة' : 'Upload Company Logo'}</span>
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    if (file.size > 2 * 1024 * 1024) {
                                      toast.warning('Logo Too Large', 'Please choose an image file smaller than 2 MB.');
                                      return;
                                    }
                                    const reader = new FileReader();
                                    reader.onload = async () => {
                                      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                                      if (!dataUrl) return;
                                      setCompanyLogoBase64(dataUrl);
                                      setCompanyLogoFileName(file.name);
                                      const ok = await saveGlobalSettingsToDb(undefined, {
                                        companyLogoBase64: dataUrl,
                                        companyLogoFileName: file.name,
                                        companyLogoScope,
                                      });
                                      if (ok) {
                                        await refreshPublicConfig();
                                        toast.success('Company Logo Updated', `${file.name} saved and applied.`);
                                      }
                                    };
                                    reader.readAsDataURL(file);
                                    e.target.value = '';
                                  }}
                                />
                              </label>

                              {companyLogoBase64 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="danger-ghost"
                                  icon={<Trash2 size={14} />}
                                  onClick={async () => {
                                    setCompanyLogoBase64(null);
                                    setCompanyLogoFileName('');
                                    const ok = await saveGlobalSettingsToDb(undefined, {
                                      companyLogoBase64: '',
                                      companyLogoFileName: '',
                                      companyLogoScope,
                                    });
                                    if (ok) {
                                      await refreshPublicConfig();
                                      toast.info('Default Logo Restored', 'Custom company logo cleared.');
                                    }
                                  }}
                                >
                                  {isAr ? 'استعادة الشعار الافتراضي' : 'Reset Default Logo'}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        <RadioGroup
                          name="companyLogoScope"
                          label={isAr ? 'نطاق تطبيق شعار الشركة' : 'Logo Display Scope'}
                          direction="row"
                          value={companyLogoScope}
                          onChange={(val) =>
                            setCompanyLogoScope(val as 'InnerOnly' | 'BothInnerAndLogin')
                          }
                          options={[
                            {
                              value: 'InnerOnly',
                              label: isAr ? 'الصفحات الداخلية فقط' : 'Inner Pages Only (Header, Drawer & Lock)',
                            },
                            {
                              value: 'BothInnerAndLogin',
                              label: isAr ? 'الصفحات الداخلية وصفحات تسجيل الدخول معاً' : 'Both Inner Pages & Login Pages',
                            },
                          ]}
                        />

                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={isSavingToDb}
                            icon={<Save size={14} />}
                            onClick={async () => {
                              const ok = await saveGlobalSettingsToDb(undefined, {
                                companyLogoBase64,
                                companyLogoFileName,
                                companyLogoScope,
                              });
                              if (ok) {
                                await refreshPublicConfig();
                                toast.success(
                                  'Logo Settings Saved',
                                  companyLogoScope === 'BothInnerAndLogin'
                                    ? 'Custom logo active on Both Inner Pages & Login Screens.'
                                    : 'Custom logo active on Inner Pages only (Login keeps default PROMPT brand).'
                                );
                              } else {
                                toast.danger('Save Failed', 'Unable to save logo configuration.');
                              }
                            }}
                          >
                            {isAr ? 'حفظ إعدادات الشعار' : 'Save Logo Scope'}
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <Alert variant="warning" title="SuperAdmin Protected Governance">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Lock size={15} />
                        <span>
                          Recent Menu Cache Limit (<strong>{recentMenusLimit} menus</strong>) and Auto-Lock Timeout (
                          <strong>{enableIdleTimeout ? `${idleTimeoutMinutes} min` : 'Off'}</strong>) are fixed by{' '}
                          <strong>SuperAdmin</strong>. Switch to SuperAdmin role to modify system-wide governance settings.
                        </span>
                      </div>
                    </Alert>
                  )}

                  <Alert variant="info" title={isAr ? 'بنية قابلة للتوسع للإعدادات القادمة' : 'Extensible Global Settings Registry'}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Sparkles size={15} />
                      <span>
                        Ready for upcoming Phase 1–3 global parameters: <strong>GCC Working Week (Sun–Thu / Mon–Fri)</strong>,{' '}
                        <strong>CPR / Passport Expiry Alert Lead Days (90/60/30d)</strong>,{' '}
                        <strong>Monthly Payroll Cut-Off Day</strong>, and <strong>PROMPT ERP General Ledger Posting Rules</strong>.
                      </span>
                    </div>
                  </Alert>
                </div>
              ),
            },
            {
              id: 'live-verification',
              label: isAr ? '4. معاينة حية لتأثير الإعدادات' : '4. Live Application Behavior Sandbox',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="ug-grid-2">
                    <DateCalendar
                      label={`Live DateCalendar (${dateFormat})`}
                      helpText="Pick any date or click Today — displays immediately in your active Date Format & Time Zone."
                      value={sandboxDate}
                      onChange={setSandboxDate}
                    />
                    <NumberInput
                      label={
                        showCurrencyCode
                          ? `Live Salary Input (${currencyCode} • ${currencyMeta.decimals} Decimals)`
                          : `Live Salary Input (${currencyMeta.decimals} Decimals • Code Hidden)`
                      }
                      useGlobalCurrency
                      helpText={`Step automatically adapts to ${currencyMeta.step} (${currencyMeta.subUnit}).`}
                      value={sandboxAmount}
                      onChange={(e) => setSandboxAmount(e.target.value)}
                    />
                  </div>

                  <DataTable
                    title={isAr ? 'معاينة جدول الرواتب والمجاميع الفرعية والإجمالية' : 'Live Payroll Report Preview (Line Items + Subtotal & Grand Total)'}
                    columns={previewColumns}
                    data={SAMPLE_PAYROLL_ROWS}
                    pageSize={5}
                    summaryRows={[
                      {
                        id: 'sub-earnings',
                        cells: {
                          component: isAr ? 'المجموع الفرعي (الاستحقاقات المباشرة)' : 'Subtotal — Direct Earnings',
                          effectiveDate: formatDate('2026-11-28'),
                          baseBhd: <CurrencyAmount amount={earningsSubtotalBhd} convertFromBhd isTotal bold />,
                        },
                      },
                      {
                        id: 'grand-total',
                        highlight: true,
                        cells: {
                          component: isAr ? 'الإجمالي الكلي (شامل مخصص نهاية الخدمة)' : 'Grand Total — Monthly Payroll & EOSB Cost',
                          effectiveDate: formatDate('2026-11-28'),
                          baseBhd: <CurrencyAmount amount={grandTotalBhd} convertFromBhd isTotal bold />,
                        },
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              id: 'db-default-values',
              label: isAr ? '5. جدول القيم الافتراضية (DB)' : '5. Default Values Table (DB)',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Database size={18} style={{ color: 'var(--ug-primary)' }} />
                      <div>
                        <strong style={{ fontSize: '0.96rem' }}>
                          {isAr
                            ? 'جدول القيم الافتراضية في قاعدة البيانات (dbo.SystemDefaultValues)'
                            : 'SQL Server Default Values Table (dbo.SystemDefaultValues — Zero Hardcoding)'}
                        </strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                          {isAr
                            ? 'تعديل أي قيمة هنا يحدث شاشة الدخول والترويسة والتذييل فوراً بدون تعديل الكود.'
                            : 'Changing any value here updates Sign-In, Header, Lock Screen, and Footers live with zero code changes (Client CR 1.4, 4.1, 4.2).'}
                        </div>
                      </div>
                    </div>

                    {userRole === 'SuperAdmin' && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={savingDefaults}
                        icon={<Save size={14} />}
                        onClick={handleSaveDefaultValuesTable}
                      >
                        {savingDefaults ? 'Saving...' : 'Save Default Values to SQL Server'}
                      </Button>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {defaultRows.map((row, idx) => (
                      <div
                        key={row.key}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: 'var(--ug-surface-alt)',
                          border: '1px solid var(--ug-border)',
                          display: 'grid',
                          gridTemplateColumns: 'minmax(200px, 0.9fr) minmax(220px, 1.1fr) minmax(220px, 1.1fr)',
                          gap: 12,
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <code style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--ug-primary)' }}>
                              {row.key}
                            </code>
                            <Badge variant="info">{row.category}</Badge>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--ug-muted)', marginTop: 3 }}>
                            {row.description}
                          </div>
                        </div>

                        <TextInput
                          label="English Value"
                          disabled={userRole !== 'SuperAdmin'}
                          value={row.valueEn}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDefaultRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, valueEn: val } : item))
                            );
                          }}
                        />

                        <TextInput
                          label="Arabic Value (العربية)"
                          disabled={userRole !== 'SuperAdmin'}
                          value={row.valueAr}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDefaultRows((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, valueAr: val } : item))
                            );
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ),
            },
            {
              id: 'db-branches',
              label: isAr ? '6. الشركات والفروع النشطة' : '6. Active Companies & Branches',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Building2 size={18} style={{ color: 'var(--ug-primary)' }} />
                      <div>
                        <strong style={{ fontSize: '0.96rem', color: 'var(--ug-text)' }}>
                          {isAr ? 'الشركات والفروع النشطة' : 'Active Companies & Branches'}
                        </strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                          {isAr
                            ? 'إضافة وتعديل الفروع وتعيين مستخدمي النظام للفروع المسموح لهم بالدخول إليها.'
                            : 'Manage company branches and assign application users to their permitted operational branches.'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon={<Users size={14} />}
                        onClick={() => openAssignEmployeesForBranch()}
                      >
                        {isAr ? 'تعيين المستخدمين للفروع' : 'Assign Users to Branch'}
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        icon={<Plus size={14} />}
                        onClick={openAddBranchModal}
                      >
                        {isAr ? 'إضافة فرع جديد' : 'Add Branch'}
                      </Button>
                    </div>
                  </div>

                  <DataTable
                    title={isAr ? 'الشركات والفروع النشطة' : 'Active Companies & Branches'}
                    columns={[
                      { key: 'branchCode', header: isAr ? 'رمز الفرع' : 'Branch Code', sortable: true },
                      { key: 'companyName', header: isAr ? 'اسم الشركة' : 'Company Name', sortable: true },
                      { key: 'crNumber', header: isAr ? 'السجل التجاري' : 'Company CR', sortable: true },
                      {
                        key: 'branchName',
                        header: isAr ? 'اسم الفرع' : 'Branch Name',
                        sortable: true,
                        render: (r) => (
                          <div>
                            <div style={{ fontWeight: 600 }}>{isAr && r.branchNameAr ? r.branchNameAr : r.branchName}</div>
                            {r.branchNameAr && r.branchNameAr !== r.branchName && (
                              <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)' }}>
                                {isAr ? r.branchName : r.branchNameAr}
                              </div>
                            )}
                          </div>
                        ),
                      },
                      { key: 'city', header: isAr ? 'المدينة' : 'City', sortable: true },
                      {
                        key: 'isHeadOffice',
                        header: isAr ? 'النوع' : 'Type',
                        render: (r) =>
                          r.isHeadOffice ? (
                            <Badge variant="primary">{isAr ? 'المقر الرئيسي' : 'Head Office'}</Badge>
                          ) : (
                            <Badge variant="info">{isAr ? 'فرع' : 'Branch'}</Badge>
                          ),
                      },
                      {
                        key: 'isActive',
                        header: isAr ? 'الحالة' : 'Status',
                        render: (r) =>
                          r.isActive ? (
                            <Badge variant="success">{isAr ? 'نشط' : 'Active'}</Badge>
                          ) : (
                            <Badge variant="warning">{isAr ? 'غير نشط' : 'Inactive'}</Badge>
                          ),
                      },
                      {
                        key: 'allocatedStaffCount',
                        header: isAr ? 'المستخدمون المعينون' : 'Assigned Users',
                        sortable: true,
                        render: (r) => {
                          const names = r.allocatedStaffNames ?? [];
                          if (names.length === 0) {
                            return <span style={{ color: 'var(--ug-muted)', fontSize: '0.82rem' }}>{isAr ? 'لا يوجد (0)' : 'None (0)'}</span>;
                          }
                          return (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                              <Badge variant="primary">{names.length}</Badge>
                              <span style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                                {names.slice(0, 2).join(', ')}
                                {names.length > 2 ? ` +${names.length - 2} more` : ''}
                              </span>
                            </div>
                          );
                        },
                      },
                    ] as DataColumn<BranchOverviewItem & { id: number }>[]}
                    data={branchRows.map((b) => ({ ...b, id: b.branchId }))}
                    pageSize={10}
                    actions={(row) => (
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={<UserCheck size={13} />}
                          onClick={() => openAssignEmployeesForBranch(row)}
                        >
                          {isAr ? 'المستخدمون' : 'Assign Users'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={<Pencil size={13} />}
                          onClick={() => openEditBranchModal(row)}
                        >
                          {isAr ? 'تعديل' : 'Edit'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={row.isActive ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                          onClick={() => handleToggleBranchStatus(row)}
                        >
                          {row.isActive ? (isAr ? 'تعطيل' : 'Disable') : isAr ? 'تفعيل' : 'Enable'}
                        </Button>
                        <Button
                          type="button"
                          variant="danger-ghost"
                          size="sm"
                          icon={<Trash2 size={13} />}
                          onClick={() => setDeleteBranchTarget(row)}
                        >
                          {isAr ? 'حذف' : 'Delete'}
                        </Button>
                      </div>
                    )}
                  />

                  {/* Application Users & Branch Assignments Header + Table */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                      marginTop: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Users size={18} style={{ color: 'var(--ug-primary)' }} />
                      <div>
                        <strong style={{ fontSize: '0.96rem', color: 'var(--ug-text)' }}>
                          {isAr ? 'مستخدمو النظام وتعيينات الفروع' : 'Application Users & Branch Assignments'}
                        </strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ug-text-secondary)' }}>
                          {isAr
                            ? 'إضافة وتعديل وتعطيل وحذف حسابات مستخدمي النظام وتحديد الفروع المخصصة لكل مستخدم.'
                            : 'Add, edit, disable, or delete application users and manage their assigned login branches.'}
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={<UserPlus size={14} />}
                      onClick={openAddEmployeeModal}
                    >
                      {isAr ? 'إضافة مستخدم جديد' : 'Add User'}
                    </Button>
                  </div>

                  <DataTable
                    title={isAr ? 'مستخدمو النظام وتعيينات الفروع' : 'Application Users & Branch Assignments'}
                    columns={[
                      { key: 'staffId', header: isAr ? 'معرف المستخدم' : 'User / Staff ID', sortable: true },
                      {
                        key: 'displayName',
                        header: isAr ? 'اسم المستخدم' : 'User Name',
                        sortable: true,
                        render: (s) => (
                          <div style={{ opacity: s.isActive ? 1 : 0.65 }}>
                            <div style={{ fontWeight: 600 }}>{isAr && s.displayNameAr ? s.displayNameAr : s.displayName}</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)' }}>
                              {s.email}
                              {s.mobileNumber ? ` • ${s.mobileNumber}` : ''}
                            </div>
                          </div>
                        ),
                      },
                      {
                        key: 'roleTitle',
                        header: isAr ? 'الدور الوظيفي' : 'Role',
                        sortable: true,
                        render: (s) => <Badge variant="info">{s.roleTitle || s.role}</Badge>,
                      },
                      {
                        key: 'isActive',
                        header: isAr ? 'الحالة والصلاحية' : 'Status & Portal',
                        sortable: true,
                        render: (s) => (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {s.isActive ? (
                              <Badge variant="success">{isAr ? 'نشط' : 'Active'}</Badge>
                            ) : (
                              <Badge variant="warning">{isAr ? 'معطل' : 'Disabled'}</Badge>
                            )}
                            <Badge variant={s.hasServicePortalAccess === false ? 'warning' : 'info'}>
                              {s.hasServicePortalAccess === false ? 'Portal Denied' : 'Portal Allowed'}
                            </Badge>
                          </div>
                        ),
                      },
                      {
                        key: 'allocatedBranchNames',
                        header: isAr ? 'الفروع المعينة' : 'Assigned Branches',
                        render: (s) => {
                          if (!s.allocatedBranchIds || s.allocatedBranchIds.length === 0) {
                            return <Badge variant="warning">{isAr ? 'غير معين لأي فرع' : 'No Branch Assigned'}</Badge>;
                          }
                          return (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {s.allocatedBranchIds.map((bid, idx) => {
                                const bLabel =
                                  branchRows.find((b) => b.branchId === bid)?.branchName ??
                                  s.allocatedBranchNames[idx] ??
                                  `Branch #${bid}`;
                                const isDef = s.defaultBranchId === bid;
                                return (
                                  <Badge key={bid} variant={isDef ? 'primary' : 'info'}>
                                    {bLabel}
                                    {isDef ? (isAr ? ' (افتراضي)' : ' ★') : ''}
                                  </Badge>
                                );
                              })}
                            </div>
                          );
                        },
                      },
                    ] as DataColumn<StaffBranchAssignmentItem & { id: number }>[]}
                    data={staffAssignments.map((s) => ({ ...s, id: s.userDbId }))}
                    pageSize={10}
                    actions={(emp) => (
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={<Building2 size={13} />}
                          onClick={() => openAssignBranchesForEmployee(emp)}
                        >
                          {isAr ? 'الفروع' : 'Branches'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={<Pencil size={13} />}
                          onClick={() => openEditEmployeeModal(emp)}
                        >
                          {isAr ? 'تعديل' : 'Edit'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={emp.isActive ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                          onClick={() => handleToggleEmployeeStatus(emp)}
                        >
                          {emp.isActive ? (isAr ? 'تعطيل' : 'Disable') : isAr ? 'تفعيل' : 'Enable'}
                        </Button>
                        <Button
                          type="button"
                          variant="danger-ghost"
                          size="sm"
                          icon={<Trash2 size={13} />}
                          onClick={() => setDeleteEmpTarget(emp)}
                        >
                          {isAr ? 'حذف' : 'Delete'}
                        </Button>
                      </div>
                    )}
                  />
                </div>
              ),
            },
          ]}
        />

        {/* Persistence Footer Status */}
        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--ug-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: '0.82rem',
            color: 'var(--ug-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} style={{ color: 'var(--ug-success)' }} />
            {dbConnected ? 'SQL Server 2022 Connected' : 'Local Storage Active'}
            {lastSavedAtUtc && (
              <>
                {' '}
                • Last Saved by <strong>{lastSavedBy || 'SuperAdmin'}</strong> on{' '}
                <strong>{formatDateTime(lastSavedAtUtc)}</strong>
              </>
            )}
          </span>

          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Globe2 size={14} />
            Default Jurisdiction: <strong>Kingdom of Bahrain (BHD • Asia/Bahrain • DD-MM-YYYY)</strong>
          </span>
        </div>
      </Card>

      {/* ====================================================================
          MODAL 1: ADD / EDIT BRANCH
          ==================================================================== */}
      <Modal
        open={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title={
          editingBranchId
            ? isAr
              ? 'تعديل بيانات الفرع'
              : 'Edit Branch'
            : isAr
            ? 'إضافة فرع جديد'
            : 'Add New Branch'
        }
        size="md"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setBranchModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingBranch}
              icon={<Save size={14} />}
              onClick={handleSaveBranch}
            >
              {savingBranch
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : editingBranchId
                ? isAr
                  ? 'حفظ التعديلات'
                  : 'Update Branch'
                : isAr
                ? 'إضافة الفرع'
                : 'Create Branch'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <SelectControl
            label={isAr ? 'الشركة التابعة' : 'Company'}
            required
            searchable={false}
            clearable={false}
            options={companies.map((c) => ({
              value: String(c.companyId),
              label: `${c.companyName} (${c.crNumber})`,
            }))}
            value={formCompanyId}
            onChange={(val) => setFormCompanyId(String(val))}
          />

          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'رمز الفرع' : 'Branch Code'}
              required
              placeholder="e.g. BR-JUFFAIR"
              value={formBranchCode}
              onChange={(e) => setFormBranchCode(e.target.value.toUpperCase())}
            />
            <TextInput
              label={isAr ? 'المدينة / الموقع' : 'City / Location'}
              required
              placeholder="e.g. Juffair"
              value={formCity}
              onChange={(e) => setFormCity(e.target.value)}
            />
          </div>

          <TextInput
            label={isAr ? 'اسم الفرع (بالإنجليزية)' : 'Branch Name (English)'}
            required
            placeholder="e.g. Juffair Branch"
            value={formBranchName}
            onChange={(e) => setFormBranchName(e.target.value)}
          />

          <TextInput
            label={isAr ? 'اسم الفرع (بالعربية)' : 'Branch Name (Arabic)'}
            placeholder="مثال: فرع الجفير"
            value={formBranchNameAr}
            onChange={(e) => setFormBranchNameAr(e.target.value)}
          />

          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <SwitchToggle
              label={isAr ? 'تعيين كمقر رئيسي للشركة' : 'Mark as Head Office Branch'}
              checked={formIsHeadOffice}
              onChange={setFormIsHeadOffice}
            />
            <SwitchToggle
              label={isAr ? 'الفرع نشط ومتاح للدخول' : 'Branch Active (Available on Sign-In)'}
              checked={formIsActive}
              onChange={setFormIsActive}
            />
          </div>
        </div>
      </Modal>

      {/* ====================================================================
          MODAL 2: ASSIGN USERS TO A SELECTED BRANCH
          ==================================================================== */}
      <Modal
        open={assignBranchModalOpen}
        onClose={() => setAssignBranchModalOpen(false)}
        title={isAr ? 'تعيين المستخدمين للفرع' : 'Assign Users to Branch'}
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setAssignBranchModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingBranchStaff}
              icon={<Save size={14} />}
              onClick={handleSaveEmployeesForBranch}
            >
              {savingBranchStaff
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? `حفظ التعيينات (${selectedUserIdsForBranch.length})`
                : `Save Branch Users (${selectedUserIdsForBranch.length})`}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <SelectControl
            label={isAr ? 'اختر الفرع' : 'Select Branch'}
            required
            searchable
            clearable={false}
            options={branchRows.map((b) => ({
              value: String(b.branchId),
              label: `${b.branchName} (${b.branchCode}) — ${b.companyName}`,
            }))}
            value={targetBranchId}
            onChange={(val) => handleTargetBranchChange(String(val))}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 220 }}>
              <TextInput
                label={isAr ? 'بحث عن مستخدم' : 'Filter Users'}
                placeholder={isAr ? 'ابحث بالاسم أو معرف المستخدم...' : 'Search by user name, User/Staff ID, or role...'}
                value={staffFilterQuery}
                onChange={(e) => setStaffFilterQuery(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedUserIdsForBranch(staffAssignments.map((s) => s.userDbId))}
              >
                {isAr ? 'تحديد الكل' : 'Select All'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedUserIdsForBranch([])}
              >
                {isAr ? 'إلغاء التحديد' : 'Clear All'}
              </Button>
            </div>
          </div>

          <div
            style={{
              maxHeight: 320,
              overflowY: 'auto',
              border: '1px solid var(--ug-border)',
              borderRadius: 10,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              background: 'var(--ug-surface-alt)',
            }}
          >
            {staffAssignments
              .filter((emp) => {
                const q = staffFilterQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  emp.displayName.toLowerCase().includes(q) ||
                  emp.staffId.toLowerCase().includes(q) ||
                  emp.email.toLowerCase().includes(q) ||
                  emp.roleTitle.toLowerCase().includes(q)
                );
              })
              .map((emp) => {
                const checked = selectedUserIdsForBranch.includes(emp.userDbId);
                return (
                  <div
                    key={emp.userDbId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: `1px solid ${checked ? 'var(--ug-primary)' : 'var(--ug-border)'}`,
                      background: checked ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(nextChecked) => {
                        setSelectedUserIdsForBranch((prev) =>
                          nextChecked
                            ? [...prev, emp.userDbId]
                            : prev.filter((id) => id !== emp.userDbId)
                        );
                      }}
                      label={`${emp.displayName} (${emp.staffId})`}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>{emp.email}</span>
                      <Badge variant="info">{emp.roleTitle || emp.role}</Badge>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </Modal>

      {/* ====================================================================
          MODAL 3: ASSIGN MULTIPLE BRANCHES & DEFAULT BRANCH FOR A USER
          ==================================================================== */}
      <Modal
        open={assignEmployeeModalOpen}
        onClose={() => setAssignEmployeeModalOpen(false)}
        title={
          targetEmployee
            ? `${isAr ? 'تحديد الفروع للمستخدم:' : 'Assign Branches —'} ${targetEmployee.displayName} (${targetEmployee.staffId})`
            : isAr
            ? 'تحديد فروع المستخدم'
            : 'Assign User Branches'
        }
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setAssignEmployeeModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingEmployeeBranches}
              icon={<Save size={14} />}
              onClick={handleSaveBranchesForEmployee}
            >
              {savingEmployeeBranches
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ فروع المستخدم'
                : 'Save User Branches'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              maxHeight: 320,
              overflowY: 'auto',
              border: '1px solid var(--ug-border)',
              borderRadius: 10,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              background: 'var(--ug-surface-alt)',
            }}
          >
            {branchRows
              .filter((b) => b.isActive)
              .map((b) => {
                const checked = selectedBranchIdsForEmp.includes(b.branchId);
                const isDefault = defaultBranchIdForEmp === b.branchId;
                return (
                  <div
                    key={b.branchId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: `1px solid ${checked ? 'var(--ug-primary)' : 'var(--ug-border)'}`,
                      background: checked ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(nextChecked) => {
                        setSelectedBranchIdsForEmp((prev) => {
                          const updated = nextChecked
                            ? [...prev, b.branchId]
                            : prev.filter((id) => id !== b.branchId);
                          if (!nextChecked && defaultBranchIdForEmp === b.branchId) {
                            setDefaultBranchIdForEmp(null);
                          }
                          return updated;
                        });
                      }}
                      label={`${b.branchName} (${b.branchCode}) — ${b.companyName}`}
                    />

                    {checked && (
                      <Button
                        type="button"
                        size="sm"
                        variant={isDefault ? 'primary' : 'secondary'}
                        onClick={() =>
                          setDefaultBranchIdForEmp(isDefault ? null : b.branchId)
                        }
                      >
                        {isDefault
                          ? isAr
                            ? 'الفرع الافتراضي ★'
                            : 'Default Branch ★'
                          : isAr
                          ? 'تعيين كافتراضي'
                          : 'Set as Default'}
                      </Button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </Modal>

      {/* ====================================================================
          MODAL 4: ADD / EDIT APPLICATION USER (WITH BRANCH ALLOCATION)
          ==================================================================== */}
      <Modal
        open={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title={
          editingEmpId
            ? isAr
              ? 'تعديل بيانات المستخدم'
              : 'Edit Application User'
            : isAr
            ? 'إضافة مستخدم جديد للنظام'
            : 'Add New Application User'
        }
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setEmpModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingEmp || blockCreateNewUser}
              icon={<Save size={14} />}
              onClick={handleSaveEmployee}
            >
              {savingEmp
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : editingEmpId
                ? isAr
                  ? 'حفظ تعديلات المستخدم'
                  : 'Update User'
                : isAr
                ? 'إضافة المستخدم'
                : 'Create User'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'رمز الموظف / معرف المستخدم (Employee Code)' : 'User / Staff ID (Employee Code)'}
              required
              disabled={Boolean(editingEmpId)}
              placeholder="e.g. EMP-1025"
              value={empStaffId}
              onChange={(e) => applyStaffIdLookup(e.target.value)}
            />
            <TextInput
              label={isAr ? 'البريد الإلكتروني الرسمي' : 'Corporate Email'}
              required
              disabled={
                !editingEmpId &&
                (!matchedEmployeeMaster || Boolean(matchedEmployeeMaster.email?.trim()))
              }
              placeholder={
                !editingEmpId
                  ? isAr
                    ? 'يُجلب تلقائياً من سجل الموظفين'
                    : 'Auto-fetched from Employee Master'
                  : 'e.g. name@uniglobal.bh'
              }
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
            />
          </div>

          {!editingEmpId && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {duplicateAppUserMatch ? (
                <Alert
                  variant="danger"
                  title={
                    isAr
                      ? 'هذا الموظف مضاف مسبقاً كمستخدم للنظام'
                      : 'Already Added as Application User'
                  }
                >
                  {isAr
                    ? `رمز الموظف ${normalizedTypedCode} (${duplicateAppUserMatch.displayName}) مسجل بالفعل كمستخدم للنظام. لا يُسمح بتكرار المستخدمين.`
                    : `Employee Code ${normalizedTypedCode} (${duplicateAppUserMatch.displayName}) is already registered as an Application User. Duplicate user accounts are restricted — use Edit on their user row instead.`}
                </Alert>
              ) : matchedEmployeeMaster ? (
                <Alert
                  variant="success"
                  title={
                    isAr
                      ? `تم التحقق من سجل الموظفين (${matchedEmployeeMaster.employeeCode})`
                      : `Employee Available in Employee Master (${matchedEmployeeMaster.employeeCode})`
                  }
                >
                  {isAr
                    ? `تم جلب الاسم والبريد الإلكتروني ورقم الجوال تلقائياً من سجل الموظفين.`
                    : `Name (${empNameEn}) and Corporate Email (${empEmail || 'N/A'}) have been fetched automatically from Employee Master.`}
                </Alert>
              ) : typedStaffIdSuggestions.length > 0 ? (
                <div
                  style={{
                    border: '1px solid var(--ug-border-strong)',
                    borderRadius: 10,
                    background: 'var(--ug-surface)',
                    boxShadow: 'var(--ug-shadow-sm)',
                    maxHeight: 165,
                    overflowY: 'auto',
                    padding: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <div
                    style={{
                      padding: '4px 8px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: 'var(--ug-muted)',
                    }}
                  >
                    {isAr
                      ? 'اختر الموظف المطابق من سجل الموظفين:'
                      : 'Matching Employees in Employee Master (Click to select):'}
                  </div>
                  {typedStaffIdSuggestions.map((em) => {
                    const fullEn = (em.fullName || `${em.firstName} ${em.lastName}`).trim();
                    return (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => applyStaffIdLookup(em.employeeCode)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: 'transparent',
                          textAlign: 'start',
                          cursor: 'pointer',
                          color: 'var(--ug-text)',
                          fontSize: '0.82rem',
                        }}
                        onMouseEnter={(ev) => {
                          ev.currentTarget.style.background = 'var(--ug-primary-soft)';
                        }}
                        onMouseLeave={(ev) => {
                          ev.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <span>
                          <strong style={{ color: 'var(--ug-primary)' }}>{em.employeeCode}</strong> — {fullEn}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>{em.email}</span>
                      </button>
                    );
                  })}
                </div>
              ) : normalizedTypedCode ? (
                <Alert
                  variant="warning"
                  title={
                    isAr
                      ? 'الموظف غير مسجل في سجل الموظفين (Employee Master)'
                      : 'Employee Not Found in Employee Master'
                  }
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>
                      {isAr
                        ? `رمز الموظف ${normalizedTypedCode} غير مضاف في سجل الموظفين. يرجى إضافة الموظف في سجل الموظفين أولاً بنفس الرمز ثم إضافته هنا كمستخدم.`
                        : `Employee Code ${normalizedTypedCode} has not been added in Employee Master yet. Please add the employee in Employee Master & Directory first using code ${normalizedTypedCode}, then add them here as an Application User.`}
                    </span>
                    {onNavigateModule && (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setEmpModalOpen(false);
                          onNavigateModule('emp-directory');
                        }}
                      >
                        {isAr ? 'الانتقال إلى سجل الموظفين →' : 'Open Employee Master →'}
                      </Button>
                    )}
                  </div>
                </Alert>
              ) : null}

              {/* Collapsed Accordion by Default — Search Employee Master on Demand (Scalable for Thousands of Employees) */}
              <div className="ug-accordion">
                <div className="ug-accordion-item">
                  <button
                    type="button"
                    className="ug-accordion-trigger"
                    onClick={() => setEmpLookupAccordionOpen((o) => !o)}
                    style={{ padding: '9px 12px', fontSize: '0.82rem' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Search size={14} style={{ color: 'var(--ug-primary)' }} />
                      {isAr
                        ? 'البحث عن موظف متاح في سجل الموظفين (Employee Master)'
                        : 'Search Employee from Employee Master (By Name, Code, or Email)'}
                    </span>
                    <ChevronDown
                      size={15}
                      style={{
                        transform: empLookupAccordionOpen ? 'rotate(180deg)' : 'rotate(0)',
                        transition: 'transform 0.18s ease',
                      }}
                    />
                  </button>

                  {empLookupAccordionOpen && (
                    <div
                      className="ug-accordion-body"
                      style={{
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <TextInput
                        placeholder={
                          isAr
                            ? 'اكتب اسم الموظف أو الرمز الوظيفي أو البريد للبحث...'
                            : 'Type Employee Code, Name, or Email to search...'
                        }
                        value={empLookupQuery}
                        onChange={(e) => setEmpLookupQuery(e.target.value)}
                      />

                      {!trimmedAccordionQuery ? (
                        <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
                          {isAr
                            ? 'اكتب حرفاً أو رقماً واحداً على الأقل لعرض الموظفين المطابقين الغير مسجلين كمستخدمين.'
                            : 'Start typing above to search eligible Employee Master records (not yet registered as users).'}
                        </div>
                      ) : accordionSearchResults.length === 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                            fontSize: '0.8rem',
                            color: 'var(--ug-muted)',
                          }}
                        >
                          <span>
                            {isAr
                              ? 'لا يوجد موظف مطابق غير مضاف كمستخدم. يرجى إضافته في سجل الموظفين أولاً.'
                              : 'No matching unassigned employee found in Employee Master.'}
                          </span>
                          {onNavigateModule && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEmpModalOpen(false);
                                onNavigateModule('emp-directory');
                              }}
                            >
                              {isAr ? 'إضافة في سجل الموظفين →' : 'Add in Employee Master →'}
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div
                          style={{
                            maxHeight: 165,
                            overflowY: 'auto',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          {accordionSearchResults.map((em) => {
                            const fullEn = (em.fullName || `${em.firstName} ${em.lastName}`).trim();
                            return (
                              <button
                                key={em.id}
                                type="button"
                                onClick={() => {
                                  applyStaffIdLookup(em.employeeCode);
                                  setEmpLookupAccordionOpen(false);
                                  setEmpLookupQuery('');
                                }}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                  padding: '7px 10px',
                                  borderRadius: 8,
                                  border: '1px solid var(--ug-border)',
                                  background: 'var(--ug-surface)',
                                  cursor: 'pointer',
                                  textAlign: 'start',
                                  fontSize: '0.81rem',
                                  color: 'var(--ug-text)',
                                }}
                              >
                                <span>
                                  <strong style={{ color: 'var(--ug-primary)' }}>
                                    {em.employeeCode}
                                  </strong>{' '}
                                  — {fullEn}
                                </span>
                                <span style={{ fontSize: '0.74rem', color: 'var(--ug-muted)' }}>
                                  {em.email}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'اسم المستخدم (بالإنجليزية)' : 'User Name (English)'}
              required
              disabled={!editingEmpId}
              placeholder={
                !editingEmpId
                  ? isAr
                    ? 'يُجلب تلقائياً من سجل الموظفين'
                    : 'Auto-fetched from Employee Master'
                  : 'e.g. Mariam Al-Zayani'
              }
              value={empNameEn}
              onChange={(e) => setEmpNameEn(e.target.value)}
            />
            <TextInput
              label={isAr ? 'اسم المستخدم (بالعربية)' : 'User Name (Arabic)'}
              disabled={!editingEmpId}
              placeholder={
                !editingEmpId
                  ? isAr
                    ? 'يُجلب تلقائياً من سجل الموظفين'
                    : 'Auto-fetched from Employee Master'
                  : 'مثال: مريم الزياني'
              }
              value={empNameAr}
              onChange={(e) => setEmpNameAr(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'رقم الجوال المسجل (لرمز التحقق OTP)' : 'Registered Mobile Number (for OTP)'}
              placeholder="e.g. 39445566"
              value={empMobile}
              onChange={(e) => setEmpMobile(e.target.value)}
            />
            <TextInput
              label={
                editingEmpId
                  ? isAr
                    ? 'تعيين كلمة مرور جديدة (اختياري)'
                    : 'New Password (leave blank to keep current)'
                  : isAr
                  ? 'كلمة المرور المبدئية (الافتراضي: Prompt@2026)'
                  : 'Initial Password (default: Prompt@2026)'
              }
              type="password"
              placeholder={editingEmpId ? 'Leave empty to keep unchanged' : 'Prompt@2026'}
              value={empPassword}
              onChange={(e) => setEmpPassword(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            <SelectControl
              label={isAr ? 'الصلاحية في النظام' : 'System Access Role'}
              required
              searchable={false}
              clearable={false}
              options={[
                { value: 'Employee', label: 'Employee' },
                { value: 'HRManager', label: 'HR Manager' },
                { value: 'PayrollManager', label: 'Payroll Manager' },
                { value: 'SuperAdmin', label: 'SuperAdmin' },
              ]}
              value={empRole}
              onChange={(val) => {
                const r = String(val);
                setEmpRole(r);
                if (!editingEmpId) {
                  setEmpRoleTitle(
                    r === 'SuperAdmin'
                      ? 'System SuperAdmin'
                      : r === 'HRManager'
                      ? 'HR Manager'
                      : r === 'PayrollManager'
                      ? 'Payroll Specialist'
                      : 'Employee'
                  );
                }
              }}
            />
            <TextInput
              label={isAr ? 'المسمى الوظيفي' : 'Job / Role Title'}
              placeholder="e.g. Senior HR Specialist"
              value={empRoleTitle}
              onChange={(e) => setEmpRoleTitle(e.target.value)}
            />
          </div>

          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <SwitchToggle
              label={isAr ? 'السماح بتخصيص ألوان الواجهة (Customize)' : 'Allow Dashboard Theme Colour Customization'}
              checked={empCanCustomizeTheme}
              onChange={setEmpCanCustomizeTheme}
            />
            <SwitchToggle
              label={isAr ? 'حساب المستخدم نشط (مسموح له بتسجيل الدخول)' : 'User Account Active (Permitted to Sign In)'}
              checked={empIsActive}
              onChange={setEmpIsActive}
            />
            <SwitchToggle
              label={
                isAr
                  ? 'السماح بالوصول إلى بوابة الخدمة الذاتية للموظفين (ESS)'
                  : 'Allow Employee Service Portal Access (ESS)'
              }
              helpText={
                servicePortalAccessMode === 'AllByDefault'
                  ? 'Global Policy: All employees have Service Portal access by default (can still restrict individually).'
                  : 'Global Policy: Individual Permission — Employees require this toggle enabled to access the Service Portal.'
              }
              checked={empHasPortalAccess}
              onChange={setEmpHasPortalAccess}
            />
          </div>

          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8, color: 'var(--ug-text)' }}>
              {isAr ? 'الفروع المعينة للمستخدم:' : 'Assigned Branches:'}
            </div>
            <div
              style={{
                maxHeight: 200,
                overflowY: 'auto',
                border: '1px solid var(--ug-border)',
                borderRadius: 10,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                background: 'var(--ug-surface-alt)',
              }}
            >
              {branchRows
                .filter((b) => b.isActive)
                .map((b) => {
                  const checked = empBranchIds.includes(b.branchId);
                  const isDef = empDefaultBranchId === b.branchId;
                  return (
                    <div
                      key={b.branchId}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: `1px solid ${checked ? 'var(--ug-primary)' : 'var(--ug-border)'}`,
                        background: checked ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <Checkbox
                        checked={checked}
                        onChange={(nextChecked) => {
                          setEmpBranchIds((prev) => {
                            const updated = nextChecked
                              ? [...prev, b.branchId]
                              : prev.filter((id) => id !== b.branchId);
                            if (!nextChecked && empDefaultBranchId === b.branchId) {
                              setEmpDefaultBranchId(null);
                            }
                            return updated;
                          });
                        }}
                        label={`${b.branchName} (${b.branchCode}) — ${b.companyName}`}
                      />
                      {checked && (
                        <Button
                          type="button"
                          size="sm"
                          variant={isDef ? 'primary' : 'secondary'}
                          onClick={() => setEmpDefaultBranchId(isDef ? null : b.branchId)}
                        >
                          {isDef ? (isAr ? 'الافتراضي ★' : 'Default ★') : isAr ? 'تعيين كافتراضي' : 'Set Default'}
                        </Button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </Modal>

      {/* ====================================================================
          MODAL 5: DELETE BRANCH CONFIRMATION
          ==================================================================== */}
      <Modal
        open={Boolean(deleteBranchTarget)}
        onClose={() => setDeleteBranchTarget(null)}
        title={isAr ? 'تأكيد حذف الفرع' : 'Confirm Delete Branch'}
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeleteBranchTarget(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deletingBranch}
              icon={<Trash2 size={14} />}
              onClick={handleConfirmDeleteBranch}
            >
              {deletingBranch ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'تأكيد الحذف' : 'Delete Branch'}
            </Button>
          </>
        }
      >
        {deleteBranchTarget && (
          <div style={{ fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--ug-text)' }}>
            {isAr ? (
              <>
                هل أنت متأكد من حذف الفرع <strong>{deleteBranchTarget.branchName}</strong> (
                <code>{deleteBranchTarget.branchCode}</code>)؟ سيتم إزالة جميع تعيينات المستخدمين المرتبطة بهذا الفرع.
              </>
            ) : (
              <>
                Are you sure you want to delete branch <strong>{deleteBranchTarget.branchName}</strong> (
                <code>{deleteBranchTarget.branchCode}</code>)? All user branch allocations linked to this branch will also be removed.
              </>
            )}
          </div>
        )}
      </Modal>

      {/* ====================================================================
          MODAL 6: DELETE USER CONFIRMATION
          ==================================================================== */}
      <Modal
        open={Boolean(deleteEmpTarget)}
        onClose={() => setDeleteEmpTarget(null)}
        title={isAr ? 'تأكيد حذف المستخدم' : 'Confirm Delete User'}
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeleteEmpTarget(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deletingEmp}
              icon={<Trash2 size={14} />}
              onClick={handleConfirmDeleteEmployee}
            >
              {deletingEmp ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'تأكيد الحذف' : 'Delete User'}
            </Button>
          </>
        }
      >
        {deleteEmpTarget && (
          <div style={{ fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--ug-text)' }}>
            {isAr ? (
              <>
                هل أنت متأكد من حذف المستخدم <strong>{deleteEmpTarget.displayName}</strong> (
                <code>{deleteEmpTarget.staffId}</code>)؟
              </>
            ) : (
              <>
                Are you sure you want to permanently delete user{' '}
                <strong>{deleteEmpTarget.displayName}</strong> (<code>{deleteEmpTarget.staffId}</code>)? Tip: Use{' '}
                <strong>Disable</strong> instead if you only want to suspend sign-in access temporarily.
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ApplicationSettingsPage;
