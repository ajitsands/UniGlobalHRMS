import React, { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Modal,
  SelectControl,
  SwitchToggle,
  TextInput,
  useTheme,
  useToast,
} from '@controls';
import {
  ArrowDown,
  ArrowUp,
  FolderKanban,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  deleteNavigationMenuApi,
  fetchFlatNavigationMenusApi,
  MenuReorderSlot,
  NavigationMenuDto,
  reorderNavigationMenusApi,
  resetUserMenuLayoutApi,
  saveNavigationMenuApi,
} from '../services/milestone1Api';
import { MENU_ICON_OPTIONS, renderDynamicIcon } from '../utils/menuIcons';

export interface DynamicMenuBuilderPageProps {
  staffId: string;
  rawRole: string;
  onMenusUpdated: () => Promise<void> | void;
}

const TARGET_MODULE_OPTIONS = [
  { value: 'custom-page', label: 'Custom Workspace Page (User Defined)' },
  { value: 'dashboard', label: 'Dashboard (KPIs & Custom Graphs)' },
  { value: 'emp-directory', label: 'Employee Master & Directory' },
  { value: 'emp-loaded-rates', label: 'Loaded Hourly Labour Rates (Bahrain & Kuwait)' },
  { value: 'emp-bulk-import', label: 'Bulk Employee Spreadsheet Validator' },
  { value: 'emp-documents', label: 'Documents, Expiry Alerts & Self-Service' },
  { value: 'org-rbac', label: 'Org Structure (Profit Centres, Branches & RBAC)' },
  { value: 'menu-builder', label: 'Dynamic Menu Builder' },
  { value: 'ui-kit', label: 'Common Controls Gallery' },
  { value: 'releases', label: 'Release Timeline' },
  { value: 'audit', label: 'Audit & Logs' },
  { value: 'app-settings', label: 'Application Settings' },
  { value: 'manual', label: 'User Manual' },
];

