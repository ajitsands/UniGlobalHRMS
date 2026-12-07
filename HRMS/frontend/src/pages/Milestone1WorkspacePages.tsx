import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  CurrencyAmount,
  DataColumn,
  DataTable,
  FileUpload,
  HelpTag,
  Modal,
  NumberInput,
  SelectControl,
  SwitchToggle,
  Tabs,
  TextArea,
  TextInput,
  Timeline,
  useTheme,
  useToast,
} from '@controls';
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Paperclip,
  Pencil,
  Plane,
  Plus,
  Power,
  Save,
  Trash2,
  Upload,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  BranchOverviewItem,
  CompanyOptionItem,
  fetchBranchesOverview,
  fetchCompaniesList,
} from '../services/authConfigApi';
import {
  acknowledgeEmployeePolicyApi,
  BulkEmployeeImportResult,
  BulkEmployeeImportRow,
  BusinessUnitItem,
  createProfileChangeRequestApi,
  deleteBusinessUnitApi,
  deleteDepartmentApi,
  deleteEmployeeDocumentApi,
  deleteEmployeeMasterApi,
  deleteFunctionClassApi,
  DepartmentItem,
  EmployeeDocumentItem,
  EmployeeInlineDocumentInput,
  EmployeeMasterItem,
  EmployeeTimelineEvent,
  fetchBusinessUnitsApi,
  fetchDepartmentsApi,
  fetchDocumentAttachmentApi,
  fetchEmployeeDocumentsApi,
  fetchEmployeesMasterApi,
  fetchEmployeeTimelineApi,
  fetchFunctionClassesApi,
  fetchLoadedLabourRatesApi,
  fetchProfileChangeRequestsApi,
  fetchRbacMatrixApi,
  FunctionClassItem,
  LoadedLabourRateItem,
  ProfileChangeRequestItem,
  RbacPermissionItem,
  reviewProfileChangeRequestApi,
  saveBusinessUnitApi,
  saveDepartmentApi,
  saveEmployeeDocumentApi,
  saveEmployeeMasterApi,
  saveFunctionClassApi,
  saveRbacMatrixApi,
  validateOrImportSpreadsheetApi,
} from '../services/milestone1Api';

export interface M1SharedProps {
  staffId: string;
  rawRole: string;
}

const SHORT_CODE_GLOSSARY: { code: string; title: string; text: string }[] = [
  {
    code: 'BU',
    title: 'BU — Business Unit (Profit Centre)',
    text: 'Independent revenue and cost profit centre under a Legal Entity (e.g., BU-01 Enterprise Consulting, BU-05 Digital & ERP).',
  },
  {
    code: 'CR',
    title: 'CR — Commercial Registration',
    text: 'Legal entity registration number issued by Bahrain MOIC / Kuwait MOCI used for WPS bank files and statutory social insurance.',
  },
  {
    code: 'CPR',
    title: 'CPR — Central Population Registry (Civil ID)',
    text: '9-digit Bahrain national/resident identity card number (or 12-digit Kuwait Civil ID).',
  },
  {
    code: 'GOSI / SIO',
    title: 'GOSI / SIO — Social Insurance Organization (Bahrain)',
    text: 'Statutory social insurance in Bahrain: 12% employer contribution on Basic+Housing+Transport for Bahrainis; 3% employer contribution on Basic for expatriates.',
  },
  {
    code: 'PIFSS',
    title: 'PIFSS — Public Institution for Social Security (Kuwait)',
    text: 'Statutory social security in Kuwait: 11.5% employer contribution for Kuwaiti nationals.',
  },
  {
    code: 'LMRA',
    title: 'LMRA — Labour Market Regulatory Authority (Bahrain)',
    text: 'Regulates expatriate work permits, residence visas, dependant visas, and statutory monthly expatriate fees (BHD 10.000/month).',
  },
  {
    code: 'EOSB',
    title: 'EOSB — End-of-Service Benefit (Indemnity)',
    text: 'Statutory expatriate gratuity accrual: Bahrain Art. 116 (15 days/yr first 3 yrs, 30 days/yr after) & Kuwait Art. 51 (15 days/yr first 5 yrs, 30 days/yr after).',
  },
  {
    code: 'WPS / IBAN',
    title: 'WPS — Wage Protection System & IBAN',
    text: 'Mandatory Central Bank / LMRA electronic salary transfer format requiring a verified employee IBAN.',
  },
  {
    code: 'Avl',
    title: 'Avl — Document Available on File',
    text: 'Indicates whether a verified copy of the statutory or custom "Other" document is available and attached in HR records.',
  },
  {
    code: 'ESS / RBAC',
    title: 'ESS (Self-Service) & RBAC (Role-Based Access)',
    text: 'ESS queues employee personal data changes for HR approval; RBAC masks confidential salary & contract data from unauthorized roles.',
  },
];

