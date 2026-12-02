import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppShell,
  Card,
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
  FileText,
  GitCommitHorizontal,
  LayoutDashboard,
  Layers,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApplicationSettingsPage } from './pages/ApplicationSettingsPage';
import { ControlGalleryPage } from './pages/ControlGalleryPage';
import { ReleaseTimelinePage } from './pages/ReleaseTimelinePage';
import {
  AuthenticatedSession,
  BranchSelectionScreen,
  LoginScreensPage,
} from './pages/LoginScreensPage';
import {
  AllocatedBranchItem,
  updateUserSessionPreferencesApi,
} from './services/authConfigApi';
import {
  clearRecentMenusForUser,
  flushRecentMenusToDb,
  hydrateRecentMenusOnLogin,
  readLocalRecentCache,
  recordMenuAccessLocal,
} from './services/recentMenusApi';

/**
 * Production Navigation Menus:
 * "Login Screens (3 Styles)" showcase removed per Client CR 6.1 & User confirmation.
 * Dashboard is the default initial landing module on first sign-in (Client CR 5.4).
 */
const INITIAL_MENUS: NavMenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', labelAr: 'لوحة التحكم', icon: <LayoutDashboard size={16} /> },
  { id: 'ui-kit', label: 'Common Controls', labelAr: 'مكتبة العناصر', icon: <Layers size={16} /> },
  { id: 'releases', label: 'Release Timeline', labelAr: 'سجل الإصدارات', icon: <GitCommitHorizontal size={16} /> },
  {
    id: 'employees',
    label: 'Employees',
    labelAr: 'الموظفون',
    icon: <Users size={16} />,
    children: [
      { id: 'emp-directory', label: 'Employee Directory', labelAr: 'دليل الموظفين', icon: <Users size={14} /> },
      { id: 'emp-onboarding', label: 'Onboarding & Docs', labelAr: 'التعيين والوثائق', icon: <UserPlus size={14} /> },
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
      { id: 'pay-run', label: 'Monthly Payroll Run', labelAr: 'مسير الرواتب', icon: <Calculator size={14} /> },
      { id: 'pay-eosb', label: 'EOSB & Final Settlement', labelAr: 'نهاية الخدمة', icon: <FileText size={14} /> },
    ],
  },
  { id: 'audit', label: 'Audit & Logs', labelAr: 'سجلات التدقيق', icon: <ShieldCheck size={16} /> },
  { id: 'app-settings', label: 'Application Settings', labelAr: 'إعدادات النظام العامة', icon: <Settings size={16} /> },
  { id: 'manual', label: 'User Manual', labelAr: 'دليل المستخدم', icon: <BookOpen size={16} /> },
];

const MENU_ORDER_KEY = 'uniglobal_hrms_menu_order_v1';
const ACTIVE_MENU_KEY = 'uniglobal_hrms_active_menu_v1';
const AUTH_SESSION_KEY = 'prompt_hrms_auth_session_v1';
const LOCK_STATE_KEY = 'prompt_hrms_session_lock_v1';
const IDLE_DB_FLUSH_MS = 20000;

interface PersistedLockState {
  reason: 'manual' | 'idle';
  lockedAtIso: string;
}

