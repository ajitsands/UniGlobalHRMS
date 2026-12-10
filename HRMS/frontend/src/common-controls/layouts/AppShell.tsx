import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe,
  GripVertical,
  History,
  Lock,
  LogOut,
  Menu,
  Moon,
  Palette,
  Pin,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Star,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  CARD_SHADOW_LEVELS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_PRESETS,
  GRADIENT_PRESETS,
  HeaderFooterStyle,
  MenuLayout,
  SINGLE_COLOR_PRESETS,
  SURFACE_THEME_PRESETS,
  TEXT_COLOR_PRESETS,
  ThemeMode,
  useTheme,
} from '../tokens/ThemeContext';
import { Accordion, Drawer } from '../controls/ContainersAndPopups';
import { Badge, Button, HelpPopup, Tooltip } from '../controls/HelpAndFeedback';
import { SwitchToggle } from '../controls/FormControls';
import { PromptLogo } from '../controls/BrandAndLoader';
import { HeaderProfileMenu, UserProfileInfo } from '../controls/UserProfileAndLock';
import { useToast } from '../controls/ToastSystem';

export interface NavMenuItem {
  id: string;
  label: string;
  labelAr: string;
  icon: React.ReactNode;
  children?: NavMenuItem[];
}

export interface RecentMenuRecord {
  menuId: string;
  label: string;
  labelAr: string;
  parentLabel?: string;
  branchId?: number;
  branchName?: string;
  branchNameAr?: string;
  accessedAtUtc: string;
  visitCount: number;
}

export interface FavoriteMenuRecord {
  menuId: string;
  label: string;
  labelAr: string;
  parentLabel?: string;
  createdAtUtc?: string;
}

export interface HeaderBranchOption {
  branchId: number;
  branchCode: string;
  branchName: string;
  branchNameAr?: string;
  companyId: number;
  companyCode?: string;
  companyName: string;
  companyNameAr?: string;
  isDefault?: boolean;
}

interface AppShellProps {
  menuItems: NavMenuItem[];
  onReorderMenus: (items: NavMenuItem[]) => void;
  activeMenuId: string;
  onSelectMenu: (id: string) => void;
  currentUser?: UserProfileInfo;
  currentUserLabel?: string;
  onUserColorChange?: (hex: string) => void;
  onLockScreen?: () => void;
  onSignOut?: () => void;
  allocatedBranches?: HeaderBranchOption[];
  activeBranchId?: number;
  defaultBranchId?: number | null;
  onSelectBranch?: (branchId: number) => void;
  onSetDefaultBranch?: (branchId: number) => void;
  favoriteMenus?: FavoriteMenuRecord[];
  onToggleFavoriteMenu?: (menuId: string) => void;
  onRemoveFavoriteMenu?: (menuId: string) => void;
  recentMenus?: RecentMenuRecord[];
  recentSyncDirty?: boolean;
  recentLastSyncedAtUtc?: string;
  onSelectRecentMenu?: (rec: RecentMenuRecord) => void;
  onClearRecentMenus?: () => void;
  onForceSyncRecentMenus?: () => void;
  children: React.ReactNode;
}

