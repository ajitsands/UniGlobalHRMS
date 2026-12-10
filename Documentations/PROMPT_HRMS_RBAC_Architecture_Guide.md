# How Role-Based Access Control (RBAC) Works in PROMPT HRMS

**Document ID:** `DOC-SEC-007`  
**Product:** PROMPT HRMS — UG Suite (`v3.1.1`)  
**Client:** UniGlobal Consultancy Services W.L.L. / Prompt Solutions  
**Engineered By:** SaNDS Lab Middle East W.L.L.  
**Date:** 10 December 2026  

---

## 1. Executive Summary

Role-Based Access Control (**RBAC**) in **PROMPT HRMS** enforces multi-company, multi-branch, module-level, action-level, and field-level security across SQL Server 2022, the `.NET 8` Web API, and the React 19 SPA.

Rather than relying solely on front-end UI hiding, **all confidential fields (Basic/Gross Salary, Allowances, Loaded Hourly Costing, IBANs), restricted documents, unauthorized menus, and sensitive dashboard widgets are filtered or masked on the `.NET 8` C# server before any JSON leaves the API**.

---

## 2. Five-Layer RBAC Enforcement Architecture

```
+-----------------------------------------------------------------------------------+
| Layer 1: Identity, Role & Multi-Tenant Branch Allocation                          |
|   dbo.AppUsers (Role, CanCustomizeTheme) + dbo.UserBranchAllocations              |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| Layer 2: Dynamic SQL Navigation Menu Filtering                                    |
|   dbo.NavigationMenus.AllowedRolesCsv -> Stripped server-side in Milestone1Service|
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| Layer 3: Live Database Permission Matrix                                          |
|   dbo.RbacRolePermissions (View, Create, Edit, Delete, Approve, Salary, Docs)     |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| Layer 4: Server-Side Data Masking & Live Dashboard Filtering (.NET 8 C# API)      |
|   Employee Salary/IBAN Masking + Restricted Docs + Payroll/Cost Widget Exclusion  |
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
| Layer 5: Controller HTTP 403 Guards & React UI Workspace Action Controls          |
|   SuperAdmin DefaultValues Guard + Dashboard Studio + Add/Edit/Delete/Approve UI  |
+-----------------------------------------------------------------------------------+
```

---

## 3. Layer-by-Layer Technical Specification

### Layer 1 — User Identity, Role Assignment & Branch Allocation

1. **`dbo.AppUsers`** (`HRMS/backend/src/HRMS.Domain/Entities/SystemEntities.cs`):
   - `StaffId` / `Email`: Primary sign-in identifiers (Password or SMS One-Time Code).
   - `Role`: Assigned system role (`SuperAdmin`, `HRManager`, `PayrollManager`, `LineManager`, or `Employee`).
   - `RoleTitle`: Display title in English/Arabic shown in the user profile header.
   - `CanCustomizeTheme` (`BIT`): Controls whether the user is permitted to open the Appearance, Color & Layout Studio inside the workspace (`CR 5.2`).
   - `PreferredBranchId`: Stores the user's starred default branch (`CR 9.2`).

2. **`dbo.UserBranchAllocations`** (`HRMS/backend/src/HRMS.Infrastructure/Services/SystemAuthConfigService.cs`):
   - Maps each user (`StaffId`) to the specific branches (`BranchId`) and parent companies (`CompanyId`) they are authorized to access.
   - **`0` Allocated Branches:** Sign-in is blocked immediately with an administrator notice (`CR 9.1.5`).
   - **`1+` Allocated Branches:** Post-login Branch Selection (`CR 9.1`) and the Header Branch Switcher Dropdown (`CR 9.2`) list **only** the branches allocated to that user. If an administrator later revokes a user's default branch allocation, `PreferredBranchId` is automatically cleared so the user must choose from their remaining valid branches.

---

### Layer 2 — Dynamic SQL Navigation Menu Filtering (`dbo.NavigationMenus`)

- Stored in SQL Server table **`dbo.NavigationMenus`** (`AllowedRolesCsv` column).
- Supported values for `AllowedRolesCsv`:
  - `*` — Accessible to all authenticated roles.
  - Comma-separated role names — e.g. `SuperAdmin,HRManager,PayrollManager` or `SuperAdmin`.
- **Server-Side Enforcement (`Milestone1Service.GetNavigationTreeAsync`):**
  - When the SPA loads `GET /api/v1/navigation?role={role}&staffId={staffId}`, the C# service filters `dbo.NavigationMenus` against the user's role (`SuperAdmin` always retains full menu visibility).
  - Unauthorized items (such as *Loaded Hourly Costing*, *Bulk Spreadsheet Import*, *Dynamic Menu Builder*, and *Application Settings*) are stripped **on the server** before the JSON payload reaches the browser.
