import React, { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Modal,
  NumberInput,
  SelectControl,
  SwitchToggle,
  TextInput,
  useTheme,
  useToast,
} from '@controls';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Database,
  GripVertical,
  LayoutGrid,
  LineChart,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Table as TableIcon,
  Trash2,
} from 'lucide-react';
import {
  BusinessUnitItem,
  ChartSeriesPoint,
  DashboardBlockItem,
  DashboardDbObjectItem,
  DashboardDbSourcePreview,
  deleteDashboardWidgetApi,
  fetchBusinessUnitsApi,
  fetchDashboardDbObjectsApi,
  fetchResolvedDashboardApi,
  previewDashboardDbObjectApi,
  resetUserDashboardLayoutApi,
  saveDashboardWidgetApi,
  saveUserDashboardLayoutApi,
} from '../services/milestone1Api';
import { MENU_ICON_OPTIONS, renderDynamicIcon } from '../utils/menuIcons';

export interface CustomizableDashboardPageProps {
  staffId: string;
  displayName: string;
  rawRole: string;
  companyId?: number;
  branchId?: number;
  companyName: string;
  branchName: string;
  onNavigateModule: (menuId: string) => void;
}

const KPI_SOURCE_OPTIONS = [
  { value: 'KPI_ACTIVE_HEADCOUNT', label: 'Live: Total Active Headcount (Bahrain & Kuwait)' },
  { value: 'KPI_MONTHLY_PAYROLL_BHD', label: 'Live: Monthly Gross Payroll (BHD)' },
  { value: 'KPI_AVG_LOADED_HOURLY_BHD', label: 'Live: Avg Loaded Hourly Labour Rate (BHD/hr)' },
  { value: 'KPI_EXPIRING_DOCS_COUNT', label: 'Live: Expiring Documents & Alerts Count' },
  { value: 'KPI_PENDING_HR_REQUESTS', label: 'Live: Pending ESS Change Requests & Policies' },
  { value: 'KPI_NATIONALIZATION_PCT', label: 'Live: GCC Nationalization Quota (%)' },
  { value: 'KPI_CUSTOM_VALUE', label: 'Custom KPI Value (Admin Defined)' },
];

const CHART_SOURCE_OPTIONS = [
  { value: 'CHART_HEADCOUNT_BY_BU', label: 'Live: Headcount by Business Unit (Profit Centres)' },
  { value: 'CHART_HEADCOUNT_BY_BRANCH', label: 'Live: Headcount by Active Branch' },
  { value: 'CHART_LOADED_COST_BY_BU', label: 'Live: Monthly Loaded Cost by Profit Centre (BHD)' },
  { value: 'CHART_NATIONAL_VS_EXPAT', label: 'Live: National vs Expatriate Breakdown' },
  { value: 'CHART_HEADCOUNT_BY_CR', label: 'Live: Headcount by Legal Entity (CR)' },
  { value: 'CHART_HEADCOUNT_BY_DEPT', label: 'Live: Headcount by Department' },
  { value: 'CHART_DOC_EXPIRY_STATUS', label: 'Live: Document Compliance & Expiry Status' },
  { value: 'CHART_CUSTOM_SERIES', label: 'Custom Data Series (Admin Defined Categories & Values)' },
];

const GRID_SPAN_OPTIONS = [
  { value: '3', label: 'Quarter Row (3 / 12 cols — Compact KPI)' },
  { value: '4', label: 'One-Third Row (4 / 12 cols)' },
  { value: '6', label: 'Half Row (6 / 12 cols — Standard Graph)' },
  { value: '8', label: 'Two-Thirds Row (8 / 12 cols — Wide Graph)' },
  { value: '12', label: 'Full Screen Width (12 / 12 cols — Banner)' },
];

const ACCENT_OPTIONS = [
  { value: 'surface', label: 'Clean Surface Card' },
  { value: 'brand-hero', label: 'Brand Hero Gradient (#9E007E)' },
  { value: 'emerald', label: 'Emerald Positive Accent' },
  { value: 'amber', label: 'Amber Compliance Accent' },
  { value: 'sky', label: 'Sky Executive Accent' },
];

const DEFAULT_PALETTE = ['#9E007E', '#00A76F', '#2563EB', '#F59E0B', '#7C3AED', '#0891B2'];