const PROMPT_ERP_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Maroon', hex: '#9E007E' },
  { name: 'Green', hex: '#00A76F' },
  { name: 'Olive', hex: '#6B8E23' },
  { name: 'Purple', hex: '#7C3AED' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Rose', hex: '#E11D48' },
  { name: 'Sky', hex: '#0EA5E9' },
  { name: 'Cyan', hex: '#0891B2' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Crimson', hex: '#A01800' },
  { name: 'Magenta', hex: '#D912E6' },
  { name: 'Navy Blue', hex: '#13215C' },
  { name: 'Deep Blue', hex: '#243070' },
];

export const AppShell: React.FC<AppShellProps> = ({
  menuItems,
  onReorderMenus,
  activeMenuId,
  onSelectMenu,
  currentUser,
  currentUserLabel,
  onUserColorChange,
  onLockScreen,
  onSignOut,
  allocatedBranches = [],
  activeBranchId,
  defaultBranchId,
  onSelectBranch,
  onSetDefaultBranch,
  favoriteMenus = [],
  onToggleFavoriteMenu,
  onRemoveFavoriteMenu,
  recentMenus = [],
  recentSyncDirty = false,
  recentLastSyncedAtUtc,
  onSelectRecentMenu,
  onClearRecentMenus,
  onForceSyncRecentMenus,
  children,
}) => {
  const {
    surfaceTheme,
    applySurfaceTheme,
    isDarkTheme,
    toggleDarkMode,
    themeMode,
    setThemeMode,
    primaryColor,
    setPrimaryColor,
    gradientId,
    setGradientId,
    menuLayout,
    setMenuLayout,
    menuSticky,
    setMenuSticky,
    headerFooterStyle,
    setHeaderFooterStyle,
    headerFooterColor,
    setHeaderFooterColor,
    hfTextColor,
    setHfTextColor,
    hfGradStart,
    setHfGradStart,
    hfGradEnd,
    setHfGradEnd,
    hfGradAngle,
    setHfGradAngle,
    menuBgStyle,
    setMenuBgStyle,
    menuBgColor,
    setMenuBgColor,
    menuTextColor,
    setMenuTextColor,
    menuGradStart,
    setMenuGradStart,
    menuGradEnd,
    setMenuGradEnd,
    menuGradAngle,
    setMenuGradAngle,
    resetAppearance,
    language,
    setLanguage,
    fontSizePx,
    setFontSizePx,
    fontFamilyId,
    setFontFamilyId,
    cardShadowLevel,
    setCardShadowLevel,
    scrollbarColor,
    setScrollbarColor,
    quickAccessIds,
    toggleQuickAccess,
    userRole,
    setUserRole,
    isAdmin,
    isMenuLocked,
    setIsMenuLocked,
    lockCorporateTheme,
    setLockCorporateTheme,
    recentMenusLimit,
    setRecentMenusLimit,
    dateFormat,
    currencyCode,
    timeZone,
    formatDateTime,
    isSavingToDb,
    dbConnected,
    lastSavedBy,
    lastSavedAtUtc,
    saveGlobalSettingsToDb,
    getDefaultText,
    formatCopyrightLine,
  } = useTheme();
  const toast = useToast();
  const canCustomizeTheme = currentUser ? Boolean(currentUser.canCustomizeTheme) : isAdmin;
  const isLockedForCurrentUser = userRole !== 'SuperAdmin' && lockCorporateTheme;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [recentDrawerOpen, setRecentDrawerOpen] = useState(false);
  const [favoritesDrawerOpen, setFavoritesDrawerOpen] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>(['employees']);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const closeDropdownTimerRef = useRef<number | null>(null);

  // Auto-expand parent group in vertical sidebar when a child menu is active
  useEffect(() => {
    const parentWithActiveChild = menuItems.find((m) =>
      m.children?.some((c) => c.id === activeMenuId)
    );
    if (parentWithActiveChild) {
      setExpandedIds((prev) =>
        prev.includes(parentWithActiveChild.id) ? prev : [...prev, parentWithActiveChild.id]
      );
    }
  }, [activeMenuId, menuItems]);

  const openHoverDropdown = (id: string) => {
    if (closeDropdownTimerRef.current !== null) {
      window.clearTimeout(closeDropdownTimerRef.current);
      closeDropdownTimerRef.current = null;
    }
    setOpenDropdownId(id);
  };

  const scheduleCloseDropdown = () => {
    if (closeDropdownTimerRef.current !== null) {
      window.clearTimeout(closeDropdownTimerRef.current);
    }
    closeDropdownTimerRef.current = window.setTimeout(() => {
      setOpenDropdownId(null);
      closeDropdownTimerRef.current = null;
    }, 180);
  };
  const [isScrolled, setIsScrolled] = useState(false);
  const [quickDropdownOpen, setQuickDropdownOpen] = useState(false);
  const quickDropdownRef = useRef<HTMLDivElement>(null);
  const branchDropdownRef = useRef<HTMLDivElement>(null);

  // Draggable Floating Dock position (persisted in localStorage)
  const DOCK_POS_KEY = 'uniglobal_hrms_dock_pos_v1';
  const [dockPos, setDockPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem(DOCK_POS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const dockRef = useRef<HTMLElement>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number } | null>(null);

  const startDockDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!dockRef.current) return;
    const rect = dockRef.current.getBoundingClientRect();
    dragOffsetRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };

    const onMove = (ev: MouseEvent) => {
      if (!dragOffsetRef.current || !dockRef.current) return;
      const w = dockRef.current.offsetWidth;
      const h = dockRef.current.offsetHeight;
      const nextX = Math.max(8, Math.min(window.innerWidth - w - 8, ev.clientX - dragOffsetRef.current.dx));
      const nextY = Math.max(8, Math.min(window.innerHeight - h - 8, ev.clientY - dragOffsetRef.current.dy));
      setDockPos({ x: nextX, y: nextY });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (dockRef.current) {
        const r = dockRef.current.getBoundingClientRect();
        const finalPos = { x: Math.round(r.left), y: Math.round(r.top) };
        setDockPos(finalPos);
        try {
          localStorage.setItem(DOCK_POS_KEY, JSON.stringify(finalPos));
        } catch {
          // ignore
        }
      }
      dragOffsetRef.current = null;
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const dockOpensUp = dockPos ? dockPos.y > window.innerHeight / 2 : true;

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 48);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (quickDropdownRef.current && !quickDropdownRef.current.contains(e.target as Node)) {
        setQuickDropdownOpen(false);
      }
      if (branchDropdownRef.current && !branchDropdownRef.current.contains(e.target as Node)) {
        setBranchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const isAr = language === 'ar';
  const getLabel = (item: NavMenuItem) => (isAr ? item.labelAr : item.label);

  const isHfDark = headerFooterStyle === 'single' || headerFooterStyle === 'gradient';
  const hfInlineStyle: React.CSSProperties = {
    ...(headerFooterStyle === 'single'
      ? { background: headerFooterColor }
      : headerFooterStyle === 'gradient'
      ? { background: `linear-gradient(${hfGradAngle}deg, ${hfGradStart} 0%, ${hfGradEnd} 100%)` }
      : {}),
    color: hfTextColor,
  };
  const hfClass =
    headerFooterStyle === 'single'
      ? 'is-single-colored'
      : headerFooterStyle === 'gradient'
      ? 'is-gradient'
      : '';

  const isMenuColored = menuBgStyle === 'single' || menuBgStyle === 'gradient';
  const menuInlineStyle: React.CSSProperties | undefined =
    menuBgStyle === 'single'
      ? { background: menuBgColor }
      : menuBgStyle === 'gradient'
      ? { background: `linear-gradient(${menuGradAngle}deg, ${menuGradStart} 0%, ${menuGradEnd} 100%)` }
      : undefined;
  const menuColorClass = isMenuColored ? 'ug-menu-colored' : '';

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx || isMenuLocked) return;
    const copy = [...menuItems];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    onReorderMenus(copy);
    setDragIdx(null);
  };

  const allFlatItems = menuItems.flatMap((m) => (m.children ? [m, ...m.children] : [m]));
  const quickItems = allFlatItems.filter((m) => quickAccessIds.includes(m.id));
  const activeNavEntry = allFlatItems.find((m) => m.id === activeMenuId);
  const activeParentEntry = menuItems.find((p) => p.children?.some((c) => c.id === activeMenuId));
  const isCurrentPageFavorited = favoriteMenus.some((f) => f.menuId === activeMenuId);
  const activeBranchObj = allocatedBranches.find((b) => b.branchId === activeBranchId);

  const renderNavItem = (item: NavMenuItem, idx: number, showPin = true) => {
    const hasSub = Boolean(item.children && item.children.length > 0);
    const isExpanded = expandedIds.includes(item.id);
    const isAct =
      item.id === activeMenuId || Boolean(item.children?.some((c) => c.id === activeMenuId));
    const isPinned = quickAccessIds.includes(item.id);
    const canDrag = !isMenuLocked;

    // Minimal Icon Rail: hover/click flyout submenu beside the rail
    if (menuLayout === 'minimal' && hasSub) {
      const isFlyoutOpen = openDropdownId === item.id;
      return (
        <div
          key={item.id}
          className="ug-nav-dropdown-wrap"
          onMouseEnter={() => openHoverDropdown(item.id)}
          onMouseLeave={scheduleCloseDropdown}
        >
          <button
            type="button"
            className={`ug-nav-item ${isAct ? 'active' : ''}`}
            onClick={() => setOpenDropdownId(isFlyoutOpen ? null : item.id)}
            title={getLabel(item)}
            style={{ justifyContent: 'center' }}
          >
            {item.icon}
          </button>
          {isFlyoutOpen && (
            <div
              className="ug-nav-dropdown-panel"
              style={{ top: 0, insetInlineStart: 'calc(100% + 6px)' }}
            >
              <div
                style={{
                  padding: '5px 10px',
                  fontSize: '0.815rem',
                  fontWeight: 700,
                  color: 'var(--ug-muted)',
                  borderBottom: '1px solid var(--ug-border)',
                  marginBottom: 3,
                }}
              >
                {getLabel(item)}
              </div>
              {item.children!.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  className={`ug-nav-item ${sub.id === activeMenuId ? 'active' : ''}`}
                  onClick={() => {
                    onSelectMenu(sub.id);
                    setOpenDropdownId(null);
                  }}
                >
                  {sub.icon}
                  <span>{getLabel(sub)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    if ((menuLayout === 'horizontal' || menuLayout === 'docking') && hasSub) {
      const isDropOpen = openDropdownId === item.id;
      const shouldOpenUp = menuLayout === 'docking' && dockOpensUp;
      return (
        <div
          key={item.id}
          className="ug-nav-dropdown-wrap"
          draggable={canDrag}
          onDragStart={() => setDragIdx(idx)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => handleDrop(idx)}
          onMouseEnter={() => openHoverDropdown(item.id)}
          onMouseLeave={scheduleCloseDropdown}
        >
          <button
            type="button"
            className={`ug-nav-item ${isAct ? 'active' : ''}`}
            onClick={() => setOpenDropdownId(isDropOpen ? null : item.id)}
          >
            {item.icon}
            <span className="ug-nav-label">{getLabel(item)}</span>
            <ChevronDown size={13} />
          </button>
          {isDropOpen && (
            <div className={`ug-nav-dropdown-panel ${shouldOpenUp ? 'opens-up' : ''}`}>
              {item.children!.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  className={`ug-nav-item ${sub.id === activeMenuId ? 'active' : ''}`}
                  onClick={() => {
                    onSelectMenu(sub.id);
                    setOpenDropdownId(null);
                  }}
                >
                  {sub.icon}
                  <span>{getLabel(sub)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={item.id}
        draggable={canDrag}
        onDragStart={() => setDragIdx(idx)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => handleDrop(idx)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button
            type="button"
            className={`ug-nav-item ${isAct && !hasSub ? 'active' : ''}`}
            onClick={() => {
              if (hasSub && menuLayout === 'vertical') {
                toggleExpand(item.id);
              } else {
                onSelectMenu(hasSub && item.children ? item.children[0].id : item.id);
              }
            }}
            title={getLabel(item)}
          >
            {canDrag && menuLayout === 'vertical' && (
              <GripVertical size={13} style={{ opacity: 0.55, cursor: 'grab' }} />
            )}
            {item.icon}
            <span className="ug-nav-label" style={{ flex: 1 }}>
              {getLabel(item)}
            </span>
            {hasSub && menuLayout === 'vertical' && (
              isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
            )}
          </button>

          {showPin && menuLayout === 'vertical' && !hasSub && (
            <Tooltip content={isPinned ? 'Remove from Quick Access' : 'Pin to Quick Access'}>
              <button
                type="button"
                className="ug-icon-btn"
                style={{
                  width: 26,
                  height: 26,
                  color: isPinned ? 'var(--ug-amber)' : 'var(--ug-muted)',
                }}
                onClick={() => toggleQuickAccess(item.id)}
              >
                <Pin size={12} />
              </button>
            </Tooltip>
          )}
        </div>

        {hasSub && menuLayout === 'vertical' && isExpanded && (
          <div className="ug-submenu-list">
            {item.children!.map((sub) => {
              const subPinned = quickAccessIds.includes(sub.id);
              return (
                <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <button
                    type="button"
                    className={`ug-nav-item ${sub.id === activeMenuId ? 'active' : ''}`}
                    style={{ padding: '7px 10px', fontSize: '0.926rem' }}
                    onClick={() => onSelectMenu(sub.id)}
                  >
                    {sub.icon}
                    <span className="ug-nav-label" style={{ flex: 1 }}>
                      {getLabel(sub)}
                    </span>
                  </button>
                  <Tooltip content={subPinned ? 'Remove from Quick Access' : 'Pin to Quick Access'}>
                    <button
                      type="button"
                      className="ug-icon-btn"
                      style={{
                        width: 24,
                        height: 24,
                        color: subPinned ? 'var(--ug-amber)' : 'var(--ug-muted)',
                      }}
                      onClick={() => toggleQuickAccess(sub.id)}
                    >
                      <Pin size={11} />
                    </button>
                  </Tooltip>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="ug-shell">
      {/* UniGlobal Header (Light Default / User Single Color / User Gradient) */}
      <header className={`ug-header ${hfClass}`} style={hfInlineStyle}>
        <div className="ug-brand">
          <button
            type="button"
            className="ug-icon-btn ug-mobile-menu-btn"
            style={{ color: hfTextColor }}
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open mobile menu"
          >
            <Menu size={20} />
          </button>
          <PromptLogo
            variant={isHfDark ? 'white' : isDarkTheme ? 'invert' : 'color'}
            height={38}
          />
          <span
            aria-hidden="true"
            style={{
              height: 28,
              width: 1,
              background:
                isHfDark || isDarkTheme
                  ? 'rgba(255, 255, 255, 0.28)'
                  : 'var(--ug-border-strong)',
              marginInline: 2,
              flexShrink: 0,
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap', minWidth: 0 }}>
            <span
              className="ug-hide-mobile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: '0.74rem',
                fontWeight: 800,
                letterSpacing: '0.9px',
                background: isHfDark
                  ? 'rgba(255, 255, 255, 0.18)'
                  : 'color-mix(in srgb, var(--ug-primary) 12%, transparent)',
                color: isHfDark ? '#ffffff' : 'var(--ug-primary)',
                border: isHfDark
                  ? '1px solid rgba(255, 255, 255, 0.28)'
                  : '1px solid color-mix(in srgb, var(--ug-primary) 24%, transparent)',
                flexShrink: 0,
              }}
            >
              {isAr ? 'الموارد البشرية' : 'HRMS'}
            </span>

            {/* Client Follow-up CR 9.2: Interactive Header Branch Dropdown with "Set as default branch" Star */}
            {allocatedBranches.length > 0 ? (
              <div ref={branchDropdownRef} className="ug-nav-dropdown-wrap" style={{ minWidth: 0 }}>
                <button
                  type="button"
                  className="ug-header-branch-btn"
                  onClick={() => setBranchDropdownOpen((o) => !o)}
                  aria-expanded={branchDropdownOpen}
                  aria-label={isAr ? 'تبديل الفرع أو تعيين الفرع الافتراضي' : 'Switch branch or set default branch'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '5px 10px',
                    borderRadius: 8,
                    border: isHfDark
                      ? '1px solid rgba(255, 255, 255, 0.28)'
                      : '1px solid var(--ug-border-strong)',
                    background: isHfDark ? 'rgba(255, 255, 255, 0.12)' : 'var(--ug-surface-alt)',
                    color: isHfDark ? '#ffffff' : 'var(--ug-text)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Building2
                    size={14}
                    style={{
                      color: isHfDark ? '#ffffff' : 'var(--ug-primary)',
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeBranchObj
                      ? `${activeBranchObj.branchCode} - ${
                          isAr && activeBranchObj.branchNameAr
                            ? activeBranchObj.branchNameAr
                            : activeBranchObj.branchName
                        }`
                      : currentUser?.branchName || 'Select Branch'}
                  </span>
                  {activeBranchId && defaultBranchId === activeBranchId && (
                    <Star
                      size={13}
                      fill="#F59E0B"
                      color="#F59E0B"
                      style={{ flexShrink: 0 }}
                    />
                  )}
                  <ChevronDown size={13} style={{ opacity: 0.75, flexShrink: 0 }} />
                </button>

                {branchDropdownOpen && (
                  <div
                    className="ug-nav-dropdown-panel"
                    style={{
                      minWidth: 'min(330px, calc(100vw - 24px))',
                      maxWidth: 'calc(100vw - 24px)',
                      padding: 6,
                      zIndex: 120,
                    }}
                  >
                    <div
                      style={{
                        padding: '6px 10px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--ug-muted)',
                        borderBottom: '1px solid var(--ug-border)',
                        marginBottom: 4,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span>
                        {isAr ? 'الفروع المخصصة لحسابك' : 'ALLOCATED BRANCHES'} ({allocatedBranches.length})
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#D97706' }}>
                        ★ = {isAr ? 'الافتراضي' : 'Default'}
                      </span>
                    </div>

                    {allocatedBranches.map((br) => {
                      const isSelected = br.branchId === activeBranchId;
                      const isDef = defaultBranchId === br.branchId;
                      const bName = isAr && br.branchNameAr ? br.branchNameAr : br.branchName;
                      const cName = isAr && br.companyNameAr ? br.companyNameAr : br.companyName;

                      return (
                        <div
                          key={br.branchId}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            padding: '7px 9px',
                            borderRadius: 8,
                            background: isSelected ? 'var(--ug-primary-soft)' : 'transparent',
                            border: isSelected
                              ? '1px solid color-mix(in srgb, var(--ug-primary) 30%, transparent)'
                              : '1px solid transparent',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBranch?.(br.branchId);
                              setBranchDropdownOpen(false);
                            }}
                            style={{
                              flex: 1,
                              minWidth: 0,
                              border: 'none',
                              background: 'transparent',
                              textAlign: 'start',
                              cursor: 'pointer',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 9,
                              color: 'var(--ug-text)',
                            }}
                          >
                            <span
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 6,
                                background: isSelected ? 'var(--ug-primary)' : 'var(--ug-surface-alt)',
                                color: isSelected ? '#ffffff' : 'var(--ug-primary)',
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                display: 'grid',
                                placeItems: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {br.companyCode || 'UG'}
                            </span>
                            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <span
                                style={{
                                  fontWeight: isSelected ? 800 : 700,
                                  fontSize: '0.84rem',
                                  color: isSelected ? 'var(--ug-primary)' : 'var(--ug-text)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {br.branchCode} - {bName}
                              </span>
                              <span
                                style={{
                                  fontSize: '0.73rem',
                                  color: 'var(--ug-muted)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {cName}
                              </span>
                            </span>
                          </button>

                          {onSetDefaultBranch && (
                            <Tooltip
                              content={
                                isDef
                                  ? isAr
                                    ? 'الفرع الافتراضي الحالي'
                                    : 'Current default branch'
                                  : isAr
                                  ? 'تعيين كفرع افتراضي'
                                  : 'Set as default branch'
                              }
                              theme="dark"
                              placement="left"
                            >
                              <button
                                type="button"
                                className="ug-icon-btn"
                                aria-label={isAr ? 'تعيين كفرع افتراضي' : 'Set as default branch'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSetDefaultBranch(br.branchId);
                                }}
                                style={{
                                  width: 30,
                                  height: 30,
                                  flexShrink: 0,
                                  color: isDef ? '#F59E0B' : 'var(--ug-muted)',
                                }}
                              >
                                <Star
                                  size={16}
                                  fill={isDef ? '#F59E0B' : 'none'}
                                  color={isDef ? '#F59E0B' : '#94A3B8'}
                                />
                              </button>
                            </Tooltip>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div
                className="ug-header-sub"
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 500,
                  color: hfTextColor,
                  opacity: 0.82,
                  whiteSpace: 'nowrap',
                }}
              >
                {currentUser?.companyName && currentUser?.branchName
                  ? `${currentUser.companyName} ${getDefaultText('COPYRIGHT_SEPARATOR', '·')} ${currentUser.branchName}`
                  : getDefaultText('COMPANY_NAME', 'UniGlobal Consultancy Services W.L.L.')}
              </div>
            )}
          </div>
        </div>

        <div className="ug-header-actions">
          {/* Compact Quick Access Menu near Help when page is scrolled */}
          {isScrolled && (
            <div ref={quickDropdownRef} className="ug-nav-dropdown-wrap ug-hide-mobile">
              <Tooltip
                content={isAr ? 'القوائم المثبتة للوصول السريع' : 'Pinned Quick Access Menus'}
                theme="primary"
                placement="bottom"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pin size={13} style={{ color: 'var(--ug-amber)' }} />}
                  onClick={() => setQuickDropdownOpen((o) => !o)}
                >
                  {isAr ? 'الوصول السريع' : 'Quick Access'} ({quickItems.length})
                  <ChevronDown size={13} />
                </Button>
              </Tooltip>

              {quickDropdownOpen && (
                <div
                  className="ug-nav-dropdown-panel"
                  style={{ insetInlineStart: 'auto', insetInlineEnd: 0, minWidth: 220 }}
                >
                  <div
                    style={{
                      padding: '6px 10px',
                      fontSize: '0.815rem',
                      fontWeight: 700,
                      color: 'var(--ug-muted)',
                      borderBottom: '1px solid var(--ug-border)',
                      marginBottom: 4,
                    }}
                  >
                    {isAr ? 'القوائم المثبتة' : 'PINNED QUICK MENUS'}
                  </div>
                  {quickItems.length === 0 ? (
                    <div style={{ padding: 10, fontSize: '0.889rem', color: 'var(--ug-muted)' }}>
                      No pinned menus yet
                    </div>
                  ) : (
                    quickItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`ug-nav-item ${activeMenuId === item.id ? 'active' : ''}`}
                        onClick={() => {
                          onSelectMenu(item.id);
                          setQuickDropdownOpen(false);
                        }}
                      >
                        {item.icon}
                        <span>{getLabel(item)}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Quick User Comfort Font Size Controls (A- / A / A+) in Header */}
          <div
            className="ug-hide-mobile"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              border: '1px solid var(--ug-border-strong)',
              borderRadius: 'var(--ug-radius-sm)',
              background: 'var(--ug-surface)',
              overflow: 'hidden',
            }}
            aria-label="Adjust font size for reading comfort"
          >
            <Tooltip content="Decrease font size" theme="primary" placement="bottom">
              <button
                type="button"
                className="ug-btn ug-btn-ghost ug-btn-sm"
                style={{ borderRadius: 0, padding: '4px 8px', color: 'var(--ug-text)' }}
                disabled={fontSizePx <= 10}
                onClick={() => setFontSizePx(Math.max(10, Number((fontSizePx - 1).toFixed(1))))}
              >
                A-
              </button>
            </Tooltip>
            <Tooltip content={`Current: ${fontSizePx}px (click to reset)`} theme="primary" placement="bottom">
              <button
                type="button"
                className="ug-btn ug-btn-ghost ug-btn-sm"
                style={{
                  borderRadius: 0,
                  padding: '4px 7px',
                  borderInline: '1px solid var(--ug-border)',
                  color: 'var(--ug-primary)',
                  fontWeight: 700,
                }}
                onClick={() => setFontSizePx(13.5)}
              >
                A
              </button>
            </Tooltip>
            <Tooltip content="Increase font size" theme="primary" placement="bottom">
              <button
                type="button"
                className="ug-btn ug-btn-ghost ug-btn-sm"
                style={{ borderRadius: 0, padding: '4px 8px', color: 'var(--ug-text)' }}
                disabled={fontSizePx >= 20}
                onClick={() => setFontSizePx(Math.min(20, Number((fontSizePx + 1).toFixed(1))))}
              >
                A+
              </button>
            </Tooltip>
          </div>

          {/* Quick Light / Dark Mode Toggle */}
          <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
            <Tooltip
              content={isDarkTheme ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              theme="primary"
              placement="bottom"
            >
              <Button
                variant="secondary"
                size="sm"
                icon={isDarkTheme ? <Sun size={14} style={{ color: '#f59e0b' }} /> : <Moon size={14} />}
                onClick={toggleDarkMode}
                aria-label="Toggle Light or Dark Theme"
              />
            </Tooltip>
          </span>

          <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
            <Tooltip
              content={isAr ? 'مساعدة التنقل ومساحة العمل' : 'Navigation & Workspace Quick Help'}
              theme="primary"
              placement="bottom"
            >
              <HelpPopup
                title="Navigation & Workspace Help"
                summary="Customize your workspace layout, theme colors, language (EN/AR), and Quick Access shortcuts."
                steps={[
                  'Click the Pin icon next to any menu item to add it to your Easy Access bar.',
                  'Open Appearance & Layout Studio to switch between Vertical, Horizontal, Docking, or Minimal menus.',
                  'Admins can drag and drop menu items in Vertical mode and lock the menu flow.',
                ]}
                manualSection="Section 1.2 — Workspace & Menu Customization"
                onOpenManual={() => onSelectMenu('manual')}
              />
            </Tooltip>
          </span>

          <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
            <Tooltip
              content={isAr ? 'Switch to English (LTR)' : 'التبديل إلى اللغة العربية (RTL)'}
              theme="primary"
              placement="bottom"
            >
              <Button
                variant="secondary"
                size="sm"
                icon={<Globe size={14} />}
                onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              >
                <span className="ug-hide-mobile">{isAr ? 'English' : 'العربية'}</span>
              </Button>
            </Tooltip>
          </span>

          <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
            <Tooltip
              content={isAr ? 'دليل استخدام النظام خطوة بخطوة' : 'Open Step-by-Step User Manual'}
              theme="primary"
              placement="bottom"
            >
              <Button
                variant="secondary"
                size="sm"
                icon={<BookOpen size={14} />}
                onClick={() => onSelectMenu('manual')}
              >
                <span className="ug-hide-mobile">{isAr ? 'دليل المستخدم' : 'Manual'}</span>
              </Button>
            </Tooltip>
          </span>

          {/* Per-User Recently Accessed Menus (Clock) & Favourites (Star) — PROMPT ERP Fig 10-A */}
          <Tooltip
            content={
              isAr
                ? `آخر القوائم المفتوحة مع الفرع والتاريخ`
                : `Recent Menus (Last ${recentMenusLimit} with Branch & Timestamp)`
            }
            theme="primary"
            placement="bottom"
          >
            <Button
              variant="secondary"
              size="sm"
              icon={<History size={14} style={{ color: 'var(--ug-primary)' }} />}
              onClick={() => setRecentDrawerOpen(true)}
              aria-label={isAr ? 'القوائم الأخيرة' : 'Recent Menus'}
            >
              <span className="ug-hide-mobile">{isAr ? 'الأخيرة' : 'Recent'}</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 18,
                  height: 18,
                  padding: '0 5px',
                  borderRadius: 999,
                  background: 'var(--ug-primary-soft)',
                  color: 'var(--ug-primary)',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                }}
              >
                {Math.min(recentMenus.length, recentMenusLimit)}
              </span>
            </Button>
          </Tooltip>

          {/* Client Follow-up CR 10.1: Header Favourites Icon -> Opens "Favorite Menus" Panel */}
          <Tooltip
            content={isAr ? 'القوائم المفضلة المحفوظة لحسابك' : 'Favorite Menus'}
            theme="primary"
            placement="bottom"
          >
            <Button
              variant="secondary"
              size="sm"
              icon={
                <Star
                  size={14}
                  fill={favoriteMenus.length > 0 ? '#F59E0B' : 'none'}
                  color={favoriteMenus.length > 0 ? '#F59E0B' : 'var(--ug-primary)'}
                />
              }
              onClick={() => setFavoritesDrawerOpen(true)}
              aria-label={isAr ? 'القوائم المفضلة' : 'Favorite Menus'}
            >
              <span className="ug-hide-mobile">{isAr ? 'المفضلة' : 'Favourites'}</span>
              {favoriteMenus.length > 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: 'rgba(245, 158, 11, 0.16)',
                    color: '#B45309',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                  }}
                >
                  {favoriteMenus.length}
                </span>
              )}
            </Button>
          </Tooltip>

          {/* Global Application Settings Icon -> Navigates to Application Settings Page */}
          <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
            <Tooltip
              content={
                isAr
                  ? `إعدادات النظام (${currencyCode} • ${dateFormat} • ${timeZone})`
                  : `Application Settings (${currencyCode} • ${dateFormat} • ${timeZone})`
              }
              theme="primary"
              placement="bottom"
            >
              <Button
                variant={activeMenuId === 'app-settings' ? 'primary' : 'secondary'}
                size="sm"
                icon={<Settings size={15} />}
                onClick={() => onSelectMenu('app-settings')}
                aria-label="Open Application Settings"
              >
                <span className="ug-hide-mobile">{isAr ? 'الإعدادات' : 'Settings'}</span>
              </Button>
            </Tooltip>
          </span>

          {/* Client CR 5.2: Colour/Theme option shown inside dashboard ONLY for permitted users */}
          {canCustomizeTheme && (
            <span className="ug-hide-sm-header" style={{ display: 'inline-flex' }}>
              <Tooltip
                content={isAr ? 'تخصيص المظهر والألوان والقوائم' : 'Customize Theme, Colors & Menu Layout'}
                theme="primary"
                placement="bottom"
              >
                <Button
                  variant="primary"
                  size="sm"
                  icon={<SlidersHorizontal size={14} />}
                  onClick={() => setSettingsOpen(true)}
                >
                  <span className="ug-hide-mobile">{isAr ? 'التخصيص' : 'Customize'}</span>
                </Button>
              </Tooltip>
            </span>
          )}

          {onSignOut && currentUser ? (
            <HeaderProfileMenu
              user={currentUser}
              onLockScreen={() => onLockScreen?.()}
              onSignOut={onSignOut}
            />
          ) : (
            onSignOut && (
              <Tooltip
                content={
                  currentUserLabel
                    ? `${currentUserLabel} — Click to Sign Out / Switch Login Screen`
                    : 'Sign Out to Login Screen'
                }
                theme="primary"
                placement="bottom"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<LogOut size={14} style={{ color: 'var(--ug-danger)' }} />}
                  onClick={onSignOut}
                >
                  <span className="ug-hide-mobile">{isAr ? 'خروج' : 'Sign Out'}</span>
                </Button>
              </Tooltip>
            )
          )}
        </div>
      </header>

      {/* Easy / Quick Access Bar */}
      <div className="ug-quick-bar">
        <span style={{ fontSize: '0.852rem', fontWeight: 700, color: 'var(--ug-muted)', whiteSpace: 'nowrap' }}>
          {isAr ? 'الوصول السريع:' : 'Quick Access:'}
        </span>
        {quickItems.length === 0 && (
          <span style={{ fontSize: '0.852rem', color: 'var(--ug-muted)' }}>
            Pin any menu from the sidebar for 1-click access
          </span>
        )}
        {quickItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`ug-quick-chip ${activeMenuId === item.id ? 'active' : ''}`}
            onClick={() => onSelectMenu(item.id)}
          >
            {item.icon}
            {getLabel(item)}
          </button>
        ))}
      </div>

      {/* Horizontal Menu Mode */}
      {menuLayout === 'horizontal' && (
        <nav
          className={`ug-horizontal-nav ${menuSticky ? 'is-sticky' : ''} ${menuColorClass}`}
          style={menuInlineStyle}
        >
          {menuItems.map((item, i) => renderNavItem(item, i, false))}
        </nav>
      )}

      {/* Main Content Area */}
      <div className="ug-body-wrap">
        {(menuLayout === 'vertical' || menuLayout === 'minimal') && (
          <aside
            className={`ug-sidebar ${menuLayout === 'minimal' ? 'is-minimal' : ''} ${menuSticky ? 'is-sticky' : ''} ${menuColorClass}`}
            style={menuInlineStyle}
          >
            {menuLayout === 'vertical' && isAdmin && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 8px 10px',
                  fontSize: '0.815rem',
                  color: 'var(--ug-muted)',
                }}
              >
                <span className="ug-nav-section-title" style={{ fontWeight: 700 }}>
                  {isMenuLocked ? 'MENU LOCKED' : 'DRAG TO REORDER'}
                </span>
                <button
                  type="button"
                  className="ug-icon-btn"
                  style={{ width: 24, height: 24 }}
                  onClick={() => setIsMenuLocked(!isMenuLocked)}
                  title={isMenuLocked ? 'Unlock Menu Order (Admin)' : 'Lock Menu Flow (Admin)'}
                >
                  {isMenuLocked ? <Lock size={13} /> : <Unlock size={13} />}
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {menuItems.map((item, i) => renderNavItem(item, i, true))}
            </div>
          </aside>
        )}

        <main className="ug-main">
          {/* Client Follow-up CR 10.1.1 & PROMPT ERP Fig 10-A: Per-Page Star Button on Every Page */}
          {onToggleFavoriteMenu && activeNavEntry && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 14,
                padding: '8px 14px',
                borderRadius: 10,
                background: 'var(--ug-surface)',
                border: '1px solid var(--ug-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--ug-primary)', display: 'inline-flex' }}>
                  {activeNavEntry.icon}
                </span>
                {activeParentEntry && (
                  <>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ug-muted)', fontWeight: 600 }}>
                      {getLabel(activeParentEntry)}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ug-muted)' }}>/</span>
                  </>
                )}
                <strong style={{ fontSize: '0.92rem', color: 'var(--ug-text)' }}>
                  {getLabel(activeNavEntry)}
                </strong>
                {currentUser?.branchName && (
                  <Badge variant="primary">
                    {currentUser.branchName}
                  </Badge>
                )}
              </div>

              <Tooltip
                content={
                  isCurrentPageFavorited
                    ? isAr
                      ? 'إزالة هذه الصفحة من القوائم المفضلة'
                      : 'Remove this page from Favorite Menus'
                    : isAr
                    ? 'إضافة هذه الصفحة إلى القوائم المفضلة'
                    : 'Add this page to Favorite Menus'
                }
                theme="dark"
                placement="left"
              >
                <button
                  type="button"
                  onClick={() => onToggleFavoriteMenu(activeMenuId)}
                  aria-pressed={isCurrentPageFavorited}
                  aria-label={
                    isCurrentPageFavorited
                      ? 'Remove from Favorite Menus'
                      : 'Add to Favorite Menus'
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: isCurrentPageFavorited
                      ? '1px solid #F59E0B'
                      : '1px solid var(--ug-border-strong)',
                    background: isCurrentPageFavorited ? '#F59E0B' : 'var(--ug-surface-alt)',
                    color: isCurrentPageFavorited ? '#FFFFFF' : 'var(--ug-text)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <Star
                    size={15}
                    fill={isCurrentPageFavorited ? '#FFFFFF' : 'none'}
                    color={isCurrentPageFavorited ? '#FFFFFF' : '#F59E0B'}
                  />
                  <span>
                    {isCurrentPageFavorited
                      ? isAr
                        ? 'في المفضلة'
                        : 'Favorited'
                      : isAr
                      ? 'إضافة للمفضلة'
                      : 'Add to Favourites'}
                  </span>
                </button>
              </Tooltip>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Floating / Docking Menu Mode (Draggable Anywhere on Screen) */}
      {menuLayout === 'docking' && (
        <nav
          ref={dockRef}
          className={`ug-dock-nav ${menuColorClass}`}
          style={{
            ...menuInlineStyle,
            ...(dockPos
              ? { left: dockPos.x, top: dockPos.y, bottom: 'auto', transform: 'none' }
              : { bottom: 44, left: '50%', transform: 'translateX(-50%)' }),
          }}
          aria-label="Floating Dock Menu"
        >
          <span
            className="ug-dock-drag-handle"
            onMouseDown={startDockDrag}
            title="Drag to move floating menu anywhere on screen"
          >
            <GripVertical size={15} />
          </span>
          {menuItems.map((item, i) => renderNavItem(item, i, false))}
        </nav>
      )}

      {/* Dashboard Footer — 100% Loaded from dbo.SystemDefaultValues (Client CR 4.1 & 4.2) */}
      <footer className={`ug-footer ${hfClass}`} style={hfInlineStyle}>
        <span>{formatCopyrightLine()}</span>
        <span>
          {getDefaultText(
            'DASHBOARD_VERSION_LINE',
            'PROMPT HRMS v2.0 · Responsive & Mobile Ready · EN / AR (RTL)'
          )}
        </span>
      </footer>

      {/* Mobile Navigation Slide-Out Drawer (<= 768px) */}
      {mobileMenuOpen && (
        <div className="ug-mobile-nav-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div
            className={`ug-mobile-nav-drawer ${menuColorClass}`}
            style={menuInlineStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="ug-card-header"
              style={{ borderBottomColor: isMenuColored ? 'rgba(255,255,255,0.2)' : undefined }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <PromptLogo
                  variant={isMenuColored ? 'white' : isDarkTheme ? 'invert' : 'color'}
                  height={28}
                  badgeText={isAr ? 'الموارد البشرية' : 'HRMS'}
                />
              </div>
              <button
                type="button"
                className="ug-icon-btn"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
              >
                <X size={18} />
              </button>
            </div>
            {/* Mobile Quick Utility Actions (Language, Theme, Manual, Settings, Customize) */}
            <div
              style={{
                padding: '10px 12px',
                borderBottom: isMenuColored
                  ? '1px solid rgba(255,255,255,0.18)'
                  : '1px solid var(--ug-border)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <Button
                variant="secondary"
                size="sm"
                icon={isDarkTheme ? <Sun size={13} style={{ color: '#f59e0b' }} /> : <Moon size={13} />}
                onClick={toggleDarkMode}
              >
                {isDarkTheme ? 'Light' : 'Dark'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Globe size={13} />}
                onClick={() => setLanguage(isAr ? 'en' : 'ar')}
              >
                {isAr ? 'English' : 'العربية'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<BookOpen size={13} />}
                onClick={() => {
                  onSelectMenu('manual');
                  setMobileMenuOpen(false);
                }}
              >
                {isAr ? 'الدليل' : 'Manual'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Settings size={13} />}
                onClick={() => {
                  onSelectMenu('app-settings');
                  setMobileMenuOpen(false);
                }}
              >
                {isAr ? 'الإعدادات' : 'Settings'}
              </Button>
              {canCustomizeTheme && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<SlidersHorizontal size={13} />}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                >
                  {isAr ? 'التخصيص' : 'Customize'}
                </Button>
              )}
            </div>
            <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {menuItems.map((item) => {
                const hasSub = Boolean(item.children && item.children.length > 0);
                const isExp = expandedIds.includes(item.id);
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      className={`ug-nav-item ${activeMenuId === item.id ? 'active' : ''}`}
                      onClick={() => {
                        if (hasSub) {
                          toggleExpand(item.id);
                        } else {
                          onSelectMenu(item.id);
                          setMobileMenuOpen(false);
                        }
                      }}
                    >
                      {item.icon}
                      <span style={{ flex: 1 }}>{getLabel(item)}</span>
                      {hasSub && (isExp ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                    </button>
                    {hasSub && isExp && (
                      <div className="ug-submenu-list">
                        {item.children!.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            className={`ug-nav-item ${activeMenuId === sub.id ? 'active' : ''}`}
                            onClick={() => {
                              onSelectMenu(sub.id);
                              setMobileMenuOpen(false);
                            }}
                          >
                            {sub.icon}
                            <span>{getLabel(sub)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Client Follow-up CR 10.1: Right-Side Sliding Panel — "Favorite Menus" (PROMPT ERP Fig 10-C & 10-D) */}
      <Drawer
        open={favoritesDrawerOpen}
        onClose={() => setFavoritesDrawerOpen(false)}
        title={isAr ? 'القوائم المفضلة' : 'Favorite Menus'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {favoriteMenus.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                borderRadius: 10,
                border: '1px dashed var(--ug-border-strong)',
                color: 'var(--ug-muted)',
                fontSize: '0.9rem',
                lineHeight: 1.5,
              }}
            >
              {isAr
                ? 'لا توجد صفحات مفضلة بعد. اضغط على زر النجمة (★) أعلى أي صفحة لإضافتها هنا.'
                : 'No favourite pages saved yet. Click the star button on any page to save it here.'}
            </div>
          ) : (
            favoriteMenus.map((fav) => {
              const matched = allFlatItems.find((m) => m.id === fav.menuId);
              const isCurrent = fav.menuId === activeMenuId;
              const titleText = matched
                ? getLabel(matched)
                : isAr
                ? fav.labelAr || fav.label
                : fav.label;

              return (
                <div
                  key={fav.menuId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: `1px solid ${isCurrent ? 'var(--ug-primary)' : 'var(--ug-border)'}`,
                    background: isCurrent ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMenu(fav.menuId);
                      setFavoritesDrawerOpen(false);
                    }}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: 'none',
                      background: 'transparent',
                      textAlign: 'start',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      color: 'var(--ug-text)',
                    }}
                  >
                    <Star size={16} fill="#F59E0B" color="#F59E0B" style={{ flexShrink: 0 }} />
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.92rem',
                          color: isCurrent ? 'var(--ug-primary)' : 'var(--ug-text)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {titleText}
                      </span>
                      {fav.parentLabel && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                          {fav.parentLabel}
                        </span>
                      )}
                    </span>
                  </button>

                  {onRemoveFavoriteMenu && (
                    <Tooltip
                      content={isAr ? 'إزالة من المفضلة' : 'Remove from favourites'}
                      theme="dark"
                      placement="left"
                    >
                      <button
                        type="button"
                        className="ug-icon-btn"
                        aria-label="Remove favourite"
                        onClick={() => onRemoveFavoriteMenu(fav.menuId)}
                        style={{ width: 28, height: 28, flexShrink: 0 }}
                      >
                        <X size={14} />
                      </button>
                    </Tooltip>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Drawer>

      {/* Right-Side Sliding Canvas: Per-User Recently Accessed Menus (Client CR 10.2 & PROMPT ERP Fig 10-B) */}
      <Drawer
        open={recentDrawerOpen}
        onClose={() => setRecentDrawerOpen(false)}
        title={isAr ? 'القوائم الأخيرة' : 'Recent Menus'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* User Identity & Hybrid Sync Status Card */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.889rem', fontWeight: 700, color: 'var(--ug-text)' }}>
                {currentUserLabel || (isAr ? 'المستخدم الحالي' : 'Active User Session')}
              </div>
              <Badge variant="primary">
                {Math.min(recentMenus.length, recentMenusLimit)} / {recentMenusLimit} {isAr ? 'قوائم' : 'Menus'}
              </Badge>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {recentSyncDirty ? (
                <Badge variant="warning">
                  <Clock size={11} />
                  {isAr ? 'محفوظ محلياً · بانتظار المزامنة التلقائية' : 'Cached Locally • Syncs on Idle / Close'}
                </Badge>
              ) : (
                <Badge variant="success">
                  <CheckCircle2 size={11} />
                  {isAr ? 'تمت المزامنة مع SQL Server' : 'Synced with SQL Server'}
                </Badge>
              )}

              {onForceSyncRecentMenus && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<RefreshCw size={12} />}
                  onClick={onForceSyncRecentMenus}
                >
                  {isAr ? 'مزامنة الآن' : 'Sync DB Now'}
                </Button>
              )}
            </div>

            {recentLastSyncedAtUtc && (
              <div style={{ fontSize: '0.778rem', color: 'var(--ug-muted)' }}>
                {isAr ? 'آخر مزامنة مع قاعدة البيانات: ' : 'Last DB Sync: '}
                {formatDateTime(recentLastSyncedAtUtc)}
              </div>
            )}
          </div>

          {/* Collapsible Architecture Guide */}
          <Accordion
            items={[
              {
                id: 'how-hybrid-works',
                title: isAr ? 'كيف تعمل المزامنة الهجينة؟' : 'How Hybrid Sync Works (Local + DB)',
                content: (
                  <ol style={{ margin: 0, paddingInlineStart: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.852rem', color: 'var(--ug-text-secondary)' }}>
                    <li>
                      <strong>{isAr ? 'عند تسجيل الدخول:' : '1. On Login:'}</strong>{' '}
                      {isAr
                        ? 'يتم جلب آخر 10 قوائم خاصة بالمستخدم من SQL Server مرة واحدة وتخزينها محلياً.'
                        : 'Fetches your personal Top-10 history once from SQL Server into Local Storage.'}
                    </li>
                    <li>
                      <strong>{isAr ? 'أثناء التنقل (0ms):' : '2. On Menu Click (0ms):'}</strong>{' '}
                      {isAr
                        ? 'تحديث فوري في الذاكرة المحلية مع ختم التاريخ والوقت دون أي ضغط على الخادم.'
                        : 'Updates Local Storage immediately with exact Date & Time stamp — zero API hits per click.'}
                    </li>
                    <li>
                      <strong>{isAr ? 'الحفظ التلقائي:' : '3. Idle / Close Flush:'}</strong>{' '}
                      {isAr
                        ? 'يتم الحفظ تلقائياً في قاعدة البيانات عند خمول الصفحة (20 ثانية) أو إغلاق النافذة أو تسجيل الخروج.'
                        : 'Batch-saves to SQL Server on 20s Page Idle, Tab Minimize, Window Close (keepalive), or Sign Out.'}
                    </li>
                  </ol>
                ),
              },
            ]}
          />

          {/* Top Clear All Bar matching PROMPT ERP Figure 10-B */}
          {recentMenus.length > 0 && onClearRecentMenus && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)' }}>
                {isAr ? 'اضغط لفتح الصفحة مباشرة' : 'Click any entry to open page'}
              </span>
              <button
                type="button"
                onClick={onClearRecentMenus}
                style={{
                  border: 'none',
                  background: 'none',
                  color: 'var(--ug-primary)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  padding: '2px 4px',
                }}
              >
                {isAr ? 'مسح الكل' : 'Clear all'}
              </button>
            </div>
          )}

          {/* Top-10 Accessed Menu Cards with Branch Context (CR 10.2) */}
          {recentMenus.length === 0 ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                borderRadius: 10,
                border: '1px dashed var(--ug-border-strong)',
                color: 'var(--ug-muted)',
                fontSize: '0.926rem',
              }}
            >
              {isAr
                ? 'لا توجد قوائم مسجلة بعد. افتح أي شاشة ليظهر سجلها هنا مع الفرع والتاريخ.'
                : 'No recent menus recorded yet. Navigate to any screen to track its Branch, Date & Time here.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {recentMenus.slice(0, recentMenusLimit).map((rec, index) => {
                const matchedMenu = allFlatItems.find((m) => m.id === rec.menuId);
                const dt = new Date(rec.accessedAtUtc);
                const formattedStamp = Number.isNaN(dt.getTime())
                  ? rec.accessedAtUtc
                  : formatDateTime(dt);
                const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
                const relativeStr =
                  diffSec < 45
                    ? isAr
                      ? 'الآن'
                      : 'Just now'
                    : diffSec < 3600
                    ? `${Math.floor(diffSec / 60)}m ago`
                    : diffSec < 86400
                    ? `${Math.floor(diffSec / 3600)}h ago`
                    : `${Math.floor(diffSec / 86400)}d ago`;

                const entryBranchLabel =
                  (isAr && rec.branchNameAr ? rec.branchNameAr : rec.branchName) ||
                  currentUser?.branchName ||
                  '';
                const sep = getDefaultText('COPYRIGHT_SEPARATOR', '·');
                const menuTitle = isAr ? rec.labelAr || rec.label : rec.label;
                const isCurrent =
                  rec.menuId === activeMenuId &&
                  (!rec.branchId || !activeBranchId || rec.branchId === activeBranchId);

                return (
                  <button
                    key={`${rec.menuId}-${rec.branchId ?? index}`}
                    type="button"
                    onClick={() => {
                      if (onSelectRecentMenu) {
                        onSelectRecentMenu(rec);
                      } else {
                        onSelectMenu(rec.menuId);
                      }
                      setRecentDrawerOpen(false);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'start',
                      padding: '11px 13px',
                      borderRadius: 10,
                      border: `1px solid ${isCurrent ? 'var(--ug-primary)' : 'var(--ug-border)'}`,
                      background: isCurrent ? 'var(--ug-primary-soft)' : 'var(--ug-surface)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 11,
                      transition: 'all 0.16s ease',
                    }}
                  >
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: isCurrent ? 'var(--ug-primary)' : 'var(--ug-surface-alt)',
                        color: isCurrent ? '#ffffff' : 'var(--ug-primary)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 800,
                        fontSize: '0.78rem',
                        flexShrink: 0,
                      }}
                    >
                      {matchedMenu?.icon ?? `#${index + 1}`}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--ug-text)', lineHeight: 1.35 }}>
                          {entryBranchLabel
                            ? `${menuTitle} ${sep} ${entryBranchLabel}`
                            : menuTitle}
                        </span>
                        <span
                          style={{
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            color: 'var(--ug-primary)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {relativeStr}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
                        {entryBranchLabel && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '1px 7px',
                              borderRadius: 999,
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              background:
                                rec.branchId && activeBranchId && rec.branchId !== activeBranchId
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : 'var(--ug-surface-alt)',
                              color:
                                rec.branchId && activeBranchId && rec.branchId !== activeBranchId
                                  ? '#B45309'
                                  : 'var(--ug-text-secondary)',
                              border: '1px solid var(--ug-border)',
                            }}
                          >
                            <Building2 size={11} />
                            {entryBranchLabel}
                          </span>
                        )}
                        {rec.parentLabel && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                            {rec.parentLabel}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginTop: 5,
                          fontSize: '0.76rem',
                          color: 'var(--ug-text-secondary)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={12} style={{ color: 'var(--ug-muted)' }} />
                          {formattedStamp}
                        </span>
                        <span style={{ color: 'var(--ug-muted)', fontWeight: 600 }}>
                          {isAr ? `الزيارات: ${rec.visitCount}` : `${rec.visitCount}x`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {recentMenus.length > 0 && onClearRecentMenus && (
            <div style={{ borderTop: '1px solid var(--ug-border)', paddingTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="button"
                variant="danger-ghost"
                size="sm"
                icon={<Trash2 size={14} />}
                onClick={onClearRecentMenus}
              >
                {isAr ? 'مسح سجل القوائم الأخيرة' : 'Clear My Recent History'}
              </Button>
            </div>
          )}
        </div>
      </Drawer>

      {/* Appearance & Layout Studio Drawer */}
      <Drawer open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Workspace & Theme Customizer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Role Switcher (Preview SuperAdmin vs Standard User) */}
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'var(--ug-surface-alt)',
              border: '1px solid var(--ug-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Active Role:{' '}
              <span style={{ color: userRole === 'SuperAdmin' ? 'var(--ug-accent)' : 'var(--ug-primary)' }}>
                {userRole}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <Button
                variant={userRole === 'SuperAdmin' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setUserRole('SuperAdmin')}
              >
                SuperAdmin
              </Button>
              <Button
                variant={userRole === 'User' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setUserRole('User')}
              >
                Standard User
              </Button>
            </div>
          </div>

          {isLockedForCurrentUser && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--ug-warning-bg)',
                borderInlineStart: '4px solid var(--ug-warning)',
                fontSize: '0.85rem',
                color: 'var(--ug-text)',
              }}
            >
              <strong>Corporate Identity Locked:</strong> Your organization&apos;s theme &amp; layout are fixed by{' '}
              <strong>SuperAdmin</strong> in the database and apply automatically to all logged-in users.
            </div>
          )}

          {/* Permitted User Brand Colour Picker (Client CR 5.2 — Saved per User in SQL Server) */}
          {canCustomizeTheme && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--ug-surface-alt)',
                border: '1px solid var(--ug-border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Palette size={15} style={{ color: 'var(--ug-primary)' }} />
                  {isAr ? 'ألوان برومبت المعتمدة (16 لون)' : 'PROMPT Brand Colour Palette'}
                </span>
                <Badge variant="primary">{primaryColor.toUpperCase()}</Badge>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 7 }}>
                {PROMPT_ERP_SWATCHES.map((sw) => {
                  const selected = primaryColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <Tooltip key={sw.name} content={`${sw.name} (${sw.hex})`}>
                      <button
                        type="button"
                        aria-label={sw.name}
                        onClick={() => {
                          setThemeMode('single');
                          setPrimaryColor(sw.hex);
                          setScrollbarColor(sw.hex);
                          onUserColorChange?.(sw.hex);
                        }}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          border: 'none',
                          background: sw.hex,
                          cursor: 'pointer',
                          boxShadow: selected
                            ? `0 0 0 2px var(--ug-surface), 0 0 0 4px ${sw.hex}`
                            : 'inset 0 0 0 1px rgba(0,0,0,0.12)',
                        }}
                      />
                    </Tooltip>
                  );
                })}
              </div>
              <span style={{ fontSize: '0.74rem', color: 'var(--ug-muted)' }}>
                {isAr
                  ? 'يطبق اللون المختار بعد تسجيل الدخول ويحفظ لحسابك. شاشة الدخول تستخدم اللون الافتراضي دائماً (#9E007E).'
                  : 'Your chosen colour applies after sign-in and is saved to your user profile. Sign-in always uses #9E007E.'}
              </span>
            </div>
          )}

          <div style={isLockedForCurrentUser ? { opacity: 0.55, pointerEvents: 'none' } : undefined}>
          <Accordion
            defaultOpenIds={[]}
            items={[
              {
                id: 'elegant-themes',
                title: 'Light, Dark & Elegant Theme Presets',
                content: (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {SURFACE_THEME_PRESETS.map((preset) => {
                      const active = surfaceTheme === preset.id;
                      const previewAccent =
                        preset.id === 'prompt-dark' || preset.id === 'prompt-maroon'
                          ? primaryColor
                          : preset.primary;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applySurfaceTheme(preset.id)}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: active ? `2px solid ${previewAccent}` : '1px solid var(--ug-border-strong)',
                            background: preset.cardPreview,
                            color: preset.mode === 'dark' ? '#f8fafc' : '#0f172a',
                            cursor: 'pointer',
                            textAlign: 'start',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 5,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>{preset.name}</span>
                            <span
                              style={{
                                width: 12,
                                height: 12,
                                borderRadius: '50%',
                                background: previewAccent,
                                flexShrink: 0,
                              }}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            <span style={{ width: 18, height: 6, borderRadius: 3, background: preset.bgPreview, border: '1px solid rgba(128,128,128,0.25)' }} />
                            <span style={{ width: 18, height: 6, borderRadius: 3, background: previewAccent }} />
                            <span style={{ fontSize: '0.7rem', opacity: 0.7, textTransform: 'uppercase' }}>
                              {preset.mode}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ),
              },
              {
                id: 'menu-layout',
                title: 'Menu Layout & Scroll Behavior',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.889rem', marginBottom: 8 }}>Menu Layout Style</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {(
                          [
                            { id: 'vertical', label: 'Vertical Sidebar' },
                            { id: 'horizontal', label: 'Horizontal Topbar' },
                            { id: 'docking', label: 'Floating / Docking' },
                            { id: 'minimal', label: 'Minimal Icon Rail' },
                          ] as { id: MenuLayout; label: string }[]
                        ).map((m) => (
                          <Button
                            key={m.id}
                            variant={menuLayout === m.id ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => setMenuLayout(m.id)}
                          >
                            {m.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.889rem', marginBottom: 8 }}>Menu Scroll Behavior</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <Button
                          variant={menuSticky ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setMenuSticky(true)}
                        >
                          Sticky Menu
                        </Button>
                        <Button
                          variant={!menuSticky ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setMenuSticky(false)}
                        >
                          Scroll with Page
                        </Button>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'header-footer',
                title: 'Header & Footer Color & Font',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(
                        [
                          { id: 'light', label: 'Light Default' },
                          { id: 'single', label: 'Single Color' },
                          { id: 'gradient', label: 'Gradient' },
                        ] as { id: HeaderFooterStyle; label: string }[]
                      ).map((opt) => (
                        <Button
                          key={opt.id}
                          variant={headerFooterStyle === opt.id ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setHeaderFooterStyle(opt.id)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>

                    {headerFooterStyle === 'single' && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        {SINGLE_COLOR_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setHeaderFooterColor(c.hex)}
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: '50%',
                              background: c.hex,
                              border: headerFooterColor === c.hex ? '3px solid #0f172a' : '2px solid #fff',
                              boxShadow: '0 0 0 1px var(--ug-border-strong)',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                        <input
                          type="color"
                          value={headerFooterColor}
                          onChange={(e) => setHeaderFooterColor(e.target.value)}
                          title="Custom Header & Footer Color"
                        />
                      </div>
                    )}

                    {headerFooterStyle === 'gradient' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <label style={{ fontSize: '0.852rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                            Start <input type="color" value={hfGradStart} onChange={(e) => setHfGradStart(e.target.value)} />
                          </label>
                          <label style={{ fontSize: '0.852rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                            End <input type="color" value={hfGradEnd} onChange={(e) => setHfGradEnd(e.target.value)} />
                          </label>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {[90, 135, 180].map((deg) => (
                              <Button
                                key={deg}
                                variant={hfGradAngle === deg ? 'primary' : 'secondary'}
                                size="sm"
                                onClick={() => setHfGradAngle(deg)}
                              >
                                {deg}°
                              </Button>
                            ))}
                          </div>
                        </div>
                        <div
                          style={{
                            height: 24,
                            borderRadius: 6,
                            background: `linear-gradient(${hfGradAngle}deg, ${hfGradStart} 0%, ${hfGradEnd} 100%)`,
                            border: '1px solid var(--ug-border)',
                          }}
                        />
                      </div>
                    )}

                    <div>
                      <div style={{ fontSize: '0.852rem', fontWeight: 600, marginBottom: 6 }}>Header & Footer Font Color</div>
                      <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                        {TEXT_COLOR_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setHfTextColor(c.hex)}
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              background: c.hex,
                              border: hfTextColor === c.hex ? '3px solid var(--ug-primary)' : '1px solid var(--ug-border-strong)',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                        <input
                          type="color"
                          value={hfTextColor}
                          onChange={(e) => setHfTextColor(e.target.value)}
                          title="Custom Header & Footer Font Color"
                        />
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'menu-bg',
                title: 'Menu Background & Font Color',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(
                        [
                          { id: 'light', label: 'Light Default' },
                          { id: 'single', label: 'Single Color' },
                          { id: 'gradient', label: 'Gradient' },
                        ] as { id: HeaderFooterStyle; label: string }[]
                      ).map((opt) => (
                        <Button
                          key={opt.id}
                          variant={menuBgStyle === opt.id ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setMenuBgStyle(opt.id)}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>

                    {menuBgStyle === 'single' && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        {SINGLE_COLOR_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setMenuBgColor(c.hex)}
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: '50%',
                              background: c.hex,
                              border: menuBgColor === c.hex ? '3px solid #0f172a' : '2px solid #fff',
                              boxShadow: '0 0 0 1px var(--ug-border-strong)',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                        <input
                          type="color"
                          value={menuBgColor}
                          onChange={(e) => setMenuBgColor(e.target.value)}
                          title="Custom Menu Background Color"
                        />
                      </div>
                    )}

                    {menuBgStyle === 'gradient' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <label style={{ fontSize: '0.852rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                            Start <input type="color" value={menuGradStart} onChange={(e) => setMenuGradStart(e.target.value)} />
                          </label>
                          <label style={{ fontSize: '0.852rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                            End <input type="color" value={menuGradEnd} onChange={(e) => setMenuGradEnd(e.target.value)} />
                          </label>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {[90, 135, 180].map((deg) => (
                              <Button
                                key={deg}
                                variant={menuGradAngle === deg ? 'primary' : 'secondary'}
                                size="sm"
                                onClick={() => setMenuGradAngle(deg)}
                              >
                                {deg}°
                              </Button>
                            ))}
                          </div>
                        </div>
                        <div
                          style={{
                            height: 24,
                            borderRadius: 6,
                            background: `linear-gradient(${menuGradAngle}deg, ${menuGradStart} 0%, ${menuGradEnd} 100%)`,
                            border: '1px solid var(--ug-border)',
                          }}
                        />
                      </div>
                    )}

                    <div>
                      <div style={{ fontSize: '0.852rem', fontWeight: 600, marginBottom: 6 }}>Menu Font Color</div>
                      <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                        {TEXT_COLOR_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setMenuTextColor(c.hex)}
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              background: c.hex,
                              border: menuTextColor === c.hex ? '3px solid var(--ug-primary)' : '1px solid var(--ug-border-strong)',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                        <input
                          type="color"
                          value={menuTextColor}
                          onChange={(e) => setMenuTextColor(e.target.value)}
                          title="Custom Menu Font Color"
                        />
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'typography',
                title: 'Font Size & Font Style',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: '0.889rem' }}>Page Font Size</span>
                        <span className="ug-badge ug-badge-primary">{fontSizePx}px</span>
                      </div>
                      <input
                        type="range"
                        className="ug-slider"
                        min={10}
                        max={20}
                        step={0.5}
                        value={fontSizePx}
                        onChange={(e) => setFontSizePx(Number(e.target.value))}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                        <span style={{ fontSize: '0.815rem', color: 'var(--ug-muted)' }}>10px</span>
                        <div style={{ display: 'flex', gap: 5 }}>
                          {FONT_SIZE_PRESETS.map((p) => (
                            <Button
                              key={p.id}
                              variant={Math.abs(fontSizePx - p.px) < 0.25 ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={() => setFontSizePx(p.px)}
                            >
                              {p.label}
                            </Button>
                          ))}
                        </div>
                        <span style={{ fontSize: '0.815rem', color: 'var(--ug-muted)' }}>20px</span>
                      </div>
                    </div>

                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.889rem', marginBottom: 8 }}>Font Style (Family)</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        {FONT_FAMILY_OPTIONS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFontFamilyId(f.id)}
                            className={`ug-btn ug-btn-sm ${fontFamilyId === f.id ? 'ug-btn-primary' : 'ug-btn-secondary'}`}
                            style={{ fontFamily: f.css, justifyContent: 'flex-start' }}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'card-scrollbar',
                title: 'Card Shadow Depth & Scrollbar Color',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: '0.889rem' }}>Card Shadow Size & Depth</span>
                        <span className="ug-badge ug-badge-primary">
                          {CARD_SHADOW_LEVELS.find((s) => s.level === cardShadowLevel)?.label ?? 'Subtle'}
                        </span>
                      </div>
                      <input
                        type="range"
                        className="ug-slider"
                        min={0}
                        max={4}
                        step={1}
                        value={cardShadowLevel}
                        onChange={(e) => setCardShadowLevel(Number(e.target.value))}
                      />
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.778rem', color: 'var(--ug-muted)', marginTop: 4 }}>
                        {CARD_SHADOW_LEVELS.map((s) => (
                          <span key={s.level}>{s.label}</span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.889rem', marginBottom: 8 }}>Browser Scrollbar Color</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        {SINGLE_COLOR_PRESETS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => setScrollbarColor(c.hex)}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              background: c.hex,
                              border: scrollbarColor === c.hex ? '3px solid #0f172a' : '2px solid #fff',
                              boxShadow: '0 0 0 1px var(--ug-border-strong)',
                              cursor: 'pointer',
                            }}
                          />
                        ))}
                        <input
                          type="color"
                          value={scrollbarColor}
                          onChange={(e) => setScrollbarColor(e.target.value)}
                          title="Custom Scrollbar Color"
                        />
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                id: 'theme-mode',
                title: 'Controls Theme Color (Single / Gradient)',
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(
                        [
                          { id: 'uniglobal-light', label: 'UniGlobal Light' },
                          { id: 'single', label: 'Single Color' },
                          { id: 'gradient', label: 'Gradient' },
                        ] as { id: ThemeMode; label: string }[]
                      ).map((t) => (
                        <Button
                          key={t.id}
                          variant={themeMode === t.id ? 'primary' : 'secondary'}
                          size="sm"
                          onClick={() => setThemeMode(t.id)}
                        >
                          {t.label}
                        </Button>
                      ))}
                    </div>

                    {themeMode === 'single' && (
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.852rem', marginBottom: 8 }}>Pick Single Brand Color</div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                          {SINGLE_COLOR_PRESETS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              title={c.name}
                              onClick={() => setPrimaryColor(c.hex)}
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                background: c.hex,
                                border: primaryColor === c.hex ? '3px solid #0f172a' : '2px solid #fff',
                                boxShadow: '0 0 0 1px var(--ug-border-strong)',
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                          <input
                            type="color"
                            value={primaryColor}
                            onChange={(e) => setPrimaryColor(e.target.value)}
                            title="Custom Hex Color"
                          />
                        </div>
                      </div>
                    )}

                    {themeMode === 'gradient' && (
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.852rem', marginBottom: 8 }}>Pick Gradient Preset</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {GRADIENT_PRESETS.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setGradientId(g.id)}
                              style={{
                                padding: '10px 12px',
                                borderRadius: 8,
                                background: g.css,
                                color: '#ffffff',
                                fontWeight: 600,
                                fontSize: '0.926rem',
                                border: gradientId === g.id ? '2px solid #0f172a' : 'none',
                                cursor: 'pointer',
                                textAlign: 'start',
                              }}
                            >
                              {g.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                id: 'recent-menus-cache',
                title: isAr
                  ? `عدد القوائم الأخيرة المحفوظة (${recentMenusLimit})`
                  : `Recent Menus Cache Count (${recentMenusLimit} Menus)`,
                content: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <History size={14} style={{ color: 'var(--ug-primary)' }} />
                        {isAr ? 'الحد الأقصى للنظام لكل مستخدم' : 'System-Wide Per-User Limit'}
                      </span>
                      <Badge variant="primary">{recentMenusLimit} {isAr ? 'قوائم' : 'Menus'}</Badge>
                    </div>

                    {userRole === 'SuperAdmin' ? (
                      <>
                        <input
                          type="range"
                          className="ug-slider"
                          min={1}
                          max={30}
                          step={1}
                          value={Math.min(30, recentMenusLimit)}
                          onChange={(e) => setRecentMenusLimit(Number(e.target.value))}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {[5, 10, 15, 20, 25].map((preset) => (
                              <Button
                                key={preset}
                                type="button"
                                size="sm"
                                variant={recentMenusLimit === preset ? 'primary' : 'secondary'}
                                onClick={() => setRecentMenusLimit(preset)}
                              >
                                {preset}
                              </Button>
                            ))}
                          </div>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', color: 'var(--ug-muted)' }}>
                            Exact:
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={recentMenusLimit}
                              onChange={(e) => setRecentMenusLimit(Number(e.target.value))}
                              className="ug-input"
                              style={{ width: 64, padding: '3px 8px', minHeight: 28 }}
                            />
                          </label>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ug-muted)' }}>
                          Fixed by <strong>SuperAdmin</strong>. Click <em>Save Corporate Settings to DB</em> below to enforce {recentMenusLimit} cached menus for every user.
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: 'var(--ug-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Lock size={13} style={{ color: 'var(--ug-warning)', flexShrink: 0 }} />
                        <span>
                          Fixed at <strong>{recentMenusLimit} menus</strong> per user by <strong>SuperAdmin</strong>. Standard users cannot modify this system cache limit.
                        </span>
                      </div>
                    )}
                  </div>
                ),
              },
            ]}
          />
          </div>

          {/* SuperAdmin Global DB Save & Reset Outside All Accordions */}
          <div style={{ paddingTop: 12, borderTop: '1px solid var(--ug-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {userRole === 'SuperAdmin' && (
              <>
                <SwitchToggle
                  label="Lock Corporate Theme for All Users"
                  helpText="When enabled, all logged-in users inherit these exact Corporate Identity colors & styles from SQL Server."
                  checked={lockCorporateTheme}
                  onChange={setLockCorporateTheme}
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSavingToDb}
                  onClick={async () => {
                    const ok = await saveGlobalSettingsToDb(menuItems.map((m) => m.id));
                    if (ok) {
                      toast.success(
                        'Corporate Settings Saved to DB',
                        'All logged-in users will now receive this Corporate Identity theme automatically.'
                      );
                    } else {
                      toast.danger(
                        'API Not Reachable',
                        'Ensure the .NET 8 HRMS.API backend is running on port 5050.'
                      );
                    }
                  }}
                  style={{ width: '100%' }}
                >
                  {isSavingToDb ? 'Saving to SQL Server...' : 'Save Corporate Settings to DB (All Users)'}
                </Button>
                {lastSavedAtUtc && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)', textAlign: 'center' }}>
                    {dbConnected ? 'Synced with SQL Server' : 'Local Cache'} • Saved by <strong>{lastSavedBy}</strong> ({formatDateTime(lastSavedAtUtc)})
                  </div>
                )}
              </>
            )}

            {!isLockedForCurrentUser && (
              <Button variant="secondary" size="sm" onClick={resetAppearance} style={{ width: '100%' }}>
                Reset to UniGlobal Light Default
              </Button>
            )}
          </div>
        </div>
      </Drawer>
    </div>
  );
};