- **Live Admin Configuration:**
  - `SuperAdmin` can update `AllowedRolesCsv` live from **Development -> Dynamic Menu Builder** without redeployment.

---

### Layer 3 — Database-Driven Permission Matrix (`dbo.RbacRolePermissions`)

Stored in **`dbo.RbacRolePermissions`** and configurable live under **Employees & Org -> Org Structure & RBAC** (`GET` / `PUT /api/v1/milestone1/rbac`):

| System Role | View | Create | Edit | Delete | Approve | View Confidential Salary | Access Restricted Docs | Operational Scope |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`SuperAdmin`** *(Locked)* | Yes | Yes | Yes | Yes | Yes | **Yes** | **Yes** | Full platform governance, Default Values, Menu Builder, Theme Lock, all companies/branches allocated |
| **`HRManager`** | Yes | Yes | Yes | No | Yes | **Yes** | **Yes** | Employee Master onboarding/editing, Bulk Import, Document Vault, Dashboard Studio, HR approvals |
| **`PayrollManager`** | Yes | No | Yes | No | Yes | **Yes** | **Yes** | Salary structures, GOSI/SIO, LMRA, Loaded Hourly Costing, WPS & Payroll verification |
| **`LineManager`** | Yes | No | No | No | Yes | **No** *(Masked)* | **No** *(Hidden)* | View team profiles & attendance/leave/profile approvals **without seeing confidential salaries (`Req 3.8.01`)** |
| **`Employee`** | Yes | No | No | No | No | **No** *(Masked)* | **No** *(Hidden)* | Employee Self-Service (ESS), own profile change requests, policy acknowledgement, non-confidential docs |

> **Anti-Lockout Safeguard:** In `Milestone1Service.SaveRbacMatrixAsync`, `SuperAdmin` confidential salary and restricted document flags are locked to `true` in C# code so an administrator cannot accidentally revoke `SuperAdmin` access.

---

### Layer 4 — Server-Side Data Masking & Dashboard Filtering (`.NET 8` API)

1. **Employee Master Salary & Bank Masking (`Req 3.8.01` — `Milestone1Service.GetEmployeesAsync`):**
   - Calls `CanRoleViewSalaryAsync(viewerRole)` against `dbo.RbacRolePermissions`.
   - When `CanViewConfidentialSalary == false` (`LineManager` and `Employee`):
     - `SalaryConfidentialMasked` is set to `true`.
     - `BasicSalaryBhd`, `HousingAllowanceBhd`, `TransportAllowanceBhd`, `OtherAllowanceBhd`, `GrossMonthlySalaryBhd`, `LoadedHourlyRateBhd`, and `AnnualAirTicketAllowanceBhd` are returned as **`null`** from the C# API.
     - `IbanNumber` is masked on the server (`BH67••••••••8821`).

2. **Confidential Document Vault Filtering (`Milestone1Service.GetDocumentsAsync`):**
   - Any document row marked `IsConfidential = 1` (e.g., signed salary offer letters, disciplinary records, executive contracts) is excluded at the Entity Framework SQL `WHERE` clause (`q = q.Where(d => !d.IsConfidential)`) when the caller lacks confidential permission.

3. **Live Dashboard Widget & Scope Gating (`CR 11.1` — `Milestone1Service.GetResolvedDashboardAsync`):**
   - `GET /api/v1/dashboard` receives `companyId`, `branchId`, `businessUnitId`, and `role` (resolved via `X-User-Role`).
   - Roles without `CanViewConfidentialSalary` (`LineManager`, `Employee`) have all payroll and loaded-cost widgets (`KPI_MONTHLY_PAYROLL_BHD`, `KPI_AVG_LOADED_HOURLY_BHD`, `CHART_LOADED_COST_BY_BU`) **removed on the server**.
   - `Employee` role additionally excludes corporate multi-CR charts (`CHART_HEADCOUNT_BY_CR`) and cannot select the `"All Active Companies & Branches"` scope filter.

---

### Layer 5 — API Controller Guards & React UI Action Controls