const ShortCodeGlossaryStrip: React.FC = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      padding: '8px 12px',
      borderRadius: 8,
      background: 'var(--ug-surface-alt)',
      border: '1px solid var(--ug-border)',
      marginBottom: 14,
      fontSize: '0.78rem',
    }}
  >
    <strong style={{ color: 'var(--ug-text-secondary)', marginInlineEnd: 4 }}>
      Short Codes Reference (hover/click ?):
    </strong>
    {SHORT_CODE_GLOSSARY.map((item) => (
      <span
        key={item.code}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '2px 8px',
          borderRadius: 999,
          background: 'var(--ug-surface)',
          border: '1px solid var(--ug-border)',
          fontWeight: 600,
        }}
      >
        {item.code}
        <HelpTag title={item.title} text={item.text} />
      </span>
    ))}
  </div>
);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function triggerDataUrlDownload(dataUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName || 'Document_Attachment';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const STANDARD_INLINE_DOC_TYPES: { type: string; label: string }[] = [
  { type: 'CPR_CivilID', label: 'CPR / Civil ID' },
  { type: 'Passport', label: 'Passport' },
  { type: 'Visa_Residence', label: 'Visa / Residence Permit' },
  { type: 'LMRA_WorkPermit', label: 'LMRA Work Permit' },
  { type: 'GOSI_SIO', label: 'GOSI / SIO Certificate' },
  { type: 'EmploymentContract', label: 'Employment Contract' },
];

// ============================================================================
// 1. EMPLOYEE MASTER & DIRECTORY (SLA D-HRMS-M1 + REQ 3.1.01–3.1.13, 3.8.01)
// ============================================================================

export const EmployeeMasterDirectoryPage: React.FC<M1SharedProps> = ({ staffId, rawRole }) => {
  const { formatDate } = useTheme();
  const toast = useToast();

  const [roleViewOverride, setRoleViewOverride] = useState<string>(rawRole);
  const [employees, setEmployees] = useState<EmployeeMasterItem[]>([]);
  const [companies, setCompanies] = useState<CompanyOptionItem[]>([]);
  const [branches, setBranches] = useState<BranchOverviewItem[]>([]);
  const [bus, setBus] = useState<BusinessUnitItem[]>([]);
  const [depts, setDepts] = useState<DepartmentItem[]>([]);
  const [funcClasses, setFuncClasses] = useState<FunctionClassItem[]>([]);
  const [filterBu, setFilterBu] = useState<string>('');
  const [filterDept, setFilterDept] = useState<string>('');
  const [filterBranch, setFilterBranch] = useState<string>('');
  const [filterFunc, setFilterFunc] = useState<string>('');

  // Add / Edit Employee Master Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [inlineDocs, setInlineDocs] = useState<EmployeeInlineDocumentInput[]>([]);

  // Timeline Modal (Req 3.1.11)
  const [timelineEmp, setTimelineEmp] = useState<EmployeeMasterItem | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<EmployeeTimelineEvent[]>([]);

  const loadAll = async (r = roleViewOverride) => {
    const [eRes, cRes, brRes, buRes, dpRes, fcRes] = await Promise.allSettled([
      fetchEmployeesMasterApi(r),
      fetchCompaniesList(),
      fetchBranchesOverview(),
      fetchBusinessUnitsApi(),
      fetchDepartmentsApi(),
      fetchFunctionClassesApi(),
    ]);
    if (eRes.status === 'fulfilled') setEmployees(eRes.value);
    if (cRes.status === 'fulfilled') setCompanies(cRes.value);
    if (brRes.status === 'fulfilled') setBranches(brRes.value);
    if (buRes.status === 'fulfilled') setBus(buRes.value);
    if (dpRes.status === 'fulfilled') setDepts(dpRes.value);
    if (fcRes.status === 'fulfilled') setFuncClasses(fcRes.value);
  };

  useEffect(() => {
    loadAll(roleViewOverride);
  }, [roleViewOverride]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeBus = useMemo(() => bus.filter((b) => b.isActive !== false), [bus]);
  const activeDepts = useMemo(
    () =>
      depts.filter(
        (d) => d.isActive !== false && (!filterBu || String(d.businessUnitId) === filterBu)
      ),
    [depts, filterBu]
  );
  const activeFuncClasses = useMemo(
    () => funcClasses.filter((fc) => fc.isActive !== false),
    [funcClasses]
  );

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (filterBu && String(e.businessUnitId) !== filterBu) return false;
      if (filterDept && String(e.departmentId) !== filterDept) return false;
      if (filterBranch && String(e.branchId) !== filterBranch) return false;
      if (filterFunc && e.functionClass !== filterFunc) return false;
      return true;
    });
  }, [employees, filterBu, filterDept, filterBranch, filterFunc]);

  const buildDefaultInlineDocs = (existing: EmployeeDocumentItem[] = [], cpr = '', passport = '', lmra = ''): EmployeeInlineDocumentInput[] => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultExpIso = new Date(Date.now() + 365 * 2 * 86400000).toISOString().slice(0, 10);

    const standardRows: EmployeeInlineDocumentInput[] = STANDARD_INLINE_DOC_TYPES.map((std) => {
      const found = existing.find(
        (d) => d.isCurrentVersion && d.holderType === 'Employee' && d.documentType === std.type
      );
      const fallbackNum =
        std.type === 'CPR_CivilID'
          ? cpr
          : std.type === 'Passport'
          ? passport
          : std.type === 'LMRA_WorkPermit'
          ? lmra
          : '';
      return {
        id: found?.id ?? null,
        documentType: std.type,
        customDocumentTitle: null,
        isAvailable: found ? found.isAvailable : Boolean(fallbackNum),
        documentNumber: found?.documentNumber ?? fallbackNum,
        issueDate: found?.issueDate ?? todayIso,
        expiryDate: found?.expiryDate ?? defaultExpIso,
        fileName: found?.fileName ?? '',
        fileContentType: found?.fileContentType ?? null,
        fileSizeBytes: found?.fileSizeBytes ?? 0,
        fileDataBase64: null,
      };
    });

    const otherRows: EmployeeInlineDocumentInput[] = existing
      .filter((d) => d.isCurrentVersion && d.holderType === 'Employee' && d.documentType === 'Other')
      .map((d) => ({
        id: d.id,
        documentType: 'Other',
        customDocumentTitle: d.customDocumentTitle || 'Other Document',
        isAvailable: d.isAvailable,
        documentNumber: d.documentNumber,
        issueDate: d.issueDate,
        expiryDate: d.expiryDate,
        fileName: d.fileName,
        fileContentType: d.fileContentType ?? null,
        fileSizeBytes: d.fileSizeBytes ?? 0,
        fileDataBase64: null,
      }));

    if (otherRows.length === 0) {
      otherRows.push({
        id: null,
        documentType: 'Other',
        customDocumentTitle: '',
        isAvailable: false,
        documentNumber: '',
        issueDate: todayIso,
        expiryDate: defaultExpIso,
        fileName: '',
        fileContentType: null,
        fileSizeBytes: 0,
        fileDataBase64: null,
      });
    }

    return [...standardRows, ...otherRows];
  };

  const openCreateModal = () => {
    setForm({
      id: null,
      employeeCode: `EMP-10${employees.length + 30}`,
      firstName: '',
      lastName: '',
      fullNameAr: '',
      gender: 'Male',
      dateOfBirth: '1993-05-15',
      nationality: 'Bahraini',
      isGccNational: true,
      jurisdiction: 'Bahrain',
      cprOrCivilId: '',
      passportNumber: '',
      email: '',
      mobileNumber: '+973 ',
      address: 'Manama, Kingdom of Bahrain',
      companyId: companies[0]?.companyId ?? 1,
      branchId: branches[0]?.branchId ?? 1,
      businessUnitId: activeBus[0]?.id ?? bus[0]?.id ?? 1,
      departmentId: activeDepts[0]?.id ?? depts[0]?.id ?? 1,
      functionClass: activeFuncClasses[0]?.classCode ?? 'FrontLine',
      jobTitle: 'Consultant',
      jobTitleAr: 'مستشار',
      grade: 'G4',
      promptCostCentreCode: 'CC-HQ-101',
      employmentType: 'Permanent',
      joiningDate: new Date().toISOString().slice(0, 10),
      contractStartDate: new Date().toISOString().slice(0, 10),
      contractEndDate: '',
      probationEndDate: '',
      employmentStatus: 'Active',
      emergencyContactName: '',
      emergencyContactRelation: 'Spouse',
      emergencyContactPhone: '',
      highestQualification: 'Bachelor Degree',
      previousExperienceSummary: '',
      previousExperienceYears: 3,
      medicalInsuranceProvider: 'GIG Gulf Takaful',
      medicalPolicyNumber: '',
      medicalCoverCategory: 'VIP Family',
      medicalExpiryDate: '',
      bankName: 'National Bank of Bahrain (NBB)',
      bankSwiftOrBic: 'NBOBBHBM',
      ibanNumber: '',
      basicSalaryBhd: 850,
      housingAllowanceBhd: 200,
      transportAllowanceBhd: 80,
      otherAllowanceBhd: 0,
      annualLeaveEntitlementDays: 30,
      annualAirTicketAllowanceBhd: 0,
      ticketFrequencyYears: 1,
      ticketClass: 'Economy',
      ticketDestinationSector: 'BAH-DXB',
      gosiSioNumber: '',
      gosiSioApplicable: true,
      lmraPermitNumber: '',
      lmraPermitExpiryDate: '',
      lmraMonthlyFeeBhd: 0,
      standardMonthlyHours: 192,
      policyAcknowledged: false,
    });
    setInlineDocs(buildDefaultInlineDocs());
    setModalOpen(true);
  };

  const openEditModal = async (e: EmployeeMasterItem) => {
    setForm({
      ...e,
      basicSalaryBhd: e.basicSalaryBhd ?? 0,
      housingAllowanceBhd: e.housingAllowanceBhd ?? 0,
      transportAllowanceBhd: e.transportAllowanceBhd ?? 0,
      otherAllowanceBhd: e.otherAllowanceBhd ?? 0,
      annualAirTicketAllowanceBhd: e.annualAirTicketAllowanceBhd ?? 0,
      ticketFrequencyYears: e.ticketFrequencyYears ?? 1,
      ticketClass: e.ticketClass ?? 'Economy',
      ticketDestinationSector: e.ticketDestinationSector ?? '',
      gosiSioNumber: e.gosiSioNumber ?? '',
      gosiSioApplicable: e.gosiSioApplicable ?? true,
      lmraPermitNumber: e.lmraPermitNumber ?? '',
      lmraPermitExpiryDate: e.lmraPermitExpiryDate ?? '',
      lmraMonthlyFeeBhd: e.lmraMonthlyFeeBhd ?? 0,
    });
    setModalOpen(true);
    try {
      const empDocs = await fetchEmployeeDocumentsApi(e.id, roleViewOverride, false);
      setInlineDocs(buildDefaultInlineDocs(empDocs, e.cprOrCivilId, e.passportNumber, e.lmraPermitNumber));
    } catch {
      setInlineDocs(buildDefaultInlineDocs([], e.cprOrCivilId, e.passportNumber, e.lmraPermitNumber));
    }
  };

  const handleSaveEmployee = async () => {
    setSaving(true);
    try {
      const filteredInline = inlineDocs.filter(
        (d) =>
          d.documentType !== 'Other' ||
          Boolean(d.customDocumentTitle?.trim()) ||
          Boolean(d.documentNumber?.trim()) ||
          Boolean(d.fileDataBase64) ||
          d.isAvailable
      );
      await saveEmployeeMasterApi({ ...form, inlineDocuments: filteredInline }, staffId, roleViewOverride);
      setModalOpen(false);
      await loadAll(roleViewOverride);
      toast.success(
        'Employee Master & Documents Saved',
        `Saved ${String(form.employeeCode)} (GOSI/SIO, LMRA, Ticket Policy & Document Attachments) to SQL Server.`
      );
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : '');
    } finally {
      setSaving(false);
    }
  };

  const handleViewInlineAttachment = async (docRow: EmployeeInlineDocumentInput) => {
    if (docRow.fileDataBase64) {
      triggerDataUrlDownload(docRow.fileDataBase64, docRow.fileName || `${docRow.documentType}.pdf`);
      return;
    }
    if (docRow.id) {
      try {
        const full = await fetchDocumentAttachmentApi(docRow.id, roleViewOverride);
        if (full.fileDataBase64) {
          triggerDataUrlDownload(full.fileDataBase64, full.fileName || `${full.documentType}.pdf`);
        } else {
          toast.info('Metadata Only on Seed Record', 'Attach a PDF or Image file using "Attach File" to store and download the binary copy.');
        }
      } catch (err) {
        toast.danger('Attachment Restricted', err instanceof Error ? err.message : '');
      }
    }
  };

  const handleOpenTimeline = async (emp: EmployeeMasterItem) => {
    setTimelineEmp(emp);
    const ev = await fetchEmployeeTimelineApi(emp.id);
    setTimelineEvents(ev);
  };

  const handleAcknowledgePolicy = async (emp: EmployeeMasterItem) => {
    await acknowledgeEmployeePolicyApi(emp.id, staffId);
    await loadAll(roleViewOverride);
    toast.success('Policy Acknowledged', `${emp.fullName} policy acknowledgement recorded.`);
  };

  const handleDeleteEmp = async (emp: EmployeeMasterItem) => {
    await deleteEmployeeMasterApi(emp.id, staffId, rawRole);
    await loadAll(roleViewOverride);
    toast.info('Employee Removed', `${emp.employeeCode} deleted.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title="Milestone 1 — Employee Master & Multi-Entity Directory"
        subtitle="Unified Employee Master across Legal Entities (CRs), Business Units (Profit Centres), Departments, Active Branches & Function Classes"
        extra={
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 350 }}>
              <SelectControl
                searchable={false}
                clearable={false}
                options={[
                  { value: 'SuperAdmin', label: 'RBAC View: SuperAdmin (Full)' },
                  { value: 'HRManager', label: 'RBAC View: HR Manager (Full)' },
                  { value: 'LineManager', label: 'RBAC View: Line Manager (Salary Masked)' },
                  { value: 'Employee', label: 'RBAC View: Employee (Salary Masked)' },
                ]}
                value={roleViewOverride}
                onChange={(v) => setRoleViewOverride(String(v))}
              />
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<UserPlus size={14} />}
              onClick={openCreateModal}
            >
              Add Employee Record
            </Button>
          </div>
        }
      >
        <Tabs
          items={[
            {
              id: 'emp-master-list-tab',
              label: `1. Employee Master Directory (${employees.length})`,
              content: (
                <div>
                  <ShortCodeGlossaryStrip />

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 12,
                      marginBottom: 14,
                    }}
                  >
                    <SelectControl
                      label="Filter by Business Unit (Profit Centres)"
                      helpText="BU = Business Unit (Independent Profit Centre under a Legal Entity)."
                      searchable={false}
                      clearable
                      placeholder="All Profit Centres"
                      options={activeBus.map((b) => ({
                        value: String(b.id),
                        label: `${b.unitCode} — ${b.unitName}`,
                      }))}
                      value={filterBu}
                      onChange={(v) => {
                        setFilterBu(String(v || ''));
                        setFilterDept('');
                      }}
                    />
                    <SelectControl
                      label="Filter by Department"
                      helpText="Functional department belonging to the selected Business Unit."
                      searchable={false}
                      clearable
                      placeholder="All Departments"
                      options={activeDepts.map((d) => ({
                        value: String(d.id),
                        label: `${d.departmentName} (${d.departmentCode})`,
                      }))}
                      value={filterDept}
                      onChange={(v) => setFilterDept(String(v || ''))}
                    />
                    <SelectControl
                      label="Filter by Active Branch"
                      helpText="Physical office or operational branch allocated to the employee."
                      searchable={false}
                      clearable
                      placeholder="All Active Branches"
                      options={branches
                        .filter((br) => br.isActive !== false)
                        .map((br) => ({
                          value: String(br.branchId),
                          label: `${br.branchName} (${br.branchCode})`,
                        }))}
                      value={filterBranch}
                      onChange={(v) => setFilterBranch(String(v || ''))}
                    />
                    <SelectControl
                      label="Filter by Function Class (Req 3.6.01)"
                      helpText="Workforce cost classification (Front Line, Shared Back Office, Operations) managed dynamically in Tab 2."
                      searchable={false}
                      clearable
                      placeholder="All Function Classes"
                      options={activeFuncClasses.map((fc) => ({
                        value: fc.classCode,
                        label: fc.className,
                      }))}
                      value={filterFunc}
                      onChange={(v) => setFilterFunc(String(v || ''))}
                    />
                  </div>

                  <DataTable
                    title={`Active Employee Master Records (${filteredEmployees.length})`}
                    exportFileName="UniGlobal_Employee_Master"
                    columns={[
                      {
                        key: 'employeeCode',
                        header: 'Emp Code',
                        helpTitle: 'Employee Master Code',
                        helpText: 'Unique employee ID linked across Attendance, WPS Payroll, and PROMPT CRM.',
                        sortable: true,
                      },
                      {
                        key: 'fullName',
                        header: 'Employee & CPR',
                        helpTitle: 'CPR / Civil ID & Jurisdiction',
                        helpText: 'Employee English/Arabic name, Nationality, Statutory Jurisdiction (Bahrain/Kuwait), and CPR/Civil ID.',
                        sortable: true,
                        render: (r) => (
                          <div>
                            <div style={{ fontWeight: 700 }}>{r.fullName}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--ug-muted)' }}>
                              {r.fullNameAr} • {r.nationality} ({r.jurisdiction}) • CPR: {r.cprOrCivilId || '—'}
                            </div>
                          </div>
                        ),
                      },
                      {
                        key: 'businessUnitCode',
                        header: 'BU, Dept & Branch',
                        helpTitle: 'BU, CR & Branch Allocation',
                        helpText: 'BU = Business Unit (Profit Centre), CR = Commercial Registration legal entity, plus Department & Active Branch.',
                        sortable: true,
                        render: (r) => (
                          <div>
                            <Badge variant="primary">{r.businessUnitCode}</Badge>{' '}
                            <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                              {r.branchName || 'HQ'}
                            </span>
                            <div style={{ fontSize: '0.73rem', color: 'var(--ug-muted)' }}>
                              {r.crNumber} • {r.departmentName} ({r.functionClass})
                            </div>
                          </div>
                        ),
                      },
                      {
                        key: 'gosiSioNumber',
                        header: 'GOSI/SIO, LMRA & Ticket',
                        helpTitle: 'GOSI/SIO, LMRA & Air Ticket Entitlement',
                        helpText: 'Displays GOSI/SIO/PIFSS registration, LMRA work permit & monthly fee, and Air Ticket cycle (Every X Years + Ticket Class).',
                        render: (r) => (
                          <div style={{ fontSize: '0.75rem', lineHeight: 1.45 }}>
                            <div>
                              <strong>GOSI/SIO:</strong> {r.gosiSioApplicable ? r.gosiSioNumber || 'Active' : 'Exempt'}
                            </div>
                            <div style={{ color: 'var(--ug-muted)' }}>
                              <strong>LMRA:</strong> {r.lmraPermitNumber || 'N/A'}
                              {r.lmraMonthlyFeeBhd > 0 ? ` (${r.lmraMonthlyFeeBhd.toFixed(0)} BHD/m)` : ''}
                            </div>
                            <div style={{ color: 'var(--ug-primary)', fontWeight: 600 }}>
                              <Plane size={11} style={{ marginInlineEnd: 4, verticalAlign: 'middle' }} />
                              {r.ticketFrequencyYears > 0
                                ? `Every ${r.ticketFrequencyYears} Yr${r.ticketFrequencyYears > 1 ? 's' : ''} • ${r.ticketClass}`
                                : 'No Air Ticket'}
                            </div>
                          </div>
                        ),
                      },
                      {
                        key: 'joiningDate',
                        header: 'Joined / Status',
                        sortable: true,
                        render: (r) => (
                          <div>
                            <div>{formatDate(r.joiningDate)}</div>
                            <Badge variant={r.employmentStatus === 'Active' ? 'success' : 'warning'}>
                              {r.employmentStatus}
                            </Badge>
                          </div>
                        ),
                      },
                      {
                        key: 'grossMonthlySalaryBhd',
                        header: 'Gross Salary',
                        helpTitle: 'RBAC Confidential Salary',
                        helpText: 'Monthly Gross Cash (Basic + Allowances). Automatically masked for Line Manager & Employee roles per Req 3.8.01.',
                        align: 'end',
                        render: (r) =>
                          r.salaryConfidentialMasked ? (
                            <Badge variant="warning">
                              <EyeOff size={11} style={{ marginInlineEnd: 4 }} /> Confidential (RBAC)
                            </Badge>
                          ) : (
                            <CurrencyAmount amount={r.grossMonthlySalaryBhd ?? 0} bold />
                          ),
                      },
                      {
                        key: 'missingRequiredDocuments',
                        header: 'Docs (Avl) & Policy',
                        helpTitle: 'Avl — Document Availability & Policy',
                        helpText: 'Checks required CPR, Passport, Visa, LMRA & Contract availability (Avl) and employee policy sign-off.',
                        render: (r) => (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {r.missingRequiredDocuments.length === 0 ? (
                              <Badge variant="success">All Docs Avl ✓</Badge>
                            ) : (
                              <Badge variant="danger">
                                Missing {r.missingRequiredDocuments.length} Doc(s)
                              </Badge>
                            )}
                            {r.policyAcknowledged ? (
                              <span style={{ fontSize: '0.72rem', color: 'var(--ug-success)' }}>
                                Policy Signed ✓
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAcknowledgePolicy(r)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: 'var(--ug-primary)',
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  textAlign: 'start',
                                  padding: 0,
                                }}
                              >
                                Acknowledge Policy →
                              </button>
                            )}
                          </div>
                        ),
                      },
                    ] as DataColumn<EmployeeMasterItem>[]}
                    data={filteredEmployees}
                    pageSize={8}
                    actions={(row) => (
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          icon={<History size={13} />}
                          onClick={() => handleOpenTimeline(row)}
                        >
                          Timeline
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          icon={<Pencil size={13} />}
                          onClick={() => openEditModal(row)}
                        >
                          Edit
                        </Button>
                        {rawRole === 'SuperAdmin' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="danger-ghost"
                            icon={<Trash2 size={13} />}
                            onClick={() => handleDeleteEmp(row)}
                          />
                        )}
                      </div>
                    )}
                  />
                </div>
              ),
            },
            {
              id: 'emp-master-org-classes-tab',
              label: `2. Business Units (${bus.length}), Function Classes (${funcClasses.length}) & Departments (${depts.length})`,
              content: (
                <OrgUnitsAndClassesManager
                  staffId={staffId}
                  bus={bus}
                  companies={companies}
                  depts={depts}
                  funcClasses={funcClasses}
                  onChanged={() => loadAll(roleViewOverride)}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* ADD / EDIT EMPLOYEE MASTER MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Employee Master — ${String(form.employeeCode)}` : 'New Employee Master Record'}
        size="xl"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={saving}
              icon={<Save size={14} />}
              onClick={handleSaveEmployee}
            >
              {saving ? 'Saving...' : 'Save Employee Master'}
            </Button>
          </>
        }
      >
        <Tabs
          items={[
            {
              id: 'tab-personal',
              label: '1. Identity & Jurisdiction',
              content: (
                <div className="ug-grid-2">
                  <TextInput
                    label="Employee Code"
                    required
                    value={String(form.employeeCode ?? '')}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value.toUpperCase() })}
                  />
                  <TextInput
                    label="CPR / Civil ID"
                    helpText="CPR = Bahrain 9-digit Central Population Registry ID (or 12-digit Kuwait Civil ID)."
                    required
                    value={String(form.cprOrCivilId ?? '')}
                    onChange={(e) => setForm({ ...form, cprOrCivilId: e.target.value })}
                  />
                  <TextInput
                    label="First Name"
                    required
                    value={String(form.firstName ?? '')}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  />
                  <TextInput
                    label="Last Name"
                    value={String(form.lastName ?? '')}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  />
                  <TextInput
                    label="Full Name (Arabic)"
                    value={String(form.fullNameAr ?? '')}
                    onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })}
                  />
                  <TextInput
                    label="Nationality"
                    value={String(form.nationality ?? '')}
                    onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                  />
                  <SelectControl
                    label="Statutory Jurisdiction (GOSI/SIO vs PIFSS)"
                    helpText="Determines statutory social insurance (Bahrain GOSI/SIO + LMRA + Art. 116 vs Kuwait PIFSS + Art. 51)."
                    searchable={false}
                    clearable={false}
                    options={[
                      { value: 'Bahrain', label: 'Kingdom of Bahrain (GOSI/SIO + LMRA + Art. 116)' },
                      { value: 'Kuwait', label: 'State of Kuwait (PIFSS + Art. 51)' },
                    ]}
                    value={String(form.jurisdiction ?? 'Bahrain')}
                    onChange={(v) => setForm({ ...form, jurisdiction: String(v) })}
                  />
                  <div style={{ paddingTop: 22 }}>
                    <SwitchToggle
                      label="GCC National (Bahraini / Kuwaiti Citizen)"
                      checked={Boolean(form.isGccNational)}
                      onChange={(chk) => setForm({ ...form, isGccNational: chk })}
                    />
                  </div>
                  <TextInput
                    label="Corporate Email"
                    value={String(form.email ?? '')}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                  <TextInput
                    label="Mobile Number"
                    value={String(form.mobileNumber ?? '')}
                    onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  />
                  <TextInput
                    label="Passport Number"
                    value={String(form.passportNumber ?? '')}
                    onChange={(e) => setForm({ ...form, passportNumber: e.target.value })}
                  />
                  <TextInput
                    label="Residential Address"
                    value={String(form.address ?? '')}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
              ),
            },
            {
              id: 'tab-org',
              label: '2. CR, Profit Centres & Branches',
              content: (
                <div className="ug-grid-2">
                  <SelectControl
                    label="Legal Entity / CR (Req 3.6.05)"
                    searchable={false}
                    clearable={false}
                    options={companies.map((c) => ({
                      value: String(c.companyId),
                      label: `${c.companyName} (${c.crNumber})`,
                    }))}
                    value={String(form.companyId ?? 1)}
                    onChange={(v) => setForm({ ...form, companyId: Number(v) })}
                  />
                  <SelectControl
                    label="Active Branch"
                    searchable={false}
                    clearable={false}
                    options={branches.map((b) => ({
                      value: String(b.branchId),
                      label: `${b.branchName} (${b.branchCode})`,
                    }))}
                    value={String(form.branchId ?? 1)}
                    onChange={(v) => setForm({ ...form, branchId: Number(v) })}
                  />
                  <SelectControl
                    label="Business Unit (Profit Centres)"
                    searchable={false}
                    clearable={false}
                    options={activeBus.map((b) => ({
                      value: String(b.id),
                      label: `${b.unitCode} — ${b.unitName}`,
                    }))}
                    value={String(form.businessUnitId ?? 1)}
                    onChange={(v) => setForm({ ...form, businessUnitId: Number(v) })}
                  />
                  <SelectControl
                    label="Department"
                    searchable={false}
                    clearable={false}
                    options={depts
                      .filter((d) => d.isActive !== false)
                      .map((d) => ({
                        value: String(d.id),
                        label: `${d.departmentName} (${d.functionClass})`,
                      }))}
                    value={String(form.departmentId ?? 1)}
                    onChange={(v) => setForm({ ...form, departmentId: Number(v) })}
                  />
                  <SelectControl
                    label="Function Class (Req 3.6.01)"
                    searchable={false}
                    clearable={false}
                    options={activeFuncClasses.map((fc) => ({
                      value: fc.classCode,
                      label: fc.className,
                    }))}
                    value={String(form.functionClass ?? 'FrontLine')}
                    onChange={(v) => setForm({ ...form, functionClass: String(v) })}
                  />
                  <TextInput
                    label="Job Title"
                    value={String(form.jobTitle ?? '')}
                    onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                  />
                  <TextInput
                    label="Joining Date (YYYY-MM-DD)"
                    value={String(form.joiningDate ?? '')}
                    onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  />
                  <SelectControl
                    label="Employment Status"
                    searchable={false}
                    clearable={false}
                    options={[
                      { value: 'Active', label: 'Active' },
                      { value: 'Probation', label: 'On Probation' },
                      { value: 'OnLeave', label: 'On Leave' },
                      { value: 'NoticePeriod', label: 'Notice Period' },
                    ]}
                    value={String(form.employmentStatus ?? 'Active')}
                    onChange={(v) => setForm({ ...form, employmentStatus: String(v) })}
                  />
                  <TextInput
                    label="PROMPT ERP Cost Centre (Master Locked Req 3.7.14)"
                    disabled
                    value={String(form.promptCostCentreCode ?? 'CC-HQ-101')}
                  />
                  <TextInput
                    label="Grade"
                    value={String(form.grade ?? 'G4')}
                    onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  />
                </div>
              ),
            },
            {
              id: 'tab-gosi-lmra-ticket',
              label: '3. GOSI/SIO, LMRA & Air Ticket',
              content: (
                <div className="ug-grid-2">
                  <TextInput
                    label="GOSI / SIO / PIFSS Registration No."
                    helpText="Bahrain GOSI/SIO Social Insurance number or Kuwait PIFSS registration number."
                    placeholder="e.g. SIO-BH-880514"
                    value={String(form.gosiSioNumber ?? '')}
                    onChange={(e) => setForm({ ...form, gosiSioNumber: e.target.value })}
                  />
                  <div style={{ paddingTop: 22 }}>
                    <SwitchToggle
                      label="GOSI / SIO / PIFSS Contribution Applicable"
                      checked={Boolean(form.gosiSioApplicable ?? true)}
                      onChange={(chk) => setForm({ ...form, gosiSioApplicable: chk })}
                    />
                  </div>
                  <TextInput
                    label="LMRA Work Permit Number"
                    helpText="LMRA = Labour Market Regulatory Authority expatriate work permit number (or N/A for GCC Nationals)."
                    placeholder="e.g. LMRA-992014"
                    value={String(form.lmraPermitNumber ?? '')}
                    onChange={(e) => setForm({ ...form, lmraPermitNumber: e.target.value })}
                  />
                  <TextInput
                    label="LMRA Permit Expiry Date (YYYY-MM-DD)"
                    placeholder="2028-06-30"
                    value={String(form.lmraPermitExpiryDate ?? '')}
                    onChange={(e) => setForm({ ...form, lmraPermitExpiryDate: e.target.value })}
                  />
                  <NumberInput
                    label="LMRA Monthly Expat Fee (BHD)"
                    helpText="Statutory monthly LMRA fee in Bahrain (typically BHD 10.000/month per expatriate employee)."
                    useGlobalCurrency
                    value={String(form.lmraMonthlyFeeBhd ?? 0)}
                    onChange={(e) => setForm({ ...form, lmraMonthlyFeeBhd: Number(e.target.value) || 0 })}
                  />
                  <SelectControl
                    label="Ticket Provided After How Many Years"
                    helpText="Defines the contractual air ticket cycle (e.g., Every 1 Year = Annual ÷12m; Every 2 Years = Biennial ÷24m)."
                    searchable={false}
                    clearable={false}
                    options={[
                      { value: '0', label: '0 — Not Provided / N/A' },
                      { value: '1', label: '1 Year — Annual Ticket (Every 1 Year)' },
                      { value: '2', label: '2 Years — Biennial Ticket (Every 2 Years)' },
                      { value: '3', label: '3 Years — Triennial Ticket (Every 3 Years)' },
                    ]}
                    value={String(form.ticketFrequencyYears ?? 1)}
                    onChange={(v) => setForm({ ...form, ticketFrequencyYears: Number(v) })}
                  />
                  <SelectControl
                    label="Ticket Class"
                    helpText="Contractual cabin class entitlement for employee/family air passage."
                    searchable={false}
                    clearable={false}
                    options={[
                      { value: 'Economy', label: 'Economy Class' },
                      { value: 'Premium Economy', label: 'Premium Economy' },
                      { value: 'Business', label: 'Business Class' },
                      { value: 'First Class', label: 'First Class' },
                      { value: 'Not Applicable', label: 'Not Applicable' },
                    ]}
                    value={String(form.ticketClass ?? 'Economy')}
                    onChange={(v) => setForm({ ...form, ticketClass: String(v) })}
                  />
                  <TextInput
                    label="Home Airport / Sector"
                    helpText="IATA home destination sector for ticket accrual pricing (e.g., BAH-COK, BAH-LHR, BAH-MNL, KWI-AMM)."
                    placeholder="e.g. BAH-COK"
                    value={String(form.ticketDestinationSector ?? '')}
                    onChange={(e) => setForm({ ...form, ticketDestinationSector: e.target.value.toUpperCase() })}
                  />
                  <NumberInput
                    label="Ticket Fare / Allowance per Cycle (BHD)"
                    helpText="Total ticket allowance for the selected cycle. Automatically accrued monthly over (12 × Ticket Years)."
                    useGlobalCurrency
                    value={String(form.annualAirTicketAllowanceBhd ?? 0)}
                    onChange={(e) =>
                      setForm({ ...form, annualAirTicketAllowanceBhd: Number(e.target.value) || 0 })
                    }
                  />
                </div>
              ),
            },
            {
              id: 'tab-comp',
              label: '4. Salary, IBAN & Medical',
              content: (
                <div className="ug-grid-2">
                  <TextInput
                    label="Bank Name"
                    value={String(form.bankName ?? '')}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  />
                  <TextInput
                    label="IBAN (WPS Verified)"
                    helpText="IBAN = International Bank Account Number required for Central Bank / LMRA Wage Protection System (WPS) salary files."
                    value={String(form.ibanNumber ?? '')}
                    onChange={(e) => setForm({ ...form, ibanNumber: e.target.value })}
                  />
                  <NumberInput
                    label="Basic Monthly Salary (BHD)"
                    useGlobalCurrency
                    value={String(form.basicSalaryBhd ?? 0)}
                    onChange={(e) => setForm({ ...form, basicSalaryBhd: Number(e.target.value) || 0 })}
                  />
                  <NumberInput
                    label="Housing Allowance (BHD)"
                    useGlobalCurrency
                    value={String(form.housingAllowanceBhd ?? 0)}
                    onChange={(e) => setForm({ ...form, housingAllowanceBhd: Number(e.target.value) || 0 })}
                  />
                  <NumberInput
                    label="Transport Allowance (BHD)"
                    useGlobalCurrency
                    value={String(form.transportAllowanceBhd ?? 0)}
                    onChange={(e) => setForm({ ...form, transportAllowanceBhd: Number(e.target.value) || 0 })}
                  />
                  <NumberInput
                    label="Other Fixed Allowance (BHD)"
                    useGlobalCurrency
                    value={String(form.otherAllowanceBhd ?? 0)}
                    onChange={(e) => setForm({ ...form, otherAllowanceBhd: Number(e.target.value) || 0 })}
                  />
                  <NumberInput
                    label="Standard Monthly Hours"
                    helpText="Contractual monthly divisor (e.g., 192 hrs or 208 hrs) used to calculate Loaded Hourly Labour Rate."
                    step={1}
                    value={String(form.standardMonthlyHours ?? 192)}
                    onChange={(e) =>
                      setForm({ ...form, standardMonthlyHours: Number(e.target.value) || 192 })
                    }
                  />
                  <TextInput
                    label="Medical Insurance Provider (Req 3.1.12)"
                    value={String(form.medicalInsuranceProvider ?? '')}
                    onChange={(e) => setForm({ ...form, medicalInsuranceProvider: e.target.value })}
                  />
                  <TextInput
                    label="Emergency Contact Name (Req 3.1.08)"
                    value={String(form.emergencyContactName ?? '')}
                    onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                  />
                  <TextInput
                    label="Emergency Phone"
                    value={String(form.emergencyContactPhone ?? '')}
                    onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                  />
                </div>
              ),
            },
            {
              id: 'tab-inline-docs',
              label: '5. Visa, Passport, CPR & Other Docs (Avl & Attach)',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ug-text-secondary)' }}>
                      Mark <strong>Avl</strong> <HelpTag title="Avl — Available on File" text="Check Avl when the employee's verified document copy is available, and attach PDF/Image copies directly." />, enter document numbers & expiry dates, attach files, and specify custom titles for <strong>Other</strong> documents.
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<Plus size={13} />}
                      onClick={() =>
                        setInlineDocs((prev) => [
                          ...prev,
                          {
                            id: null,
                            documentType: 'Other',
                            customDocumentTitle: '',
                            isAvailable: true,
                            documentNumber: '',
                            issueDate: new Date().toISOString().slice(0, 10),
                            expiryDate: new Date(Date.now() + 365 * 2 * 86400000).toISOString().slice(0, 10),
                            fileName: '',
                            fileContentType: null,
                            fileSizeBytes: 0,
                            fileDataBase64: null,
                          },
                        ])
                      }
                    >
                      Add Other Document
                    </Button>
                  </div>

                  <div className="ug-table-wrap">
                    <table className="ug-table">
                      <thead>
                        <tr>
                          <th>Document Type / Custom Other Title</th>
                          <th>
                            Avl <HelpTag title="Avl (Available)" text="Confirm document availability on HR file." />
                          </th>
                          <th>Document No.</th>
                          <th>Expiry Date</th>
                          <th>Attach / View File</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inlineDocs.map((docRow, idx) => {
                          const isOther = docRow.documentType === 'Other';
                          const stdLabel =
                            STANDARD_INLINE_DOC_TYPES.find((s) => s.type === docRow.documentType)?.label ??
                            docRow.documentType;
                          const updateRow = (patch: Partial<EmployeeInlineDocumentInput>) =>
                            setInlineDocs((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                            );

                          return (
                            <tr key={`${docRow.documentType}-${idx}`}>
                              <td style={{ minWidth: 210 }}>
                                {isOther ? (
                                  <input
                                    className="ug-input"
                                    placeholder="Enter Title of Other Document (e.g. Driving Licence)"
                                    value={docRow.customDocumentTitle ?? ''}
                                    onChange={(e) => updateRow({ customDocumentTitle: e.target.value })}
                                    style={{ padding: '6px 9px', fontSize: '0.84rem' }}
                                  />
                                ) : (
                                  <strong>{stdLabel}</strong>
                                )}
                              </td>
                              <td>
                                <Checkbox
                                  label={docRow.isAvailable ? 'Avl ✓' : 'No'}
                                  checked={docRow.isAvailable}
                                  onChange={(chk) => updateRow({ isAvailable: chk })}
                                />
                              </td>
                              <td style={{ minWidth: 145 }}>
                                <input
                                  className="ug-input"
                                  placeholder="Doc Number"
                                  value={docRow.documentNumber}
                                  onChange={(e) =>
                                    updateRow({
                                      documentNumber: e.target.value,
                                      isAvailable: Boolean(e.target.value.trim()) || docRow.isAvailable,
                                    })
                                  }
                                  style={{ padding: '6px 9px', fontSize: '0.84rem' }}
                                />
                              </td>
                              <td style={{ minWidth: 135 }}>
                                <input
                                  type="date"
                                  className="ug-input"
                                  value={docRow.expiryDate ?? ''}
                                  onChange={(e) => updateRow({ expiryDate: e.target.value })}
                                  style={{ padding: '6px 9px', fontSize: '0.84rem' }}
                                />
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <label
                                    className="ug-btn ug-btn-secondary ug-btn-sm"
                                    style={{ cursor: 'pointer', margin: 0 }}
                                  >
                                    <Paperclip size={12} /> {docRow.fileName ? 'Replace' : 'Attach'}
                                    <input
                                      type="file"
                                      accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.doc,.docx"
                                      style={{ display: 'none' }}
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        const dataUrl = await readFileAsDataUrl(f);
                                        updateRow({
                                          isAvailable: true,
                                          fileName: f.name,
                                          fileContentType: f.type || 'application/octet-stream',
                                          fileSizeBytes: f.size,
                                          fileDataBase64: dataUrl,
                                        });
                                      }}
                                    />
                                  </label>
                                  {(docRow.fileDataBase64 || docRow.id) && docRow.fileName && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      icon={<Download size={12} />}
                                      onClick={() => handleViewInlineAttachment(docRow)}
                                    >
                                      {docRow.fileName.length > 16
                                        ? `${docRow.fileName.slice(0, 14)}…`
                                        : docRow.fileName}
                                    </Button>
                                  )}
                                  {isOther && inlineDocs.filter((x) => x.documentType === 'Other').length > 1 && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="danger-ghost"
                                      icon={<Trash2 size={12} />}
                                      onClick={() =>
                                        setInlineDocs((prev) => prev.filter((_, i) => i !== idx))
                                      }
                                    />
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ),
            },
          ]}
        />
      </Modal>

      {/* EMPLOYEE HISTORY TIMELINE MODAL (REQ 3.1.11) */}
      <Modal
        open={Boolean(timelineEmp)}
        onClose={() => setTimelineEmp(null)}
        title={timelineEmp ? `Employee History Timeline — ${timelineEmp.fullName} (${timelineEmp.employeeCode})` : 'Timeline'}
        size="md"
      >
        {timelineEvents.length === 0 ? (
          <div style={{ color: 'var(--ug-muted)' }}>No timeline events recorded yet.</div>
        ) : (
          <Timeline
            events={timelineEvents.map((ev) => ({
              id: String(ev.id),
              date: formatDate(ev.eventDate),
              title: ev.eventTitle,
              category: ev.eventType,
              description: ev.eventDescription,
              actor: ev.recordedBy,
              tone: 'primary',
            }))}
          />
        )}
      </Modal>
    </div>
  );
};

