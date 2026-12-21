import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  PasswordResetOtpModal,
  PromptLogo,
  SwitchToggle,
  UniGlobalLoader,
  UserRole,
  formatAppDateValue,
  formatAppTimeValue,
  AppDateFormat,
  GulfTimeZoneId,
  useTheme,
  useToast,
} from '@controls';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  IdCard,
  Lock,
  Mail,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  User,
  Users,
} from 'lucide-react';
import {
  AllocatedBranchItem,
  AuthenticatedUserResponse,
  OtpIdentifyResponse,
  OtpSendResponse,
  identifyStaffForOtpApi,
  loginWithPasswordApi,
  sendOtpChallengeApi,
  updateUserSessionPreferencesApi,
  verifyOtpChallengeApi,
} from '../services/authConfigApi';

export interface AuthenticatedSession {
  userDbId: number;
  userId: string;
  email: string;
  displayName: string;
  displayNameAr: string;
  roleTitle: string;
  role: UserRole;
  rawRole: string;
  canCustomizeTheme: boolean;
  hasServicePortalAccess?: boolean;
  servicePortalAccessMode?: string;
  preferredColorHex?: string | null;
  defaultBranchId?: number | null;
  branchId: number;
  branchCode: string;
  branchName: string;
  branchNameAr: string;
  companyId: number;
  companyCode: string;
  companyName: string;
  companyNameAr: string;
  allocatedBranches: AllocatedBranchItem[];
  targetMenuId: string;
  accentHex: string;
}

interface LoginScreensPageProps {
  onAuthenticated: (session: AuthenticatedSession) => void;
}

interface HrModuleDescriptor {
  id: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
  icon: React.ReactNode;
  getLiveStat: (counts: {
    activeCompanies: number;
    activeBranches: number;
    activeBusinessUnits: number;
    activeUsers: number;
  }, isAr: boolean) => string;
}

/**
 * Client CR 1.2 & 1.3:
 * - Attendance tab removed (moved to "Open Attendance Check-In immediately" toggle in form)
 * - Open Module button removed from all tabs
 * - Live counts computed from SQL Server (Companies, Branches, Business Units)
 */
const STUDIO_MODULES: HrModuleDescriptor[] = [
  {
    id: 'employees',
    title: 'Employees',
    titleAr: 'الموظفون',
    desc: 'Unified digital personnel files, CPR/Passport expiry alerts, and multi-branch workforce management.',
    descAr: 'ملفات الموظفين الرقمية الموحدة، تنبيهات انتهاء البطاقة السكانية والجواز، وإدارة الفروع.',
    icon: <Users size={16} />,
    getLiveStat: (c, isAr) =>
      isAr
        ? `${c.activeCompanies} شركات · ${c.activeBusinessUnits} وحدات عمل`
        : `${c.activeCompanies} Companies · ${c.activeBusinessUnits} Business Units`,
  },
  {
    id: 'leave',
    title: 'Leave',
    titleAr: 'الإجازات',
    desc: 'Annual, sick, maternity, Hajj, and air-ticket accruals with multi-level manager approval routing.',
    descAr: 'الإجازات السنوية والمرضية والحج وتذاكر السفر مع مسارات اعتماد متعددة المستويات.',
    icon: <CalendarCheck2 size={16} />,
    getLiveStat: (c, isAr) =>
      isAr ? `${c.activeBranches} فروع نشطة` : `${c.activeBranches} Active Branches`,
  },
  {
    id: 'payroll',
    title: 'Payroll',
    titleAr: 'الرواتب',
    desc: 'Bahrain SIO / GOSI statutory contributions, WPS bank files, EOSB indemnity, and PROMPT ERP journal sync.',
    descAr: 'مساهمات التأمينات الاجتماعية، ملفات حماية الأجور WPS، مكافأة نهاية الخدمة والربط مع PROMPT ERP.',
    icon: <CreditCard size={16} />,
    getLiveStat: (c, isAr) =>
      isAr
        ? `${c.activeCompanies} سجلات تجارية · دقة 3 خانات`
        : `${c.activeCompanies} Legal Entities · WPS & EOSB`,
  },
  {
    id: 'self-service',
    title: 'Self-Service',
    titleAr: 'الخدمة الذاتية',
    desc: 'Mobile-ready payslips, leave applications, HR salary certificates, and document renewal requests.',
    descAr: 'قسائم الرواتب عبر الجوال، طلبات الإجازة، شهادات الراتب وتحديث الوثائق.',
    icon: <Smartphone size={16} />,
    getLiveStat: (c, isAr) =>
      isAr ? `${c.activeUsers} حسابات مفعلة` : `${c.activeUsers} Active Staff Accounts`,
  },
  {
    id: 'recruitment',
    title: 'Recruitment & KPI',
    titleAr: 'التوظيف والأداء',
    desc: 'Manpower requisitions, structured candidate pipelines, probation reviews, and weighted KPI appraisals.',
    descAr: 'طلبات التوظيف، متابعة المرشحين، تقييم فترة التجربة ومؤشرات الأداء الرئيسية.',
    icon: <Award size={16} />,
    getLiveStat: (c, isAr) =>
      isAr ? `${c.activeBusinessUnits} وحدات عمل` : `${c.activeBusinessUnits} Business Units`,
  },
];

const REMEMBERED_STAFF_KEY = 'prompt_hrms_remembered_staff_id';