| Feature / Endpoint | Enforcement Mechanism | Permitted Roles |
| :--- | :--- | :--- |
| `PUT /api/v1/default-values` | `AuthAndConfigController.IsCallerSuperAdminAsync` verifies `X-User-Role` / `dbo.AppUsers` -> returns `HTTP 403 Forbidden` if not `SuperAdmin` | `SuperAdmin` only |
| `OTP_TESTING_DISPLAY_ENABLED` | Filtered out of `GET /api/v1/public-config` & `GET /api/v1/default-values`, blocked on `PUT`, and forced `false` when `ASPNETCORE_ENVIRONMENT=Production` | Locked out of UI for all roles |
| Global Corporate Theme Lock | Appearance Studio `"Save Global Corporate Defaults"` / `"Lock Theme"` | `SuperAdmin` only |
| Personal Theme Customizer | Header `"Customize"` button rendered only when `user.CanCustomizeTheme == true` | Per-user `CanCustomizeTheme` flag |
| Dashboard KPI / Graph Studio | `+ Add KPI`, `+ Add Custom Graph`, Edit & Delete block buttons (`canManageWidgets`) | `SuperAdmin`, `HRManager` |
| Employee & Document Actions | `Add Employee`, `Edit`, `Delete`, `Approve Request`, and `"Restricted (RBAC)"` salary badges bound to live `dbo.RbacRolePermissions` | Controlled live by `dbo.RbacRolePermissions` |

---

## 4. Database Tables & Key Source Files Reference

### SQL Server Tables Participating in RBAC
1. `dbo.AppUsers` — User accounts, `Role`, `CanCustomizeTheme`, `PreferredBranchId`, `IsActive`.
2. `dbo.UserBranchAllocations` — Per-user authorized `CompanyId` & `BranchId` mappings (`IsDefault`).
3. `dbo.RbacRolePermissions` — Live permission flags (`CanView`, `CanCreate`, `CanEdit`, `CanDelete`, `CanApprove`, `CanViewConfidentialSalary`, `CanAccessRestrictedDocs`) per role.
4. `dbo.NavigationMenus` — Dynamic menu hierarchy with `AllowedRolesCsv` role whitelist.
5. `dbo.DashboardWidgets` & `dbo.UserDashboardLayouts` — Global widgets filtered by RBAC sensitivity + per-user Bento arrangement.
6. `dbo.AuditLogs` — Immutable audit trail recording `UpdatedBy`, timestamp, entity, and change payload via `SaveChangesWithAuditAsync`.

### Primary Source Code Files
- **Domain Entities:**
  - `HRMS/backend/src/HRMS.Domain/Entities/SystemEntities.cs`
  - `HRMS/backend/src/HRMS.Domain/Entities/Milestone1Entities.cs`
- **Backend RBAC & Auth Services:**
  - `HRMS/backend/src/HRMS.Infrastructure/Services/SystemAuthConfigService.cs`
  - `HRMS/backend/src/HRMS.Infrastructure/Services/Milestone1Service.cs`
- **Backend API Controllers:**
  - `HRMS/backend/src/HRMS.API/Controllers/AuthAndConfigController.cs`
  - `HRMS/backend/src/HRMS.API/Controllers/Milestone1AndPlatformController.cs`
- **Frontend UI Enforcement:**
  - `HRMS/frontend/src/App.tsx`
  - `HRMS/frontend/src/common-controls/layouts/AppShell.tsx`
  - `HRMS/frontend/src/pages/CustomizableDashboardPage.tsx`
  - `HRMS/frontend/src/pages/Milestone1WorkspacePages.tsx`
  - `HRMS/frontend/src/pages/ApplicationSettingsPage.tsx`

---

## 5. Administrator Guide — Managing Roles & Permissions Live

1. **Assigning a User's Role, Theme Permission & Allocated Branches:**
   - Open **Application Settings -> Users & Branch Allocation** (as `SuperAdmin`).
   - Assign the user's `Role` (`SuperAdmin`, `HRManager`, `PayrollManager`, `LineManager`, `Employee`), toggle `CanCustomizeTheme`, and allocate one or more Company Branches.
2. **Updating Action & Salary/Document Visibility per Role:**
   - Open **Employees & Org -> Org Structure & RBAC -> Role Permission Matrix (RBAC)**.
   - Toggle `View`, `Create`, `Edit`, `Delete`, `Approve`, `Confidential Salary`, or `Restricted Docs` for any role and click **Save RBAC Matrix**. Changes take effect immediately on the next API request.
3. **Controlling Which Menus Appear for Each Role:**
   - Open **Development -> Dynamic Menu Builder**.
   - Edit any menu item's **Allowed Roles CSV** (e.g. `*` for everyone, or `SuperAdmin,HRManager`) and save.
