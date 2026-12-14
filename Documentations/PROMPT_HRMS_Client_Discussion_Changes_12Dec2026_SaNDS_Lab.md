# PROMPT HRMS — Client Discussion Change Implementation Document (12 December 2026)

**Document ID:** `DOC-CR-20261212`  
**Version:** `1.0` (`Releases v3.2.0 & v3.3.0`)  
**Product:** PROMPT HRMS — UniGlobal Suite  
**Client:** UniGlobal Consultancy Services W.L.L. / Prompt Solutions  
**Engineered By:** SaNDS Lab Middle East W.L.L.  
**Discussion Date:** 12 December 2026  
**Completion & Local Verification Date:** 14 December 2026  

---

## 1. Executive Summary

This document records all functional enhancements, architectural updates, database additions, and UI/UX refinements agreed upon during the **12 December 2026 client team discussion** and delivered in **PROMPT HRMS** across Releases **v3.2.0** and **v3.3.0**.

Every item below has been implemented across the **SQL Server** schema, the **.NET 8 Web API**, and the **React 19 / TypeScript** frontend, compiled with zero errors, and verified against the local `.\SQLEXPRESS` (`UniGlobalHRMS`) environment.

---

## 2. Change Register Overview

| # | Area / Module | Change Summary | Release | Status |
|---|---|---|---|---|
| 1 | **Application Settings (Tab 6)** | Separate **Application Users** from Employee Master; remove auto-default branch selection; enforce Employee Master lookup & duplicate check with collapsed searchable Accordion | `v3.2.0` | Completed & Verified |
| 2 | **Release & Process Timeline** | Make the Release & Development Process Timeline container internally scrollable (`maxBodyHeight={520}`) | `v3.3.0` | Completed & Verified |
| 3 | **Employee Login & Service Portal Access** | Configurable global policy (`AllByDefault` vs `IndividualPermission`), per-user/employee permission switches, enforced on login & ESS | `v3.3.0` | Completed & Verified |
| 4 | **Dashboard — Custom KPIs (`dash_sp*` / `dash_view*`)** | Auto-discover SQL Server `dash_sp*` SPs & `dash_view*` Views, live preview in Widget Studio, parameter filtering & auto-mapping | `v3.3.0` | Completed & Verified |
| 5 | **Employee Bulk Upload** | Downloadable UTF-8 CSV template pre-filled with valid codes + RFC-4180 quote-aware & header-mapped CSV upload parser | `v3.3.0` | Completed & Verified |
| 6 | **Application Settings — Company Logo** | SuperAdmin-only custom logo upload, reset to default, and display scope (`Inner Pages Only` vs `Both Inner & Login Pages`) | `v3.3.0` | Completed & Verified |
| 7 | **Employee Master — Master Configurations** | Linked dropdowns for **Nationality**, **Job Title**, **Grade**, and **Allowances** (including **`Applicable During Leave`** policies) + Master Config CRUD UI | `v3.3.0` | Completed & Verified |

---

## 3. Detailed Specification of Implemented Changes

### 3.1 Application Users Separation & Employee Master Lookup (`v3.2.0`)
- **Terminology Clarification (`Tab 6`):** Renamed employee-user actions in **Application Settings → Active Companies, Branches & Application Users** from *Add/Assign Employees* to **Add User** / **Assign Users** (`Add New Application User`), separating login credentials (`dbo.AppUsers`) from HR Personnel Records (`dbo.Employees`).
- **Explicit Default Branch Selection:** Removed automatic default branch pre-selection when assigning branches or adding users so admins and users explicitly designate a default branch only when needed.
- **Employee Master Verification & Duplicate Guard:**
  - Creating a new user validates whether the Staff ID already exists in `dbo.AppUsers` (blocking duplicate login accounts).
  - Verifies the Employee Code exists in `dbo.Employees`; if missing, prompts the admin to create the Employee Master record first.
  - Matching Employee Master codes automatically populate **English Name**, **Arabic Name**, **Corporate Email**, **Mobile Number (for OTP)**, and **Job Title**.
- **Searchable Accordion Lookup:** Added a **collapsed-by-default** Accordion (`Search & Select Employee from Employee Master`) with type-ahead filtering so large workforces do not clutter the modal.

---

### 3.2 Scrollable Release & Development Process Timeline (`v3.3.0`)
- Added `maxBodyHeight?: number | string` to `TimelineProps` in `Timeline.tsx` (`overflowY: 'auto'`, `paddingInlineEnd: 14`).
- Configured `<Timeline maxBodyHeight={520} ... />` in `ReleaseTimelinePage.tsx` and logged releases `3.2.0` and `3.3.0` so growing revision logs remain compact inside a scrollable card body.

---