export const DynamicMenuBuilderPage: React.FC<DynamicMenuBuilderPageProps> = ({
  staffId,
  rawRole,
  onMenusUpdated,
}) => {
  const { language } = useTheme();
  const toast = useToast();
  const isAr = language === 'ar';
  const isSuperAdmin = rawRole === 'SuperAdmin';

  const [flatMenus, setFlatMenus] = useState<NavigationMenuDto[]>([]);
  const [savingOrder, setSavingOrder] = useState<boolean>(false);
  const [dragKey, setDragKey] = useState<string | null>(null);

  // Create / Edit Menu Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [savingItem, setSavingItem] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isCoreEditing, setIsCoreEditing] = useState<boolean>(false);
  const [formKey, setFormKey] = useState<string>('');
  const [formParentKey, setFormParentKey] = useState<string>('');
  const [formLabelEn, setFormLabelEn] = useState<string>('');
  const [formLabelAr, setFormLabelAr] = useState<string>('');
  const [formIcon, setFormIcon] = useState<string>('FolderKanban');
  const [formTarget, setFormTarget] = useState<string>('custom-page');
  const [formSubtitle, setFormSubtitle] = useState<string>('');
  const [formRoles, setFormRoles] = useState<string>('*');
  const [formActive, setFormActive] = useState<boolean>(true);

  const [deleteTarget, setDeleteTarget] = useState<NavigationMenuDto | null>(null);

  const loadMenus = async () => {
    try {
      const items = await fetchFlatNavigationMenusApi();
      setFlatMenus(items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMenus();
  }, []);

  const topMenus = useMemo(
    () =>
      flatMenus
        .filter((m) => !m.parentMenuKey)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
    [flatMenus]
  );

  const childrenMap = useMemo(() => {
    const map = new Map<string, NavigationMenuDto[]>();
    flatMenus
      .filter((m) => Boolean(m.parentMenuKey))
      .forEach((c) => {
        const pk = c.parentMenuKey!;
        const list = map.get(pk) ?? [];
        list.push(c);
        map.set(pk, list);
      });
    map.forEach((list) => list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id));
    return map;
  }, [flatMenus]);

  const moveSibling = (item: NavigationMenuDto, direction: -1 | 1) => {
    const siblings = item.parentMenuKey
      ? [...(childrenMap.get(item.parentMenuKey) ?? [])]
      : [...topMenus];
    const idx = siblings.findIndex((s) => s.menuKey === item.menuKey);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= siblings.length) return;

    const [moved] = siblings.splice(idx, 1);
    siblings.splice(targetIdx, 0, moved);

    const updatedOrders = new Map<string, number>();
    siblings.forEach((s, i) => updatedOrders.set(s.menuKey, (i + 1) * 10));

    setFlatMenus((prev) =>
      prev.map((m) =>
        updatedOrders.has(m.menuKey) ? { ...m, sortOrder: updatedOrders.get(m.menuKey)! } : m
      )
    );
  };

  const handleDropOnItem = (target: NavigationMenuDto) => {
    if (!dragKey || dragKey === target.menuKey) return;
    const dragged = flatMenus.find((m) => m.menuKey === dragKey);
    if (!dragged) return;

    const sameParent = (dragged.parentMenuKey ?? null) === (target.parentMenuKey ?? null);
    if (!sameParent) {
      // Move dragged item into same level/parent as target
      const newParent = target.parentMenuKey ?? null;
      if (newParent === dragged.menuKey) return;
      setFlatMenus((prev) =>
        prev.map((m) =>
          m.menuKey === dragged.menuKey
            ? { ...m, parentMenuKey: newParent, sortOrder: target.sortOrder + 5 }
            : m
        )
      );
      setDragKey(null);
      return;
    }

    const siblings = target.parentMenuKey
      ? [...(childrenMap.get(target.parentMenuKey) ?? [])]
      : [...topMenus];
    const fromIdx = siblings.findIndex((s) => s.menuKey === dragged.menuKey);
    const toIdx = siblings.findIndex((s) => s.menuKey === target.menuKey);
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = siblings.splice(fromIdx, 1);
    siblings.splice(toIdx, 0, moved);
    const orderMap = new Map<string, number>();
    siblings.forEach((s, i) => orderMap.set(s.menuKey, (i + 1) * 10));

    setFlatMenus((prev) =>
      prev.map((m) =>
        orderMap.has(m.menuKey) ? { ...m, sortOrder: orderMap.get(m.menuKey)! } : m
      )
    );
    setDragKey(null);
  };

  const persistCurrentOrder = async (applyGlobally: boolean) => {
    setSavingOrder(true);
    try {
      const slots: MenuReorderSlot[] = [];
      topMenus.forEach((tm, i) => {
        slots.push({ menuKey: tm.menuKey, parentMenuKey: null, sortOrder: (i + 1) * 10 });
        const kids = childrenMap.get(tm.menuKey) ?? [];
        kids.forEach((ch, ci) => {
          slots.push({
            menuKey: ch.menuKey,
            parentMenuKey: tm.menuKey,
            sortOrder: (ci + 1) * 10,
          });
        });
      });

      await reorderNavigationMenusApi(staffId, rawRole, slots, applyGlobally);
      await loadMenus();
      await onMenusUpdated();
      toast.success(
        applyGlobally
          ? isAr
            ? 'تم حفظ ترتيب القوائم لجميع المستخدمين'
            : 'Global Menu Order Saved to SQL Server'
          : isAr
          ? 'تم حفظ ترتيب القوائم الخاص بك'
          : 'Your Personal Menu Layout Saved',
        applyGlobally
          ? 'Updated dbo.NavigationMenus default order for the entire organization.'
          : 'Saved your custom drag-and-drop menu positions in SQL Server.'
      );
    } catch (err) {
      toast.danger('Failed to Save Menu Order', err instanceof Error ? err.message : '');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleResetPersonalOrder = async () => {
    await resetUserMenuLayoutApi(staffId);
    await loadMenus();
    await onMenusUpdated();
    toast.info(
      isAr ? 'تمت استعادة الترتيب الافتراضي' : 'Restored Default Menu Order',
      'Cleared personal menu overrides and reloaded corporate menu order.'
    );
  };

  const openCreateModal = (parentKey = '') => {
    setEditingId(null);
    setIsCoreEditing(false);
    setFormKey('');
    setFormParentKey(parentKey);
    setFormLabelEn('');
    setFormLabelAr('');
    setFormIcon('Sparkles');
    setFormTarget('custom-page');
    setFormSubtitle('');
    setFormRoles('*');
    setFormActive(true);
    setModalOpen(true);
  };

  const openEditModal = (item: NavigationMenuDto) => {
    setEditingId(item.id);
    setIsCoreEditing(item.isSystemCore);
    setFormKey(item.menuKey);
    setFormParentKey(item.parentMenuKey || '');
    setFormLabelEn(item.labelEn);
    setFormLabelAr(item.labelAr || '');
    setFormIcon(item.iconName || 'FolderKanban');
    setFormTarget(item.targetModule || item.menuKey);
    setFormSubtitle(item.customPageSubtitle || '');
    setFormRoles(item.allowedRolesCsv || '*');
    setFormActive(item.isActive);
    setModalOpen(true);
  };

  const handleSaveMenuItem = async () => {
    if (!formLabelEn.trim()) {
      toast.warning('Label Required', 'Please enter an English Menu Label.');
      return;
    }
    setSavingItem(true);
    try {
      const siblingCount = formParentKey
        ? (childrenMap.get(formParentKey)?.length ?? 0)
        : topMenus.length;
      const existingOrder = editingId
        ? flatMenus.find((x) => x.id === editingId)?.sortOrder ?? (siblingCount + 1) * 10
        : (siblingCount + 1) * 10;

      const updated = await saveNavigationMenuApi(
        {
          id: editingId,
          menuKey: formKey.trim(),
          parentMenuKey: formParentKey || null,
          labelEn: formLabelEn.trim(),
          labelAr: formLabelAr.trim() || formLabelEn.trim(),
          iconName: formIcon,
          targetModule: formTarget,
          customPageSubtitle: formSubtitle.trim() || null,
          sortOrder: existingOrder,
          allowedRolesCsv: formRoles.trim() || '*',
          isActive: formActive,
        },
        staffId,
        rawRole
      );
      setFlatMenus(updated);
      setModalOpen(false);
      await onMenusUpdated();
      toast.success(
        editingId ? 'Menu Updated' : 'New Menu Created',
        `${formLabelEn.trim()} saved to SQL Server (dbo.NavigationMenus).`
      );
    } catch (err) {
      toast.danger('Unable to Save Menu', err instanceof Error ? err.message : '');
    } finally {
      setSavingItem(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const updated = await deleteNavigationMenuApi(deleteTarget.id, staffId, rawRole);
      setFlatMenus(updated);
      setDeleteTarget(null);
      await onMenusUpdated();
      toast.success('Menu Deleted', `Removed "${deleteTarget.labelEn}".`);
    } catch (err) {
      toast.danger('Cannot Delete Menu', err instanceof Error ? err.message : '');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title={isAr ? 'إدارة وتخصيص القوائم الديناميكية' : 'Dynamic Menu Builder & Drag-and-Drop Organizer'}
        subtitle={
          isAr
            ? 'جميع القوائم تُقرأ ديناميكياً من قاعدة البيانات — يمكنك إنشاء قوائم جديدة أو تعديلها أو سحبها وإفلاتها لتغيير موقعها.'
            : 'All menus load dynamically from SQL Server (dbo.NavigationMenus) — create custom menus, edit labels & icons, or drag-and-drop to rearrange positions.'
        }
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<RotateCcw size={14} />}
              onClick={handleResetPersonalOrder}
            >
              {isAr ? 'استعادة الترتيب' : 'Reset My Order'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={savingOrder}
              icon={<Save size={14} />}
              onClick={() => persistCurrentOrder(false)}
            >
              {isAr ? 'حفظ ترتيبي الشخصي' : 'Save My Menu Order'}
            </Button>
            {isSuperAdmin && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={savingOrder}
                icon={<Save size={14} />}
                onClick={() => persistCurrentOrder(true)}
              >
                {isAr ? 'حفظ كافتراضي للجميع' : 'Save Global Order'}
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={() => openCreateModal('')}
            >
              {isAr ? 'إنشاء قائمة جديدة' : 'Create Menu'}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {topMenus.map((parent, pIdx) => {
            const kids = childrenMap.get(parent.menuKey) ?? [];
            return (
              <div
                key={parent.menuKey}
                draggable
                onDragStart={() => setDragKey(parent.menuKey)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnItem(parent)}
                style={{
                  borderRadius: 12,
                  border: `1.5px solid ${
                    dragKey === parent.menuKey ? 'var(--ug-primary)' : 'var(--ug-border-strong)'
                  }`,
                  background: 'var(--ug-surface)',
                  padding: '12px 14px',
                  opacity: parent.isActive ? 1 : 0.6,
                }}
              >
                {/* Parent Row */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <GripVertical size={16} style={{ cursor: 'grab', color: 'var(--ug-muted)' }} />
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        background: 'var(--ug-primary-soft)',
                        color: 'var(--ug-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderDynamicIcon(parent.iconName, 17)}
                    </span>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.96rem' }}>
                          {isAr ? parent.labelAr : parent.labelEn}
                        </strong>
                        <span style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
                          ({isAr ? parent.labelEn : parent.labelAr})
                        </span>
                        <Badge variant={parent.isActive ? 'success' : 'warning'}>
                          {parent.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                        {parent.isSystemCore && <Badge variant="info">Core</Badge>}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ug-muted)', marginTop: 2 }}>
                        Key: <code>{parent.menuKey}</code> • Screen: <code>{parent.targetModule}</code> • Roles:{' '}
                        <code>{parent.allowedRolesCsv}</code>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pIdx === 0}
                      icon={<ArrowUp size={13} />}
                      onClick={() => moveSibling(parent, -1)}
                    >
                      Up
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pIdx === topMenus.length - 1}
                      icon={<ArrowDown size={13} />}
                      onClick={() => moveSibling(parent, 1)}
                    >
                      Down
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={<Plus size={13} />}
                      onClick={() => openCreateModal(parent.menuKey)}
                    >
                      {isAr ? 'إضافة قائمة فرعية' : 'Add Sub-Menu'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={<Pencil size={13} />}
                      onClick={() => openEditModal(parent)}
                    >
                      {isAr ? 'تعديل' : 'Edit'}
                    </Button>
                    {!parent.isSystemCore && (
                      <Button
                        type="button"
                        variant="danger-ghost"
                        size="sm"
                        icon={<Trash2 size={13} />}
                        onClick={() => setDeleteTarget(parent)}
                      >
                        {isAr ? 'حذف' : 'Delete'}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Children Sub-Menus */}
                {kids.length > 0 && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      paddingInlineStart: 28,
                      borderTop: '1px dashed var(--ug-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {kids.map((child, cIdx) => (
                      <div
                        key={child.menuKey}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragKey(child.menuKey);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.stopPropagation();
                          handleDropOnItem(child);
                        }}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 9,
                          background: 'var(--ug-surface-alt)',
                          border: '1px solid var(--ug-border)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                          flexWrap: 'wrap',
                          opacity: child.isActive ? 1 : 0.55,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <GripVertical size={14} style={{ cursor: 'grab', color: 'var(--ug-muted)' }} />
                          <span style={{ color: 'var(--ug-primary)', display: 'inline-flex' }}>
                            {renderDynamicIcon(child.iconName, 15)}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                            {isAr ? child.labelAr : child.labelEn}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                            ({child.menuKey})
                          </span>
                          {!child.isActive && <Badge variant="warning">Disabled</Badge>}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={cIdx === 0}
                            icon={<ArrowUp size={12} />}
                            onClick={() => moveSibling(child, -1)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={cIdx === kids.length - 1}
                            icon={<ArrowDown size={12} />}
                            onClick={() => moveSibling(child, 1)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            icon={<Pencil size={12} />}
                            onClick={() => openEditModal(child)}
                          >
                            {isAr ? 'تعديل' : 'Edit'}
                          </Button>
                          {!child.isSystemCore && (
                            <Button
                              type="button"
                              variant="danger-ghost"
                              size="sm"
                              icon={<Trash2 size={12} />}
                              onClick={() => setDeleteTarget(child)}
                            >
                              {isAr ? 'حذف' : 'Delete'}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* CREATE / EDIT MENU MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? isAr
              ? 'تعديل القائمة'
              : 'Edit Navigation Menu'
            : isAr
            ? 'إنشاء قائمة جديدة'
            : 'Create New Navigation Menu'
        }
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={savingItem}
              icon={<Save size={14} />}
              onClick={handleSaveMenuItem}
            >
              {savingItem ? 'Saving...' : editingId ? 'Update Menu' : 'Create Menu'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'اسم القائمة (بالإنجليزية)' : 'Menu Label (English)'}
              required
              placeholder="e.g. Executive Reports"
              value={formLabelEn}
              onChange={(e) => setFormLabelEn(e.target.value)}
            />
            <TextInput
              label={isAr ? 'اسم القائمة (بالعربية)' : 'Menu Label (Arabic)'}
              placeholder="مثال: التقارير التنفيذية"
              value={formLabelAr}
              onChange={(e) => setFormLabelAr(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            <SelectControl
              label={isAr ? 'الموقع / القائمة الرئيسية' : 'Parent Menu Location'}
              searchable={false}
              clearable={false}
              options={[
                { value: '', label: 'Top-Level Main Menu Bar' },
                ...topMenus
                  .filter((tm) => tm.menuKey !== formKey)
                  .map((tm) => ({
                    value: tm.menuKey,
                    label: `Under "${tm.labelEn}"`,
                  })),
              ]}
              value={formParentKey}
              onChange={(val) => setFormParentKey(String(val))}
            />
            <SelectControl
              label={isAr ? 'الشاشة المرتبطة' : 'Target Screen / Module'}
              searchable
              clearable={false}
              options={TARGET_MODULE_OPTIONS}
              value={formTarget}
              onChange={(val) => setFormTarget(String(val))}
            />
          </div>

          <div className="ug-grid-2">
            <SelectControl
              label={isAr ? 'أيقونة القائمة' : 'Menu Icon'}
              searchable
              clearable={false}
              options={MENU_ICON_OPTIONS}
              value={formIcon}
              onChange={(val) => setFormIcon(String(val))}
            />
            <TextInput
              label={isAr ? 'معرف القائمة (اختياري)' : 'Unique Menu Key (auto-generated if blank)'}
              disabled={isCoreEditing}
              placeholder="e.g. custom-exec-reports"
              value={formKey}
              onChange={(e) => setFormKey(e.target.value)}
            />
          </div>

          <div className="ug-grid-2">
            <TextInput
              label={isAr ? 'وصف الصفحة المخصصة' : 'Custom Page Subtitle / Description'}
              placeholder="Optional description displayed when opening a custom menu page"
              value={formSubtitle}
              onChange={(e) => setFormSubtitle(e.target.value)}
            />
            <TextInput
              label={isAr ? 'الأدوار المسموح لها (* للجميع)' : 'Allowed Roles (* = All, or SuperAdmin,HRManager)'}
              placeholder="*"
              value={formRoles}
              onChange={(e) => setFormRoles(e.target.value)}
            />
          </div>

          <SwitchToggle
            label={isAr ? 'تفعيل إظهار القائمة في شريط التنقل' : 'Menu Active (Visible in Navigation Bar)'}
            checked={formActive}
            onChange={setFormActive}
          />
        </div>
      </Modal>

      {/* DELETE MENU CONFIRMATION */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Delete Menu"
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
              onClick={handleConfirmDelete}
            >
              Delete Menu
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div style={{ fontSize: '0.9rem' }}>
            Delete menu <strong>{deleteTarget.labelEn}</strong> (<code>{deleteTarget.menuKey}</code>) from{' '}
            <code>dbo.NavigationMenus</code>?
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DynamicMenuBuilderPage;