function loadOrderedMenus(): NavMenuItem[] {
  try {
    const raw = localStorage.getItem(MENU_ORDER_KEY);
    if (!raw) return INITIAL_MENUS;
    const order: string[] = JSON.parse(raw).filter((id: string) => id !== 'login-showcase');
    const map = new Map(INITIAL_MENUS.map((m) => [m.id, m]));
    const ordered = order.map((id) => map.get(id)).filter((m): m is NavMenuItem => Boolean(m));
    const missing = INITIAL_MENUS.filter((m) => !order.includes(m.id));
    return [...ordered, ...missing];
  } catch {
    return INITIAL_MENUS;
  }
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
    dbMenuOrder,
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
  const [menus, setMenus] = useState<NavMenuItem[]>(loadOrderedMenus);
  const [activeMenuId, setActiveMenuId] = useState<string>(() => {
    const saved = localStorage.getItem(ACTIVE_MENU_KEY);
    return isValidMenuId(INITIAL_MENUS, saved) ? saved! : 'dashboard';
  });

  // Per-User Recent Menus State
  const [recentMenus, setRecentMenus] = useState<RecentMenuRecord[]>([]);
  const [recentDirty, setRecentDirty] = useState<boolean>(false);
  const [recentLastSyncedUtc, setRecentLastSyncedUtc] = useState<string | undefined>(undefined);
  const idleFlushTimerRef = useRef<number | null>(null);

  // Sync user role & permitted theme colour when restoring session on browser reload
  useEffect(() => {
    if (!authSession) return;
    setUserRole(authSession.role);
    const activeHex =
      authSession.canCustomizeTheme && authSession.preferredColorHex
        ? authSession.preferredColorHex
        : getDefaultText('DEFAULT_BRAND_COLOR', '#9E007E');
    setThemeMode('single');
    setPrimaryColor(activeHex);
    setScrollbarColor(activeHex);
  }, [authSession?.userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply SuperAdmin's menu order from SQL Server when loaded (filtering any legacy showcase id)
  useEffect(() => {
    if (!dbMenuOrder || dbMenuOrder.length === 0) return;
    const cleanOrder = dbMenuOrder.filter((id) => id !== 'login-showcase');
    const map = new Map(INITIAL_MENUS.map((m) => [m.id, m]));
    const ordered = cleanOrder.map((id) => map.get(id)).filter((m): m is NavMenuItem => Boolean(m));
    const missing = INITIAL_MENUS.filter((m) => !cleanOrder.includes(m.id));
    if (ordered.length > 0) setMenus([...ordered, ...missing]);
  }, [dbMenuOrder]);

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

  // Flush Recent Menus & Last Visited Page to SQL Server on Tab Hide or Window Close (Client CR 5.4)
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

  const handleReorderMenus = (next: NavMenuItem[]) => {
    setMenus(next);
    try {
      localStorage.setItem(MENU_ORDER_KEY, JSON.stringify(next.map((m) => m.id)));
    } catch {
      // ignore
    }
  };

  // Client CR 5.4: Save LastVisitedMenuId to SQL Server as user navigates
  const handleSelectMenu = (id: string) => {
    if (!isValidMenuId(menus, id)) return;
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

  // Inactivity Monitor: Auto-lock session after SuperAdmin-configured idleTimeoutMinutes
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

    // Client CR 5.4: Open target page (Attendance Check-In if toggled, else user's saved last visited page, else Dashboard)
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
    trackMenuLocally(session, nextMenu);
    updateUserSessionPreferencesApi(session.userId, { lastVisitedMenuId: nextMenu });
  };

  const handleSignOut = async () => {
    if (idleFlushTimerRef.current !== null) {
      window.clearTimeout(idleFlushTimerRef.current);
      idleFlushTimerRef.current = null;
    }
    if (authSession) {
      // Client CR 5.4: Persist exact last open page to SQL Server before signing out
      await Promise.all([
        updateUserSessionPreferencesApi(authSession.userId, { lastVisitedMenuId: activeMenuId }, true),
        flushRecentMenusToDb(authSession.userId, true, recentMenusLimit),
      ]);
    }
    setLockState(null);
    setIsSwitchingBranch(false);
    setAuthSession(null);
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      sessionStorage.removeItem(LOCK_STATE_KEY);
    } catch {
      // ignore
    }
    // Reset visual accent back to default #9E007E when returning to Sign-In (Client CR 2.7 & 5.2)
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

  const handleSwitchBranchConfirm = async (branch: AllocatedBranchItem, remember: boolean) => {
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
    const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
    toast.success(
      'Active Branch Switched',
      `${branch.companyName} ${sep} ${branch.branchName}`
    );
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
        recentMenus={recentMenus}
        recentSyncDirty={recentDirty}
        recentLastSyncedAtUtc={recentLastSyncedUtc}
        onClearRecentMenus={handleClearRecent}
        onForceSyncRecentMenus={handleForceSyncRecent}
      >
        {activeMenuId === 'ui-kit' ? (
          <ControlGalleryPage />
        ) : activeMenuId === 'app-settings' ? (
          <ApplicationSettingsPage onRequestLockScreen={() => triggerLockSession('manual')} />
        ) : activeMenuId === 'releases' ? (
          <ReleaseTimelinePage />
        ) : activeMenuId === 'manual' ? (
          <Card title="PROMPT HRMS — User Manual" subtitle="Step-by-step application guide">
            <ol style={{ paddingInlineStart: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <li><strong>Studio Split Sign-In &amp; 3-Step Server-Masked OTP:</strong> Sign in with User ID / Email &amp; Password or use the 3-step One-Time Code flow (Step 1 Identify → Step 2 Read-Only Server-Masked Details → Step 3 6-Digit SMS/Email Verification). Enable <em>Open Attendance Check-In immediately</em> to jump straight to biometric check-in.</li>
              <li><strong>SQL Server Allocated Branch Selection:</strong> After authentication, users with multiple allocated branches in <code>dbo.UserBranchAllocations</code> choose their working branch; single-branch users go straight in automatically.</li>
              <li><strong>Default Values Table (Zero Hardcoding):</strong> Under <em>Application Settings → 5. Default Values Table (DB)</em>, SuperAdmin can update copyright text, company name, suite version, brand colour (<code>#9E007E</code>), or mobile country code (<code>+973</code>) in SQL Server and see every screen update live without code changes.</li>
              <li><strong>Resume Last Visited Page &amp; Lock Screen:</strong> Signing out or locking the screen saves your active page in <code>dbo.AppUsers.LastVisitedMenuId</code> so your next sign-in re-opens the exact page where you left off.</li>
              <li><strong>Permission-Gated Brand Colour:</strong> Users granted <code>CanCustomizeTheme</code> in <code>dbo.AppUsers</code> can personalize their workspace colour inside the dashboard while Sign-In always uses <code>#9E007E</code>.</li>
              <li><strong>Global Regional Formatting:</strong> Configure Gulf Currency (<code>BHD</code> 3 decimals default), Date Format (<code>DD-MM-YYYY</code> / <code>DD-MMM-YYYY</code>), Time Format (<code>12h</code> / <code>24h</code>), and Time Zone (<code>Asia/Bahrain</code>) in <em>Application Settings</em>.</li>
            </ol>
          </Card>
        ) : (
          <Card
            title={`Module: ${activePageTitle}`}
            subtitle={`Signed in as ${authSession.displayName} (${authSession.roleTitle}) ${sep} ${activeCompanyName} ${sep} ${activeBranchName}`}
          >
            <p style={{ margin: 0, color: 'var(--ug-text-secondary)' }}>
              This module placeholder will be built in the upcoming feature phase using the approved{' '}
              <code>@controls</code> library.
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