export const CustomizableDashboardPage: React.FC<CustomizableDashboardPageProps> = ({
  staffId,
  displayName,
  rawRole,
  companyId,
  branchId,
  companyName,
  branchName,
  onNavigateModule,
}) => {
  const { language, formatDate, getDefaultText } = useTheme();
  const toast = useToast();
  const isAr = language === 'ar';
  const canManageWidgets = rawRole === 'SuperAdmin' || rawRole === 'HRManager';
  const canViewAllScope = rawRole === 'SuperAdmin' || rawRole === 'HRManager' || rawRole === 'PayrollManager';
  const canViewConfidentialRates =
    rawRole === 'SuperAdmin' || rawRole === 'HRManager' || rawRole === 'PayrollManager';
  const heroGradEnd = getDefaultText('DEFAULT_BRAND_GRADIENT_END', '#B02E8C');

  const [blocks, setBlocks] = useState<DashboardBlockItem[]>([]);
  const [businessUnits, setBusinessUnits] = useState<BusinessUnitItem[]>([]);
  const [dbObjects, setDbObjects] = useState<DashboardDbObjectItem[]>([]);
  const [dbPreview, setDbPreview] = useState<DashboardDbSourcePreview | null>(null);
  const [loadingDbPreview, setLoadingDbPreview] = useState<boolean>(false);
  const [dbPreviewError, setDbPreviewError] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<'branch' | 'company' | 'all'>('branch');
  const [selectedBuId, setSelectedBuId] = useState<string>('');
  const [rearrangeMode, setRearrangeMode] = useState<boolean>(false);
  const [layoutDirty, setLayoutDirty] = useState<boolean>(false);
  const [savingLayout, setSavingLayout] = useState<boolean>(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [localChartViews, setLocalChartViews] = useState<Record<number, string>>({});

  // Admin Create / Edit KPI or Graph Modal
  const [studioOpen, setStudioOpen] = useState<boolean>(false);
  const [savingWidget, setSavingWidget] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [wKind, setWKind] = useState<'kpi' | 'chart'>('kpi');
  const [wTitleEn, setWTitleEn] = useState<string>('');
  const [wTitleAr, setWTitleAr] = useState<string>('');
  const [wSubEn, setWSubEn] = useState<string>('');
  const [wSubAr, setWSubAr] = useState<string>('');
  const [wChartType, setWChartType] = useState<'bar' | 'line' | 'pie' | 'progress' | 'table'>('bar');
  const [wSource, setWSource] = useState<string>('KPI_ACTIVE_HEADCOUNT');
  const [wUnit, setWUnit] = useState<string>('');
  const [wSpan, setWSpan] = useState<string>('4');
  const [wOrder, setWOrder] = useState<string>('100');
  const [wAccent, setWAccent] = useState<string>('surface');
  const [wIcon, setWIcon] = useState<string>('BarChart3');
  const [wCustomKpiVal, setWCustomKpiVal] = useState<string>('98.5%');
  const [wCustomKpiTrend, setWCustomKpiTrend] = useState<string>('Target SLA Achieved');
  const [wCustomSeries, setWCustomSeries] = useState<ChartSeriesPoint[]>([
    { label: 'Q1', value: 42, color: '#9E007E' },
    { label: 'Q2', value: 58, color: '#00A76F' },
    { label: 'Q3', value: 64, color: '#2563EB' },
    { label: 'Q4', value: 79, color: '#F59E0B' },
  ]);
  const [deleteTarget, setDeleteTarget] = useState<DashboardBlockItem | null>(null);

  // Whenever the user switches Branch in the Header Dropdown (CR 9.2), reset scope to that active branch immediately (CR 11.1.2)
  useEffect(() => {
    setScopeFilter('branch');
  }, [branchId]);

  useEffect(() => {
    fetchBusinessUnitsApi()
      .then((list) => setBusinessUnits(list.filter((b) => b.isActive)))
      .catch(() => {});
    if (canManageWidgets) {
      fetchDashboardDbObjectsApi()
        .then((list) => setDbObjects(list))
        .catch(() => {});
    }
  }, [canManageWidgets]);

  const runDbSourcePreview = async (sourceKey: string) => {
    if (!sourceKey.startsWith('DB_SP:') && !sourceKey.startsWith('DB_VIEW:')) {
      setDbPreview(null);
      setDbPreviewError('');
      return;
    }
    setLoadingDbPreview(true);
    setDbPreviewError('');
    try {
      const effectiveBranchId = scopeFilter === 'branch' ? branchId ?? null : null;
      const effectiveCompanyId =
        scopeFilter === 'branch' || scopeFilter === 'company' ? companyId ?? null : null;
      const effectiveBuId = selectedBuId ? Number(selectedBuId) : null;
      const res = await previewDashboardDbObjectApi(sourceKey, {
        companyId: effectiveCompanyId,
        branchId: effectiveBranchId,
        businessUnitId: effectiveBuId,
        role: rawRole,
      });
      setDbPreview(res);
    } catch (err) {
      setDbPreview(null);
      setDbPreviewError(err instanceof Error ? err.message : 'Unable to execute database object.');
    } finally {
      setLoadingDbPreview(false);
    }
  };

  useEffect(() => {
    if (studioOpen && (wSource.startsWith('DB_SP:') || wSource.startsWith('DB_VIEW:'))) {
      runDbSourcePreview(wSource);
    } else {
      setDbPreview(null);
      setDbPreviewError('');
    }
  }, [studioOpen, wSource]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDashboard = async () => {
    try {
      const effectiveBranchId = scopeFilter === 'branch' ? branchId ?? null : null;
      const effectiveCompanyId =
        scopeFilter === 'branch' || scopeFilter === 'company' ? companyId ?? null : null;
      const effectiveBuId = selectedBuId ? Number(selectedBuId) : null;

      const list = await fetchResolvedDashboardApi(staffId, {
        companyId: effectiveCompanyId,
        branchId: effectiveBranchId,
        businessUnitId: effectiveBuId,
        role: rawRole,
      });
      setBlocks(list);
      setLayoutDirty(false);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [staffId, rawRole, companyId, branchId, scopeFilter, selectedBuId]); // eslint-disable-line react-hooks/exhaustive-deps

  const moveBlockByStep = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= blocks.length) return;
    const copy = [...blocks];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setBlocks(copy.map((b, i) => ({ ...b, sortOrder: (i + 1) * 10 })));
    setLayoutDirty(true);
  };

  const handleDropBlock = (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    const fromIdx = blocks.findIndex((b) => b.id === dragId);
    const toIdx = blocks.findIndex((b) => b.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const copy = [...blocks];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setBlocks(copy.map((b, i) => ({ ...b, sortOrder: (i + 1) * 10 })));
    setDragId(null);
    setLayoutDirty(true);
  };

  const handleChangeBlockSpanLocal = (id: number, nextSpan: number) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, gridSpan: nextSpan } : b)));
    setLayoutDirty(true);
  };

  const handleSaveMyLayout = async () => {
    setSavingLayout(true);
    try {
      const slots = blocks.map((b, idx) => ({
        widgetId: b.id,
        sortOrder: (idx + 1) * 10,
        gridSpan: b.gridSpan,
      }));
      const saved = await saveUserDashboardLayoutApi(staffId, slots);
      setBlocks(saved);
      setLayoutDirty(false);
      setRearrangeMode(false);
      toast.success(
        isAr ? 'تم حفظ تخطيط لوحة التحكم' : 'Dashboard Block Layout Saved',
        'Your custom block positions and widths are saved in SQL Server.'
      );
    } catch (err) {
      toast.danger('Unable to Save Layout', err instanceof Error ? err.message : '');
    } finally {
      setSavingLayout(false);
    }
  };

  const handleResetLayout = async () => {
    const reset = await resetUserDashboardLayoutApi(staffId);
    setBlocks(reset);
    setLayoutDirty(false);
    toast.info('Default Layout Restored', 'Reloaded Admin default dashboard block positions.');
  };

  const openCreateStudio = (defaultKind: 'kpi' | 'chart') => {
    setEditingId(null);
    setWKind(defaultKind);
    setWTitleEn('');
    setWTitleAr('');
    setWSubEn('');
    setWSubAr('');
    setWChartType('bar');
    setWSource(defaultKind === 'kpi' ? 'KPI_ACTIVE_HEADCOUNT' : 'CHART_HEADCOUNT_BY_BU');
    setWUnit('');
    setWSpan(defaultKind === 'kpi' ? '3' : '6');
    setWOrder(String((blocks.length + 1) * 10));
    setWAccent('surface');
    setWIcon(defaultKind === 'kpi' ? 'Sparkles' : 'BarChart3');
    setStudioOpen(true);
  };

  const openEditStudio = (b: DashboardBlockItem) => {
    setEditingId(b.id);
    setWKind(b.widgetKind);
    setWTitleEn(b.titleEn);
    setWTitleAr(b.titleAr);
    setWSubEn(b.subtitleEn);
    setWSubAr(b.subtitleAr);
    setWChartType(b.chartType);
    setWSource(b.dataSourceKey);
    setWUnit(b.unitSuffix || '');
    setWSpan(String(b.gridSpan));
    setWOrder(String(b.sortOrder));
    setWAccent(b.themeAccent || 'surface');
    setWIcon(b.iconName || 'BarChart3');

    if (b.customDataJson) {
      try {
        const parsed = JSON.parse(b.customDataJson);
        if (Array.isArray(parsed)) {
          setWCustomSeries(parsed);
        } else if (parsed && typeof parsed === 'object') {
          setWCustomKpiVal(String(parsed.value ?? '0'));
          setWCustomKpiTrend(String(parsed.trend ?? ''));
        }
      } catch {
        // ignore
      }
    }
    setStudioOpen(true);
  };

  const handleSaveStudioWidget = async () => {
    if (!wTitleEn.trim()) {
      toast.warning('Title Required', 'Please enter a title for the KPI or Graph.');
      return;
    }
    setSavingWidget(true);
    try {
      let customJson: string | null = null;
      if (wKind === 'kpi' && wSource === 'KPI_CUSTOM_VALUE') {
        customJson = JSON.stringify({ value: wCustomKpiVal, trend: wCustomKpiTrend });
      } else if (wKind === 'chart' && wSource === 'CHART_CUSTOM_SERIES') {
        customJson = JSON.stringify(wCustomSeries);
      }

      const updated = await saveDashboardWidgetApi(
        {
          id: editingId,
          titleEn: wTitleEn.trim(),
          titleAr: wTitleAr.trim() || wTitleEn.trim(),
          subtitleEn: wSubEn.trim(),
          subtitleAr: wSubAr.trim() || wSubEn.trim(),
          widgetKind: wKind,
          chartType: wChartType,
          dataSourceKey: wSource,
          customDataJson: customJson,
          unitSuffix: wUnit,
          gridSpan: Number(wSpan) || 4,
          defaultOrder: Number(wOrder) || 100,
          themeAccent: wAccent,
          iconName: wIcon,
          isActive: true,
        },
        staffId,
        rawRole
      );
      setBlocks(updated);
      setStudioOpen(false);
      toast.success(
        editingId ? 'Dashboard Block Updated' : 'New Dashboard Block Added',
        `${wTitleEn.trim()} placed at slot ${wOrder} (${wSpan}/12 width).`
      );
    } catch (err) {
      toast.danger('Failed to Save Widget', err instanceof Error ? err.message : '');
    } finally {
      setSavingWidget(false);
    }
  };

  const handleConfirmDeleteWidget = async () => {
    if (!deleteTarget) return;
    try {
      const updated = await deleteDashboardWidgetApi(deleteTarget.id, staffId, rawRole);
      setBlocks(updated);
      setDeleteTarget(null);
      toast.success('Block Removed', `Removed "${deleteTarget.titleEn}" from Dashboard.`);
    } catch (err) {
      toast.danger('Unable to Delete Block', err instanceof Error ? err.message : '');
    }
  };

  const renderChartBody = (block: DashboardBlockItem) => {
    const view = (localChartViews[block.id] ?? block.chartType) as
      | 'bar'
      | 'line'
      | 'pie'
      | 'progress'
      | 'table';
    const data = block.series ?? [];
    const maxVal = Math.max(1, ...data.map((d) => Number(d.value) || 0));
    const total = Math.max(
      1,
      data.reduce((s, d) => s + (Number(d.value) || 0), 0)
    );

    if (data.length === 0) {
      return (
        <div style={{ padding: 24, textAlign: 'center', color: 'var(--ug-muted)', fontSize: '0.86rem' }}>
          No data points available for this series yet.
        </div>
      );
    }

    if (view === 'bar') {
      return (
        <div className="ug-dashboard-bar-scroll">
          <div className="ug-dashboard-bar-chart">
            {data.map((d, idx) => {
              const pct = Math.round((Number(d.value) / maxVal) * 100);
              const barColor = d.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              return (
                <div
                  key={`${d.label}-${idx}`}
                  className="ug-dashboard-bar-col"
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-text)', whiteSpace: 'nowrap' }}>
                    {d.value}
                    {block.unitSuffix}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 46,
                      height: `${Math.max(10, pct * 0.72)}%`,
                      borderRadius: '8px 8px 3px 3px',
                      background: barColor,
                      transition: 'height 0.25s ease',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '0.74rem',
                      color: 'var(--ug-muted)',
                      textAlign: 'center',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      width: '100%',
                    }}
                    title={d.label}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (view === 'line') {
      return (
        <svg viewBox="0 0 440 175" style={{ width: '100%', height: 'auto', maxHeight: 190, display: 'block' }}>
          <polyline
            fill="none"
            stroke="var(--ug-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={data
              .map((d, i) => {
                const x = 36 + (i * 368) / Math.max(1, data.length - 1);
                const y = 138 - (Number(d.value) / maxVal) * 106;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          {data.map((d, i) => {
            const x = 36 + (i * 368) / Math.max(1, data.length - 1);
            const y = 138 - (Number(d.value) / maxVal) * 106;
            return (
              <g key={`${d.label}-${i}`}>
                <circle cx={x} cy={y} r="5" fill="#fff" stroke="var(--ug-primary)" strokeWidth="2.5" />
                <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--ug-text)">
                  {d.value}
                </text>
                <text x={x} y={162} textAnchor="middle" fontSize="9.5" fill="var(--ug-muted)">
                  {d.label.length > 10 ? `${d.label.slice(0, 10)}…` : d.label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    if (view === 'pie') {
      let acc = 0;
      const stops = data.map((d, idx) => {
        const start = (acc / total) * 100;
        acc += Number(d.value);
        const end = (acc / total) * 100;
        return `${d.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]} ${start}% ${end}%`;
      });
      return (
        <div className="ug-dashboard-pie-wrap">
          <div
            style={{
              width: 128,
              height: 128,
              borderRadius: '50%',
              background: `conic-gradient(${stops.join(', ')})`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 25,
                borderRadius: '50%',
                background: 'var(--ug-surface)',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: '0.86rem',
              }}
            >
              {Math.round(total * 100) / 100}
            </div>
          </div>
          <div className="ug-dashboard-pie-legend">
            {data.map((d, idx) => (
              <div
                key={`${d.label}-${idx}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', gap: 8, minWidth: 0 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      flexShrink: 0,
                      background: d.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.label}
                  </span>
                </span>
                <strong style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {d.value}
                  {block.unitSuffix} ({Math.round((Number(d.value) / total) * 100)}%)
                </strong>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (view === 'progress') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
          {data.map((d, idx) => {
            const pct = Math.min(100, Math.round((Number(d.value) / maxVal) * 100));
            return (
              <div key={`${d.label}-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span style={{ fontWeight: 600 }}>{d.label}</span>
                  <strong>
                    {d.value}
                    {block.unitSuffix}
                  </strong>
                </div>
                <div
                  style={{
                    height: 10,
                    borderRadius: 999,
                    background: 'var(--ug-surface-alt)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(6, pct)}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: d.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="ug-table-wrap">
        <table className="ug-table">
          <thead>
            <tr>
              <th>Category</th>
              <th style={{ textAlign: 'end' }}>Value</th>
              <th style={{ textAlign: 'end' }}>Share</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d, idx) => (
              <tr key={`${d.label}-${idx}`}>
                <td>{d.label}</td>
                <td style={{ textAlign: 'end', fontWeight: 700 }}>
                  {d.value}
                  {block.unitSuffix}
                </td>
                <td style={{ textAlign: 'end' }}>{Math.round((Number(d.value) / total) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="ug-dashboard-root">
      {/* Executive Welcome & Dashboard Action Toolbar */}
      <div className="ug-card ug-dashboard-welcome">
        <div className="ug-dashboard-welcome-main">
          <div style={{ fontSize: '0.8rem', color: 'var(--ug-muted)', fontWeight: 600 }}>
            {formatDate(new Date().toISOString().slice(0, 10))} • {companyName} • {branchName}
          </div>
          <h2 style={{ margin: '4px 0', fontSize: 'clamp(1.12rem, 2.5vw, 1.35rem)', fontWeight: 800, color: 'var(--ug-text)' }}>
            {isAr ? `مرحباً، ${displayName}` : `Welcome back, ${displayName}`}
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onNavigateModule('emp-directory')}
            >
              {isAr ? 'سجل الموظفين' : 'Employee Master'}
            </Button>
            {canViewConfidentialRates && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onNavigateModule('emp-loaded-rates')}
              >
                {isAr ? 'تكلفة الساعة المحملة' : 'Loaded Hourly Rates'}
              </Button>
            )}
            {canManageWidgets && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateModule('emp-bulk-import')}
                >
                  {isAr ? 'استيراد الموظفين' : 'Bulk Spreadsheet Import'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateModule('menu-builder')}
                >
                  {isAr ? 'تخصيص القوائم' : 'Dynamic Menu Builder'}
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onNavigateModule('emp-documents')}
            >
              {isAr ? 'الوثائق والخدمة الذاتية' : 'Documents & ESS'}
            </Button>
          </div>

          {/* Client Follow-up CR 11.1.2: Live SQL Company, Branch & Business Unit Filter Bar */}
          <div className="ug-dashboard-filter-bar">
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)' }}>
              {isAr ? 'نطاق البيانات الحية:' : 'Live Data Scope:'}
            </span>
            <select
              className="ug-input ug-dashboard-filter-select"
              aria-label="Dashboard company and branch scope"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'branch' | 'company' | 'all')}
            >
              <option value="branch">
                {isAr ? `الفرع المحدد: ${branchName}` : `Selected Branch: ${branchName}`}
              </option>
              <option value="company">
                {isAr ? `الشركة المحددة: ${companyName}` : `Selected Company: ${companyName}`}
              </option>
              {canViewAllScope && (
                <option value="all">
                  {isAr ? 'جميع الشركات والفروع النشطة' : 'All Active Companies & Branches'}
                </option>
              )}
            </select>

            <select
              className="ug-input ug-dashboard-filter-select"
              aria-label="Filter dashboard by Business Unit"
              value={selectedBuId}
              onChange={(e) => setSelectedBuId(e.target.value)}
            >
              <option value="">
                {isAr ? 'كل وحدات الأعمال (مراكز الربحية)' : 'All Business Units (Profit Centres)'}
              </option>
              {businessUnits.map((bu) => (
                <option key={bu.id} value={String(bu.id)}>
                  {bu.unitCode} — {isAr && bu.unitNameAr ? bu.unitNameAr : bu.unitName}
                </option>
              ))}
            </select>

            <Badge variant="success">
              {isAr ? 'بيانات SQL Server حية 100%' : '100% Live SQL Server Data'}
            </Badge>
          </div>
        </div>

        <div className="ug-dashboard-actions">
          <Button
            type="button"
            variant={rearrangeMode ? 'primary' : 'secondary'}
            size="sm"
            icon={<LayoutGrid size={14} />}
            onClick={() => setRearrangeMode((r) => !r)}
          >
            {rearrangeMode
              ? isAr
                ? 'إنهاء الترتيب'
                : 'Done Rearranging'
              : isAr
              ? 'ترتيب وسحب المربعات'
              : 'Rearrange Blocks'}
          </Button>

          {(rearrangeMode || layoutDirty) && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={<RotateCcw size={14} />}
                onClick={handleResetLayout}
              >
                {isAr ? 'الافتراضي' : 'Reset'}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={savingLayout}
                icon={<Save size={14} />}
                onClick={handleSaveMyLayout}
              >
                {savingLayout ? 'Saving...' : isAr ? 'حفظ ترتيبي' : 'Save My Layout'}
              </Button>
            </>
          )}

          {canManageWidgets && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => openCreateStudio('kpi')}
              >
                {isAr ? '+ مؤشر KPI' : '+ Add KPI'}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<BarChart3 size={14} />}
                onClick={() => openCreateStudio('chart')}
              >
                {isAr ? '+ رسم بياني مخصص' : '+ Add Custom Graph'}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 12-Column Responsive Draggable Bento Grid */}
      <div className="ug-dashboard-bento-grid">
        {blocks.map((block, idx) => {
          const isHero = block.themeAccent === 'brand-hero';
          const clampedSpan = Math.min(12, Math.max(3, block.gridSpan));
          const spanTierClass =
            clampedSpan <= 4 ? 'is-narrow' : clampedSpan <= 6 ? 'is-medium' : 'is-wide';
          const borderAccent =
            block.themeAccent === 'emerald'
              ? '#00A76F'
              : block.themeAccent === 'amber'
              ? '#F59E0B'
              : block.themeAccent === 'sky'
              ? '#0EA5E9'
              : undefined;

          return (
            <div
              key={block.id}
              draggable
              onDragStart={() => setDragId(block.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropBlock(block.id)}
              className={`ug-card ug-dashboard-block ${spanTierClass}`}
              style={
                {
                  '--ug-block-span': clampedSpan,
                  background: isHero
                    ? `linear-gradient(135deg, var(--ug-primary) 0%, ${heroGradEnd} 100%)`
                    : 'var(--ug-surface)',
                  color: isHero ? '#ffffff' : 'var(--ug-text)',
                  borderTop: borderAccent ? `3px solid ${borderAccent}` : undefined,
                  outline:
                    dragId === block.id
                      ? '2px dashed var(--ug-primary)'
                      : rearrangeMode
                      ? '1.5px dashed var(--ug-border-strong)'
                      : undefined,
                  cursor: rearrangeMode ? 'grab' : 'default',
                } as React.CSSProperties
              }
            >
              {/* Header Row */}
              <div className="ug-dashboard-card-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 160px' }}>
                  <span
                    title="Drag block to rearrange position"
                    style={{
                      cursor: 'grab',
                      opacity: isHero ? 0.85 : 0.55,
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <GripVertical size={15} />
                  </span>
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: isHero ? 'rgba(255,255,255,0.18)' : 'var(--ug-primary-soft)',
                      color: isHero ? '#ffffff' : borderAccent || 'var(--ug-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {renderDynamicIcon(block.iconName, 16)}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', lineHeight: 1.25 }}>
                      {isAr ? block.titleAr : block.titleEn}
                    </div>
                    {(block.subtitleEn || block.subtitleAr) && (
                      <div
                        style={{
                          fontSize: '0.75rem',
                          opacity: isHero ? 0.85 : 0.7,
                          marginTop: 2,
                        }}
                      >
                        {isAr ? block.subtitleAr : block.subtitleEn}
                      </div>
                    )}
                  </div>
                </div>

                {/* Chart View Switcher or Admin Edit Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  {block.widgetKind === 'chart' && !rearrangeMode && (
                    <div
                      style={{
                        display: 'inline-flex',
                        gap: 2,
                        padding: 2,
                        borderRadius: 7,
                        background: 'var(--ug-surface-alt)',
                        border: '1px solid var(--ug-border)',
                      }}
                    >
                      {(
                        [
                          { id: 'bar', icon: <BarChart3 size={12} /> },
                          { id: 'line', icon: <LineChart size={12} /> },
                          { id: 'pie', icon: <PieChart size={12} /> },
                          { id: 'table', icon: <TableIcon size={12} /> },
                        ] as const
                      ).map((v) => {
                        const cur = localChartViews[block.id] ?? block.chartType;
                        const active = cur === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              setLocalChartViews((prev) => ({ ...prev, [block.id]: v.id }))
                            }
                            style={{
                              border: 'none',
                              borderRadius: 5,
                              padding: '4px 6px',
                              cursor: 'pointer',
                              background: active ? 'var(--ug-primary)' : 'transparent',
                              color: active ? '#fff' : 'var(--ug-muted)',
                              display: 'inline-flex',
                            }}
                          >
                            {v.icon}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {canManageWidgets && (
                    <>
                      <button
                        type="button"
                        className="ug-icon-btn"
                        style={{ width: 26, height: 26, color: isHero ? '#fff' : 'var(--ug-muted)' }}
                        title="Edit KPI / Graph"
                        onClick={() => openEditStudio(block)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="ug-icon-btn"
                        style={{ width: 26, height: 26, color: isHero ? '#fff' : 'var(--ug-danger)' }}
                        title="Remove Block"
                        onClick={() => setDeleteTarget(block)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* KPI Value OR Chart Visualization */}
              {block.widgetKind === 'kpi' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4 }}>
                  <div className="ug-dashboard-kpi-val">
                    {block.kpiFormattedValue}
                    {block.unitSuffix && (
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, marginInlineStart: 4, opacity: 0.85 }}>
                        {block.unitSuffix.trim()}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', opacity: isHero ? 0.9 : 0.75 }}>
                    {block.kpiTrendText}
                  </div>
                </div>
              ) : (
                renderChartBody(block)
              )}

              {/* Rearrange Bar: Move Up / Move Down / Width Span */}
              {rearrangeMode && (
                <div
                  style={{
                    paddingTop: 8,
                    borderTop: `1px dashed ${isHero ? 'rgba(255,255,255,0.3)' : 'var(--ug-border)'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', gap: 4 }}>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={idx === 0}
                      icon={<ArrowUp size={12} />}
                      onClick={() => moveBlockByStep(idx, -1)}
                    >
                      Up
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={idx === blocks.length - 1}
                      icon={<ArrowDown size={12} />}
                      onClick={() => moveBlockByStep(idx, 1)}
                    >
                      Down
                    </Button>
                  </div>

                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {[3, 4, 6, 8, 12].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => handleChangeBlockSpanLocal(block.id, sp)}
                        style={{
                          padding: '3px 7px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          borderRadius: 6,
                          cursor: 'pointer',
                          border: '1px solid var(--ug-border)',
                          background: block.gridSpan === sp ? 'var(--ug-primary)' : 'var(--ug-surface-alt)',
                          color: block.gridSpan === sp ? '#fff' : 'var(--ug-text)',
                        }}
                      >
                        {sp}/12
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ADMIN KPI & CUSTOM GRAPH STUDIO MODAL */}
      <Modal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        title={
          editingId
            ? isAr
              ? 'تعديل مؤشر أو رسم بياني'
              : 'Edit Dashboard KPI / Custom Graph'
            : isAr
            ? 'إنشاء مؤشر KPI أو رسم بياني مخصص'
            : 'Create Custom Dashboard KPI or Graph'
        }
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setStudioOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingWidget}
              icon={<Save size={14} />}
              onClick={handleSaveStudioWidget}
            >
              {savingWidget ? 'Saving...' : editingId ? 'Update Block' : 'Add to Dashboard'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ug-grid-2">
            <SelectControl
              label="Block Type"
              searchable={false}
              clearable={false}
              options={[
                { value: 'kpi', label: 'KPI Summary Card (Big Metric + Trend)' },
                { value: 'chart', label: 'Customized Data Graph (Bar / Line / Pie / Progress / Table)' },
              ]}
              value={wKind}
              onChange={(val) => {
                const nextKind = String(val) as 'kpi' | 'chart';
                setWKind(nextKind);
                setWSource(nextKind === 'kpi' ? 'KPI_ACTIVE_HEADCOUNT' : 'CHART_HEADCOUNT_BY_BU');
                setWSpan(nextKind === 'kpi' ? '3' : '6');
              }}
            />

            <SelectControl
              label="Data Source (Built-In Live, dash_sp / dash_view, or Custom)"
              searchable
              clearable={false}
              options={[
                ...(wKind === 'kpi' ? KPI_SOURCE_OPTIONS : CHART_SOURCE_OPTIONS),
                ...dbObjects.map((o) => ({
                  value: o.sourceKey,
                  label: `${o.objectType === 'StoredProcedure' ? 'SP (dash_sp)' : 'View (dash_view)'}: ${o.objectName}${
                    o.parameters?.length ? ` (${o.parameters.length} params)` : ''
                  }`,
                })),
              ]}
              value={wSource}
              onChange={(val) => {
                const nextSource = String(val);
                setWSource(nextSource);
                if (!wTitleEn.trim() && (nextSource.startsWith('DB_SP:') || nextSource.startsWith('DB_VIEW:'))) {
                  const matched = dbObjects.find((o) => o.sourceKey === nextSource);
                  if (matched) setWTitleEn(matched.displayLabel);
                }
              }}
            />
          </div>

          {(wSource.startsWith('DB_SP:') || wSource.startsWith('DB_VIEW:')) && (
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--ug-surface-alt)',
                border: '1px solid var(--ug-border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--ug-primary)' }}>
                  <Database size={15} />
                  <span>
                    SQL Server Live Source: <code>{wSource.replace(/^DB_(SP|VIEW):/, '')}</code>
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={<RefreshCw size={13} />}
                  disabled={loadingDbPreview}
                  onClick={() => runDbSourcePreview(wSource)}
                >
                  {loadingDbPreview ? 'Testing Query...' : 'Test & Preview Result'}
                </Button>
              </div>

              {dbPreviewError ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--ug-danger)' }}>{dbPreviewError}</div>
              ) : dbPreview ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Badge variant="success">{wSource.startsWith('DB_SP:') ? 'Stored Procedure' : 'Database View'}</Badge>
                    <Badge variant="info">{dbPreview.rowCount} Point(s)</Badge>
                    {dbPreview.kpiTrendText ? (
                      <span style={{ color: 'var(--ug-muted)' }}>{dbPreview.kpiTrendText}</span>
                    ) : null}
                  </div>
                  {wKind === 'kpi' ? (
                    <div style={{ padding: '6px 10px', borderRadius: 8, background: 'var(--ug-surface)', border: '1px solid var(--ug-border)' }}>
                      KPI Value Preview: <strong>{dbPreview.kpiFormattedValue}</strong>
                      {dbPreview.kpiTrendText ? <span style={{ color: 'var(--ug-muted)' }}> • {dbPreview.kpiTrendText}</span> : null}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {dbPreview.series.slice(0, 8).map((pt, idx) => (
                        <Badge key={idx} variant="primary">
                          {pt.label}: {pt.value}
                        </Badge>
                      ))}
                      {dbPreview.series.length === 0 && (
                        <span style={{ color: 'var(--ug-muted)' }}>No series rows returned for the active filter.</span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
                  Running live SQL Server preview for {wSource.replace(/^DB_(SP|VIEW):/, '')}...
                </div>
              )}
            </div>
          )}

          <div className="ug-grid-2">
            <TextInput
              label="Block Title (English)"
              required
              placeholder="e.g. Headcount by Business Unit"
              value={wTitleEn}
              onChange={(e) => setWTitleEn(e.target.value)}
            />
            <TextInput
              label="Block Title (Arabic)"
              placeholder="مثال: توزيع الموظفين"
              value={wTitleAr}
              onChange={(e) => setWTitleAr(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            <TextInput
              label="Subtitle / Description"
              placeholder="e.g. Real-time figures across Bahrain & Kuwait"
              value={wSubEn}
              onChange={(e) => setWSubEn(e.target.value)}
            />
            <TextInput
              label="Value Unit Suffix (optional)"
              placeholder="e.g.  BHD, %, hrs"
              value={wUnit}
              onChange={(e) => setWUnit(e.target.value)}
            />
          </div>

          {/* Screen Location, Width Span, Chart Style & Accent */}
          <div className="ug-grid-2">
            <SelectControl
              label="Dashboard Screen Width / Column Span"
              searchable={false}
              clearable={false}
              options={GRID_SPAN_OPTIONS}
              value={wSpan}
              onChange={(val) => setWSpan(String(val))}
            />
            <NumberInput
              label="Screen Position Slot Order (10 = Top-Left, 20 = 2nd...)"
              min={1}
              max={999}
              step={10}
              value={wOrder}
              onChange={(e) => setWOrder(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            {wKind === 'chart' ? (
              <SelectControl
                label="Default Graph Type"
                searchable={false}
                clearable={false}
                options={[
                  { value: 'bar', label: 'Vertical Bar Graph' },
                  { value: 'line', label: 'Trend Line Graph' },
                  { value: 'pie', label: 'Donut / Pie Breakdown' },
                  { value: 'progress', label: 'Horizontal Progress Bars' },
                  { value: 'table', label: 'Data Table' },
                ]}
                value={wChartType}
                onChange={(val) => setWChartType(String(val) as typeof wChartType)}
              />
            ) : (
              <SelectControl
                label="Card Visual Theme"
                searchable={false}
                clearable={false}
                options={ACCENT_OPTIONS}
                value={wAccent}
                onChange={(val) => setWAccent(String(val))}
              />
            )}

            <SelectControl
              label="Header Icon"
              searchable
              clearable={false}
              options={MENU_ICON_OPTIONS}
              value={wIcon}
              onChange={(val) => setWIcon(String(val))}
            />
          </div>

          {/* Custom KPI Builder */}
          {wKind === 'kpi' && wSource === 'KPI_CUSTOM_VALUE' && (
            <div
              className="ug-grid-2"
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--ug-surface-alt)',
                border: '1px solid var(--ug-border)',
              }}
            >
              <TextInput
                label="Custom KPI Headline Value"
                value={wCustomKpiVal}
                onChange={(e) => setWCustomKpiVal(e.target.value)}
              />
              <TextInput
                label="Trend / Target Footnote"
                value={wCustomKpiTrend}
                onChange={(e) => setWCustomKpiTrend(e.target.value)}
              />
            </div>
          )}

          {/* Custom Graph Data Series Builder */}
          {wKind === 'chart' && wSource === 'CHART_CUSTOM_SERIES' && (
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--ug-surface-alt)',
                border: '1px solid var(--ug-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.86rem' }}>Custom Graph Data Points</strong>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={12} />}
                  onClick={() =>
                    setWCustomSeries((prev) => [
                      ...prev,
                      {
                        label: `Item ${prev.length + 1}`,
                        value: 25,
                        color: DEFAULT_PALETTE[prev.length % DEFAULT_PALETTE.length],
                      },
                    ])
                  }
                >
                  Add Point
                </Button>
              </div>

              {wCustomSeries.map((pt, idx) => (
                <div key={idx} className="ug-custom-series-row">
                  <TextInput
                    label={idx === 0 ? 'Category Label' : undefined}
                    value={pt.label}
                    onChange={(e) => {
                      const v = e.target.value;
                      setWCustomSeries((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, label: v } : p))
                      );
                    }}
                  />
                  <NumberInput
                    label={idx === 0 ? 'Numeric Value' : undefined}
                    step={1}
                    value={String(pt.value)}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      setWCustomSeries((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, value: v } : p))
                      );
                    }}
                  />
                  <input
                    type="color"
                    value={pt.color || '#9E007E'}
                    onChange={(e) => {
                      const c = e.target.value;
                      setWCustomSeries((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, color: c } : p))
                      );
                    }}
                    style={{
                      width: '100%',
                      height: 38,
                      border: '1px solid var(--ug-border)',
                      borderRadius: 8,
                      cursor: 'pointer',
                    }}
                  />
                  <Button
                    type="button"
                    variant="danger-ghost"
                    size="sm"
                    disabled={wCustomSeries.length <= 1}
                    icon={<Trash2 size={13} />}
                    onClick={() =>
                      setWCustomSeries((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* DELETE WIDGET CONFIRMATION */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Dashboard Block"
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              icon={<Trash2 size={14} />}
              onClick={handleConfirmDeleteWidget}
            >
              Remove Block
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div style={{ fontSize: '0.9rem' }}>
            Remove <strong>{deleteTarget.titleEn}</strong> from the Dashboard?
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CustomizableDashboardPage;