### 3.3 Employee Login & Employee Service Portal (ESS) Access Control (`v3.3.0`)
- **SuperAdmin Global Access Policy (`dbo.AppUiSettings.ServicePortalAccessMode`):**
  - Configurable in **Application Settings → Tab 3 (Session Auto-Lock & Governance)**:
    1. **All Employees Receive Access by Default (`AllByDefault`)** — default setting allowing all active employees to use Self-Service.
    2. **Granted Individually Per User Permission (`IndividualPermission`)** — restricts Self-Service / employee portal access strictly to users/employees explicitly permitted.
- **Per-User & Employee Synchronization (`HasServicePortalAccess`):**
  - Added `HasServicePortalAccess` column on both `dbo.AppUsers` and `dbo.Employees`. Saving a user in Tab 6 or an employee in Employee Master keeps both tables synchronized.
  - Added **Allow Employee Service Portal Access (ESS)** toggle in Add/Edit Application User modal and in Employee Master Tab 1, plus `Portal Allowed` / `Portal Denied` status badges in the Tab 6 users table.
- **Enforcement:** Under `"IndividualPermission"`, `Employee`-role accounts without portal permission receive `HTTP 403 Forbidden` on password/OTP login (`SystemAuthConfigService`) and are gated in `DocumentsAndSelfServicePage` ESS actions.

---

### 3.4 Dashboard — Custom KPIs & Graphs from `dash_sp*` and `dash_view*` (`v3.3.0`)
- **Naming Convention & Automatic SQL Server Discovery:**
  - `GET /api/v1/dashboard/db-objects` (`GetDashboardDbObjectsAsync`) queries SQL Server `sys.procedures` for non-system procedures prefixed **`dash_sp`** (and extracts their `sys.parameters`) and `sys.views` for views prefixed **`dash_view`**.
  - Any new `dash_sp*` stored procedure or `dash_view*` view created later in SSMS appears automatically in the Dashboard Widget Studio without application code changes.
- **4 Predefined Views & 4 Predefined Stored Procedures Auto-Created on Startup (`Program.cs`):**
  - **Stored Procedures** *(accepting optional `@CompanyId INT = NULL, @BranchId INT = NULL, @BusinessUnitId INT = NULL`)*:
    - `dbo.dash_sp_ActiveWorkforceSummary`
    - `dbo.dash_sp_PayrollAndCostOverview`
    - `dbo.dash_sp_DocumentComplianceAlerts`
    - `dbo.dash_sp_HeadcountByBusinessUnit`
  - **Views:**
    - `dbo.dash_view_ActiveEmployeesByNationality`
    - `dbo.dash_view_HeadcountByGrade`
    - `dbo.dash_view_MonthlyAllowanceBreakdown`
    - `dbo.dash_view_ExpiringDocumentsSummary`
- **Live Widget Studio Preview & Auto-Mapping:**
  - Selecting a `SP (dash_sp): ...` or `View (dash_view): ...` data source calls `GET /api/v1/dashboard/db-objects/preview` and displays live row count, trend summary, and mapped data points before saving.
  - Dashboard filters (`CompanyId`, `BranchId`, `BusinessUnitId`) bind automatically to SP parameters (`@CompanyId`, `@BranchId`, `@BusinessUnitId`).
  - Result columns map automatically: `Value`/`KpiValue`/`MetricValue`/`Amount`/`Total`/`Count` (or first numeric column) → KPI/Series values; `Label`/`Category`/`Name`/`Title`/`GroupName` → labels; `TrendText`/`Trend`/`Subtitle`/`Description`/`Note` → KPI trend text.

---

### 3.5 Employee Bulk Upload — CSV Template & RFC-4180 Upload Parser (`v3.3.0`)
- **Downloadable CSV Template:** Added **Download CSV Template** in **Employees & Org → Bulk Spreadsheet Import** generating `UniGlobal_Employee_Bulk_Upload_Template.csv` (UTF-8 BOM) pre-populated with live company, branch, business unit, department, nationality, job title, and grade codes.
- **Template Columns (23 Columns):** `EmployeeCode, FirstName, LastName, FullNameAr, Email, MobileNumber, Nationality, Jurisdiction, CprOrCivilId, PassportNumber, CompanyCode, BranchCode, BusinessUnitCode, DepartmentCode, FunctionClass, JobTitle, Grade, JoiningDate, BasicSalaryBhd, HousingAllowanceBhd, TransportAllowanceBhd, OtherAllowanceBhd, IbanNumber`.
- **Upgraded CSV Parser:** Replaced naive comma splitting with an RFC-4180 parser (`splitCsvLineRfc4180`) supporting quoted text/commas and case-insensitive header mapping across both uploaded `.csv` files and pasted spreadsheet rows.

---

