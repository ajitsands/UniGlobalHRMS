import React, { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  DataColumn,
  DataTable,
  DateCalendar,
  Modal,
  SelectControl,
  TextArea,
  TextInput,
  Timeline,
  TimelineEvent,
  useTheme,
  useToast,
} from '@controls';
import {
  GitBranch,
  GitCommitHorizontal,
  History,
  Layers,
  Plus,
  Rocket,
  Wrench,
} from 'lucide-react';

export type ReleaseType = 'Major' | 'Minor' | 'Patch' | 'Other';

export interface RevisionEntry {
  revNumber: number;
  date: string;
  note: string;
  author: string;
}

export interface ReleaseRecord {
  id: string;
  version: string; // e.g., 1.0.0
  type: ReleaseType;
  revision: number; // starts at 1, increments on revisions
  title: string;
  completionDate: string; // YYYY-MM-DD
  branch: string;
  author: string;
  description: string;
  tags: string[];
  revisions: RevisionEntry[];
}

const STORAGE_KEY = 'uniglobal_hrms_release_timeline_v1';

const INITIAL_RELEASES: ReleaseRecord[] = [
  {
    id: 'rel-340',
    version: '3.4.0',
    type: 'Minor',
    revision: 2,
    title: 'Milestone 2: Time, Attendance, Biometric Connectors, Leave Accruals & JWT Security',
    completionDate: '2026-12-15',
    branch: 'main',
    author: 'SaNDS Lab Engineering Team',
    description:
      'Completed Milestone 2 (D-HRMS-M2): Configurable Push/Pull Biometric Device Connectors (ZKTeco ADMS, Hikvision ISAPI, Suprema BioStar, Middleware CSV/JSON), Attendance CSV File Importer with Table/Raw View, Mobile GPS Check-In, Configurable Sun-Thu / Sat-Thu Working Weeks, Hierarchical Department Shift Inheritance (individual overrides + department fallback), Automatic Rotating Shift Rosters (1st Morning / 2nd Evening / 3rd Night across month/multi-month ranges with fixed Weekly Off & overnight pairing), Ramadan 6-Hour Engine, Missed Punch Regularization Workflow, Leave Entitlements & Monthly Prorated Accruals, Carry-Forward Caps, Mandatory Medical Certificate Enforcement, Team Availability Clash Calendar, Payroll Cut-Off Period Locks, and Standard HS256 JWT Bearer Authentication.',
    tags: ['Milestone 2', 'Biometrics', 'Department Shifts', 'Rotating Roster', 'CSV Import', 'Attendance', 'Ramadan 6h', 'Leave Accruals', 'JWT Auth'],
    revisions: [
      {
        revNumber: 2,
        date: '2026-12-15',
        note: 'Added Department Shift Assignment with automatic employee inheritance (individual override precedence) and Rotating 3-Shift Roster Plans (Morning/Evening/Night weekly rotation, overnight punch pairing, and roster-configurable Weekly Off days).',
        author: 'SaNDS Lab Engineering Team',
      },
      {
        revNumber: 1,
        date: '2026-12-15',
        note: 'Initial Milestone 2 full-stack release with 12 new SQL Server tables, background biometric polling service, Attendance & Leave workspaces, and Bearer JWT authentication.',
        author: 'SaNDS Lab Engineering Team',
      },
    ],
  },
  {
    id: 'rel-330',
    version: '3.3.0',
    type: 'Minor',
    revision: 4,
    title: 'Dynamic SQL Dashboard KPIs (dash_sp/dash_view), Portal Policy, Company Logo, Bulk CSV Template, Master Configs & Grade Allowance Matrix',
    completionDate: '2026-12-15',
    branch: 'main',
    author: 'Ajit',
    description:
      'Made the Release Timeline panel internally scrollable (maxHeight 520px). Added SuperAdmin Service Portal Access Policy (All Employees by Default vs Individual Permission) with per-user & employee toggles enforced on login and ESS. Added Custom SQL Dashboard KPI/Graph Studio support for dbo.dash_sp* stored procedures and dbo.dash_view* views with live SQL Server preview. Implemented downloadable Employee Bulk Upload CSV Template and RFC-4180 CSV parser. Added SuperAdmin Company Logo Configuration (Inner Pages Only vs Both Inner & Login Pages). Integrated Employee Master dropdowns with Master Configurations (Nationalities, Job Titles, Grades, Allowances with Applicable During Leave period rules, and Grade-Based Allowance Matrix dbo.MasterGradeAllowances with automatic fallback to MasterAllowance DefaultAmountBhd). Expanded dialog modal sizing and prevented dropdown clipping inside Master Configuration modals.',
    tags: [
      'Scrollable Timeline',
      'Service Portal Policy',
      'dash_sp / dash_view KPIs',
      'CSV Bulk Template',
      'Company Logo Scope',
      'Grade Allowance Matrix & Fallback',
      'Modal Sizing Fix',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-14',
        note: 'Delivered scrollable Timeline, Portal Access policy, dash_sp/dash_view Dashboard KPIs, CSV bulk template, SuperAdmin Company Logo scope, and Master Configuration tables with Leave Period Allowance policies',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-12-15',
        note: 'Added Grade-Based Allowance Matrix (dbo.MasterGradeAllowances) with automatic fallback to MasterAllowance DefaultAmountBhd when no grade override is configured',
        author: 'Ajit',
      },
      {
        revNumber: 3,
        date: '2026-12-15',
        note: 'Widened Modal presets (sm/md/lg/xl), added minBodyHeight + overflowX:hidden to Modal containers, and upgraded all Master Configuration dialogs to size="lg" to eliminate dropdown clipping and scrollbars',
        author: 'Ajit',
      },
      {
        revNumber: 4,
        date: '2026-12-15',
        note: 'Added Table View (default) & Raw View switcher in Bulk Employee Spreadsheet Import with row validation status badges',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-320',
    version: '3.2.0',
    type: 'Minor',
    revision: 1,
    title: 'Application Users Governance, Employee Master Verification & Searchable Accordion',
    completionDate: '2026-12-12',
    branch: 'main',
    author: 'Ajit',
    description:
      'Renamed Application Settings Tab 6 management from Employees to "Application Users & Branch Assignments" (Add User, Assign Users, Edit/Disable/Delete User) to clearly separate login accounts (dbo.AppUsers) from HR personnel records (dbo.Employees). Removed automatic Default Branch pre-selection so admins and users explicitly select a default branch only when needed. Enforced mandatory Employee Master lookup on Add User: blocks duplicate user creation if already registered, prompts to create missing staff in Employee Master first, automatically fetches English/Arabic Name, Corporate Email, and OTP Mobile from Employee Master, and provides live Staff ID type-ahead plus a collapsed-by-default searchable Accordion for large workforces.',
    tags: [
      'Application Users (Tab 6)',
      'Employee Master Auto-Fetch',
      'Duplicate User Restriction',
      'Searchable Lookup Accordion',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-12',
        note: 'Renamed Tab 6 to Application Users, removed auto-default branch selection, enforced Employee Master lookup & duplicate check with auto-fetch, and added collapsed searchable Accordion',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-311',
    version: '3.1.1',
    type: 'Patch',
    revision: 1,
    title: 'Fully Responsive Bento Dashboard, Mobile Header Polish & RBAC Architecture Guide (DOC-SEC-007)',
    completionDate: '2026-12-10',
    branch: 'main',
    author: 'Ajit',
    description:
      'Rebuilt CustomizableDashboardPage grid and charts to adapt cleanly across Desktop (12-column), Small Laptop (901–1220px, 2 KPIs per row beside sidebar), Tablet Portrait (581–900px, 2-col KPIs + full-width charts), and Mobile Phones (<= 580px, 360px, 390x844px single-column full-width stack with fluid KPI typography, horizontally scrollable bar charts, proportional line SVGs, wrapped donut legends, and 100%-width filter controls). Fixed AppShell header overflow on narrow viewports with viewport-safe Branch Dropdown sizing and quick Dark/Light, EN/AR Language, Manual, Settings, and Customize buttons inside the mobile drawer. Published DOC-SEC-007 (Role-Based Access Control Architecture & Admin Guide in MD & PDF) and Follow-up Reply V2 PDF.',
    tags: [
      'Responsive Dashboard',
      'Mobile & Tablet Breakpoints',
      'RBAC Guide (DOC-SEC-007)',
      'Follow-up Reply V2 PDF',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-10',
        note: 'Delivered responsive Dashboard Bento breakpoints & chart scrolling, mobile header compact layout, and DOC-SEC-007 RBAC Architecture & Administration Guide (MD + PDF)',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-310',
    version: '3.1.0',
    type: 'Minor',
    revision: 1,
    title: 'Client Follow-up V1 (CR 7.1–12), PROMPT ERP Header Parity, Favourites, Default Branch & Strict Dialogs',
    completionDate: '2026-12-08',
    branch: 'main',
    author: 'Ajit',
    description:
      'Delivered all Client Follow-up Change Requests V1 (Items 7.1–12): single-line copyright footer and 50% / 50% equal desktop Sign-In split, mobile-only "Open Attendance Check-In immediately" toggle, 390x844px balanced mobile header with chip scroll button, exact PROMPT ERP button tokens (#9E007E / #78005F / WCAG AA #B02E8C), SMS-only One-Time Code flow with OTP_TESTING_DISPLAY_ENABLED hidden from UI and locked false in Production, first-time Branch Selection with Search & removed "Remember my choice", interactive Header Branch Dropdown with SQL-persisted "Set as default branch" star, Header Favourites Star + Favorite Menus drawer + per-page Star backed by dbo.UserFavoriteMenus, branch-tagged Recent Menus with "Clear all" and auto-branch switching, Live Company/Branch/Business Unit/Role Dashboard filtering, today’s current date ScheduleCalendar default, and strict Modal Dialog Windows (no accidental outside-click close).',
    tags: [
      'Client Follow-up CR 7.1–12',
      'Favourites & Default Branch ★',
      'Live Filtered Dashboard',
      'Strict Dialog Modals',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-08',
        note: 'Completed Follow-up V1 CR 7.1–12, dbo.UserFavoriteMenus, SMS-only OTP hardening, Default Branch Star, Live Dashboard SQL filters, and strict Dialog Window modals',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-300',
    version: '3.0.0',
    type: 'Major',
    revision: 2,
    title: 'Milestone 1 Deliverable (D-HRMS-M1) + 100% Dynamic DB Menus + Admin/User Customizable Dashboard',
    completionDate: '2026-12-07',
    branch: 'main',
    author: 'Ajit',
    description:
      'Completed SLA Milestone 1 (D-HRMS-M1): extensible Business Units (Profit Centres), Function Classes (Add/Edit/Deactivate/Delete), Legal Entity (CR) hierarchy, Departments (FrontLine/BackOffice/Manufacturing), Multi-Tenant RBAC Matrix with field-level salary & document confidentiality (Req 3.8.01 & 3.8.07), full Bahrain & Kuwait Employee Master including GOSI/SIO, LMRA Work Permit & monthly fee, Air Ticket entitlement (years + cabin class), Policy download/signature upload & Topaz/signature pad support, inline & registry Visa/Passport/CPR/LMRA/Custom-Titled "Other" documents with Avl availability tracking & short-code glossary tooltips, Bulk Employee Spreadsheet Validator with downloadable CSV error report (Req 3.1.10), Employee History Timeline, and published Loaded Hourly Labour Rate REST API (/api/v1/milestone1/loaded-rates: Base + EOSB Art. 116/51 + Leave + Air Ticket + Bahrain SIO / Kuwait PIFSS). Delivered 100% SQL Server Dynamic Navigation Menus (dbo.NavigationMenus + dbo.UserMenuLayouts) and Customizable Draggable Dashboard.',
    tags: [
      'Milestone 1 (D-HRMS-M1)',
      'GOSI / LMRA / Ticket & Docs Avl',
      'Loaded Hourly Rate API',
      'Dynamic DB Menus & Dashboard',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-04',
        note: 'Delivered Milestone 1 Employee Master, Org & RBAC, Bulk Spreadsheet Validator, Loaded Hourly Rate API, Dynamic Menu Builder, and Customizable Draggable Dashboard',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-12-07',
        note: 'Added Function Classes CRUD tab, GOSI/SIO, LMRA permit/fee, Air Ticket cycle & class, Policy signature upload/pad, Inline Visa/Passport/CPR/Other Docs with Avl & attachments, and Short-Code (?) glossary',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-211',
    version: '2.1.1',
    type: 'Patch',
    revision: 1,
    title: 'Grouped Common Controls, Release Timeline & Audit Logs under Development Menu',
    completionDate: '2026-12-04',
    branch: 'main',
    author: 'Ajit',
    description:
      'Consolidated developer & governance screens (Common Controls, Release Timeline, and Audit & Logs) under a dedicated top-level "Development" menu across horizontal, vertical, docking, minimal, and mobile navigation layouts, plus dual-stack IPv4/IPv6 local launcher support.',
    tags: ['Development Menu', 'Navigation Cleanup', 'Dual-Stack Localhost'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-04',
        note: 'Added Development parent menu housing Common Controls, Release Timeline, and Audit & Logs, with automatic active-parent expansion in sidebar layout',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-210',
    version: '2.1.0',
    type: 'Minor',
    revision: 2,
    title: 'Active Companies & Branches + Full CRUD (Add, Edit, Disable/Enable, Delete) for Branches & Employees',
    completionDate: '2026-12-03',
    branch: 'main',
    author: 'Ajit',
    description:
      'Updated Application Settings Tab 6 to clean "Active Companies & Branches" branding (removing the technical SQL Server info banner), added full Add, Edit, Disable/Enable, and Delete controls with confirmation modals for both Branches and Employees, and delivered bidirectional Employee-to-Branch assignment modals (Assign Employees to Branch + Assign Branches & Default Branch per Employee) with last-SuperAdmin lockout protection.',
    tags: [
      'Active Companies & Branches',
      'Branch Add / Edit / Disable / Delete',
      'Employee Add / Edit / Disable / Delete',
      'Assign Employees to Branches',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-03',
        note: 'Renamed table to Active Companies & Branches, removed light-blue technical alert banner, and added live Add/Edit Branch + Assign Employees to Branches modals',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-12-03',
        note: 'Added full Add, Edit, Disable/Enable, and Delete operations with confirmation modals for both Employees and Branches',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-200',
    version: '2.0.0',
    type: 'Major',
    revision: 2,
    title: 'Client Prototype Change Requests Completed (All 22 Items 1.1–6.2) & 100% SQL Server DB Architecture',
    completionDate: '2026-12-02',
    branch: 'main',
    author: 'Ajit',
    description:
      'Implemented all 22 client change requests from PROMPT_HRMS_Prototype_Change_Requests_SaNDS_Lab.pdf: approved Studio Split-only Sign-In with #9E007E -> #C84AA5 brand gradient, removed Open Module / Attendance tab / Persona Fill / pre-login CR dropdown / SSO / pre-login colour swatches, added Open Attendance Check-In immediately toggle, built 3-step server-masked read-only One-Time Code verification, provisioned SQL Server dbo.SystemDefaultValues + dbo.Companies + dbo.Branches + dbo.BusinessUnits + dbo.AppUsers + dbo.UserBranchAllocations (zero hardcoded text or branches), added post-login allocated Branch Selection, permission-gated dashboard colour customization, removed CR from Profile Menu, persisted per-user Last Visited Page across sign-outs, and delivered first-screen responsive Mobile views (375px / 390x844px).',
    tags: [
      '22 Client CRs Completed',
      'DB Branches & Default Values',
      'Server-Masked 3-Step OTP',
      '#9E007E Studio Split & Mobile',
    ],
    revisions: [
      {
        revNumber: 1,
        date: '2026-12-02',
        note: 'Completed Checklist 1.1–6.2: SQL Server dbo.SystemDefaultValues, dbo.Companies, dbo.Branches, dbo.AppUsers, dbo.UserBranchAllocations, 3-step masked OTP, post-sign-in Branch Selection, permission-only theme picker, last-visited page restore, and first-screen mobile UI',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-12-02',
        note: 'Updated Start_Local_5173.bat to auto-detect & replace stale pre-v2.0 Backend API processes on :5050 and added explicit HTTP 404/5xx API diagnostics in authConfigApi.ts',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-181',
    version: '1.8.1',
    type: 'Patch',
    revision: 1,
    title: 'High-Resolution Official Prompt Solutions Vector PDF Logos (Light, Invert & Emblem)',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Upgraded all application logos, favicons, login screens, lock screens, and animated loaders to ultra-high-resolution 1800px / 512px transparent assets rendered directly from Logos/PROMPT_SOLUTIONS_LOGO_FINAL.pdf (Light Mode) and Logos/PROMPT_SOLUTIONS_LOGO_FINAL_INVERT.pdf (Dark Mode with white Prompt wordmark + gradient emblem), plus pure-white contrast mark on solid colored/gradient headers.',
    tags: ['High-Res PDF Logos', 'Light & Invert Variants', '512px Vector Favicon'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Rendered crisp high-DPI transparent assets from PROMPT_SOLUTIONS_LOGO_FINAL.pdf & PROMPT_SOLUTIONS_LOGO_FINAL_INVERT.pdf across Header, Login, Lock Screen, Loaders, and Favicon',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-180',
    version: '1.8.0',
    type: 'Minor',
    revision: 2,
    title: 'Header User Profile Dropdown, Email+OTP Password Reset & Session Auto-Lock',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Replaced the top Header Sign Out button with a User Profile Icon & Dropdown (Avatar + Name, Change Profile Image, Change Password, 3-step Reset Password via Email & 6-digit OTP, Lock Screen / Logoff, and Sign Out), added a full-screen Session Lock / Logoff screen that unlocks with password back to the exact last-used page, and added SuperAdmin-configurable Inactivity Auto-Lock Timeout (default 20 minutes) in Application Settings & SQL Server.',
    tags: ['Profile Menu & Photo', 'Email + OTP Reset', 'Lock Screen (Resume Page)', '20m Idle Auto-Lock'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Delivered HeaderProfileMenu, 3-step PasswordResetOtpModal, SessionLockScreen, and SuperAdmin IdleTimeoutMinutes (default 20m) in ApplicationSettingsPage + dbo.AppUiSettings',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-11-28',
        note: 'Fixed Profile Dropdown menu item text contrast (--ug-text) when Colored or Gradient Menu Background is active',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-173',
    version: '1.7.3',
    type: 'Patch',
    revision: 1,
    title: 'Dark Mode Brand Color & Surface Sync with Login Screen',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Fixed Dark Mode toggle so switching between Light and Dark Mode preserves the exact brand accent color chosen on the Login Screen (default #A1077E Prompt Maroon or any of the 16 PROMPT brand swatches) instead of resetting to #3b82f6 Blue, and aligned Application Dark Mode surfaces (#0B0F14 / #121820) with the Login Screen.',
    tags: ['Dark Mode Fix', 'Login Color Sync', 'Prompt Dark Surface'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Added prompt-dark neutral charcoal surface, preserved Login Screen swatch across Light/Dark toggles, and auto-healed stale #3b82f6 blue state',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-172',
    version: '1.7.2',
    type: 'Patch',
    revision: 1,
    title: 'Application-Wide Prompt Solutions Brand Logo & Favicon Update',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Updated the main application top Header, Mobile Navigation Drawer, Browser Favicon, Control Gallery, and Default Animated Loaders to use the official Prompt Solutions logo (prompt_logo.png on light surfaces and prompt_logo_white.png automatically on dark mode, single-color, and gradient headers) alongside a theme-tinted HRMS badge.',
    tags: ['Prompt Logo', 'Adaptive Light/Dark Brand', 'Favicon'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Switched AppShell header, mobile drawer, loaders, Control Gallery, and browser favicon to official Prompt Solutions logo assets from PROMPT_HRMS_Login_Home_Concepts_HTML',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-171',
    version: '1.7.1',
    type: 'Patch',
    revision: 1,
    title: 'Theme-Matched & Viewport Edge-Aware Header Icon Tooltips',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Updated all top Header action & icon tooltips (A-/A/A+, Light/Dark, Help, Language, Manual, Recent, Settings, Customize, Sign Out) to dynamically inherit the active Theme Color (Single or Gradient via --ug-active-bg), and added automatic left/right viewport edge clamping so right-edge header tooltips never clip off-screen.',
    tags: ['Header Tooltips', 'Theme Color Sync', 'Edge Clamping'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Applied theme="primary" (--ug-active-bg) across all header icons and added viewport boundary clamping in Tooltip',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-170',
    version: '1.7.0',
    type: 'Minor',
    revision: 4,
    title: 'Global Application Settings Hub — Gulf Regional Defaults (Bahrain)',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Added top Header Settings gear icon and extensible Application Settings page with 1-click GCC Country Presets (Default: Kingdom of Bahrain — BHD 3-decimal fils, Asia/Bahrain UTC+03:00, DD-MM-YYYY / DD-MMM-YYYY, 12h AM/PM), refined smaller 0.72em currency code typography, inline-end currency alignment (Right in English, Left in Arabic), global Show/Hide Currency Code toggle, and separate Report Subtotal/Total Currency Code toggle.',
    tags: ['Application Settings', 'Gulf / Bahrain Defaults', 'Currency Display & Align', 'DD-MMM-YYYY'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Delivered ApplicationSettingsPage, regionalSettings engine, Header Settings icon, and SQL Server dbo.AppUiSettings schema columns',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-11-28',
        note: 'Added DD-MMM-YYYY (e.g. 12-May-2026) hyphenated short-month date format option across the entire application',
        author: 'Ajit',
      },
      {
        revNumber: 3,
        date: '2026-11-28',
        note: 'Styled currency code smaller than figures (0.72em), added Display Currency Code Across Application toggle, and added Display Currency Code on Totals & Subtotals option with DataTable footer totals',
        author: 'Ajit',
      },
      {
        revNumber: 4,
        date: '2026-11-28',
        note: 'Enforced logical inline-end alignment (Right-aligned in English LTR, Left-aligned in Arabic RTL) across DataTable currency columns, summary totals, and currency NumberInputs',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-160',
    version: '1.6.0',
    type: 'Minor',
    revision: 3,
    title: 'Per-User Recent Menus Header Canvas, SuperAdmin Cache Limit & Hybrid DB Sync',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Added Header "Recent" trigger & sliding Right-Side Canvas tracking each user\'s recently accessed menus with exact Date & Time stamps, governed by a SuperAdmin-only RecentMenusLimit Accordion setting in dbo.AppUiSettings (default 10, configurable 1–50 for all users, with all Customizer Accordions collapsed by default). Powered by a 3-stage Hybrid Write-Behind architecture.',
    tags: ['Recent Menus Canvas', 'SuperAdmin Cache Limit', 'Hybrid Write-Behind Sync', 'Dapper + EF Core'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-28',
        note: 'Implemented dbo.UserRecentMenuStates API, Local Storage write-behind cache, Header trigger & Right-Side Drawer canvas',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-11-28',
        note: 'Added SuperAdmin-only RecentMenusLimit in Application Settings (dbo.AppUiSettings) enforced across all users',
        author: 'Ajit',
      },
      {
        revNumber: 3,
        date: '2026-11-28',
        note: 'Moved Recent Menus Cache Count inside Customizer Accordion and set all Accordions to collapsed by default',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-150',
    version: '1.5.0',
    type: 'Minor',
    revision: 2,
    title: 'Client-Approved @controls & 3 Interactive PROMPT Login Screens',
    completionDate: '2026-11-28',
    branch: 'main',
    author: 'Ajit',
    description:
      'Delivered 3 interactive client-branded Login Screen concepts (Studio Split, Horizon Portal, Nocturne & Pulse) using approved @controls, official Prompt Solutions logos, #A1077E Maroon + 16 PROMPT brand swatches, 6-digit OTP verification, Multi-CR branch selector, PROMPT ERP SSO, and Engineered by SaNDS Lab Middle East W.L.L. attribution.',
    tags: ['3 Login Screens', 'Prompt Branding #A1077E', 'OTP & ERP SSO', 'SaNDS Lab Credit'],
    revisions: [
      {
        revNumber: 1,
        date: '2026-11-27',
        note: 'Initial release of Studio Split, Horizon Portal & Nocturne Pulse login screens',
        author: 'Ajit',
      },
      {
        revNumber: 2,
        date: '2026-11-28',
        note: 'Set Nocturne & Pulse default to White/Light, added Start_Local_5173.bat, and added Engineered by SaNDS Lab Middle East W.L.L. credit across all 3 login screens',
        author: 'Ajit',
      },
    ],
  },
  {
    id: 'rel-141',
    version: '1.4.1',
    type: 'Patch',
    revision: 1,
    title: 'Navigation Hover Dropdown Menu Stability Fix',
    completionDate: '2026-11-24',
    branch: 'main',
    author: 'Ajit',
    description:
      'Fixed hover dropdown menus closing when moving the cursor downward by adding an invisible CSS hover bridge (::before) and a 180ms grace timer across Horizontal, Docking, and Minimal Icon Rail layouts.',
    tags: ['Hover Menu Fix', 'AppShell', 'UX Polish'],
    revisions: [{ revNumber: 1, date: '2026-11-24', note: 'Verified smooth slow-cursor menu entry', author: 'Ajit' }],
  },
  {
    id: 'rel-140',
    version: '1.4.0',
    type: 'Minor',
    revision: 1,
    title: 'Dark/Light & 6 Elegant Themes, Timeline Control & Compliance Report',
    completionDate: '2026-11-24',
    branch: 'main',
    author: 'Ajit',
    description:
      'Added quick Sun/Moon Light-Dark toggle, 6 Executive Theme Presets (UniGlobal Light, Midnight Dark, Obsidian Gold, Royal Ivory, Emerald Executive, Nordic Slate), Vertical/Horizontal Timeline control (Req 3.1.11), and DOC-COMP-004 Compliance Report.',
    tags: ['Dark/Light Themes', 'Timeline Control', 'DOC-COMP-004'],
    revisions: [{ revNumber: 1, date: '2026-11-24', note: 'Initial minor release', author: 'Ajit' }],
  },
  {
    id: 'rel-131',
    version: '1.3.1',
    type: 'Patch',
    revision: 2,
    title: 'Header Reading-Comfort Font Controls (A-/A/A+) & Multi-Stakeholder Booking',
    completionDate: '2026-11-23',
    branch: 'main',
    author: 'Ajit',
    description:
      'Enabled multi-stakeholder selection when booking/editing appointments in ScheduleCalendar, added A-/A/A+ font size comfort controls in Header, and added Nginx X-Accel-Expires: 0 no-cache middleware.',
    tags: ['Multi-Stakeholder', 'A-/A/A+', 'Nginx No-Cache'],
    revisions: [
      { revNumber: 1, date: '2026-11-23', note: 'Added X-Accel-Expires: 0 no-cache fix & UG Suite header', author: 'Ajit' },
      { revNumber: 2, date: '2026-11-23', note: 'Added Multi-Stakeholder booking & Header A-/A/A+ controls', author: 'Ajit' },
    ],
  },
  {
    id: 'rel-121',
    version: '1.2.1',
    type: 'Patch',
    revision: 1,
    title: 'Sticky Menu CSS Fix (overflow-x: clip)',
    completionDate: '2026-11-22',
    branch: 'main',
    author: 'Ajit',
    description:
      'Fixed CSS sticky positioning for Vertical Sidebar and Horizontal Menu by changing html/body overflow-x from hidden to clip.',
    tags: ['Sticky Menu Fix', 'CSS'],
    revisions: [{ revNumber: 1, date: '2026-11-22', note: 'Verified sticky behavior on desktop & mobile', author: 'Ajit' }],
  },
  {
    id: 'rel-120',
    version: '1.2.0',
    type: 'Minor',
    revision: 2,
    title: '.NET 8 Clean Modular API, SQL Server 2022 & SuperAdmin DB Settings Live',
    completionDate: '2026-11-20',
    branch: 'main',
    author: 'Ajit',
    description:
      'Deployed ASP.NET Core 8.0 Web API (EF Core + Dapper + Swagger + DataAuditLogs + UserInteractionLogs) on AlmaLinux 8.10 (Kestrel + Apache/Nginx) at prompthrms.sandslab.com with SuperAdmin Corporate Identity DB save.',
    tags: ['.NET 8 API', 'SQL Server 2022', 'Swagger', 'Hangfire Plan'],
    revisions: [
      { revNumber: 1, date: '2026-11-20', note: 'Initial live server deployment on earth (prompthrms.sandslab.com)', author: 'Ajit' },
      { revNumber: 2, date: '2026-11-20', note: 'Enlarged UniGlobal header logo (44x44) & published DOC-ARCH-003', author: 'Ajit' },
    ],
  },
  {
    id: 'rel-110',
    version: '1.1.0',
    type: 'Minor',
    revision: 1,
    title: 'Appointments & Multi-Stakeholder Schedule Calendar + Mobile Responsiveness',
    completionDate: '2026-11-19',
    branch: 'main',
    author: 'Ajit',
    description:
      'Built 5-view ScheduleCalendar (Multi-Stakeholder, Day/Hour, Week, Month, Agenda) with drag-and-drop rescheduling, Mobile Slide-Out Navigation Drawer, Accordion Customizer, and Toast/Tooltip themes.',
    tags: ['ScheduleCalendar', 'Mobile Ready', 'Toasts & Tooltips'],
    revisions: [{ revNumber: 1, date: '2026-11-19', note: 'Completed responsive mobile audit & calendar cards', author: 'Ajit' }],
  },
  {
    id: 'rel-100',
    version: '1.0.0',
    type: 'Major',
    revision: 1,
    title: 'Phase 0 Foundation — Locked @controls UI Kit, Branding & Git Branches',
    completionDate: '2026-11-19',
    branch: 'main',
    author: 'Ajit',
    description:
      'Established centralized @controls repository (DataTable, Select2, DateCalendar, FormFields, MediaUpload, Modals, DashboardWidget), 4 Menu Modes (Vertical, Horizontal, Draggable Floating Dock, Minimal), UniGlobal official LogoIcon + Animated Loader, and Git branches (main, develop, Ajit, Ancy).',
    tags: ['Major Baseline', '@controls UI Kit', 'Git Setup'],
    revisions: [{ revNumber: 1, date: '2026-11-19', note: 'Baseline locked for Ajit & Ancy branches', author: 'Ajit' }],
  },
];

function loadReleases(): ReleaseRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_RELEASES;
    const parsed = JSON.parse(raw) as ReleaseRecord[];
    if (parsed.length === 0) return INITIAL_RELEASES;
    const cachedById = new Map(parsed.map((r) => [r.id, r]));
    const codeIds = new Set(INITIAL_RELEASES.map((r) => r.id));
    // Always pick whichever has the higher revision between shipped code and cached localStorage
    const mergedFromCode = INITIAL_RELEASES.map((shipped) => {
      const cached = cachedById.get(shipped.id);
      if (!cached) return shipped;
      return shipped.revision >= cached.revision ? shipped : cached;
    });
    const customOnly = parsed.filter((r) => !codeIds.has(r.id));
    return [...customOnly, ...mergedFromCode];
  } catch {
    return INITIAL_RELEASES;
  }
}

function suggestNextVersion(latest: string, type: ReleaseType): string {
  const parts = latest.replace(/^v/i, '').split('.').map((n) => Number(n) || 0);
  const [maj = 1, min = 0, pat = 0] = parts;
  if (type === 'Major') return `${maj + 1}.0.0`;
  if (type === 'Minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export const ReleaseTimelinePage: React.FC = () => {
  const toast = useToast();
  const { formatDate, todayIso } = useTheme();
  const [releases, setReleases] = useState<ReleaseRecord[]>(loadReleases);

  // Add New Version modal
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [formType, setFormType] = useState<ReleaseType>('Minor');
  const [formVersion, setFormVersion] = useState(() => suggestNextVersion(releases[0]?.version ?? '1.0.0', 'Minor'));
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formBranch, setFormBranch] = useState('Ajit');
  const [formAuthor, setFormAuthor] = useState('Ajit');
  const [formTags, setFormTags] = useState('');
  const [formDesc, setFormDesc] = useState('');

  // Add Revision modal
  const [revTarget, setRevTarget] = useState<ReleaseRecord | null>(null);
  const [revNote, setRevNote] = useState('');
  const [revDate, setRevDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [revAuthor, setRevAuthor] = useState('Ajit');

  const persist = (next: ReleaseRecord[]) => {
    setReleases(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openNewVersionModal = () => {
    const latestVer = releases[0]?.version ?? '1.0.0';
    setFormType('Minor');
    setFormVersion(suggestNextVersion(latestVer, 'Minor'));
    setFormTitle('');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormTags('');
    setFormDesc('');
    setNewModalOpen(true);
  };

  const handleTypeChange = (nextType: ReleaseType) => {
    setFormType(nextType);
    const latestVer = releases[0]?.version ?? '1.0.0';
    setFormVersion(suggestNextVersion(latestVer, nextType));
  };

  const handleCreateRelease = () => {
    if (!formVersion.trim() || !formTitle.trim()) return;
    const cleanVer = formVersion.trim().replace(/^v/i, '');
    const record: ReleaseRecord = {
      id: `rel-${Date.now()}`,
      version: cleanVer,
      type: formType,
      revision: 1,
      title: formTitle.trim(),
      completionDate: formDate,
      branch: formBranch,
      author: formAuthor.trim() || 'Ajit',
      description: formDesc.trim(),
      tags: formTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      revisions: [
        {
          revNumber: 1,
          date: formDate,
          note: 'Initial version release',
          author: formAuthor.trim() || 'Ajit',
        },
      ],
    };
    persist([record, ...releases]);
    setNewModalOpen(false);
    toast.success(`Version v${cleanVer} Logged`, `${formType} release recorded on timeline.`);
  };

  const handleAddRevision = () => {
    if (!revTarget || !revNote.trim()) return;
    const nextRevNum = revTarget.revision + 1;
    const next = releases.map((r) =>
      r.id === revTarget.id
        ? {
            ...r,
            revision: nextRevNum,
            completionDate: revDate,
            revisions: [
              ...r.revisions,
              {
                revNumber: nextRevNum,
                date: revDate,
                note: revNote.trim(),
                author: revAuthor.trim() || 'Ajit',
              },
            ],
          }
        : r
    );
    persist(next);
    toast.info(`v${revTarget.version} Updated to Rev ${nextRevNum}`, revNote.trim());
    setRevTarget(null);
    setRevNote('');
  };

  const timelineEvents: TimelineEvent[] = useMemo(
    () =>
      releases.map((r) => ({
        id: r.id,
        date: `${formatDate(r.completionDate)} • Rev ${r.revision}`,
        title: `v${r.version} — ${r.title}`,
        category: r.type,
        actor: `${r.author} (branch: ${r.branch})`,
        description:
          r.description +
          (r.revisions.length > 1
            ? ` | Latest Revision (Rev ${r.revision}): ${r.revisions[r.revisions.length - 1].note}`
            : ''),
        tone:
          r.type === 'Major'
            ? 'danger'
            : r.type === 'Minor'
            ? 'primary'
            : r.type === 'Patch'
            ? 'success'
            : 'warning',
        icon:
          r.type === 'Major' ? (
            <Rocket size={12} />
          ) : r.type === 'Minor' ? (
            <Layers size={12} />
          ) : (
            <Wrench size={12} />
          ),
        tags: [`v${r.version}`, `Rev ${r.revision}`, ...r.tags],
      })),
    [releases, formatDate]
  );

  const totalRevisions = releases.reduce((acc, r) => acc + r.revision, 0);
  const majorCount = releases.filter((r) => r.type === 'Major').length;
  const minorCount = releases.filter((r) => r.type === 'Minor').length;
  const patchCount = releases.filter((r) => r.type === 'Patch' || r.type === 'Other').length;

  const columns: DataColumn<ReleaseRecord>[] = [
    {
      key: 'version',
      header: 'Version',
      sortable: true,
      render: (r) => <strong>v{r.version}</strong>,
      exportValue: (r) => `v${r.version}`,
    },
    {
      key: 'type',
      header: 'Release Type',
      sortable: true,
      render: (r) => (
        <Badge
          variant={
            r.type === 'Major'
              ? 'danger'
              : r.type === 'Minor'
              ? 'primary'
              : r.type === 'Patch'
              ? 'success'
              : 'warning'
          }
        >
          {r.type}
        </Badge>
      ),
    },
    {
      key: 'revision',
      header: 'Revision',
      sortable: true,
      render: (r) => <Badge variant="info">Rev {r.revision}</Badge>,
      exportValue: (r) => `Rev ${r.revision}`,
    },
    { key: 'title', header: 'Milestone / Update Title', sortable: true },
    {
      key: 'completionDate',
      header: 'Date of Completion',
      sortable: true,
      render: (r) => <span>{formatDate(r.completionDate)}</span>,
      exportValue: (r) => formatDate(r.completionDate),
    },
    {
      key: 'branch',
      header: 'Branch / By',
      render: (r) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.84rem' }}>
          <GitBranch size={13} /> {r.branch} ({r.author})
        </span>
      ),
      exportValue: (r) => `${r.branch} (${r.author})`,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* KPI Header Strip */}
      <Card
        title="Development Process & Version Release Timeline"
        subtitle="Semantic Versioning (Major.Minor.Patch) with Completion Dates & Revision History Tracking"
        extra={
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openNewVersionModal}>
            Log New Version
          </Button>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 12 }}>
          <div className="ug-timeline-card">
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)', textTransform: 'uppercase' }}>
              Current Version
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--ug-primary)', marginTop: 2 }}>
              v{releases[0]?.version ?? '1.0.0'}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              Rev {releases[0]?.revision ?? 1} • {formatDate(releases[0]?.completionDate)}
            </div>
          </div>

          <div className="ug-timeline-card">
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)', textTransform: 'uppercase' }}>
              Major / Minor / Patch
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--ug-text)', marginTop: 2 }}>
              {majorCount} / {minorCount} / {patchCount}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              {releases.length} Total Releases
            </div>
          </div>

          <div className="ug-timeline-card">
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)', textTransform: 'uppercase' }}>
              Total Revisions
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--ug-accent)', marginTop: 2 }}>
              {totalRevisions}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              Tracked across all versions
            </div>
          </div>

          <div className="ug-timeline-card">
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ug-muted)', textTransform: 'uppercase' }}>
              Git Branches
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--ug-success)', marginTop: 6 }}>
              main • develop • Ajit • Ancy
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ug-muted)' }}>
              Synced with GitHub
            </div>
          </div>
        </div>
      </Card>

      {/* Interactive Scrollable Timeline View */}
      <Timeline
        title="Release & Development Process Timeline"
        helpText="Filter by Major, Minor, Patch, or Other releases and toggle between Vertical and Horizontal timeline layouts. Scroll inside this panel to view full history."
        events={timelineEvents}
        defaultOrientation="vertical"
        maxBodyHeight={520}
      />

      {/* Structured Release & Revision Table */}
      <DataTable
        title="Version & Revision Register"
        data={releases}
        columns={columns}
        pageSize={8}
        exportFileName="prompt-hrms-release-history"
        actions={(row) => (
          <Button
            variant="secondary"
            size="sm"
            icon={<History size={13} />}
            onClick={() => {
              setRevTarget(row);
              setRevNote('');
              setRevDate(new Date().toISOString().slice(0, 10));
            }}
          >
            + Revision
          </Button>
        )}
      />

      {/* Log New Version Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Log New Development Version"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setNewModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" icon={<GitCommitHorizontal size={14} />} onClick={handleCreateRelease}>
              Save Version
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ug-grid-2">
            <SelectControl
              label="Release Type"
              required
              value={formType}
              onChange={(v) => handleTypeChange(String(v) as ReleaseType)}
              options={[
                { value: 'Major', label: 'Major (X.0.0 — Breaking / Milestone)' },
                { value: 'Minor', label: 'Minor (1.X.0 — New Features)' },
                { value: 'Patch', label: 'Patch (1.0.X — Bug Fix / Polish)' },
                { value: 'Other', label: 'Other (Hotfix / Docs / Infra)' },
              ]}
            />
            <TextInput
              label="Version Number"
              required
              placeholder="e.g., 1.5.0"
              value={formVersion}
              onChange={(e) => setFormVersion(e.target.value)}
            />
          </div>

          <TextInput
            label="Update / Milestone Title"
            required
            placeholder="e.g., Phase 1 — JWT Auth, Field-Level RBAC & Employee Master"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
          />

          <div className="ug-grid-3">
            <DateCalendar
              label="Date of Completion"
              required
              value={formDate}
              onChange={(iso) => setFormDate(iso || todayIso())}
            />
            <SelectControl
              label="Git Branch"
              value={formBranch}
              onChange={(v) => setFormBranch(String(v))}
              options={[
                { value: 'main', label: 'main' },
                { value: 'develop', label: 'develop' },
                { value: 'Ajit', label: 'Ajit' },
                { value: 'Ancy', label: 'Ancy' },
              ]}
            />
            <TextInput
              label="Completed By"
              value={formAuthor}
              onChange={(e) => setFormAuthor(e.target.value)}
            />
          </div>

          <TextInput
            label="Tags (comma-separated)"
            placeholder="e.g., Auth, RBAC, Employee Master"
            value={formTags}
            onChange={(e) => setFormTags(e.target.value)}
          />

          <TextArea
            label="Change Summary"
            placeholder="Describe features, fixes, or SQL/API updates completed in this version..."
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
          />
        </div>
      </Modal>

      {/* Add Revision Modal */}
      <Modal
        open={Boolean(revTarget)}
        onClose={() => setRevTarget(null)}
        title={revTarget ? `Add Revision to v${revTarget.version} (Current: Rev ${revTarget.revision})` : 'Add Revision'}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setRevTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleAddRevision}>
              Save Rev {(revTarget?.revision ?? 1) + 1}
            </Button>
          </>
        }
      >
        {revTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--ug-text-secondary)' }}>
              <strong>Previous Revisions:</strong>
              <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                {revTarget.revisions.map((rv) => (
                  <li key={rv.revNumber}>
                    <strong>Rev {rv.revNumber}</strong> ({formatDate(rv.date)} • {rv.author}): {rv.note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="ug-grid-2">
              <DateCalendar
                label="Revision Date"
                value={revDate}
                onChange={setRevDate}
              />
              <TextInput
                label="Revised By"
                value={revAuthor}
                onChange={(e) => setRevAuthor(e.target.value)}
              />
            </div>

            <TextArea
              label="Revision Notes"
              required
              placeholder="What was revised in this version?"
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