function getRememberedStaffId(fallback: string): string {
  try {
    const raw = (localStorage.getItem(REMEMBERED_STAFF_KEY) || '').trim();
    if (!raw || raw.toLowerCase() === 'undefined' || raw.toLowerCase() === 'null') {
      localStorage.removeItem(REMEMBERED_STAFF_KEY);
      return fallback;
    }
    return raw;
  } catch {
    return fallback;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(158, 0, 126, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function darkenHex(hex: string, factor = 0.14): string {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean.padEnd(6, '0').slice(0, 6), 16);
  if (Number.isNaN(num)) return '#820068';
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - factor)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - factor)));
  const b = Math.max(0, Math.round((num & 255) * (1 - factor)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/* ============================================================================
   POST-SIGN-IN BRANCH SELECTION SCREEN (Client Follow-up CR 9.1 & PROMPT ERP Fig 9-A)
   - Shown ONLY on first sign-in or when user has no valid default branch saved
   - 2+ branches: opens with NO branch selected and Confirm disabled
   - 1 branch: opens with that single branch pre-selected and Confirm active
   - Includes Search box, branch code, name, company logo, and no "Remember my choice"
   ============================================================================ */
export interface BranchSelectionScreenProps {
  user: AuthenticatedUserResponse;
  openAttendanceImmediately: boolean;
  brandHex: string;
  brandDarkHex?: string;
  onBranchConfirmed: (branch: AllocatedBranchItem, rememberChoice?: boolean) => void;
  onCancelSignOut: () => void;
}

export const BranchSelectionScreen: React.FC<BranchSelectionScreenProps> = ({
  user,
  openAttendanceImmediately,
  brandHex,
  brandDarkHex,
  onBranchConfirmed,
  onCancelSignOut,
}) => {
  const { language, getDefaultText, formatCopyrightLine } = useTheme();
  const isAr = language === 'ar';
  const effectiveDarkHex = brandDarkHex || getDefaultText('DEFAULT_BRAND_DARK_COLOR', '#78005F');

  // CR 9.1.3 & 9.1.4:
  // - Only 1 allocated branch -> pre-selected by default (Confirm active)
  // - 2+ allocated branches -> nothing pre-selected (Confirm disabled until user clicks a branch)
  const initialBranchId = useMemo<number | null>(() => {
    if (user.allocatedBranches.length === 1) {
      return user.allocatedBranches[0].branchId;
    }
    return null;
  }, [user.allocatedBranches]);

  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(initialBranchId);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setSelectedBranchId(initialBranchId);
  }, [initialBranchId]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return user.allocatedBranches;
    return user.allocatedBranches.filter(
      (b) =>
        b.branchCode.toLowerCase().includes(q) ||
        b.branchName.toLowerCase().includes(q) ||
        (b.branchNameAr && b.branchNameAr.toLowerCase().includes(q)) ||
        b.companyName.toLowerCase().includes(q) ||
        (b.companyNameAr && b.companyNameAr.toLowerCase().includes(q)) ||
        (b.city && b.city.toLowerCase().includes(q))
    );
  }, [user.allocatedBranches, searchQuery]);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBranchId === null) return;
    const chosen = user.allocatedBranches.find((b) => b.branchId === selectedBranchId);
    if (chosen) {
      onBranchConfirmed(chosen, false);
    }
  };

  return (
    <div
      className="ug-login-scope"
      style={{
        ['--ug-primary' as string]: brandHex,
        ['--ug-primary-hover' as string]: effectiveDarkHex,
        ['--ug-primary-soft' as string]: hexToRgba(brandHex, 0.1),
        ['--ug-active-bg' as string]: brandHex,
        ['--ug-auth-brand' as string]: brandHex,
        ['--ug-auth-brand-dark' as string]: effectiveDarkHex,
        ['--ug-auth-brand-shadow' as string]: `0 8px 16px ${hexToRgba(brandHex, 0.24)}`,
        background: '#F8FAFC',
        justifyContent: 'space-between',
        padding: '24px 18px',
      }}
    >
      {/* Top Header */}
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <PromptLogo variant="color" height={34} surface="login" />
        <button
          type="button"
          onClick={onCancelSignOut}
          title={isAr ? 'تبديل الحساب' : 'Signed in — click to cancel / switch account'}
          style={{
            width: 42,
            height: 42,
            borderRadius: '50%',
            border: 'none',
            background: hexToRgba(brandHex, 0.12),
            color: brandHex,
            fontWeight: 800,
            fontSize: '0.92rem',
            cursor: 'pointer',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {getInitials(user.displayName)}
        </button>
      </div>

      {/* Main Branch Selection Card — Matches PROMPT ERP Figure 9-A */}
      <form
        onSubmit={handleConfirm}
        className="ug-login-fade-panel"
        style={{
          width: '100%',
          maxWidth: 520,
          margin: '18px auto',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 16,
          padding: '28px 24px',
          boxShadow: '0 16px 40px rgba(15, 23, 42, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              margin: '0 auto 10px',
              borderRadius: 12,
              background: hexToRgba(brandHex, 0.09),
              color: brandHex,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Building2 size={26} />
          </div>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#637381', marginBottom: 4 }}>
            {getDefaultText('COMPANY_NAME', 'UniGlobal Consultancy Services W.L.L.')}
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: '#1C252E' }}>
            {isAr ? 'اختر الفرع الخاص بك' : 'Select your branch'}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: '#637381' }}>
            {isAr
              ? 'اختر الفرع للمتابعة إلى النظام'
              : 'Select your branch to continue'}
          </p>
        </div>

        {/* Search Box (Client CR 9.1.2 & PROMPT ERP Figure 9-A) */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              insetInlineStart: 14,
              color: '#919EAB',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            className="ug-input"
            style={{ width: '100%', paddingInlineStart: 38, minHeight: 44, borderRadius: 8 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isAr ? 'بحث برمز أو اسم الفرع...' : 'Search'}
            aria-label={isAr ? 'بحث في الفروع المخصصة' : 'Search allocated branches'}
          />
        </div>

        <div
          role="radiogroup"
          aria-label="Allocated branches"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            maxHeight: 280,
            overflowY: 'auto',
            paddingInlineEnd: 2,
          }}
        >
          {filteredBranches.length === 0 ? (
            <div
              style={{
                padding: '18px 14px',
                textAlign: 'center',
                borderRadius: 10,
                border: '1px dashed #CBD5E1',
                color: '#637381',
                fontSize: '0.88rem',
              }}
            >
              {isAr ? 'لا توجد فروع مطابقة للبحث.' : 'No allocated branches match your search.'}
            </div>
          ) : (
            filteredBranches.map((br) => {
              const selected = br.branchId === selectedBranchId;
              return (
                <button
                  key={br.branchId}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSelectedBranchId(br.branchId)}
                  style={{
                    width: '100%',
                    textAlign: 'start',
                    padding: '13px 16px',
                    borderRadius: 10,
                    border: selected ? `2px solid ${brandHex}` : '1px solid #E2E8F0',
                    background: selected ? hexToRgba(brandHex, 0.05) : '#FFFFFF',
                    cursor: 'pointer',
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr auto',
                    alignItems: 'center',
                    gap: 14,
                    transition: 'all 0.16s ease',
                  }}
                >
                  {/* Branch Code Column (PROMPT ERP Fig 9-A) */}
                  <span
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      color: selected ? brandHex : '#475569',
                      background: selected ? hexToRgba(brandHex, 0.12) : '#F1F5F9',
                      padding: '4px 8px',
                      borderRadius: 6,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {br.branchCode}
                  </span>

                  {/* Branch & Company Name */}
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <strong
                      style={{
                        fontSize: '0.94rem',
                        color: '#1C252E',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isAr && br.branchNameAr ? br.branchNameAr : br.branchName}
                    </strong>
                    <span
                      style={{
                        fontSize: '0.8rem',
                        color: '#637381',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isAr && br.companyNameAr ? br.companyNameAr : br.companyName}
                    </span>
                  </span>

                  {/* Branch / Company Logo Badge (PROMPT ERP Fig 9-A) */}
                  <span
                    aria-hidden="true"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      border: selected ? `2px solid ${brandHex}` : '1px solid #E2E8F0',
                      background: '#F8FAFC',
                      display: 'grid',
                      placeItems: 'center',
                      color: brandHex,
                      fontWeight: 800,
                      fontSize: '0.72rem',
                      flexShrink: 0,
                    }}
                  >
                    {br.companyCode || 'UG'}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Confirm Button — Disabled until a branch is selected (CR 7.4 & 9.1.3) */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={selectedBranchId === null}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          {isAr ? 'تأكيد' : 'Confirm'}
        </Button>

        <div style={{ textAlign: 'center', fontSize: '0.79rem', color: '#637381', lineHeight: 1.45 }}>
          {openAttendanceImmediately && typeof window !== 'undefined' && window.innerWidth <= 900
            ? isAr
              ? 'سيتم فتح شاشة تسجيل الحضور مباشرة. يمكنك تعيين الفرع الافتراضي عبر النجمة (★) في الترويسة.'
              : 'Opens Attendance Check-In next. Use the ★ star in the header branch menu to set your default branch.'
            : isAr
            ? 'بعد الدخول يمكنك تبديل الفرع أو تثبيت الفرع الافتراضي عبر النجمة (★) في أعلى الشاشة.'
            : 'Once inside, use the header branch dropdown ★ star to set your default branch for future sign-ins.'}
        </div>
      </form>

      {/* Consistent DB Copyright Line — Single Line on Desktop */}
      <div
        className="ug-login-copyright-line"
        style={{
          width: '100%',
          margin: '0 auto',
          textAlign: 'center',
          color: '#637381',
          lineHeight: 1.5,
        }}
      >
        {formatCopyrightLine()}
      </div>
    </div>
  );
};

/* ============================================================================
   APPROVED PRODUCTION SIGN-IN SCREEN — STUDIO SPLIT (Client CR 1.1 – 6.2)
   ============================================================================ */
export const LoginScreensPage: React.FC<LoginScreensPageProps> = ({ onAuthenticated }) => {
  const {
    language,
    setLanguage,
    setUserRole,
    setThemeMode,
    setPrimaryColor,
    setScrollbarColor,
    liveSystemCounts,
    getDefaultText,
    formatCopyrightLine,
  } = useTheme();
  const toast = useToast();
  const isAr = language === 'ar';

  // Brand colours & regional format strictly from dbo.SystemDefaultValues (Client CR 1.1, 2.1, 2.7, 4.1, 7.4, 12)
  const signInBrandHex = getDefaultText('DEFAULT_BRAND_COLOR', '#9E007E');
  const signInBrandDarkHex = getDefaultText('DEFAULT_BRAND_DARK_COLOR', '#78005F');
  const signInGradEndHex = getDefaultText('DEFAULT_BRAND_GRADIENT_END', '#B02E8C');
  const defaultTz = (getDefaultText('DEFAULT_TIMEZONE', 'Asia/Bahrain') || 'Asia/Bahrain') as GulfTimeZoneId;
  const defaultDateFmt = (getDefaultText('DEFAULT_DATE_FORMAT', 'DD-MM-YYYY') || 'DD-MM-YYYY') as AppDateFormat;
  const productName = getDefaultText('PRODUCT_NAME', 'PROMPT HRMS');
  const chipsRowRef = useRef<HTMLDivElement | null>(null);

  // Left Panel Module Spotlight (No Attendance tab, No Open Module button — CR 1.2 & 1.3)
  const [activeModuleId, setActiveModuleId] = useState<string>('employees');
  const activeModule = useMemo(
    () => STUDIO_MODULES.find((m) => m.id === activeModuleId) ?? STUDIO_MODULES[0],
    [activeModuleId]
  );

  // Auth Tabs: 'password' | 'otp'
  const [authTab, setAuthTab] = useState<'password' | 'otp'>('password');

  // Password Form State (CR 2.8 & 2.9)
  const [userId, setUserId] = useState<string>(
    () => getRememberedStaffId('ADMIN-01')
  );
  const [password, setPassword] = useState<string>('Prompt@2026');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [openAttendanceCheckIn, setOpenAttendanceCheckIn] = useState<boolean>(false); // Off by default (CR 2.8.2)
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  // 3-Step One-Time Code State (CR 3.1 & 3.2 — Server-Masked Details)
  const [otpStep, setOtpStep] = useState<1 | 2 | 3>(1);
  const [otpStaffIdentifier, setOtpStaffIdentifier] = useState<string>(
    () => getRememberedStaffId('EMP-1012')
  );
  const [otpIdentified, setOtpIdentified] = useState<OtpIdentifyResponse | null>(null);
  const [otpSentInfo, setOtpSentInfo] = useState<OtpSendResponse | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpCountdown, setOtpCountdown] = useState<number>(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Post-Sign-In Pending Multi-Branch User (CR 5.1)
  const [pendingBranchUser, setPendingBranchUser] = useState<AuthenticatedUserResponse | null>(null);

  // Forgot Password Modal
  const [forgotOpen, setForgotOpen] = useState<boolean>(false);

  // Live Clock for Date + TimeZone + Time (CR 2.1)
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setLiveNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const t = window.setTimeout(() => setOtpCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [otpCountdown]);

  const liveClockDisplay = useMemo(() => {
    const datePart = formatAppDateValue(liveNow, defaultDateFmt, defaultTz);
    const timePart = formatAppTimeValue(liveNow, '12h', defaultTz, true);
    return { datePart, tzPart: defaultTz, timePart };
  }, [liveNow, defaultDateFmt, defaultTz]);

  // Finalize session after branch resolution (auto-selected for 1 branch, or chosen on Select branch screen for 2+ branches)
  const finalizeSessionWithBranch = async (
    authUser: AuthenticatedUserResponse,
    selectedBranch: AllocatedBranchItem,
    rememberBranchChoice: boolean
  ) => {
    const mappedUiRole: UserRole = authUser.role === 'SuperAdmin' ? 'SuperAdmin' : 'User';
    setUserRole(mappedUiRole);

    // Client CR 5.2: Apply user's permitted colour AFTER sign-in; otherwise default #9E007E
    const userHex =
      authUser.canCustomizeTheme && authUser.preferredColorHex
        ? authUser.preferredColorHex
        : signInBrandHex;
    setThemeMode('single');
    setPrimaryColor(userHex);
    setScrollbarColor(userHex);

    // Client CR 2.8, 5.4 & Follow-up CR 7.3:
    // "Open Attendance Check-In immediately" applies ONLY on mobile viewports (<= 900px)
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 900;
    const resolvedTargetMenu =
      openAttendanceCheckIn && isMobileViewport
        ? 'att-biometric'
        : authUser.lastVisitedMenuId || 'dashboard';

    if (rememberBranchChoice) {
      await updateUserSessionPreferencesApi(authUser.userId, {
        preferredBranchId: selectedBranch.branchId,
      });
    }

    const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
    toast.success(
      isAr ? `مرحباً، ${authUser.displayNameAr || authUser.displayName}` : `Welcome, ${authUser.displayName}`,
      `${selectedBranch.companyName} ${sep} ${selectedBranch.branchName}`
    );

    onAuthenticated({
      userDbId: authUser.userDbId,
      userId: authUser.userId,
      email: authUser.email,
      displayName: authUser.displayName,
      displayNameAr: authUser.displayNameAr || authUser.displayName,
      roleTitle: authUser.roleTitle,
      role: mappedUiRole,
      rawRole: authUser.role,
      canCustomizeTheme: authUser.canCustomizeTheme,
      hasServicePortalAccess: authUser.hasServicePortalAccess ?? true,
      servicePortalAccessMode: authUser.servicePortalAccessMode,
      preferredColorHex: authUser.preferredColorHex,
      defaultBranchId: authUser.preferredBranchId ?? null,
      branchId: selectedBranch.branchId,
      branchCode: selectedBranch.branchCode,
      branchName: selectedBranch.branchName,
      branchNameAr: selectedBranch.branchNameAr || selectedBranch.branchName,
      companyId: selectedBranch.companyId,
      companyCode: selectedBranch.companyCode,
      companyName: selectedBranch.companyName,
      companyNameAr: selectedBranch.companyNameAr || selectedBranch.companyName,
      allocatedBranches: authUser.allocatedBranches,
      targetMenuId: resolvedTargetMenu,
      accentHex: userHex,
    });
  };

  // Post-auth Branch Allocation Router (Follow-up CR 9.1.1 – 9.1.6 & 9.2.4)
  const routeAuthenticatedUser = async (authUser: AuthenticatedUserResponse) => {
    const branches = authUser.allocatedBranches || [];
    if (branches.length === 0) {
      // CR 9.1.5 / 5.1.4: User has NO branch assigned in SQL Server -> block sign-in
      setFormError(
        isAr
          ? 'لا يوجد أي فرع مخصص لحسابك. يرجى التواصل مع مسؤول النظام.'
          : 'No branch is assigned to your account. Please contact your administrator.'
      );
      return;
    }

    // CR 9.1.1, 9.1.6 & 9.2.4:
    // If user has a valid saved Default Branch that is still allocated to them -> open directly without selection screen!
    const savedDefaultBranch = authUser.preferredBranchId
      ? branches.find((b) => b.branchId === authUser.preferredBranchId)
      : undefined;

    if (savedDefaultBranch) {
      await finalizeSessionWithBranch(authUser, savedDefaultBranch, false);
      return;
    }

    // First sign-in or no default branch set (or default branch was removed from allocation):
    // Show Select your branch screen (1 branch = pre-selected & Confirm active; 2+ branches = nothing selected & Confirm disabled)
    setPendingBranchUser(authUser);
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = userId.trim();
    if (!cleanId) {
      setFormError(isAr ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني.' : 'Please enter your User ID or Email.');
      return;
    }
    if (!password) {
      setFormError(isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your Password.');
      return;
    }

    setFormError('');
    setIsAuthenticating(true);
    try {
      const authUser = await loginWithPasswordApi(cleanId, password);
      if (rememberMe && authUser?.userId && authUser.userId !== 'undefined') {
        localStorage.setItem(REMEMBERED_STAFF_KEY, authUser.userId);
      } else {
        localStorage.removeItem(REMEMBERED_STAFF_KEY);
      }
      await routeAuthenticatedUser(authUser);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid User ID / Email or Password.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // OTP Step 1 -> Step 2 (Server-Side Masking Lookup)
  const handleOtpIdentifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = otpStaffIdentifier.trim();
    if (!cleanId) {
      setFormError(isAr ? 'يرجى إدخال الرقم الوظيفي أو البريد الإلكتروني.' : 'Please enter your Staff ID or Email.');
      return;
    }

    setFormError('');
    setIsAuthenticating(true);
    try {
      const masked = await identifyStaffForOtpApi(cleanId);
      setOtpIdentified(masked);
      setOtpStep(2);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No active staff record was found for that Staff ID or Email.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  // OTP Step 2 -> Step 3 (Send Code strictly to Registered Mobile)
  const handleOtpSendCode = async () => {
    if (!otpIdentified || !otpIdentified.hasRegisteredMobile) return;
    setFormError('');
    setIsAuthenticating(true);
    try {
      const sent = await sendOtpChallengeApi(otpIdentified.lookupToken);
      setOtpSentInfo(sent);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpCountdown(sent.resendCooldownSeconds || 30);
      setOtpStep(3);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleOtpDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = [...otpDigits];
      chars.forEach((ch, i) => {
        if (idx + i < 6) next[idx + i] = ch;
      });
      setOtpDigits(next);
      otpRefs.current[Math.min(5, idx + chars.length)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  // OTP Step 3 -> Verify & Sign In
  const handleOtpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSentInfo) return;
    const code = otpDigits.join('');
    if (code.length < 6) {
      setFormError(isAr ? 'يرجى إدخال الرمز المكون من 6 أرقام.' : 'Please enter the 6-digit verification code.');
      return;
    }

    setFormError('');
    setIsAuthenticating(true);
    try {
      const authUser = await verifyOtpChallengeApi(otpSentInfo.challengeToken, code);
      await routeAuthenticatedUser(authUser);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid or expired verification code.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Render Post-Sign-In Branch Selection Screen on first sign-in / when no default branch is saved (CR 9.1)
  if (pendingBranchUser) {
    return (
      <BranchSelectionScreen
        user={pendingBranchUser}
        openAttendanceImmediately={openAttendanceCheckIn}
        brandHex={signInBrandHex}
        brandDarkHex={signInBrandDarkHex}
        onBranchConfirmed={(branch, remember) =>
          finalizeSessionWithBranch(pendingBranchUser, branch, Boolean(remember))
        }
        onCancelSignOut={() => setPendingBranchUser(null)}
      />
    );
  }

  // Scoped tokens: Sign-In uses DB brand tokens #9E007E / #78005F & WCAG AA gradient #9E007E -> #B02E8C (CR 1.1, 7.4, 12)
  const heroBgGradient = `linear-gradient(135deg, ${signInBrandHex} 0%, ${signInGradEndHex} 100%)`;
  const scopedVars: React.CSSProperties = {
    ['--ug-primary' as string]: signInBrandHex,
    ['--ug-primary-hover' as string]: signInBrandDarkHex,
    ['--ug-primary-soft' as string]: hexToRgba(signInBrandHex, 0.11),
    ['--ug-active-bg' as string]: signInBrandHex,
    ['--ug-auth-brand' as string]: signInBrandHex,
    ['--ug-auth-brand-dark' as string]: signInBrandDarkHex,
    ['--ug-auth-brand-shadow' as string]: `0 8px 16px ${hexToRgba(signInBrandHex, 0.24)}`,
  };

  const formatCountdown = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const isCompactMobileOtpStep = authTab === 'otp' && otpStep > 1;

  return (
    <div className="ug-login-scope" style={scopedVars}>
      {isAuthenticating && (
        <UniGlobalLoader
          overlay
          brand="prompt"
          size="lg"
          label={isAr ? 'جاري التحقق من بيانات الدخول...' : `Signing in to ${productName}...`}
        />
      )}

      <div className="ug-login-studio-grid">
        {/* ==================================================================
            LEFT PANEL (Desktop Split Hero + Compact Mobile First-Screen Header)
            Lighter gradient #9E007E -> #C84AA5 (Client CR 1.1 – 1.4, 6.1, 6.2)
            ================================================================== */}
        <aside className="ug-login-studio-hero" style={{ background: heroBgGradient }}>
          {/* Decorative Soft Concentric Rings */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              width: 480,
              height: 480,
              borderRadius: '50%',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              insetInlineEnd: -160,
              top: -150,
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              width: 300,
              height: 300,
              borderRadius: '50%',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              insetInlineEnd: -70,
              top: -60,
              pointerEvents: 'none',
            }}
          />

          {/* Top Logo + Suite Version (Desktop) / Language Pill (Mobile) */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <PromptLogo variant="white" height={40} badgeText="HRMS" surface="login" />

            <span
              className="ug-login-desktop-only"
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              {getDefaultText('SUITE_VERSION_LABEL', 'UG Suite · v2.0')}
            </span>

            {/* Mobile compact language switch */}
            <button
              type="button"
              className="ug-login-mobile-only"
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              style={{
                alignItems: 'center',
                gap: 5,
                padding: '5px 11px',
                borderRadius: 999,
                border: '1px solid rgba(255, 255, 255, 0.34)',
                background: 'rgba(255, 255, 255, 0.14)',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Globe size={13} />
              {isAr ? 'EN' : 'عربي'}
            </button>
          </div>

          {/* Mobile Date + TimeZone + Live Time Pill (Matches Mobile Screens 1–4) */}
          <div
            className="ug-login-mobile-only"
            style={{
              position: 'relative',
              alignSelf: 'flex-start',
              alignItems: 'center',
              gap: 6,
              padding: '4px 11px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.16)',
              fontSize: '0.76rem',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <Clock size={12} />
            <span>
              {liveClockDisplay.datePart} ({liveClockDisplay.tzPart}) ·{' '}
              <strong>{liveClockDisplay.timePart}</strong>
            </span>
          </div>

          {/* Hero Content: Full on Desktop; Compact 1-line + horizontal chips on Mobile Password tab */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              maxWidth: 560,
            }}
          >
            <span
              className="ug-login-desktop-only"
              style={{
                fontSize: '0.78rem',
                fontWeight: 800,
                letterSpacing: '1.5px',
                textTransform: 'uppercase',
                opacity: 0.92,
              }}
            >
              {getDefaultText('SIGNIN_HERO_EYEBROW', 'PROMPT HRMS · ENTERPRISE PEOPLE SUITE')}
            </span>

            {!isCompactMobileOtpStep && (
              <h2
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.38rem, 2.4vw, 2.42rem)',
                  fontWeight: 800,
                  lineHeight: 1.2,
                  letterSpacing: '-0.4px',
                }}
              >
                {getDefaultText('SIGNIN_HERO_HEADLINE', 'People, pay and attendance – in one place.')}
              </h2>
            )}

            <p
              className="ug-login-desktop-only"
              style={{
                margin: 0,
                fontSize: '0.98rem',
                lineHeight: 1.55,
                opacity: 0.95,
              }}
            >
              {getDefaultText(
                'SIGNIN_HERO_SUBLINE',
                'Employee records, attendance, leave, payroll and self-service, in English and Arabic. Runs standalone or seamlessly inside PROMPT ERP.'
              )}
            </p>

            {/* 5 Module Tabs (Horizontal scroll with clear sideways scroll indicator on mobile — CR 8.1) */}
            {authTab === 'password' && (
              <div className="ug-login-hero-chips-wrap">
                <div
                  ref={chipsRowRef}
                  className="ug-login-hero-chips-row"
                  role="tablist"
                  aria-label="Product modules"
                >
                  {STUDIO_MODULES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={activeModuleId === m.id}
                      className={`ug-login-hero-chip ${activeModuleId === m.id ? 'active' : ''}`}
                      onClick={() => setActiveModuleId(m.id)}
                    >
                      {m.icon}
                      {isAr ? m.titleAr : m.title}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="ug-login-mobile-only"
                  aria-label={isAr ? 'تمرير وحدات النظام' : 'Scroll more modules'}
                  onClick={() => {
                    chipsRowRef.current?.scrollBy({
                      left: isAr ? -140 : 140,
                      behavior: 'smooth',
                    });
                  }}
                  style={{
                    position: 'absolute',
                    insetInlineEnd: -2,
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: '1px solid rgba(255, 255, 255, 0.45)',
                    background: 'rgba(120, 0, 95, 0.88)',
                    color: '#ffffff',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.22)',
                  }}
                >
                  {isAr ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
                </button>
              </div>
            )}

            {/* Desktop Module Description Card (Open Module button removed per CR 1.2; Live DB counts per CR 1.4) */}
            <div
              className="ug-login-desktop-only"
              style={{
                marginTop: 4,
                padding: '16px 18px',
                borderRadius: 16,
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                backdropFilter: 'blur(8px)',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                {activeModule.icon}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '1rem' }}>
                    {isAr ? activeModule.titleAr : activeModule.title}
                  </strong>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: 'rgba(255, 255, 255, 0.22)',
                      fontWeight: 700,
                    }}
                  >
                    {activeModule.getLiveStat(liveSystemCounts, isAr)}
                  </span>
                </div>
                <div style={{ fontSize: '0.86rem', opacity: 0.95, marginTop: 4, lineHeight: 1.45 }}>
                  {isAr ? activeModule.descAr : activeModule.desc}
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Left Panel Security Line ONLY — Duplicate copyright removed per Follow-up CR 7.1 */}
          <div
            className="ug-login-desktop-only"
            style={{
              position: 'relative',
              flexDirection: 'column',
              gap: 6,
              fontSize: '0.8rem',
              opacity: 0.94,
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, opacity: 0.92 }}>
              <ShieldCheck size={14} />
              <span>
                {getDefaultText(
                  'SECURITY_BADGE_LINE',
                  'TLS 1.3 Encrypted · SQL Server 2022 Audit Ready'
                )}
              </span>
            </div>
          </div>
        </aside>

        {/* ==================================================================
            RIGHT PANEL (Sign-In Form — Exact Field Order CR 2.1 – 2.9 & 3.1 – 3.2)
            ================================================================== */}
        <section className="ug-login-studio-form-pane">
          {/* Desktop Top Row: Date + TimeZone + Live Time (CR 2.1) + Language Switch (CR 2.2 label removed) */}
          <div
            className="ug-login-desktop-only"
            style={{
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '6px 12px',
                borderRadius: 999,
                background: hexToRgba(signInBrandHex, 0.08),
                color: signInBrandHex,
                fontSize: '0.82rem',
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <Clock size={14} />
              <span>
                {liveClockDisplay.datePart} ({liveClockDisplay.tzPart}) · {liveClockDisplay.timePart}
              </span>
            </span>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Globe size={14} />}
              onClick={() => setLanguage(isAr ? 'en' : 'ar')}
            >
              {isAr ? 'English' : 'العربية'}
            </Button>
          </div>

          {/* Center Form Container */}
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              margin: '0 auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {/* Show main heading + Password | One-Time Code tabs on Password or OTP Step 1 */}
            {(authTab === 'password' || otpStep === 1) && (
              <>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 'clamp(1.42rem, 2.2vw, 1.85rem)',
                    fontWeight: 800,
                    color: '#1C252E',
                    letterSpacing: '-0.3px',
                  }}
                >
                  {isAr ? 'تسجيل الدخول إلى حسابك' : 'Sign in to your account'}
                </h1>

                <div className="ug-login-seg-tabs" role="tablist" aria-label="Sign-in method">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'password'}
                    className={`ug-login-seg-tab ${authTab === 'password' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthTab('password');
                      setFormError('');
                    }}
                  >
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'otp'}
                    className={`ug-login-seg-tab ${authTab === 'otp' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthTab('otp');
                      setOtpStep(1);
                      setFormError('');
                    }}
                  >
                    {isAr ? 'رمز لمرة واحدة' : 'One-Time Code'}
                  </button>
                </div>
              </>
            )}

            {formError && <Alert variant="danger">{formError}</Alert>}

            {/* ==============================================================
                TAB 1: PASSWORD SIGN-IN (Exact Order CR 2.9 & Mobile Screen 1)
                ============================================================== */}
            {authTab === 'password' && (
              <form
                onSubmit={handlePasswordSignIn}
                className="ug-login-fade-panel"
                style={{ display: 'flex', flexDirection: 'column', gap: 13 }}
              >
                {/* 4. User ID or Email (required) */}
                <div className="ug-field">
                  <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E' }}>
                    {isAr ? 'اسم المستخدم أو البريد الإلكتروني' : 'User ID or Email'}{' '}
                    <span style={{ color: 'var(--ug-danger)' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <User
                      size={17}
                      style={{
                        position: 'absolute',
                        insetInlineStart: 14,
                        color: '#919EAB',
                        pointerEvents: 'none',
                      }}
                    />
                    <input
                      type="text"
                      className="ug-input"
                      style={{ width: '100%', paddingInlineStart: 40 }}
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      placeholder={isAr ? 'مثال: ADMIN-01 أو EMP-1012' : 'e.g. ADMIN-01 or EMP-1012'}
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                {/* 5. Password (required), with show/hide */}
                <div className="ug-field">
                  <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E' }}>
                    {isAr ? 'كلمة المرور' : 'Password'}{' '}
                    <span style={{ color: 'var(--ug-danger)' }}>*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Lock
                      size={17}
                      style={{
                        position: 'absolute',
                        insetInlineStart: 14,
                        color: '#919EAB',
                        pointerEvents: 'none',
                      }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="ug-input"
                      style={{ width: '100%', paddingInlineStart: 40, paddingInlineEnd: 42 }}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsLockOn(e.getModifierState('CapsLock'))}
                      placeholder="••••••••••"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="ug-icon-btn"
                      onClick={() => setShowPassword((s) => !s)}
                      style={{ position: 'absolute', insetInlineEnd: 6, color: '#637381' }}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--ug-warning)', fontWeight: 600 }}>
                      {isAr ? 'تنبيه: مفتاح Caps Lock قيد التشغيل' : 'Caps Lock is ON'}
                    </span>
                  )}
                </div>

                {/* 6. Open Attendance Check-In immediately — MOBILE ONLY per Follow-up CR 7.3 */}
                <div className="ug-login-mobile-only" style={{ paddingTop: 2 }}>
                  <SwitchToggle
                    checked={openAttendanceCheckIn}
                    onChange={setOpenAttendanceCheckIn}
                    label={
                      isAr
                        ? 'فتح شاشة تسجيل الحضور فور الدخول'
                        : 'Open Attendance Check-In immediately'
                    }
                  />
                </div>

                {/* 7. Remember me and Forgot password? */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <Checkbox
                    checked={rememberMe}
                    onChange={setRememberMe}
                    label={isAr ? 'تذكرني' : 'Remember me'}
                  />
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    style={{
                      border: 'none',
                      background: 'none',
                      color: signInBrandHex,
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </button>
                </div>

                {/* 8. Sign in button — Exact PROMPT ERP style, plain "Sign in" without arrow (CR 7.4) */}
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {isAr ? 'تسجيل الدخول' : 'Sign in'}
                </Button>
              </form>
            )}

            {/* ==============================================================
                TAB 2: ONE-TIME CODE (3-Step Server-Masked Flow — CR 3.1 & 3.2)
                Matches Mobile Screens 2, 3, and 4
                ============================================================== */}
            {authTab === 'otp' && (
              <div className="ug-login-fade-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Step 2 & Step 3 Header Navigation */}
                {otpStep === 2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(1);
                        setOtpIdentified(null);
                        setFormError('');
                      }}
                      style={{
                        alignSelf: 'flex-start',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        border: 'none',
                        background: 'none',
                        color: '#637381',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {isAr ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
                      <span>{isAr ? 'ليس أنت؟ ابدأ من جديد' : 'Not you? Start again'}</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <h2 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, color: '#1C252E' }}>
                        {isAr ? 'تأكيد بياناتك المسجلة' : 'Verify your details'}
                      </h2>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: signInBrandHex,
                          color: '#FFFFFF',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          letterSpacing: '0.6px',
                        }}
                      >
                        NEW
                      </span>
                    </div>
                  </>
                )}

                {otpStep === 3 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(2);
                        setFormError('');
                      }}
                      style={{
                        alignSelf: 'flex-start',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        border: 'none',
                        background: 'none',
                        color: '#637381',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {isAr ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
                      <span>{isAr ? 'رجوع' : 'Back'}</span>
                    </button>

                    <h2 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, color: '#1C252E' }}>
                      {isAr ? 'أدخل رمز التحقق' : 'Enter verification code'}
                    </h2>
                  </>
                )}

                {/* 3-Segment Step Progress Bar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {[1, 2, 3].map((bar) => (
                    <span
                      key={bar}
                      style={{
                        height: 4,
                        borderRadius: 999,
                        background: otpStep >= bar ? signInBrandHex : '#E5E9F0',
                        transition: 'background 0.2s ease',
                      }}
                    />
                  ))}
                </div>

                {/* STEP 1 OF 3 · IDENTIFY */}
                {otpStep === 1 && (
                  <form
                    onSubmit={handleOtpIdentifySubmit}
                    style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                  >
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        letterSpacing: '0.6px',
                        color: signInBrandHex,
                        textTransform: 'uppercase',
                      }}
                    >
                      {isAr ? 'الخطوة 1 من 3 · التعريف' : 'STEP 1 OF 3 · IDENTIFY'}
                    </div>

                    <div className="ug-field">
                      <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E' }}>
                        {isAr ? 'الرقم الوظيفي أو البريد الإلكتروني' : 'Staff ID or Email'}{' '}
                        <span style={{ color: 'var(--ug-danger)' }}>*</span>
                      </label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <User
                          size={17}
                          style={{
                            position: 'absolute',
                            insetInlineStart: 14,
                            color: '#919EAB',
                            pointerEvents: 'none',
                          }}
                        />
                        <input
                          type="text"
                          className="ug-input"
                          style={{ width: '100%', paddingInlineStart: 40 }}
                          value={otpStaffIdentifier}
                          onChange={(e) => setOtpStaffIdentifier(e.target.value)}
                          placeholder={isAr ? 'مثال: EMP-1012' : 'e.g. EMP-1012'}
                          required
                        />
                      </div>
                      <span style={{ fontSize: '0.82rem', color: '#637381', lineHeight: 1.45, marginTop: 4 }}>
                        {isAr
                          ? 'سنقوم بالبحث عن رقم الجوال المسجل في ملفك الوظيفي.'
                          : 'We will find the mobile number registered on your staff record.'}
                      </span>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      {isAr ? 'متابعة' : 'Continue'}
                    </Button>
                  </form>
                )}

                {/* STEP 2 OF 3 · VERIFY (Server-Masked & Read-Only — CR 3.1) */}
                {otpStep === 2 && otpIdentified && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        letterSpacing: '0.6px',
                        color: signInBrandHex,
                        textTransform: 'uppercase',
                      }}
                    >
                      {isAr ? 'الخطوة 2 من 3 · التحقق' : 'STEP 2 OF 3 · VERIFY'}
                    </div>

                    {/* Masked Staff ID */}
                    <div className="ug-field">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E', margin: 0 }}>
                          {isAr ? 'الرقم الوظيفي' : 'Staff ID'}
                        </label>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: '#FEF3C7',
                            color: '#92400E',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                          }}
                        >
                          {isAr ? 'للقراءة فقط' : 'READ-ONLY'}
                        </span>
                      </div>
                      <div
                        style={{
                          minHeight: 48,
                          padding: '0 14px',
                          borderRadius: 12,
                          border: '1px solid #E2E8F0',
                          background: '#F8FAFC',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          color: '#334155',
                          fontWeight: 600,
                          direction: 'ltr',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                          <IdCard size={17} style={{ color: '#94A3B8' }} />
                          <span>{otpIdentified.maskedStaffId}</span>
                        </span>
                        <Lock size={15} style={{ color: '#94A3B8' }} />
                      </div>
                    </div>

                    {/* Masked Registered Mobile (+973 from DB) */}
                    <div className="ug-field">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E', margin: 0 }}>
                          {isAr
                            ? `الجوال المسجل (${otpIdentified.mobileCountryCode})`
                            : `Registered Mobile (${otpIdentified.mobileCountryCode})`}
                        </label>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: '#FEF3C7',
                            color: '#92400E',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                          }}
                        >
                          {isAr ? 'للقراءة فقط' : 'READ-ONLY'}
                        </span>
                      </div>
                      <div
                        style={{
                          minHeight: 48,
                          padding: '0 14px',
                          borderRadius: 12,
                          border: '1px solid #E2E8F0',
                          background: '#F8FAFC',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          color: otpIdentified.hasRegisteredMobile ? '#334155' : 'var(--ug-danger)',
                          fontWeight: 600,
                          direction: 'ltr',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                          <Smartphone size={17} style={{ color: '#94A3B8' }} />
                          <span>{otpIdentified.maskedMobile}</span>
                        </span>
                        <Lock size={15} style={{ color: '#94A3B8' }} />
                      </div>
                    </div>

                    {/* Masked Registered Email */}
                    <div className="ug-field">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <label className="ug-label" style={{ fontWeight: 700, color: '#1C252E', margin: 0 }}>
                          {isAr ? 'البريد الإلكتروني المسجل' : 'Registered Email'}
                        </label>
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: '#FEF3C7',
                            color: '#92400E',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                          }}
                        >
                          {isAr ? 'للقراءة فقط' : 'READ-ONLY'}
                        </span>
                      </div>
                      <div
                        style={{
                          minHeight: 48,
                          padding: '0 14px',
                          borderRadius: 12,
                          border: '1px solid #E2E8F0',
                          background: '#F8FAFC',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          color: '#334155',
                          fontWeight: 600,
                          direction: 'ltr',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                          <Mail size={17} style={{ color: '#94A3B8' }} />
                          <span>{otpIdentified.maskedEmail}</span>
                        </span>
                        <Lock size={15} style={{ color: '#94A3B8' }} />
                      </div>
                    </div>

                    {!otpIdentified.hasRegisteredMobile ? (
                      <Alert variant="danger">
                        {otpIdentified.missingMobileMessage ||
                          'No mobile number is registered on your staff record. Please contact HR or use Password sign-in.'}
                      </Alert>
                    ) : (
                      <>
                        {/* HR Security Notice Box matching Mobile Screen 3 */}
                        <div
                          style={{
                            padding: '12px 14px',
                            borderRadius: 12,
                            background: hexToRgba(signInBrandHex, 0.06),
                            border: `1px solid ${hexToRgba(signInBrandHex, 0.18)}`,
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 10,
                            fontSize: '0.82rem',
                            color: '#334155',
                            lineHeight: 1.48,
                          }}
                        >
                          <Shield size={17} style={{ color: signInBrandHex, flexShrink: 0, marginTop: 2 }} />
                          <span>
                            {isAr
                              ? 'تأتي هذه البيانات من ملفك الوظيفي ولا يمكن تعديلها هنا. سيتم إرسال الرمز إلى جوالك المسجل فقط. في حال وجود خطأ، يرجى مراجعة الموارد البشرية.'
                              : 'Details come from your staff record and cannot be changed here. The code will be sent only to your registered mobile. If these details are wrong, contact HR.'}
                          </span>
                        </div>

                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          onClick={handleOtpSendCode}
                          style={{ width: '100%', justifyContent: 'center' }}
                        >
                          {isAr
                            ? `إرسال الرمز إلى ${otpIdentified.maskedMobile}`
                            : `Send code to ${otpIdentified.maskedMobile}`}
                        </Button>
                      </>
                    )}
                  </div>
                )}

                {/* STEP 3 OF 3 · CODE (Enter 6-Digit Code — CR 3.1 & 3.2 & Mobile Screen 4) */}
                {otpStep === 3 && otpSentInfo && (
                  <form
                    onSubmit={handleOtpVerifySubmit}
                    style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                  >
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        letterSpacing: '0.6px',
                        color: signInBrandHex,
                        textTransform: 'uppercase',
                      }}
                    >
                      {isAr ? 'الخطوة 3 من 3 · الرمز' : 'STEP 3 OF 3 · CODE'}
                    </div>

                    <div style={{ fontSize: '0.92rem', color: '#454F5B' }}>
                      {isAr ? 'أرسلنا رمزاً مكوناً من 6 أرقام إلى ' : 'We sent a 6-digit code to '}
                      <strong style={{ color: '#1C252E' }} dir="ltr">
                        {otpSentInfo.maskedDestination}
                      </strong>
                      .
                    </div>

                    {/* UAT Testing Mode OTP Note: Controlled by OTP_TESTING_DISPLAY_ENABLED in dbo.SystemDefaultValues */}
                    {otpSentInfo.testingOtpCode && (
                      <div
                        style={{
                          padding: '7px 12px',
                          borderRadius: 8,
                          background: '#FFFBEB',
                          border: '1px dashed #F59E0B',
                          color: '#92400E',
                          fontSize: '0.78rem',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <span>
                          {isAr ? 'وضع الاختبار (UAT فقط):' : 'UAT Testing Mode (DB flag active):'}
                        </span>
                        <strong style={{ letterSpacing: '1.5px', fontSize: '0.88rem' }}>
                          {otpSentInfo.testingOtpCode}
                        </strong>
                      </div>
                    )}

                    <div className="ug-login-otp-row">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className="ug-login-otp-input"
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          aria-label={`Verification digit ${idx + 1}`}
                        />
                      ))}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.82rem',
                        color: '#637381',
                      }}
                    >
                      <span>
                        {otpCountdown > 0
                          ? isAr
                            ? `إعادة الإرسال خلال ${formatCountdown(otpCountdown)}`
                            : `Resend code in ${formatCountdown(otpCountdown)}`
                          : isAr
                          ? 'لم يصلك الرمز؟'
                          : 'Did not receive the code?'}
                      </span>
                      <button
                        type="button"
                        disabled={otpCountdown > 0}
                        onClick={handleOtpSendCode}
                        style={{
                          border: 'none',
                          background: 'none',
                          fontWeight: 700,
                          color: otpCountdown > 0 ? '#CBD5E1' : signInBrandHex,
                          cursor: otpCountdown > 0 ? 'not-allowed' : 'pointer',
                          padding: 0,
                        }}
                      >
                        {isAr ? 'إعادة إرسال الرمز' : 'Resend code'}
                      </button>
                    </div>

                    {/* Open Attendance Check-In immediately on OTP tab — MOBILE ONLY per Follow-up CR 7.3 */}
                    <div className="ug-login-mobile-only">
                      <SwitchToggle
                        checked={openAttendanceCheckIn}
                        onChange={setOpenAttendanceCheckIn}
                        label={
                          isAr
                            ? 'فتح شاشة تسجيل الحضور فور الدخول'
                            : 'Open Attendance Check-In immediately'
                        }
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      {isAr ? 'تحقق وتسجيل الدخول' : 'Verify'}
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* 9. Footer Text from dbo.SystemDefaultValues — Single Line Copyright (CR 2.9.9, 4.1, 4.2, 7.1) */}
          <div
            style={{
              width: '100%',
              margin: '0 auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              textAlign: 'center',
              color: '#637381',
              lineHeight: 1.45,
            }}
          >
            <div className="ug-login-copyright-line">{formatCopyrightLine()}</div>
            <div className="ug-login-desktop-only" style={{ fontSize: '0.74rem', color: '#919EAB' }}>
              {getDefaultText('FOOTER_LINKS_TEXT', 'Privacy · SLA Terms · Audit Policy')}
            </div>
          </div>
        </section>
      </div>

      {/* Forgot Password Modal (Server-Backed OTP Password Reset) */}
      <PasswordResetOtpModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        userId={userId.trim() || 'ADMIN-01'}
        displayName={userId.trim() || 'Staff Member'}
        onPasswordUpdated={(updatedPw) => {
          setPassword(updatedPw);
          setFormError('');
        }}
      />
    </div>
  );
};

export default LoginScreensPage;