### 3.6 Application Settings — SuperAdmin Company Logo Configuration (`v3.3.0`)
- **SuperAdmin Controls (Application Settings → Tab 3):**
  - Upload custom corporate logo (`PNG`, `JPG`, `SVG`, or `WEBP` up to `2 MB`) persisted in `dbo.AppUiSettings` (`CompanyLogoBase64`, `CompanyLogoFileName`, `CompanyLogoScope`).
  - Live logo preview + **Reset Default Logo** action to restore the default PROMPT vector branding.
  - **Logo Display Scope:**
    - **`InnerOnly` (Inner Pages Only):** Replaces navbar, mobile drawer, and session lock logos while preserving the default PROMPT logo on Login / Branch Selection screens.
    - **`BothInnerAndLogin` (Both Inner & Login Pages):** Displays the uploaded corporate logo across both inner application pages and Login / Branch Selection screens (exposed cleanly via `/api/v1/public-config`).

---

### 3.7 Employee Master — Master Configuration Integration & Allowances Leave Policy (`v3.3.0`)
- **New SQL Server Master Tables (`Program.cs`):**
  - `dbo.MasterNationalities` *(Code, Name, Country, `IsGccNational`, `DefaultJurisdiction`)*
  - `dbo.MasterJobTitles` *(Job Code, English/Arabic Title, Function Class, Default Grade)*
  - `dbo.MasterGrades` *(Grade Code, Name EN/AR, Min/Max Basic BHD)*
  - `dbo.MasterAllowances` *(Code, Name EN/AR, Category `Housing`/`Transport`/`Other`, Default Amount, **`ApplicableDuringLeave`**, Leave Policy Note)*
  - `dbo.EmployeeAllowanceItems` *(Links each employee to selected `MasterAllowances` with custom amount & leave policy flag)*
- **Master Configurations Manager UI & Endpoints:**
  - Full Add / Edit / Delete CRUD endpoints (`GET/POST/DELETE /api/v1/milestone1/master-configs/...`) and management tabs inside both **Employee Master & Directory** (`Tab 3`) and **Org Structure & RBAC** (`Tab 3`).
- **Employee Master Modal Integration:**
  - **Nationality Dropdown:** Linked to `MasterNationalities`; selecting a nationality automatically sets **GCC National** and **Statutory Jurisdiction**.
  - **Job Title Dropdown:** Linked to `MasterJobTitles`; populates Arabic title, Function Class, and suggested Grade on new records.
  - **Grade Dropdown:** Linked to `MasterGrades` displaying configured salary bands.
  - **Allowances Builder:** Attach standardized allowances from `MasterAllowances`, customize monthly BHD amounts, view live **`Applicable During Leave: Yes / No`** badges, and auto-calculate Housing, Transport, and Other allowance category totals.

---

## 4. Database Schema Additions Summary

All schema updates run automatically and idempotently on `.NET 8` API startup (`Program.cs`):

1. **Altered Tables (`COL_LENGTH` guarded):**
   - `dbo.AppUiSettings`: Added `CompanyLogoBase64`, `CompanyLogoFileName`, `CompanyLogoScope`, `ServicePortalAccessMode`
   - `dbo.AppUsers`: Added `HasServicePortalAccess`
   - `dbo.Employees`: Added `HasServicePortalAccess`
2. **Created & Seeded Master Tables:** `MasterNationalities` (12 rows), `MasterJobTitles` (7 rows), `MasterGrades` (6 rows), `MasterAllowances` (5 rows), `EmployeeAllowanceItems` (backfilled from existing allowances).
3. **Created / Altered SQL Views & Stored Procedures:** `dash_view_*` (4 views) and `dash_sp_*` (4 stored procedures).

---

## 5. Build & Verification Evidence (14 December 2026)

- **Backend Release & Debug Builds:** `dotnet build HRMS.sln` (`Release` and `Debug`) — **0 Warnings, 0 Errors**.
- **Frontend Typecheck & Vite Build:** `npx tsc --noEmit` & `npm run build` (`vite build`) — **0 Errors**, bundle synced to `HRMS.API/wwwroot` and `publish-linux/wwwroot`.
- **SQL Server (`.\SQLEXPRESS` / `UniGlobalHRMS`) Verification:** Confirmed presence of all 4 `dash_sp_*` SPs, 4 `dash_view_*` Views, and 4 `Master*` tables.
- **Live HTTP Endpoint Smoke Checks (`http://127.0.0.1:5050`):**
  - `GET /api/v1/dashboard/db-objects` returned 8 DB objects.
  - `GET /api/v1/dashboard/db-objects/preview?sourceKey=DB_SP:dash_sp_ActiveWorkforceSummary` returned `kpiFormattedValue: "12"`, `kpiTrendText: "10 Bahrain • 2 Kuwait • 7 GCC"`.
  - `GET /api/v1/milestone1/master-configs` returned 12 Nationalities, 7 Job Titles, 6 Grades, and 5 Allowances.