// ============================================================================
// 2. LOADED HOURLY LABOUR RATES ENGINE & API (SLA MILESTONE 1 D-HRMS-M1)
// ============================================================================

export const LoadedHourlyRatesPage: React.FC = () => {
  const toast = useToast();
  const [rates, setRates] = useState<LoadedLabourRateItem[]>([]);
  const [bus, setBus] = useState<BusinessUnitItem[]>([]);
  const [selectedBu, setSelectedBu] = useState<string>('');
  const [selectedJur, setSelectedJur] = useState<string>('');

  const loadRates = async () => {
    const [rList, bList] = await Promise.all([
      fetchLoadedLabourRatesApi(selectedBu ? Number(selectedBu) : undefined, selectedJur || undefined),
      fetchBusinessUnitsApi(),
    ]);
    setRates(rList);
    setBus(bList);
  };

  useEffect(() => {
    loadRates();
  }, [selectedBu, selectedJur]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalGross = rates.reduce((s, r) => s + r.monthlyGrossCashBhd, 0);
  const totalLoaded = rates.reduce((s, r) => s + r.totalMonthlyLoadedCostBhd, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title="Milestone 1 — Loaded Hourly Labour Rate Engine & CRM REST API"
        subtitle="Statutory Loaded Labour Cost = Gross Cash + EOSB Provision (Bahrain Art. 116 / Kuwait Art. 51) + Leave Accrual + Air Ticket + Employer SIO (12%/3%) / Kuwait PIFSS (11.5%)"
        extra={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<ExternalLink size={14} />}
            onClick={() => {
              navigator.clipboard?.writeText(`${window.location.origin}/api/v1/milestone1/loaded-rates`);
              toast.info(
                'API Endpoint Copied',
                'Copied GET /api/v1/milestone1/loaded-rates for PROMPT CRM & Project Tracker.'
              );
            }}
          >
            Copy CRM Loaded-Rate API URL
          </Button>
        }
      >
        <ShortCodeGlossaryStrip />

        <div className="ug-grid-2" style={{ marginBottom: 14 }}>
          <SelectControl
            label="Filter by Business Unit (Profit Centres)"
            helpText="BU = Business Unit (Independent Profit Centre)."
            searchable={false}
            clearable
            placeholder="All Profit Centres"
            options={bus
              .filter((b) => b.isActive !== false)
              .map((b) => ({ value: String(b.id), label: `${b.unitCode} — ${b.unitName}` }))}
            value={selectedBu}
            onChange={(v) => setSelectedBu(String(v || ''))}
          />
          <SelectControl
            label="Filter by Statutory Jurisdiction"
            helpText="Compare Bahrain (GOSI/SIO + LMRA + Art. 116 EOSB) vs Kuwait (PIFSS + Art. 51 EOSB)."
            searchable={false}
            clearable
            placeholder="Bahrain & Kuwait"
            options={[
              { value: 'Bahrain', label: 'Bahrain (GOSI/SIO 12% National / 3% Expat + LMRA + Art. 116 EOSB)' },
              { value: 'Kuwait', label: 'Kuwait (PIFSS 11.5% National + Art. 51 EOSB)' },
            ]}
            value={selectedJur}
            onChange={(v) => setSelectedJur(String(v || ''))}
          />
        </div>

        <DataTable
          title="Published Loaded Hourly Labour Rates (BHD — 3 Decimals)"
          exportFileName="UniGlobal_Loaded_Hourly_Rates"
          columns={[
            {
              key: 'employeeCode',
              header: 'Code',
              helpTitle: 'Employee Code',
              helpText: 'Unique employee code published to PROMPT CRM & Project Tracker.',
              sortable: true,
            },
            {
              key: 'employeeName',
              header: 'Employee & BU',
              helpTitle: 'BU — Business Unit & Statutory Scheme',
              helpText: 'Employee name, assigned Business Unit (Profit Centre), and statutory GOSI/SIO/PIFSS scheme.',
              sortable: true,
              render: (r) => (
                <div>
                  <div style={{ fontWeight: 700 }}>{r.employeeName}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ug-muted)' }}>
                    {r.businessUnitCode} • {r.statutorySchemeLabel}
                  </div>
                </div>
              ),
            },
            {
              key: 'monthlyGrossCashBhd',
              header: 'Gross Cash',
              helpTitle: 'Monthly Gross Cash Salary',
              helpText: 'Basic Salary + Housing + Transport + Other fixed monthly allowances (before statutory accruals).',
              align: 'end',
              render: (r) => <CurrencyAmount amount={r.monthlyGrossCashBhd} />,
            },
            {
              key: 'monthlyEosbIndemnityBhd',
              header: 'EOSB Prov.',
              helpTitle: 'EOSB — End-of-Service Benefit Provision',
              helpText: 'Monthly statutory indemnity accrual for expatriates: Bahrain Art. 116 (15d/yr first 3 yrs, 30d/yr thereafter) or Kuwait Art. 51 (15d/yr first 5 yrs, 30d/yr thereafter).',
              align: 'end',
              render: (r) => <CurrencyAmount amount={r.monthlyEosbIndemnityBhd} />,
            },
            {
              key: 'monthlyLeaveAccrualBhd',
              header: 'Leave + Ticket',
              helpTitle: 'Leave Salary + Air Ticket Accrual',
              helpText: 'Monthly statutory paid leave accrual + Air Ticket monthly accrual (Ticket Fare ÷ [12 × Ticket Frequency Years]).',
              align: 'end',
              render: (r) => (
                <div>
                  <CurrencyAmount amount={r.monthlyLeaveAccrualBhd + r.monthlyAirTicketAccrualBhd} />
                  {r.ticketFrequencyYears > 0 && r.monthlyAirTicketAccrualBhd > 0 && (
                    <div style={{ fontSize: '0.69rem', color: 'var(--ug-muted)' }}>
                      {r.ticketFrequencyYears}Yr • {r.ticketClass}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'monthlyEmployerSioPifssBhd',
              header: 'GOSI/SIO/PIFSS + LMRA',
              helpTitle: 'Employer GOSI/SIO/PIFSS + LMRA Monthly Fee',
              helpText: 'Employer social insurance (Bahrain GOSI/SIO 12% National / 3% Expat, or Kuwait PIFSS 11.5% National) plus Bahrain LMRA monthly expat fee.',
              align: 'end',
              render: (r) => (
                <CurrencyAmount amount={r.monthlyEmployerSioPifssBhd + (r.monthlyLmraFeeBhd ?? 0)} />
              ),
            },
            {
              key: 'totalMonthlyLoadedCostBhd',
              header: 'Total Monthly Loaded',
              helpTitle: 'Total Monthly Loaded Employer Cost',
              helpText: 'Complete monthly employer cost = Gross Cash + EOSB Provision + Leave + Air Ticket + Employer GOSI/SIO/PIFSS + LMRA Fee.',
              align: 'end',
              render: (r) => <CurrencyAmount amount={r.totalMonthlyLoadedCostBhd} bold />,
            },
            {
              key: 'loadedHourlyRateBhd',
              header: 'Loaded Rate / Hr',
              helpTitle: 'Loaded Hourly Labour Rate (BHD/hr)',
              helpText: 'Total Monthly Loaded Cost ÷ Standard Monthly Hours (192h/208h), consumed via REST API by PROMPT CRM & Project Tracker.',
              align: 'end',
              sortable: true,
              render: (r) => (
                <Badge variant="primary">{r.loadedHourlyRateBhd.toFixed(3)} BHD/hr</Badge>
              ),
            },
          ] as DataColumn<LoadedLabourRateItem & { id: number }>[]}
          data={rates.map((r) => ({ ...r, id: r.employeeId }))}
          pageSize={10}
          summaryRows={[
            {
              id: 'sum-loaded',
              highlight: true,
              cells: {
                employeeName: 'Total Monthly Direct + Statutory Loaded Labour Cost',
                monthlyGrossCashBhd: <CurrencyAmount amount={totalGross} isTotal bold />,
                totalMonthlyLoadedCostBhd: <CurrencyAmount amount={totalLoaded} isTotal bold />,
              },
            },
          ]}
        />
      </Card>
    </div>
  );
};

// ============================================================================
// 3. BULK EMPLOYEE SPREADSHEET VALIDATOR & IMPORTER (SLA D-HRMS-M1 + REQ 3.1.10)
// ============================================================================

const SAMPLE_UAT_CSV = `EmployeeCode,FirstName,LastName,FullNameAr,Email,MobileNumber,Nationality,Jurisdiction,CprOrCivilId,PassportNumber,CompanyCode,BranchCode,BusinessUnitCode,DepartmentCode,FunctionClass,JobTitle,JoiningDate,BasicSalaryBhd,HousingAllowanceBhd,TransportAllowanceBhd,IbanNumber
EMP-1031,Noora,Al-Zayani,نورة الزياني,noora.zayani@uniglobal.bh,+973 39110022,Bahraini,Bahrain,950312441,BH7712901,UG-HQ,BR-MANAMA-HQ,BU-01,DEPT-CONS,FrontLine,Advisory Analyst,2026-01-15,920.000,220.000,80.000,BH67NBOB00001299887766
EMP-1032,Sanjay,Menon,سانجاي مينون,sanjay.menon@uniglobal.bh,+973 36448811,Indian,Bahrain,910824552,Z8841209,UG-TRN,BR-SEEF,BU-05,DEPT-ERP,FrontLine,Senior .NET Engineer,2025-11-01,1250.000,300.000,90.000,BH11AUBB00018877112233
HR-102,Duplicate,CodeTest,اختبار مكرر,invalid-email,3900,Bahraini,Bahrain,123,P1,INVALID-CR,BR-SEEF,BU-99,DEPT-NONE,FrontLine,Tester,not-a-date,0,0,0,SHORT`;

export const BulkEmployeeImportValidatorPage: React.FC<M1SharedProps> = ({ staffId }) => {
  const toast = useToast();
  const [csvText, setCsvText] = useState<string>(SAMPLE_UAT_CSV);
  const [result, setResult] = useState<BulkEmployeeImportResult | null>(null);
  const [running, setRunning] = useState<boolean>(false);

  const parseCsvRows = (raw: string): BulkEmployeeImportRow[] => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) return [];
    return lines.slice(1).map((line, i) => {
      const cols = line.split(',').map((c) => c.trim());
      return {
        rowNumber: i + 2,
        employeeCode: cols[0] ?? '',
        firstName: cols[1] ?? '',
        lastName: cols[2] ?? '',
        fullNameAr: cols[3] ?? '',
        email: cols[4] ?? '',
        mobileNumber: cols[5] ?? '',
        nationality: cols[6] ?? 'Bahraini',
        jurisdiction: cols[7] ?? 'Bahrain',
        cprOrCivilId: cols[8] ?? '',
        passportNumber: cols[9] ?? '',
        companyCode: cols[10] ?? '',
        branchCode: cols[11] ?? '',
        businessUnitCode: cols[12] ?? '',
        departmentCode: cols[13] ?? '',
        functionClass: cols[14] ?? 'FrontLine',
        jobTitle: cols[15] ?? '',
        joiningDate: cols[16] ?? '',
        basicSalaryBhd: Number(cols[17]) || 0,
        housingAllowanceBhd: Number(cols[18]) || 0,
        transportAllowanceBhd: Number(cols[19]) || 0,
        ibanNumber: cols[20] ?? '',
      };
    });
  };

  const runValidationOrCommit = async (commit: boolean) => {
    const parsed = parseCsvRows(csvText);
    if (parsed.length === 0) {
      toast.warning('Empty Spreadsheet', 'Paste or upload at least 1 employee data row.');
      return;
    }
    setRunning(true);
    try {
      const res = await validateOrImportSpreadsheetApi(parsed, commit, staffId);
      setResult(res);
      if (commit && res.importedRowsCount > 0) {
        toast.success('Employees Imported', res.statusMessage);
      } else {
        toast.info('Spreadsheet Validation Complete', res.statusMessage);
      }
    } catch (err) {
      toast.danger('Import Error', err instanceof Error ? err.message : '');
    } finally {
      setRunning(false);
    }
  };

  const downloadErrorReportCsv = () => {
    if (!result || result.errors.length === 0) return;
    const header = 'RowNumber,EmployeeCode,EmployeeName,FieldName,ErrorMessage\n';
    const body = result.errors
      .map(
        (e) =>
          `${e.rowNumber},"${e.employeeCode}","${e.employeeName}","${e.fieldName}","${e.errorMessage.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'UniGlobal_Bulk_Import_Error_Report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title="Milestone 1 — Bulk Employee Spreadsheet Validator & Importer (Req 3.1.10)"
        subtitle="Validates employee spreadsheets row-by-row (CRs, Profit Centres & Branches, Departments, CPR/Civil ID, Salary, IBAN) and generates a downloadable CSV error report before committing valid records."
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label className="ug-btn ug-btn-secondary ug-btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Upload CSV File
              <input
                type="file"
                accept=".csv,.txt"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then((t) => setCsvText(t));
                }}
              />
            </label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={running}
              icon={<FileSpreadsheet size={14} />}
              onClick={() => runValidationOrCommit(false)}
            >
              1. Validate Spreadsheet
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={running}
              icon={<CheckCircle2 size={14} />}
              onClick={() => runValidationOrCommit(true)}
            >
              2. Import Valid Rows to DB
            </Button>
          </div>
        }
      >
        <TextArea
          label="CSV Spreadsheet Content (Pre-loaded with 2 Valid Rows + 1 Intentional Multi-Error Row for UAT Verification)"
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
        />

        {result && (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Alert
              variant={result.invalidRowsCount > 0 ? 'warning' : 'success'}
              title={result.statusMessage}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span>
                  Total Rows: <strong>{result.totalRows}</strong> • Valid:{' '}
                  <strong>{result.validRowsCount}</strong> • Rejected:{' '}
                  <strong>{result.invalidRowsCount}</strong> • Imported:{' '}
                  <strong>{result.importedRowsCount}</strong>
                </span>
                {result.errors.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={<Download size={13} />}
                    onClick={downloadErrorReportCsv}
                  >
                    Download Error List (.CSV)
                  </Button>
                )}
              </div>
            </Alert>

            {result.errors.length > 0 && (
              <DataTable
                title={`Row-by-Row Validation Error Report (${result.errors.length} Field Issues)`}
                columns={[
                  { key: 'rowNumber', header: 'Spreadsheet Row', sortable: true },
                  { key: 'employeeCode', header: 'Employee Code', sortable: true },
                  { key: 'fieldName', header: 'Failed Column', sortable: true },
                  { key: 'errorMessage', header: 'Validation Reason' },
                ] as DataColumn<BulkEmployeeImportResult['errors'][number] & { id: number }>[]}
                data={result.errors.map((e, idx) => ({ ...e, id: idx + 1 }))}
                pageSize={10}
              />
            )}
          </div>
        )}
      </Card>
    </div>
  );
};

// ============================================================================
// 4. DOCUMENT EXPIRY / VERSIONING & SELF-SERVICE CHANGE REQUESTS (REQ 3.1.01–07)
// ============================================================================

export const DocumentsAndSelfServicePage: React.FC<M1SharedProps> = ({ staffId, rawRole }) => {
  const { formatDate } = useTheme();
  const toast = useToast();
  const canApprove = rawRole === 'SuperAdmin' || rawRole === 'HRManager';

  const [docs, setDocs] = useState<EmployeeDocumentItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeMasterItem[]>([]);
  const [requests, setRequests] = useState<ProfileChangeRequestItem[]>([]);

  // Upload / Renew Document Modal
  const [docModalOpen, setDocModalOpen] = useState<boolean>(false);
  const [docEmpId, setDocEmpId] = useState<string>('');
  const [docType, setDocType] = useState<string>('CPR_CivilID');
  const [docCustomTitle, setDocCustomTitle] = useState<string>('');
  const [docAvl, setDocAvl] = useState<boolean>(true);
  const [docNum, setDocNum] = useState<string>('');
  const [docExpiry, setDocExpiry] = useState<string>('2028-12-31');
  const [docLeadDays, setDocLeadDays] = useState<string>('60');
  const [docConf, setDocConf] = useState<boolean>(false);
  const [docFiles, setDocFiles] = useState<File[]>([]);

  // Submit ESS Change Request Modal
  const [reqModalOpen, setReqModalOpen] = useState<boolean>(false);
  const [reqEmpId, setReqEmpId] = useState<string>('');
  const [reqField, setReqField] = useState<string>('Address');
  const [reqNewVal, setReqNewVal] = useState<string>('');

  const loadAll = async () => {
    const [dList, eList, rList] = await Promise.all([
      fetchEmployeeDocumentsApi(undefined, rawRole),
      fetchEmployeesMasterApi(rawRole),
      fetchProfileChangeRequestsApi(),
    ]);
    setDocs(dList);
    setEmployees(eList);
    setRequests(rList);
  };

  useEffect(() => {
    loadAll();
  }, [rawRole]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUploadDocVersion = async () => {
    if (!docEmpId) return;
    if (docType === 'Other' && !docCustomTitle.trim()) {
      toast.warning('Title Required', 'Please enter a custom title for the "Other" document.');
      return;
    }
    let fileBase64: string | null = null;
    let fileName = `${docType === 'Other' ? docCustomTitle.trim() : docType}_${docNum.trim() || 'Copy'}.pdf`;
    let fileContentType: string | null = null;
    let fileSize = 0;

    if (docFiles.length > 0) {
      const f = docFiles[0];
      fileBase64 = await readFileAsDataUrl(f);
      fileName = f.name;
      fileContentType = f.type || 'application/octet-stream';
      fileSize = f.size;
    }

    await saveEmployeeDocumentApi(
      {
        employeeId: Number(docEmpId),
        documentType: docType,
        customDocumentTitle: docType === 'Other' ? docCustomTitle.trim() : null,
        isAvailable: docAvl,
        documentNumber: docNum.trim(),
        holderType: 'Employee',
        issueDate: new Date().toISOString().slice(0, 10),
        expiryDate: docExpiry,
        alertLeadDays: Number(docLeadDays) || 60,
        renewalStatus: docAvl ? 'Completed' : 'PendingCopy',
        isConfidential: docConf,
        fileName,
        fileContentType,
        fileSizeBytes: fileSize,
        fileDataBase64: fileBase64,
      },
      staffId,
      rawRole
    );
    setDocModalOpen(false);
    setDocFiles([]);
    await loadAll();
    toast.success(
      'Document Saved & Versioned',
      'Stored in SQL Server with availability status, custom title, and attachment (Req 3.1.06).'
    );
  };

  const handleDownloadDocRegistryAttachment = async (d: EmployeeDocumentItem) => {
    try {
      const att = await fetchDocumentAttachmentApi(d.id, rawRole);
      if (att.fileDataBase64) {
        triggerDataUrlDownload(att.fileDataBase64, att.fileName || `${d.documentType}.pdf`);
      } else {
        toast.info('No Binary File Attached', 'Upload a renewal/copy using "Upload / Attach Document" to attach a downloadable file.');
      }
    } catch (err) {
      toast.danger('Download Restricted', err instanceof Error ? err.message : '');
    }
  };

  const handleDeleteDocRecord = async (d: EmployeeDocumentItem) => {
    try {
      await deleteEmployeeDocumentApi(d.id, staffId, rawRole);
      await loadAll();
      toast.info('Document Removed', 'Document entry deleted from registry.');
    } catch (err) {
      toast.danger('Delete Failed', err instanceof Error ? err.message : '');
    }
  };

  const handleCreateEssRequest = async () => {
    if (!reqEmpId || !reqNewVal.trim()) return;
    await createProfileChangeRequestApi(Number(reqEmpId), reqField, reqNewVal.trim(), staffId);
    setReqModalOpen(false);
    await loadAll();
    toast.success('Change Request Submitted', 'Marked Pending for HR review before taking effect (Req 3.1.01).');
  };

  const handleReviewRequest = async (id: number, approve: boolean) => {
    await reviewProfileChangeRequestApi(
      id,
      approve,
      approve ? 'Verified & approved by HR' : 'Rejected',
      staffId
    );
    await loadAll();
    toast.info(approve ? 'Request Approved & Applied' : 'Request Rejected', 'Employee Master & Audit Log updated.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title="Documents, Expiry Lead-Time Alerts & Self-Service Approvals"
        subtitle="Tracks CPR, Passport, Visa, LMRA Work Permit & Medical expiries with version preservation (Req 3.1.03–3.1.06) and ESS Personal Data Change Approvals (Req 3.1.01)."
      >
        <Tabs
          items={[
            {
              id: 'docs-tab',
              label: `1. Document Expiry & Versioning (${docs.length})`,
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={<Plus size={14} />}
                      onClick={() => {
                        setDocEmpId(String(employees[0]?.id ?? 1));
                        setDocType('CPR_CivilID');
                        setDocCustomTitle('');
                        setDocAvl(true);
                        setDocNum('');
                        setDocFiles([]);
                        setDocModalOpen(true);
                      }}
                    >
                      Upload / Attach Document (CPR, Passport, Visa, LMRA, Other)
                    </Button>
                  </div>

                  <DataTable
                    title="Employee & Dependant Document Registry"
                    columns={[
                      { key: 'employeeName', header: 'Employee', sortable: true },
                      {
                        key: 'documentType',
                        header: 'Document & Custom Title',
                        helpTitle: 'Statutory & Custom Other Documents',
                        helpText: 'Supports CPR, Passport, Visa, LMRA, GOSI/SIO, Contract, Medical, and Custom-Titled "Other" documents with version preservation.',
                        render: (d) => (
                          <div>
                            <strong>
                              {d.documentType === 'Other'
                                ? `Other: ${d.customDocumentTitle || 'Custom Document'}`
                                : d.documentType}
                            </strong>{' '}
                            <Badge variant="info">v{d.versionNumber}</Badge>
                            {!d.isCurrentVersion && <Badge variant="warning">Archived Copy</Badge>}
                            {d.dependantName && (
                              <div style={{ fontSize: '0.74rem', color: 'var(--ug-muted)' }}>
                                Dependant: {d.dependantName}
                              </div>
                            )}
                          </div>
                        ),
                      },
                      {
                        key: 'isAvailable',
                        header: 'Avl & File',
                        helpTitle: 'Avl — Available on File & Attachment',
                        helpText: 'Indicates if the document is available (Avl) and provides 1-click download when a PDF/Image copy is attached.',
                        render: (d) => (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Badge variant={d.isAvailable ? 'success' : 'danger'}>
                              {d.isAvailable ? 'Avl ✓' : 'Not Avl'}
                            </Badge>
                            {d.hasAttachment && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={<Eye size={12} />}
                                onClick={() => handleDownloadDocRegistryAttachment(d)}
                              >
                                View / Download
                              </Button>
                            )}
                          </div>
                        ),
                      },
                      { key: 'documentNumber', header: 'Doc Number' },
                      {
                        key: 'expiryDate',
                        header: 'Expiry Date',
                        sortable: true,
                        render: (d) => <span>{formatDate(d.expiryDate)}</span>,
                      },
                      {
                        key: 'daysRemaining',
                        header: 'Alert Status',
                        helpTitle: 'Expiry Lead-Time Alert',
                        helpText: 'Triggers automatic alerts within configurable lead days (e.g., 60/90 days) prior to expiry.',
                        sortable: true,
                        render: (d) =>
                          d.expirySeverity === 'Expired' ? (
                            <Badge variant="danger">Expired ({Math.abs(d.daysRemaining)}d ago)</Badge>
                          ) : d.expirySeverity === 'Critical' ? (
                            <Badge variant="warning">{d.daysRemaining} days left</Badge>
                          ) : d.expirySeverity === 'ExpiringSoon' ? (
                            <Badge variant="info">{d.daysRemaining} days (Alert)</Badge>
                          ) : (
                            <Badge variant="success">Valid ({d.daysRemaining}d)</Badge>
                          ),
                      },
                      { key: 'renewalStatus', header: 'Renewal Workflow' },
                    ] as DataColumn<EmployeeDocumentItem>[]}
                    data={docs}
                    pageSize={8}
                    actions={
                      canApprove
                        ? (d) => (
                            <Button
                              type="button"
                              size="sm"
                              variant="danger-ghost"
                              icon={<Trash2 size={13} />}
                              onClick={() => handleDeleteDocRecord(d)}
                            />
                          )
                        : undefined
                    }
                  />
                </div>
              ),
            },
            {
              id: 'ess-tab',
              label: `2. Self-Service Change Requests (${requests.filter((r) => r.status === 'Pending').length} Pending)`,
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={<Plus size={14} />}
                      onClick={() => {
                        setReqEmpId(String(employees[0]?.id ?? 1));
                        setReqNewVal('');
                        setReqModalOpen(true);
                      }}
                    >
                      New Self-Service Change Request
                    </Button>
                  </div>

                  <DataTable
                    title="Personal Data Change Approval Queue (Req 3.1.01)"
                    columns={[
                      { key: 'employeeName', header: 'Employee', sortable: true },
                      { key: 'fieldName', header: 'Field', sortable: true },
                      { key: 'oldValue', header: 'Current Value' },
                      { key: 'requestedNewValue', header: 'Requested Value' },
                      {
                        key: 'status',
                        header: 'Status',
                        render: (r) => (
                          <Badge
                            variant={
                              r.status === 'Approved'
                                ? 'success'
                                : r.status === 'Rejected'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {r.status}
                          </Badge>
                        ),
                      },
                    ] as DataColumn<ProfileChangeRequestItem>[]}
                    data={requests}
                    pageSize={8}
                    actions={
                      canApprove
                        ? (r) =>
                            r.status === 'Pending' ? (
                              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  icon={<CheckCircle2 size={13} />}
                                  onClick={() => handleReviewRequest(r.id, true)}
                                >
                                  Approve
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="danger-ghost"
                                  icon={<XCircle size={13} />}
                                  onClick={() => handleReviewRequest(r.id, false)}
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : null
                        : undefined
                    }
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* UPLOAD / RENEW DOCUMENT MODAL */}
      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Upload / Renew Employee Document (Auto-Preserves Prior Version)"
        size="md"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDocModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" icon={<Save size={14} />} onClick={handleUploadDocVersion}>
              Save Document Version
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl
            label="Employee"
            searchable
            clearable={false}
            options={employees.map((e) => ({
              value: String(e.id),
              label: `${e.fullName} (${e.employeeCode})`,
            }))}
            value={docEmpId}
            onChange={(v) => setDocEmpId(String(v))}
          />
          <SelectControl
            label="Document Type"
            helpText="Choose a standard statutory document (CPR, Passport, Visa, LMRA, GOSI/SIO) or select 'Other' to enter any custom document title."
            searchable={false}
            clearable={false}
            options={[
              { value: 'CPR_CivilID', label: 'CPR / Civil ID' },
              { value: 'Passport', label: 'Passport' },
              { value: 'Visa_Residence', label: 'Visa / Residence Permit' },
              { value: 'LMRA_WorkPermit', label: 'LMRA Work Permit' },
              { value: 'GOSI_SIO', label: 'GOSI / SIO Certificate' },
              { value: 'EmploymentContract', label: 'Employment Contract' },
              { value: 'MedicalCertificate', label: 'Medical Certificate' },
              { value: 'Other', label: 'Other Document (Specify Custom Title)' },
            ]}
            value={docType}
            onChange={(v) => setDocType(String(v))}
          />
          {docType === 'Other' && (
            <TextInput
              label="Title of Other Document"
              required
              placeholder="e.g. Driving Licence, University Degree Attestation, NOC Letter"
              value={docCustomTitle}
              onChange={(e) => setDocCustomTitle(e.target.value)}
            />
          )}
          <SwitchToggle
            label="Document Available on File (Avl)"
            checked={docAvl}
            onChange={setDocAvl}
          />
          <TextInput
            label="Document Number"
            value={docNum}
            onChange={(e) => setDocNum(e.target.value)}
          />
          <div className="ug-grid-2">
            <TextInput
              label="New Expiry Date (YYYY-MM-DD)"
              value={docExpiry}
              onChange={(e) => setDocExpiry(e.target.value)}
            />
            <NumberInput
              label="Alert Lead Time (Days)"
              step={5}
              value={docLeadDays}
              onChange={(e) => setDocLeadDays(e.target.value)}
            />
          </div>
          <FileUpload
            label="Attach Document Copy (PDF / Image / Word)"
            helpText="Attach the scanned PDF, image, or document file to store in SQL Server for instant viewing/downloading."
            multiple={false}
            files={docFiles}
            onChange={setDocFiles}
          />
          <SwitchToggle
            label="Mark Document Confidential (Restricted to HR/SuperAdmin per Req 3.8.07)"
            checked={docConf}
            onChange={setDocConf}
          />
        </div>
      </Modal>

      {/* ESS CHANGE REQUEST MODAL */}
      <Modal
        open={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        title="Submit Self-Service Personal Data Change Request"
        size="md"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setReqModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" onClick={handleCreateEssRequest}>
              Submit for HR Approval
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl
            label="Employee"
            searchable
            clearable={false}
            options={employees.map((e) => ({
              value: String(e.id),
              label: `${e.fullName} (${e.employeeCode})`,
            }))}
            value={reqEmpId}
            onChange={(v) => setReqEmpId(String(v))}
          />
          <SelectControl
            label="Field to Update"
            searchable={false}
            clearable={false}
            options={[
              { value: 'Address', label: 'Residential Address' },
              { value: 'MobileNumber', label: 'Mobile Phone Number' },
              { value: 'EmergencyContactPhone', label: 'Emergency Contact Phone' },
              { value: 'IbanNumber', label: 'Bank IBAN Number' },
            ]}
            value={reqField}
            onChange={(v) => setReqField(String(v))}
          />
          <TextInput
            label="Requested New Value"
            required
            value={reqNewVal}
            onChange={(e) => setReqNewVal(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};

// ============================================================================
// REUSABLE CRUD MANAGER FOR BUSINESS UNITS (PROFIT CENTRES), FUNCTION CLASSES & DEPARTMENTS
// ============================================================================

interface OrgUnitsAndClassesManagerProps {
  staffId: string;
  bus: BusinessUnitItem[];
  companies: CompanyOptionItem[];
  depts: DepartmentItem[];
  funcClasses: FunctionClassItem[];
  onChanged: () => Promise<void> | void;
}

const OrgUnitsAndClassesManager: React.FC<OrgUnitsAndClassesManagerProps> = ({
  staffId,
  bus,
  companies,
  depts,
  funcClasses,
  onChanged,
}) => {
  const toast = useToast();

  // Business Unit Add / Edit Modal
  const [buModalOpen, setBuModalOpen] = useState<boolean>(false);
  const [buEditId, setBuEditId] = useState<number | null>(null);
  const [buCompId, setBuCompId] = useState<string>('1');
  const [buCode, setBuCode] = useState<string>('');
  const [buName, setBuName] = useState<string>('');
  const [buNameAr, setBuNameAr] = useState<string>('');
  const [buActive, setBuActive] = useState<boolean>(true);

  // Function Class Add / Edit Modal
  const [fcModalOpen, setFcModalOpen] = useState<boolean>(false);
  const [fcEditId, setFcEditId] = useState<number | null>(null);
  const [fcCode, setFcCode] = useState<string>('');
  const [fcName, setFcName] = useState<string>('');
  const [fcNameAr, setFcNameAr] = useState<string>('');
  const [fcDesc, setFcDesc] = useState<string>('');
  const [fcSort, setFcSort] = useState<string>('10');
  const [fcActive, setFcActive] = useState<boolean>(true);

  // Department Add / Edit Modal
  const [deptModalOpen, setDeptModalOpen] = useState<boolean>(false);
  const [deptEditId, setDeptEditId] = useState<number | null>(null);
  const [deptCode, setDeptCode] = useState<string>('');
  const [deptName, setDeptName] = useState<string>('');
  const [deptNameAr, setDeptNameAr] = useState<string>('');
  const [deptBuId, setDeptBuId] = useState<string>('1');
  const [deptFunc, setDeptFunc] = useState<string>('FrontLine');
  const [deptActive, setDeptActive] = useState<boolean>(true);

  // Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'bu' | 'fc' | 'dept';
    id: number;
    label: string;
  } | null>(null);

  // ---- Business Unit Handlers ----
  const openAddBu = () => {
    setBuEditId(null);
    setBuCompId(String(companies[0]?.companyId ?? 1));
    setBuCode(`BU-0${bus.length + 1}`);
    setBuName('');
    setBuNameAr('');
    setBuActive(true);
    setBuModalOpen(true);
  };

  const openEditBu = (b: BusinessUnitItem) => {
    setBuEditId(b.id);
    setBuCompId(String(b.companyId));
    setBuCode(b.unitCode);
    setBuName(b.unitName);
    setBuNameAr(b.unitNameAr || b.unitName);
    setBuActive(b.isActive);
    setBuModalOpen(true);
  };

  const handleSaveBu = async () => {
    if (!buCode.trim() || !buName.trim()) {
      toast.warning('Missing Fields', 'Business Unit Code and Name are required.');
      return;
    }
    try {
      await saveBusinessUnitApi(
        {
          id: buEditId,
          companyId: Number(buCompId) || 1,
          unitCode: buCode.trim(),
          unitName: buName.trim(),
          unitNameAr: buNameAr.trim() || buName.trim(),
          isActive: buActive,
        },
        staffId
      );
      setBuModalOpen(false);
      await onChanged();
      toast.success(
        buEditId ? 'Business Unit Updated' : 'Business Unit Created',
        `${buCode.trim()} — ${buName.trim()} saved in SQL Server.`
      );
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : '');
    }
  };

  const handleToggleBuActive = async (b: BusinessUnitItem) => {
    try {
      await saveBusinessUnitApi(
        {
          id: b.id,
          companyId: b.companyId,
          unitCode: b.unitCode,
          unitName: b.unitName,
          unitNameAr: b.unitNameAr || b.unitName,
          isActive: !b.isActive,
        },
        staffId
      );
      await onChanged();
      toast.info(
        b.isActive ? 'Business Unit Deactivated' : 'Business Unit Activated',
        `${b.unitCode} is now ${b.isActive ? 'Inactive' : 'Active'}.`
      );
    } catch (err) {
      toast.danger('Action Failed', err instanceof Error ? err.message : '');
    }
  };

  // ---- Function Class Handlers ----
  const openAddFc = () => {
    setFcEditId(null);
    setFcCode('');
    setFcName('');
    setFcNameAr('');
    setFcDesc('');
    setFcSort(String((funcClasses.length + 1) * 10));
    setFcActive(true);
    setFcModalOpen(true);
  };

  const openEditFc = (fc: FunctionClassItem) => {
    setFcEditId(fc.id);
    setFcCode(fc.classCode);
    setFcName(fc.className);
    setFcNameAr(fc.classNameAr || fc.className);
    setFcDesc(fc.description || '');
    setFcSort(String(fc.sortOrder || 10));
    setFcActive(fc.isActive);
    setFcModalOpen(true);
  };

  const handleSaveFc = async () => {
    if (!fcCode.trim() || !fcName.trim()) {
      toast.warning('Missing Fields', 'Class Code and Class Name are required.');
      return;
    }
    try {
      await saveFunctionClassApi(
        {
          id: fcEditId,
          classCode: fcCode.trim(),
          className: fcName.trim(),
          classNameAr: fcNameAr.trim() || fcName.trim(),
          description: fcDesc.trim(),
          sortOrder: Number(fcSort) || 10,
          isActive: fcActive,
        },
        staffId
      );
      setFcModalOpen(false);
      await onChanged();
      toast.success(
        fcEditId ? 'Function Class Updated' : 'Function Class Created',
        `${fcCode.trim()} — ${fcName.trim()} saved in SQL Server.`
      );
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : '');
    }
  };

  const handleToggleFcActive = async (fc: FunctionClassItem) => {
    try {
      await saveFunctionClassApi(
        {
          id: fc.id,
          classCode: fc.classCode,
          className: fc.className,
          classNameAr: fc.classNameAr || fc.className,
          description: fc.description || '',
          sortOrder: fc.sortOrder || 10,
          isActive: !fc.isActive,
        },
        staffId
      );
      await onChanged();
      toast.info(
        fc.isActive ? 'Function Class Deactivated' : 'Function Class Activated',
        `${fc.classCode} is now ${fc.isActive ? 'Inactive' : 'Active'}.`
      );
    } catch (err) {
      toast.danger('Action Failed', err instanceof Error ? err.message : '');
    }
  };

  // ---- Department Handlers ----
  const openAddDept = () => {
    setDeptEditId(null);
    setDeptBuId(String(bus[0]?.id ?? 1));
    setDeptCode('');
    setDeptName('');
    setDeptNameAr('');
    setDeptFunc(funcClasses[0]?.classCode ?? 'FrontLine');
    setDeptActive(true);
    setDeptModalOpen(true);
  };

  const openEditDept = (d: DepartmentItem) => {
    setDeptEditId(d.id);
    setDeptBuId(String(d.businessUnitId));
    setDeptCode(d.departmentCode);
    setDeptName(d.departmentName);
    setDeptNameAr(d.departmentNameAr || d.departmentName);
    setDeptFunc(d.functionClass);
    setDeptActive(d.isActive);
    setDeptModalOpen(true);
  };

  const handleSaveDept = async () => {
    if (!deptCode.trim() || !deptName.trim()) {
      toast.warning('Missing Fields', 'Department Code and Name are required.');
      return;
    }
    try {
      await saveDepartmentApi(
        {
          id: deptEditId,
          departmentCode: deptCode.trim(),
          departmentName: deptName.trim(),
          departmentNameAr: deptNameAr.trim() || deptName.trim(),
          businessUnitId: Number(deptBuId) || 1,
          functionClass: deptFunc,
          isActive: deptActive,
        },
        staffId
      );
      setDeptModalOpen(false);
      await onChanged();
      toast.success(
        deptEditId ? 'Department Updated' : 'Department Created',
        `${deptCode.trim()} — ${deptName.trim()} saved in SQL Server.`
      );
    } catch (err) {
      toast.danger('Save Failed', err instanceof Error ? err.message : '');
    }
  };

  const handleToggleDeptActive = async (d: DepartmentItem) => {
    try {
      await saveDepartmentApi(
        {
          id: d.id,
          departmentCode: d.departmentCode,
          departmentName: d.departmentName,
          departmentNameAr: d.departmentNameAr || d.departmentName,
          businessUnitId: d.businessUnitId,
          functionClass: d.functionClass,
          isActive: !d.isActive,
        },
        staffId
      );
      await onChanged();
      toast.info(
        d.isActive ? 'Department Deactivated' : 'Department Activated',
        `${d.departmentCode} is now ${d.isActive ? 'Inactive' : 'Active'}.`
      );
    } catch (err) {
      toast.danger('Action Failed', err instanceof Error ? err.message : '');
    }
  };

  // ---- Confirm Delete Handler ----
  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.kind === 'bu') {
        await deleteBusinessUnitApi(deleteConfirm.id, staffId);
      } else if (deleteConfirm.kind === 'fc') {
        await deleteFunctionClassApi(deleteConfirm.id, staffId);
      } else {
        await deleteDepartmentApi(deleteConfirm.id, staffId);
      }
      setDeleteConfirm(null);
      await onChanged();
      toast.success('Deleted Successfully', `${deleteConfirm.label} removed from SQL Server.`);
    } catch (err) {
      toast.danger('Cannot Delete Record', err instanceof Error ? err.message : '');
      setDeleteConfirm(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 1. BUSINESS UNITS (PROFIT CENTRES) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: '0.96rem' }}>Business Units (Independent Profit Centres)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              Parent profit centres under Legal Entities (CRs); Departments belong to a Business Unit.
            </div>
          </div>
          <Button type="button" size="sm" variant="primary" icon={<Building2 size={14} />} onClick={openAddBu}>
            Add Business Unit
          </Button>
        </div>

        <DataTable
          title={`Business Units / Profit Centres (${bus.length})`}
          columns={[
            { key: 'unitCode', header: 'BU Code', sortable: true },
            { key: 'unitName', header: 'Business Unit Name', sortable: true },
            { key: 'companyName', header: 'Parent Legal Entity (CR)', sortable: true },
            {
              key: 'isActive',
              header: 'Status',
              render: (b) => (
                <Badge variant={b.isActive ? 'success' : 'warning'}>
                  {b.isActive ? 'Active' : 'Inactive'}
                </Badge>
              ),
            },
            { key: 'headcount', header: 'Active Staff', align: 'end', sortable: true },
          ] as DataColumn<BusinessUnitItem>[]}
          data={bus}
          pageSize={6}
          actions={(row) => (
            <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
              <Button type="button" size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => openEditBu(row)}>
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<Power size={13} />}
                onClick={() => handleToggleBuActive(row)}
              >
                {row.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger-ghost"
                icon={<Trash2 size={13} />}
                onClick={() => setDeleteConfirm({ kind: 'bu', id: row.id, label: `${row.unitCode} — ${row.unitName}` })}
              />
            </div>
          )}
        />
      </div>

      {/* 2. FUNCTION CLASSES (REQ 3.6.01) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: '0.96rem' }}>Function Classes (Req 3.6.01)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              100% SQL Server-driven workforce classes (e.g., Front Line, Shared Back Office, Operations / Manufacturing).
            </div>
          </div>
          <Button type="button" size="sm" variant="primary" icon={<Plus size={14} />} onClick={openAddFc}>
            Add Function Class
          </Button>
        </div>

        <DataTable
          title={`Function Classes (${funcClasses.length})`}
          columns={[
            { key: 'classCode', header: 'Class Code', sortable: true },
            { key: 'className', header: 'Function Class Label', sortable: true },
            { key: 'description', header: 'Description' },
            {
              key: 'isActive',
              header: 'Status',
              render: (fc) => (
                <Badge variant={fc.isActive ? 'success' : 'warning'}>
                  {fc.isActive ? 'Active' : 'Inactive'}
                </Badge>
              ),
            },
            { key: 'headcount', header: 'Active Staff', align: 'end', sortable: true },
          ] as DataColumn<FunctionClassItem>[]}
          data={funcClasses}
          pageSize={6}
          actions={(row) => (
            <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
              <Button type="button" size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => openEditFc(row)}>
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<Power size={13} />}
                onClick={() => handleToggleFcActive(row)}
              >
                {row.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger-ghost"
                icon={<Trash2 size={13} />}
                onClick={() => setDeleteConfirm({ kind: 'fc', id: row.id, label: `${row.classCode} — ${row.className}` })}
              />
            </div>
          )}
        />
      </div>

      {/* 3. DEPARTMENTS (UNDER BUSINESS UNITS) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: '0.96rem' }}>Departments (Under Business Units)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              Functional departments mapped to their parent Business Unit (Profit Centre) and default Function Class.
            </div>
          </div>
          <Button type="button" size="sm" variant="secondary" icon={<Plus size={14} />} onClick={openAddDept}>
            Add Department
          </Button>
        </div>

        <DataTable
          title={`Departments (${depts.length})`}
          columns={[
            { key: 'departmentCode', header: 'Dept Code', sortable: true },
            { key: 'departmentName', header: 'Department Name', sortable: true },
            { key: 'businessUnitName', header: 'Business Unit (Profit Centre)', sortable: true },
            {
              key: 'functionClass',
              header: 'Function Class',
              render: (d) => (
                <Badge variant={d.functionClass === 'BackOffice' ? 'info' : 'primary'}>
                  {d.functionClass}
                </Badge>
              ),
            },
            {
              key: 'isActive',
              header: 'Status',
              render: (d) => (
                <Badge variant={d.isActive ? 'success' : 'warning'}>
                  {d.isActive ? 'Active' : 'Inactive'}
                </Badge>
              ),
            },
            { key: 'headcount', header: 'Headcount', align: 'end', sortable: true },
          ] as DataColumn<DepartmentItem>[]}
          data={depts}
          pageSize={8}
          actions={(row) => (
            <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
              <Button type="button" size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => openEditDept(row)}>
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<Power size={13} />}
                onClick={() => handleToggleDeptActive(row)}
              >
                {row.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger-ghost"
                icon={<Trash2 size={13} />}
                onClick={() =>
                  setDeleteConfirm({ kind: 'dept', id: row.id, label: `${row.departmentCode} — ${row.departmentName}` })
                }
              />
            </div>
          )}
        />
      </div>

      {/* BUSINESS UNIT ADD / EDIT MODAL */}
      <Modal
        open={buModalOpen}
        onClose={() => setBuModalOpen(false)}
        title={buEditId ? `Edit Business Unit — ${buCode}` : 'Add Business Unit (Profit Centre)'}
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setBuModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" icon={<Save size={14} />} onClick={handleSaveBu}>
              {buEditId ? 'Save Changes' : 'Create Business Unit'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl
            label="Parent Legal Entity (CR)"
            searchable={false}
            clearable={false}
            options={companies.map((c) => ({ value: String(c.companyId), label: `${c.companyName} (${c.crNumber})` }))}
            value={buCompId}
            onChange={(v) => setBuCompId(String(v))}
          />
          <TextInput label="Unit Code" required value={buCode} onChange={(e) => setBuCode(e.target.value.toUpperCase())} />
          <TextInput label="Business Unit Name (English)" required value={buName} onChange={(e) => setBuName(e.target.value)} />
          <TextInput label="Business Unit Name (Arabic)" value={buNameAr} onChange={(e) => setBuNameAr(e.target.value)} />
          <SwitchToggle label="Active (Available in Filters & Employee Master)" checked={buActive} onChange={setBuActive} />
        </div>
      </Modal>

      {/* FUNCTION CLASS ADD / EDIT MODAL */}
      <Modal
        open={fcModalOpen}
        onClose={() => setFcModalOpen(false)}
        title={fcEditId ? `Edit Function Class — ${fcCode}` : 'Add Function Class'}
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setFcModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" icon={<Save size={14} />} onClick={handleSaveFc}>
              {fcEditId ? 'Save Changes' : 'Create Function Class'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <TextInput
            label="Class Code"
            required
            placeholder="e.g. Executive or RndLab"
            value={fcCode}
            onChange={(e) => setFcCode(e.target.value)}
          />
          <TextInput
            label="Display Label (English)"
            required
            placeholder="e.g. Executive Leadership"
            value={fcName}
            onChange={(e) => setFcName(e.target.value)}
          />
          <TextInput
            label="Display Label (Arabic)"
            value={fcNameAr}
            onChange={(e) => setFcNameAr(e.target.value)}
          />
          <TextInput
            label="Description"
            value={fcDesc}
            onChange={(e) => setFcDesc(e.target.value)}
          />
          <NumberInput label="Sort Order" step={10} value={fcSort} onChange={(e) => setFcSort(e.target.value)} />
          <SwitchToggle label="Active (Available in Filters & Employee Master)" checked={fcActive} onChange={setFcActive} />
        </div>
      </Modal>

      {/* DEPARTMENT ADD / EDIT MODAL */}
      <Modal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={deptEditId ? `Edit Department — ${deptCode}` : 'Add Department'}
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeptModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" icon={<Save size={14} />} onClick={handleSaveDept}>
              {deptEditId ? 'Save Changes' : 'Create Department'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SelectControl
            label="Business Unit (Profit Centre)"
            searchable={false}
            clearable={false}
            options={bus.map((b) => ({ value: String(b.id), label: `${b.unitCode} — ${b.unitName}` }))}
            value={deptBuId}
            onChange={(v) => setDeptBuId(String(v))}
          />
          <TextInput
            label="Department Code"
            required
            placeholder="e.g. DEPT-QA"
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
          />
          <TextInput
            label="Department Name (English)"
            required
            placeholder="e.g. Quality Assurance"
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
          />
          <TextInput
            label="Department Name (Arabic)"
            value={deptNameAr}
            onChange={(e) => setDeptNameAr(e.target.value)}
          />
          <SelectControl
            label="Function Class (Req 3.6.01)"
            searchable={false}
            clearable={false}
            options={funcClasses.map((fc) => ({ value: fc.classCode, label: fc.className }))}
            value={deptFunc}
            onChange={(v) => setDeptFunc(String(v))}
          />
          <SwitchToggle label="Active" checked={deptActive} onChange={setDeptActive} />
        </div>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title="Confirm Permanent Delete"
        size="sm"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button type="button" variant="danger" icon={<Trash2 size={14} />} onClick={handleConfirmDelete}>
              Delete Permanently
            </Button>
          </>
        }
      >
        <p style={{ margin: 0, lineHeight: 1.5 }}>
          Are you sure you want to delete <strong>{deleteConfirm?.label}</strong>? If employees or departments are
          currently assigned to it, SQL Server will safely block deletion so you can <strong>Deactivate</strong> it
          instead.
        </p>
      </Modal>
    </div>
  );
};

// ============================================================================
// 5. ORG STRUCTURE (PROFIT CENTRES, CLASSES & DEPARTMENTS) & RBAC MATRIX
// ============================================================================

export const OrgAndRbacGovernancePage: React.FC<M1SharedProps> = ({ staffId }) => {
  const toast = useToast();
  const [bus, setBus] = useState<BusinessUnitItem[]>([]);
  const [companies, setCompanies] = useState<CompanyOptionItem[]>([]);
  const [depts, setDepts] = useState<DepartmentItem[]>([]);
  const [funcClasses, setFuncClasses] = useState<FunctionClassItem[]>([]);
  const [rbac, setRbac] = useState<RbacPermissionItem[]>([]);

  const loadAll = async () => {
    const [bRes, cRes, dRes, fcRes, rRes] = await Promise.all([
      fetchBusinessUnitsApi(),
      fetchCompaniesList(),
      fetchDepartmentsApi(),
      fetchFunctionClassesApi(),
      fetchRbacMatrixApi(),
    ]);
    setBus(bRes);
    setCompanies(cRes);
    setDepts(dRes);
    setFuncClasses(fcRes);
    setRbac(rRes);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveRbac = async () => {
    const saved = await saveRbacMatrixApi(rbac, staffId);
    setRbac(saved);
    toast.success('RBAC Matrix Saved', 'Updated field-level salary & document confidentiality rules in SQL Server.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card
        title="Milestone 1 — Organization Hierarchy (Profit Centres, Function Classes & Departments) & RBAC Matrix"
        subtitle="Manage Business Units (Profit Centres), Function Classes (Req 3.6.01), Departments, and Field-Level Salary RBAC (Req 3.8.01)."
      >
        <Tabs
          items={[
            {
              id: 'bu-dept-tab',
              label: `1. Business Units (${bus.length}), Function Classes (${funcClasses.length}) & Departments (${depts.length})`,
              content: (
                <OrgUnitsAndClassesManager
                  staffId={staffId}
                  bus={bus}
                  companies={companies}
                  depts={depts}
                  funcClasses={funcClasses}
                  onChanged={loadAll}
                />
              ),
            },
            {
              id: 'rbac-tab',
              label: '2. Multi-Tenant RBAC & Salary Confidentiality Matrix',
              content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={<Save size={14} />}
                      onClick={handleSaveRbac}
                    >
                      Save RBAC Permissions to SQL Server
                    </Button>
                  </div>

                  <div className="ug-table-wrap">
                    <table className="ug-table">
                      <thead>
                        <tr>
                          <th>Role</th>
                          <th>View</th>
                          <th>Create</th>
                          <th>Edit</th>
                          <th>Approve</th>
                          <th>View Confidential Salary (Req 3.8.01)</th>
                          <th>Restricted Docs (Req 3.8.07)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rbac.map((row, idx) => {
                          const lockSuper = row.roleName === 'SuperAdmin';
                          const toggle = (key: keyof RbacPermissionItem, val: boolean) => {
                            setRbac((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
                            );
                          };
                          return (
                            <tr key={row.id}>
                              <td>
                                <strong>{row.roleName}</strong>
                              </td>
                              <td>
                                <Checkbox
                                  label=""
                                  disabled={lockSuper}
                                  checked={row.canView}
                                  onChange={(c) => toggle('canView', c)}
                                />
                              </td>
                              <td>
                                <Checkbox
                                  label=""
                                  disabled={lockSuper}
                                  checked={row.canCreate}
                                  onChange={(c) => toggle('canCreate', c)}
                                />
                              </td>
                              <td>
                                <Checkbox
                                  label=""
                                  disabled={lockSuper}
                                  checked={row.canEdit}
                                  onChange={(c) => toggle('canEdit', c)}
                                />
                              </td>
                              <td>
                                <Checkbox
                                  label=""
                                  disabled={lockSuper}
                                  checked={row.canApprove}
                                  onChange={(c) => toggle('canApprove', c)}
                                />
                              </td>
                              <td>
                                <Checkbox
                                  label={row.canViewConfidentialSalary ? 'Allowed' : 'Masked'}
                                  disabled={lockSuper}
                                  checked={row.canViewConfidentialSalary}
                                  onChange={(c) => toggle('canViewConfidentialSalary', c)}
                                />
                              </td>
                              <td>
                                <Checkbox
                                  label={row.canAccessRestrictedDocs ? 'Allowed' : 'Blocked'}
                                  disabled={lockSuper}
                                  checked={row.canAccessRestrictedDocs}
                                  onChange={(c) => toggle('canAccessRestrictedDocs', c)}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
};
