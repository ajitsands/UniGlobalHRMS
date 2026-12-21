import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppShell,
  Badge,
  Button,
  Card,
  DataColumn,
  DataTable,
  FavoriteMenuRecord,
  NavMenuItem,
  RecentMenuRecord,
  SessionLockScreen,
  ThemeProvider,
  ToastProvider,
  useTheme,
  useToast,
} from '@controls';
import {
  BookOpen,
  Calculator,
  Clock,
  Code2,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitCommitHorizontal,
  Layers,
  LayoutDashboard,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ApplicationSettingsPage } from './pages/ApplicationSettingsPage';
import { ControlGalleryPage } from './pages/ControlGalleryPage';
import { CustomizableDashboardPage } from './pages/CustomizableDashboardPage';
import { DynamicMenuBuilderPage } from './pages/DynamicMenuBuilderPage';
import {
  AuthenticatedSession,
  BranchSelectionScreen,
  LoginScreensPage,
} from './pages/LoginScreensPage';
import {
  BulkEmployeeImportValidatorPage,
  DocumentsAndSelfServicePage,
  EmployeeMasterDirectoryPage,
  LoadedHourlyRatesPage,
  OrgAndRbacGovernancePage,
} from './pages/Milestone1WorkspacePages';
import {
  AttendanceAndBiometricsPage,
  LeaveManagementPage,
} from './pages/Milestone2WorkspacePages';
import { ReleaseTimelinePage } from './pages/ReleaseTimelinePage';
import { clearStoredJwtToken, getStoredJwtToken } from './services/authToken';
import {
  AllocatedBranchItem,
  AuthenticatedUserResponse,
  setUserDefaultBranchApi,
  updateUserSessionPreferencesApi,
} from './services/authConfigApi';
import {
  fetchNavigationTreeApi,
  MenuReorderSlot,
  NavigationMenuDto,
  reorderNavigationMenusApi,
} from './services/milestone1Api';
import {
  clearRecentMenusForUser,
  fetchFavoriteMenusApi,
  flushRecentMenusToDb,
  hydrateRecentMenusOnLogin,
  readLocalRecentCache,
  recordMenuAccessLocal,
  removeFavoriteMenuApi,
  toggleFavoriteMenuApi,
} from './services/recentMenusApi';
import { renderDynamicIcon } from './utils/menuIcons';

/**
 * Fallback menu structure used ONLY before `/api/v1/menus` resolves on cold offline boot;
 * live runtime menus come 100% dynamically from `dbo.NavigationMenus` + `dbo.UserMenuLayouts`.
 */
const FALLBACK_MENUS: NavMenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', labelAr: 'لوحة التحكم', icon: <LayoutDashboard size={16} /> },
  {
    id: 'employees',
    label: 'Employees & Org',
    labelAr: 'الموظفون والهيكل',
    icon: <Users size={16} />,
    children: [
      { id: 'emp-directory', label: 'Employee Master & Directory', labelAr: 'سجل ودليل الموظفين', icon: <Users size={14} /> },
      { id: 'emp-loaded-rates', label: 'Loaded Hourly Labour Rates', labelAr: 'تكلفة الساعة المحملة', icon: <Calculator size={14} /> },
      { id: 'emp-bulk-import', label: 'Bulk Spreadsheet Import', labelAr: 'استيراد وفحص الموظفين', icon: <FileSpreadsheet size={14} /> },
      { id: 'emp-documents', label: 'Documents, Expiry & ESS', labelAr: 'الوثائق والخدمة الذاتية', icon: <FileCheck2 size={14} /> },
      { id: 'org-rbac', label: 'Org Structure & RBAC', labelAr: 'وحدات الأعمال والفروع والصلاحيات', icon: <Users size={14} /> },
      { id: 'emp-letters', label: 'HR Letters & Assets', labelAr: 'الخطابات والعهد', icon: <FileText size={14} /> },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance & Leave',
    labelAr: 'الحضور والإجازات',
    icon: <Clock size={16} />,
    children: [
      { id: 'att-biometric', label: 'Attendance Check-In & Biometrics', labelAr: 'تسجيل الحضور والبصمة', icon: <Clock size={14} /> },
      { id: 'att-leave', label: 'Leave Requests', labelAr: 'طلبات الإجازة', icon: <FileText size={14} /> },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll & EOSB',
    labelAr: 'الرواتب والمكافآت',
    icon: <Calculator size={16} />,
    children: [
      { id: 'pay-run', label: 'Monthly Payroll Run', labelAr: 'مسير الرواتب الشهري', icon: <Calculator size={14} /> },
      { id: 'pay-eosb', label: 'EOSB & Final Settlement', labelAr: 'مكافأة نهاية الخدمة', icon: <FileText size={14} /> },
    ],
  },
  {
    id: 'development',
    label: 'Development',
    labelAr: 'التطوير',
    icon: <Code2 size={16} />,
    children: [
      { id: 'menu-builder', label: 'Dynamic Menu Builder', labelAr: 'إدارة القوائم الديناميكية', icon: <FolderKanban size={14} /> },
      { id: 'ui-kit', label: 'Common Controls', labelAr: 'مكتبة العناصر', icon: <Layers size={14} /> },
      { id: 'releases', label: 'Release Timeline', labelAr: 'سجل الإصدارات', icon: <GitCommitHorizontal size={14} /> },
      { id: 'audit', label: 'Audit & Logs', labelAr: 'سجلات التدقيق', icon: <ShieldCheck size={14} /> },
    ],
  },
  { id: 'app-settings', label: 'Application Settings', labelAr: 'إعدادات النظام العامة', icon: <Settings size={16} /> },
  { id: 'manual', label: 'User Manual', labelAr: 'دليل المستخدم', icon: <BookOpen size={16} /> },
];

const ACTIVE_MENU_KEY = 'uniglobal_hrms_active_menu_v1';
const AUTH_SESSION_KEY = 'prompt_hrms_auth_session_v1';
const LOCK_STATE_KEY = 'prompt_hrms_session_lock_v1';
const IDLE_DB_FLUSH_MS = 20000;

interface PersistedLockState {
  reason: 'manual' | 'idle';
  lockedAtIso: string;
}

interface DataAuditRow {
  id: number;
  entityName: string;
  entityId: string;
  action: string;
  oldValuesJson?: string | null;
  newValuesJson?: string | null;
  changedBy: string;
  changedAtUtc: string;
}

const LiveDataAuditPage: React.FC = () => {
  const { formatDateTime } = useTheme();
  const [rows, setRows] = useState<DataAuditRow[]>([]);

  const loadAudits = () => {
    fetch(`/api/v1/audit-logs/data?top=100&_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setRows(list as DataAuditRow[]))
      .catch(() => {});
  };

  useEffect(() => {
    loadAudits();
  }, []);

  return (
    <Card
      title="Data Change & Security Audit Trail (Req 3.8.02)"
      subtitle="Automatic EF Core ChangeTracker audit trail recording Old & New values, User ID, and UTC timestamp across Employee Master, Salary, RBAC, Menus & Dashboard changes."
      extra={
        <Button type="button" variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={loadAudits}>
          Refresh Logs
        </Button>
      }
    >
      <DataTable
        title={`SQL Server Audit Trail (${rows.length} Recent Changes)`}
        exportFileName="PROMPT_HRMS_Data_Audit_Logs"
        columns={[
          { key: 'id', header: 'Log #', sortable: true },
          {
            key: 'action',
            header: 'Action',
            sortable: true,
            render: (r) => (
              <Badge
                variant={
                  r.action === 'INSERT'
                    ? 'success'
                    : r.action === 'DELETE'
                    ? 'danger'
                    : 'info'
                }
              >
                {r.action}
              </Badge>
            ),
          },
          { key: 'entityName', header: 'Entity / Table', sortable: true },
          { key: 'entityId', header: 'Record ID' },
          { key: 'changedBy', header: 'User', sortable: true },
          {
            key: 'changedAtUtc',
            header: 'Timestamp',
            sortable: true,
            render: (r) => <span>{formatDateTime(r.changedAtUtc)}</span>,
          },
          {
            key: 'newValuesJson',
            header: 'Old → New Values',
            render: (r) => (
              <div style={{ maxWidth: 380, fontSize: '0.73rem', color: 'var(--ug-text-secondary)', wordBreak: 'break-all' }}>
                {r.oldValuesJson && <div><strong>Old:</strong> {r.oldValuesJson.slice(0, 120)}</div>}
                {r.newValuesJson && <div><strong>New:</strong> {r.newValuesJson.slice(0, 140)}</div>}
              </div>
            ),
          },
        ] as DataColumn<DataAuditRow>[]}
        data={rows}
        pageSize={10}
      />
    </Card>
  );
};

function convertDbTreeToNavItems(
  tree: NavigationMenuDto[]
): { navItems: NavMenuItem[]; metaByKey: Record<string, NavigationMenuDto> } {
  const metaByKey: Record<string, NavigationMenuDto> = {};
  const navItems: NavMenuItem[] = tree.map((m) => {
    metaByKey[m.menuKey] = m;
    const kids =
      m.children && m.children.length > 0
        ? m.children.map((c) => {
            metaByKey[c.menuKey] = c;
            return {
              id: c.menuKey,
              label: c.labelEn,
              labelAr: c.labelAr || c.labelEn,
              icon: renderDynamicIcon(c.iconName, 14),
            };
          })
        : undefined;
    return {
      id: m.menuKey,
      label: m.labelEn,
      labelAr: m.labelAr || m.labelEn,
      icon: renderDynamicIcon(m.iconName, 16),
      children: kids,
    };
  });
  return { navItems, metaByKey };
}

function isValidMenuId(items: NavMenuItem[], candidateId?: string | null): boolean {
  if (!candidateId || candidateId === 'login-showcase') return false;
  for (const m of items) {
    if (m.id === candidateId) return true;
    if (m.children?.some((c) => c.id === candidateId)) return true;
  }
  return false;
}

function loadSession(): AuthenticatedSession | null {
  try {
    if (!getStoredJwtToken()) return null;
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthenticatedSession;
    if (!parsed?.userId || !parsed?.branchName) return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadLockState(): PersistedLockState | null {
  try {
    const raw = sessionStorage.getItem(LOCK_STATE_KEY);
    return raw ? (JSON.parse(raw) as PersistedLockState) : null;
  } catch {
    return null;
  }
}

function findMenuMeta(
  items: NavMenuItem[],
  menuId: string
): { label: string; labelAr: string; parentLabel?: string } | null {
  for (const parent of items) {
    if (parent.id === menuId) {
      return { label: parent.label, labelAr: parent.labelAr };
    }
    if (parent.children) {
      const child = parent.children.find((c) => c.id === menuId);
      if (child) {
        return { label: child.label, labelAr: child.labelAr, parentLabel: parent.label };
      }
    }
  }
  return null;
}

const AppContent: React.FC = () => {
  const {
    recentMenusLimit,
    enableIdleTimeout,
    idleTimeoutMinutes,
    language,
    getDefaultText,
    setUserRole,
    setThemeMode,
    setPrimaryColor,
    setScrollbarColor,
  } = useTheme();
  const toast = useToast();
  const [authSession, setAuthSession] = useState<AuthenticatedSession | null>(loadSession);
  const [lockState, setLockState] = useState<PersistedLockState | null>(loadLockState);
  const [isSwitchingBranch, setIsSwitchingBranch] = useState<boolean>(false);
  const lastActivityMsRef = useRef<number>(Date.now());
  const [menus, setMenus] = useState<NavMenuItem[]>(FALLBACK_MENUS);
  const [menuDbMap, setMenuDbMap] = useState<Record<string, NavigationMenuDto>>({});
  const [activeMenuId, setActiveMenuId] = useState<string>(() => {
    const saved = localStorage.getItem(ACTIVE_MENU_KEY);
    return saved && saved !== 'login-showcase' ? saved : 'dashboard';
  });

  // Per-User Recent Menus & Favorite Menus State
  const [recentMenus, setRecentMenus] = useState<RecentMenuRecord[]>([]);
  const [favoriteMenus, setFavoriteMenus] = useState<FavoriteMenuRecord[]>([]);
  const [recentDirty, setRecentDirty] = useState<boolean>(false);
  const [recentLastSyncedUtc, setRecentLastSyncedUtc] = useState<string | undefined>(undefined);
  const idleFlushTimerRef = useRef<number | null>(null);

  const reloadDynamicMenusFromDb = useCallback(
    async (sessionOverride?: AuthenticatedSession | null) => {
      const s = sessionOverride ?? authSession;
      if (!s) return;
      try {
        const tree = await fetchNavigationTreeApi(s.userId, s.rawRole);
        if (tree && tree.length > 0) {
          const { navItems, metaByKey } = convertDbTreeToNavItems(tree);
          setMenus(navItems);
          setMenuDbMap(metaByKey);
        }
      } catch {
        // fallback to FALLBACK_MENUS if offline
      }
    },
    [authSession]
  );

  // Sync user role, permitted theme colour, allocated branches/default branch & dynamic SQL Server menus on session restore
  useEffect(() => {
    if (!authSession) {
      setFavoriteMenus([]);
      return;
    }
    setUserRole(authSession.role);
    const activeHex =
      authSession.canCustomizeTheme && authSession.preferredColorHex
        ? authSession.preferredColorHex
        : getDefaultText('DEFAULT_BRAND_COLOR', '#9E007E');
    setThemeMode('single');
    setPrimaryColor(activeHex);
    setScrollbarColor(activeHex);
    reloadDynamicMenusFromDb(authSession);

    // Hydrate saved Favorite Menus from SQL Server (CR 10.1)
    fetchFavoriteMenusApi(authSession.userId).then((favs) => setFavoriteMenus(favs));

    // Refresh allocated branches & saved Default Branch from SQL Server (CR 9.2)
    fetch(`/api/v1/auth/users/${encodeURIComponent(authSession.userId)}?_t=${Date.now()}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((profile: AuthenticatedUserResponse | null) => {
        if (!profile) return;
        setAuthSession((prev) => {
          if (!prev || prev.userId !== profile.userId) return prev;
          const nextSession: AuthenticatedSession = {
            ...prev,
            defaultBranchId: profile.preferredBranchId ?? null,
            allocatedBranches: profile.allocatedBranches || prev.allocatedBranches,
          };
          try {
            sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextSession));
          } catch {
            // ignore
          }
          return nextSession;
        });
      })
      .catch(() => {});
  }, [authSession?.userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleIdleDbFlush = useCallback(
    (userId: string) => {
      if (idleFlushTimerRef.current !== null) {
        window.clearTimeout(idleFlushTimerRef.current);
      }
      idleFlushTimerRef.current = window.setTimeout(async () => {
        idleFlushTimerRef.current = null;
        const synced = await flushRecentMenusToDb(userId, false, recentMenusLimit);
        setRecentDirty(synced.dirty);
        setRecentLastSyncedUtc(synced.lastSyncedAtUtc);
      }, IDLE_DB_FLUSH_MS);
    },
    [recentMenusLimit]
  );

  const trackMenuLocally = useCallback(
    (session: AuthenticatedSession, menuId: string) => {
      const meta = findMenuMeta(menus, menuId);
      if (!meta) return;
      const updated = recordMenuAccessLocal(
        session.userId,
        session.displayName,
        {
          menuId,
          label: meta.label,
          labelAr: meta.labelAr,
          parentLabel: meta.parentLabel,
          branchId: session.branchId,
          branchName: session.branchName,
          branchNameAr: session.branchNameAr || session.branchName,
        },
        recentMenusLimit
      );
      setRecentMenus(updated.items);
      setRecentDirty(updated.dirty);
      setRecentLastSyncedUtc(updated.lastSyncedAtUtc);
      scheduleIdleDbFlush(session.userId);
    },
    [menus, recentMenusLimit, scheduleIdleDbFlush]
  );

  useEffect(() => {
    if (!authSession) {
      setRecentMenus([]);
      setRecentDirty(false);
      return;
    }

    let active = true;
    const immediateLocal = readLocalRecentCache(authSession.userId);
    if (immediateLocal) {
      setRecentMenus(immediateLocal.items.slice(0, recentMenusLimit));
      setRecentDirty(immediateLocal.dirty);
      setRecentLastSyncedUtc(immediateLocal.lastSyncedAtUtc);
    }

    hydrateRecentMenusOnLogin(authSession.userId, authSession.displayName, recentMenusLimit).then(
      (hydrated) => {
        if (!active) return;
        setRecentMenus(hydrated.items);
        setRecentDirty(hydrated.dirty);
        setRecentLastSyncedUtc(hydrated.lastSyncedAtUtc);
      }
    );

    return () => {
      active = false;
    };
  }, [authSession?.userId, recentMenusLimit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!authSession) return;
    const currentUserId = authSession.userId;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        updateUserSessionPreferencesApi(currentUserId, { lastVisitedMenuId: activeMenuId }, true);
        flushRecentMenusToDb(currentUserId, true, recentMenusLimit).then((synced) => {
          setRecentDirty(synced.dirty);
          setRecentLastSyncedUtc(synced.lastSyncedAtUtc);
        });
      }
    };

    const handlePageHide = () => {
      updateUserSessionPreferencesApi(currentUserId, { lastVisitedMenuId: activeMenuId }, true);
      flushRecentMenusToDb(currentUserId, true, recentMenusLimit);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [authSession, activeMenuId, recentMenusLimit]);

  // Persist user drag-and-drop reordering directly to SQL Server (dbo.UserMenuLayouts)
  const handleReorderMenus = async (next: NavMenuItem[]) => {
    setMenus(next);
    if (!authSession) return;

    const slots: MenuReorderSlot[] = [];
    next.forEach((p, idx) => {
      slots.push({ menuKey: p.id, parentMenuKey: null, sortOrder: (idx + 1) * 10 });
      p.children?.forEach((c, cIdx) => {
        slots.push({ menuKey: c.id, parentMenuKey: p.id, sortOrder: (cIdx + 1) * 10 });
      });
    });

    try {
      await reorderNavigationMenusApi(authSession.userId, authSession.rawRole, slots, false);
      toast.info('Menu Order Saved', 'Saved your new drag-and-drop menu positions.');
    } catch {
      // ignore offline
    }
  };

  const handleSelectMenu = (id: string) => {
    if (!id || id === 'login-showcase') return;
    setActiveMenuId(id);
    try {
      localStorage.setItem(ACTIVE_MENU_KEY, id);
    } catch {
      // ignore
    }
    if (authSession) {
      trackMenuLocally(authSession, id);
      updateUserSessionPreferencesApi(authSession.userId, { lastVisitedMenuId: id });
    }
  };

  const triggerLockSession = useCallback(
    (reason: 'manual' | 'idle') => {
      if (!authSession) return;
      const nextLock: PersistedLockState = {
        reason,
        lockedAtIso: new Date().toISOString(),
      };
      setLockState(nextLock);
      try {
        sessionStorage.setItem(LOCK_STATE_KEY, JSON.stringify(nextLock));
      } catch {
        // ignore
      }
      updateUserSessionPreferencesApi(authSession.userId, { lastVisitedMenuId: activeMenuId }, true);
      flushRecentMenusToDb(authSession.userId, true, recentMenusLimit);
    },
    [authSession, activeMenuId, recentMenusLimit]
  );

  const handleUnlockSession = useCallback(() => {
    lastActivityMsRef.current = Date.now();
    setLockState(null);
    try {
      sessionStorage.removeItem(LOCK_STATE_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!authSession || lockState || !enableIdleTimeout || isSwitchingBranch) {
      return;
    }

    lastActivityMsRef.current = Date.now();
    const bumpActivity = () => {
      lastActivityMsRef.current = Date.now();
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'click',
    ];
    activityEvents.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const timeoutMs = Math.max(1, idleTimeoutMinutes) * 60 * 1000;
    const checker = window.setInterval(() => {
      if (Date.now() - lastActivityMsRef.current >= timeoutMs) {
        triggerLockSession('idle');
      }
    }, 5000);

    return () => {
      activityEvents.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      window.clearInterval(checker);
    };
  }, [authSession, lockState, enableIdleTimeout, idleTimeoutMinutes, isSwitchingBranch, triggerLockSession]);

  const handleAuthenticated = (session: AuthenticatedSession) => {
    setAuthSession(session);
    setLockState(null);
    setIsSwitchingBranch(false);
    lastActivityMsRef.current = Date.now();

    const nextMenu = isValidMenuId(menus, session.targetMenuId)
      ? session.targetMenuId
      : 'dashboard';

    setActiveMenuId(nextMenu);
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
      sessionStorage.removeItem(LOCK_STATE_KEY);
      localStorage.setItem(ACTIVE_MENU_KEY, nextMenu);
    } catch {
      // ignore
    }
    reloadDynamicMenusFromDb(session);
    trackMenuLocally(session, nextMenu);
    updateUserSessionPreferencesApi(session.userId, { lastVisitedMenuId: nextMenu });
  };

  const handleSignOut = async () => {
    if (idleFlushTimerRef.current !== null) {
      window.clearTimeout(idleFlushTimerRef.current);
      idleFlushTimerRef.current = null;
    }
    if (authSession) {
      await Promise.all([
        updateUserSessionPreferencesApi(authSession.userId, { lastVisitedMenuId: activeMenuId }, true),
        flushRecentMenusToDb(authSession.userId, true, recentMenusLimit),
      ]);
    }
    setLockState(null);
    setIsSwitchingBranch(false);
    setAuthSession(null);
    clearStoredJwtToken();
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      sessionStorage.removeItem(LOCK_STATE_KEY);
    } catch {
      // ignore
    }
    const defBrand = getDefaultText('DEFAULT_BRAND_COLOR', '#9E007E');
    setPrimaryColor(defBrand);
    setScrollbarColor(defBrand);
    toast.info('Signed Out', 'Your last visited page and recent menus have been saved.');
  };

  const handleUserColorChange = (hex: string) => {
    if (!authSession || !authSession.canCustomizeTheme) return;
    const updatedSession: AuthenticatedSession = {
      ...authSession,
      preferredColorHex: hex,
      accentHex: hex,
    };
    setAuthSession(updatedSession);
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updatedSession));
    } catch {
      // ignore
    }
    updateUserSessionPreferencesApi(authSession.userId, { preferredColorHex: hex });
  };

  const handleSwitchBranchConfirm = async (branch: AllocatedBranchItem, remember?: boolean) => {
    if (!authSession) return;
    const updatedSession: AuthenticatedSession = {
      ...authSession,
      branchId: branch.branchId,
      branchCode: branch.branchCode,
      branchName: branch.branchName,
      branchNameAr: branch.branchNameAr || branch.branchName,
      companyId: branch.companyId,
      companyCode: branch.companyCode,
      companyName: branch.companyName,
      companyNameAr: branch.companyNameAr || branch.companyName,
    };
    setAuthSession(updatedSession);
    setIsSwitchingBranch(false);
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updatedSession));
    } catch {
      // ignore
    }
    if (remember) {
      await updateUserSessionPreferencesApi(authSession.userId, {
        preferredBranchId: branch.branchId,
      });
    }
    trackMenuLocally(updatedSession, activeMenuId);
    const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
    toast.success('Active Branch Switched', `${branch.companyName} ${sep} ${branch.branchName}`);
  };

  // Client Follow-up CR 9.2: Switch active branch immediately from Header Branch Dropdown without signing out
  const handleHeaderSelectBranch = (branchId: number) => {
    if (!authSession || branchId === authSession.branchId) return;
    const chosen = authSession.allocatedBranches.find((b) => b.branchId === branchId);
    if (!chosen) return;
    handleSwitchBranchConfirm(chosen, false);
  };

  // Client Follow-up CR 9.2: Star a branch in Header Branch Dropdown to save as Default Branch in SQL Server
  const handleHeaderSetDefaultBranch = async (branchId: number) => {
    if (!authSession) return;
    const targetBranch = authSession.allocatedBranches.find((b) => b.branchId === branchId);
    if (!targetBranch) return;

    try {
      const updatedUser = await setUserDefaultBranchApi(authSession.userId, branchId);
      const nextSession: AuthenticatedSession = {
        ...authSession,
        defaultBranchId: updatedUser.preferredBranchId ?? branchId,
        allocatedBranches: updatedUser.allocatedBranches || authSession.allocatedBranches,
      };
      setAuthSession(nextSession);
      try {
        sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextSession));
      } catch {
        // ignore
      }
      toast.success(
        language === 'ar' ? 'تم حفظ الفرع الافتراضي' : 'Default Branch Saved',
        language === 'ar'
          ? `سيتم فتح ${targetBranch.branchNameAr || targetBranch.branchName} تلقائياً عند تسجيل الدخول القادم.`
          : `${targetBranch.branchCode} - ${targetBranch.branchName} will open directly on your next sign-in.`
      );
    } catch (err) {
      toast.danger('Unable to Set Default Branch', err instanceof Error ? err.message : '');
    }
  };

  // Client Follow-up CR 10.1: Toggle current page in SQL Server Favorite Menus
  const handleToggleFavoriteMenu = async (menuId: string) => {
    if (!authSession) return;
    const meta = findMenuMeta(menus, menuId) ?? {
      label: menuId,
      labelAr: menuId,
    };
    const wasFav = favoriteMenus.some((f) => f.menuId === menuId);
    try {
      const nextFavs = await toggleFavoriteMenuApi(authSession.userId, {
        menuId,
        label: meta.label,
        labelAr: meta.labelAr,
        parentLabel: meta.parentLabel,
      });
      setFavoriteMenus(nextFavs);
      toast.info(
        wasFav
          ? language === 'ar'
            ? 'تمت الإزالة من المفضلة'
            : 'Removed from Favorite Menus'
          : language === 'ar'
          ? 'تمت الإضافة إلى المفضلة'
          : 'Added to Favorite Menus',
        language === 'ar' ? meta.labelAr : meta.label
      );
    } catch (err) {
      toast.danger('Unable to Update Favourites', err instanceof Error ? err.message : '');
    }
  };

  const handleRemoveFavoriteMenu = async (menuId: string) => {
    if (!authSession) return;
    try {
      const nextFavs = await removeFavoriteMenuApi(authSession.userId, menuId);
      setFavoriteMenus(nextFavs);
    } catch {
      // ignore
    }
  };

  // Client Follow-up CR 10.2: Open page from Recent entry & auto-switch branch if entry belongs to another allocated branch
  const handleSelectRecentMenu = (rec: RecentMenuRecord) => {
    if (!rec.menuId || rec.menuId === 'login-showcase') return;
    setActiveMenuId(rec.menuId);
    try {
      localStorage.setItem(ACTIVE_MENU_KEY, rec.menuId);
    } catch {
      // ignore
    }
    if (!authSession) return;

    let effectiveSession = authSession;
    if (rec.branchId && rec.branchId !== authSession.branchId) {
      const matchedBranch = authSession.allocatedBranches.find((b) => b.branchId === rec.branchId);
      if (matchedBranch) {
        effectiveSession = {
          ...authSession,
          branchId: matchedBranch.branchId,
          branchCode: matchedBranch.branchCode,
          branchName: matchedBranch.branchName,
          branchNameAr: matchedBranch.branchNameAr || matchedBranch.branchName,
          companyId: matchedBranch.companyId,
          companyCode: matchedBranch.companyCode,
          companyName: matchedBranch.companyName,
          companyNameAr: matchedBranch.companyNameAr || matchedBranch.companyName,
        };
        setAuthSession(effectiveSession);
        try {
          sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(effectiveSession));
        } catch {
          // ignore
        }
        const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
        toast.info(
          language === 'ar' ? 'تم التبديل إلى فرع السجل' : 'Switched to Entry Branch',
          `${matchedBranch.companyName} ${sep} ${matchedBranch.branchName}`
        );
      }
    }

    trackMenuLocally(effectiveSession, rec.menuId);
    updateUserSessionPreferencesApi(effectiveSession.userId, { lastVisitedMenuId: rec.menuId });
  };

  const handleForceSyncRecent = async () => {
    if (!authSession) return;
    const synced = await flushRecentMenusToDb(authSession.userId, false, recentMenusLimit);
    setRecentDirty(synced.dirty);
    setRecentLastSyncedUtc(synced.lastSyncedAtUtc || new Date().toISOString());
    toast.success('Synced to SQL Server', `Saved ${synced.items.length} recent menus for ${authSession.userId}.`);
  };

  const handleClearRecent = async () => {
    if (!authSession) return;
    const cleared = await clearRecentMenusForUser(authSession.userId, authSession.displayName);
    setRecentMenus(cleared.items);
    setRecentDirty(false);
    setRecentLastSyncedUtc(cleared.lastSyncedAtUtc);
    toast.info('Recent History Cleared', `Cleared recent menus for ${authSession.displayName}.`);
  };

  if (!authSession) {
    return <LoginScreensPage onAuthenticated={handleAuthenticated} />;
  }

  if (isSwitchingBranch && authSession.allocatedBranches.length > 1) {
    return (
      <BranchSelectionScreen
        user={{
          userDbId: authSession.userDbId,
          userId: authSession.userId,
          email: authSession.email,
          displayName: authSession.displayName,
          displayNameAr: authSession.displayNameAr,
          role: authSession.rawRole,
          roleTitle: authSession.roleTitle,
          canCustomizeTheme: authSession.canCustomizeTheme,
          preferredColorHex: authSession.preferredColorHex,
          preferredBranchId: authSession.branchId,
          lastVisitedMenuId: activeMenuId,
          allocatedBranches: authSession.allocatedBranches,
        }}
        openAttendanceImmediately={false}
        brandHex={getDefaultText('DEFAULT_BRAND_COLOR', '#9E007E')}
        onBranchConfirmed={handleSwitchBranchConfirm}
        onCancelSignOut={() => setIsSwitchingBranch(false)}
      />
    );
  }

  const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
  const activeCompanyName =
    language === 'ar' && authSession.companyNameAr
      ? authSession.companyNameAr
      : authSession.companyName;
  const activeBranchName =
    language === 'ar' && authSession.branchNameAr
      ? authSession.branchNameAr
      : authSession.branchName;

  const activeMenuMeta = findMenuMeta(menus, activeMenuId);
  const activePageTitle = activeMenuMeta
    ? language === 'ar'
      ? activeMenuMeta.labelAr
      : activeMenuMeta.label
    : activeMenuId;

  const resolvedTargetModule = menuDbMap[activeMenuId]?.targetModule || activeMenuId;
  const customSubtitle = menuDbMap[activeMenuId]?.customPageSubtitle;

  return (
    <>
      {lockState && (
        <SessionLockScreen
          user={{
            userId: authSession.userId,
            displayName: authSession.displayName,
            roleTitle: authSession.roleTitle,
            role: authSession.rawRole,
            email: authSession.email,
            branchName: activeBranchName,
            companyName: activeCompanyName,
            canCustomizeTheme: authSession.canCustomizeTheme,
          }}
          lockReason={lockState.reason}
          lockedAtIso={lockState.lockedAtIso}
          lastPageLabel={activePageTitle}
          idleMinutesConfigured={idleTimeoutMinutes}
          onUnlock={handleUnlockSession}
          onFullSignOut={handleSignOut}
        />
      )}

      <AppShell
        menuItems={menus}
        onReorderMenus={handleReorderMenus}
        activeMenuId={activeMenuId}
        onSelectMenu={handleSelectMenu}
        currentUser={{
          userId: authSession.userId,
          displayName: authSession.displayName,
          roleTitle: authSession.roleTitle,
          role: authSession.rawRole,
          email: authSession.email,
          branchName: activeBranchName,
          companyName: activeCompanyName,
          canCustomizeTheme: authSession.canCustomizeTheme,
          allocatedBranchesCount: authSession.allocatedBranches.length,
          onSwitchBranch:
            authSession.allocatedBranches.length > 1
              ? () => setIsSwitchingBranch(true)
              : undefined,
        }}
        currentUserLabel={`${authSession.displayName} (${authSession.userId} ${sep} ${activeBranchName})`}
        onUserColorChange={handleUserColorChange}
        onLockScreen={() => triggerLockSession('manual')}
        onSignOut={handleSignOut}
        allocatedBranches={authSession.allocatedBranches}
        activeBranchId={authSession.branchId}
        defaultBranchId={authSession.defaultBranchId ?? null}
        onSelectBranch={handleHeaderSelectBranch}
        onSetDefaultBranch={handleHeaderSetDefaultBranch}
        favoriteMenus={favoriteMenus}
        onToggleFavoriteMenu={handleToggleFavoriteMenu}
        onRemoveFavoriteMenu={handleRemoveFavoriteMenu}
        recentMenus={recentMenus}
        recentSyncDirty={recentDirty}
        recentLastSyncedAtUtc={recentLastSyncedUtc}
        onSelectRecentMenu={handleSelectRecentMenu}
        onClearRecentMenus={handleClearRecent}
        onForceSyncRecentMenus={handleForceSyncRecent}
      >
        {resolvedTargetModule === 'dashboard' ? (
          <CustomizableDashboardPage
            staffId={authSession.userId}
            displayName={authSession.displayName}
            rawRole={authSession.rawRole}
            companyId={authSession.companyId}
            branchId={authSession.branchId}
            companyName={activeCompanyName}
            branchName={activeBranchName}
            onNavigateModule={handleSelectMenu}
          />
        ) : resolvedTargetModule === 'emp-directory' ? (
          <EmployeeMasterDirectoryPage staffId={authSession.userId} rawRole={authSession.rawRole} />
        ) : resolvedTargetModule === 'emp-loaded-rates' ? (
          <LoadedHourlyRatesPage />
        ) : resolvedTargetModule === 'emp-bulk-import' ? (
          <BulkEmployeeImportValidatorPage staffId={authSession.userId} rawRole={authSession.rawRole} />
        ) : resolvedTargetModule === 'emp-documents' ? (
          <DocumentsAndSelfServicePage
            staffId={authSession.userId}
            rawRole={authSession.rawRole}
            hasServicePortalAccess={authSession.hasServicePortalAccess}
          />
        ) : resolvedTargetModule === 'org-rbac' ? (
          <OrgAndRbacGovernancePage staffId={authSession.userId} rawRole={authSession.rawRole} />
        ) : resolvedTargetModule === 'att-biometric' ? (
          <AttendanceAndBiometricsPage
            staffId={authSession.userId}
            rawRole={authSession.rawRole}
            companyId={authSession.companyId}
            branchId={authSession.branchId}
          />
        ) : resolvedTargetModule === 'att-leave' ? (
          <LeaveManagementPage staffId={authSession.userId} rawRole={authSession.rawRole} />
        ) : resolvedTargetModule === 'menu-builder' ? (
          <DynamicMenuBuilderPage
            staffId={authSession.userId}
            rawRole={authSession.rawRole}
            onMenusUpdated={() => reloadDynamicMenusFromDb(authSession)}
          />
        ) : resolvedTargetModule === 'ui-kit' ? (
          <ControlGalleryPage />
        ) : resolvedTargetModule === 'app-settings' ? (
          <ApplicationSettingsPage
            onRequestLockScreen={() => triggerLockSession('manual')}
            onNavigateModule={handleSelectMenu}
          />
        ) : resolvedTargetModule === 'releases' ? (
          <ReleaseTimelinePage />
        ) : resolvedTargetModule === 'audit' ? (
          <LiveDataAuditPage />
        ) : resolvedTargetModule === 'manual' ? (
          <Card title="PROMPT HRMS — User Manual" subtitle="Step-by-step application guide">
            <ol style={{ paddingInlineStart: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <li><strong>Dynamic SQL Server Menus &amp; Drag-and-Drop:</strong> Open <em>Development → Dynamic Menu Builder</em> to create your own parent or sub-menus, change icons/labels, or drag-and-drop menus directly on the navigation bar.</li>
              <li><strong>Customizable Dashboard KPIs &amp; Graphs:</strong> Admins can click <em>+ Add KPI</em> or <em>+ Add Custom Graph</em> on the Dashboard to bind live SQL Server data or custom series and set exact screen widths &amp; positions; any user can click <em>Rearrange Blocks</em> to drag-and-drop blocks up, down, or across rows.</li>
              <li><strong>Milestone 1 Employee Master &amp; RBAC Salary Masking:</strong> Manage employees across 4 Legal Entities (CRs), 5 Business Units, and Bahrain/Kuwait jurisdictions under <em>Employees &amp; Org → Employee Master &amp; Directory</em>, with automatic field-level RBAC salary masking for Line Managers.</li>
              <li><strong>Loaded Hourly Labour Rate API:</strong> View exact 3-decimal statutory loaded hourly rates (Base + EOSB + Leave + SIO/PIFSS) and copy <code>/api/v1/milestone1/loaded-rates</code> for PROMPT CRM &amp; Project Tracker.</li>
              <li><strong>Bulk Spreadsheet Validator:</strong> Validate CSV batches row-by-row with downloadable error lists under <em>Bulk Spreadsheet Import</em> before committing valid records.</li>
            </ol>
          </Card>
        ) : (
          <Card
            title={activePageTitle}
            subtitle={
              customSubtitle ||
              `Signed in as ${authSession.displayName} (${authSession.roleTitle}) ${sep} ${activeCompanyName} ${sep} ${activeBranchName}`
            }
            extra={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<FolderKanban size={14} />}
                onClick={() => handleSelectMenu('menu-builder')}
              >
                Configure Menu in Builder
              </Button>
            }
          >
            <p style={{ margin: 0, color: 'var(--ug-text-secondary)' }}>
              {customSubtitle
                ? customSubtitle
                : 'This module will be expanded in Milestones 2–5 using the approved @controls library.'}
            </p>
          </Card>
        )}
      </AppShell>
    </>
  );
};

export const App: React.FC = () => (
  <ThemeProvider>
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  </ThemeProvider>
);

export default App;
