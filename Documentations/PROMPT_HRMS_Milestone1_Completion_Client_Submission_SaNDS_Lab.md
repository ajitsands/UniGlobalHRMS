# PROMPT HRMS — Milestone 1 (`D-HRMS-M1`) Completion & UAT Submission Dossier

**Document ID:** `DOC-M1-SUBMIT-2026`  
**Milestone Reference:** Deliverable `D-HRMS-M1` — Core Architecture, Entity Master & Loaded Hourly Labour Rate Schema  
**Product:** PROMPT HRMS — UniGlobal Suite (`v3.3.0`)  
**Prepared For (Client):** UniGlobal Consultancy Services W.L.L. / Prompt Solutions  
**Prepared By (Engineering Partner):** SaNDS Lab Middle East W.L.L.  
**Submission Date:** 15 December 2026  

---

## 1. Executive Summary

**Milestone 1 (`D-HRMS-M1`)** of **PROMPT HRMS (UniGlobal Suite)** has been completed, verified, and deployed in readiness for Client User Acceptance Testing (**UAT**) and formal Milestone 1 sign-off.

Built on a modular Clean Architecture (**ASP.NET Core 8 Web API**, **EF Core + Dapper**, **SQL Server 2022**, and a bilingual **React 19 / TypeScript** SPA), Milestone 1 establishes the multi-entity organizational foundation, bilingual Employee Master & configuration registries, document expiry & versioning lifecycle, role-based access & audit governance, bulk CSV validation/import pipeline, and the **Loaded Hourly Labour Rate API** for PROMPT ERP / CRM integration.

---

## 2. Milestone 1 (`D-HRMS-M1`) SLA Acceptance Gates

| Acceptance Criterion (SLA `D-HRMS-M1`) | Delivery Verification | Status |
|---|---|---|
| **Core Architecture & SQL Server 2022 Schema** | Modular `.NET 8` solution (`Domain`, `Application`, `Infrastructure`, `API`), idempotent startup DDL (`Program.cs`), OpenAPI/Swagger (`/swagger`), and SQL health check (`/api/v1/health`) | **Verified & Live** |
| **Client HR Sign-Off on Employee Master Schema** | Unified bilingual Employee Master across Bahrain & Kuwait jurisdictions, GOSI/SIO & LMRA tracking, contracts, air ticket policy, emergency contacts, qualifications, medical insurance, bank/IBAN, and linked Master Configurations | **Ready for UAT Sign-Off** |
| **Bulk Employee Spreadsheet Validator Execution** | Downloadable 23-column UTF-8 BOM CSV template, RFC-4180 quote-aware parser, row-by-row database integrity validation, downloadable `.csv` error report, and commit to SQL Server | **Verified & Live** |
| **Loaded Hourly Labour Rate API Publication** | 3-decimal statutory hourly cost engine (`Base + Allowances + EOSB + Leave + Air Ticket + Employer SIO/PIFSS + LMRA Fee ÷ Standard Monthly Hours`) published at `/api/v1/milestone1/loaded-rates` and `/loaded-rates/{employeeCode}` | **Verified & Live** |

---

## 3. Delivered Scope & Functional Modules

### 3.1 Multi-Entity Organization Hierarchy & Cost Centres (`Req 3.6.01`, `3.6.04`, `3.6.05`)
- **4 Legal Entities / Commercial Registrations (CRs)** and **Multi-Branch Operations** with explicit branch allocation per user (`UserBranchAllocations`) and branch switcher in the header.
- **5 Business Units (Profit Centres)** and expandable Unit / Department CRUD (`POST/DELETE /api/v1/milestone1/business-units`, `departments`) without code changes.
- **Function Class Management (`3.6.01`):** Support for *Front Line*, *Shared Back Office*, and *Operations / Manufacturing* classifications (`milestone1/function-classes`).

### 3.2 Dual Authentication, Application Users & Service Portal Policy
- **Password + SMS One-Time Code (OTP)** sign-in flows with bilingual Sign-In screens (`English LTR` & `Arabic RTL`) and mandatory Branch Selection for first-time or unassigned-default users.
- **User vs. Employee Separation:** Application Users (`dbo.AppUsers`) enforce verification against Employee Master (`dbo.Employees`), preventing duplicate user creation and auto-fetching name, email, and OTP mobile via type-ahead or collapsed searchable Accordion.
- **Configurable Service Portal Access Mode (`ServicePortalAccessMode`):** SuperAdmin policy choosing between **All Employees by Default** (`AllByDefault`) or **Individual Permission** (`IndividualPermission`), synchronized via `HasServicePortalAccess` and enforced at sign-in and ESS.

### 3.3 Unified Employee Master & Master Configuration Integration (`Req 3.1.08–3.1.13`)
- **Master Configuration Tables & CRUD:**
  - `dbo.MasterNationalities` *(auto-sets GCC National status and Bahrain/Kuwait jurisdiction)*
  - `dbo.MasterJobTitles` *(English/Arabic titles, Function Class, and suggested Grade)*
  - `dbo.MasterGrades` *(pay bands and grade definitions)*
  - `dbo.MasterAllowances` *(standardized allowances with **`ApplicableDuringLeave`** policy rules)*
  - `dbo.MasterGradeAllowances` *(Grade-based allowance rates with automatic fallback to `MasterAllowances.DefaultAmountBhd` whenever a grade rule is not configured)*
  - `dbo.EmployeeAllowanceItems` *(itemized allowances per employee rolling into category totals)*
- **Comprehensive Statutory & HR Fields:** Bahrain GOSI/SIO & Kuwait PIFSS applicability, LMRA permit number/expiry/monthly fee, air ticket frequency (`0–3` years), cabin class, sector & allowance, employment contract dates & probation tracking, emergency contacts, qualifications/experience, medical insurance, WPS IBAN, policy acknowledgement, and full chronological Employee Timeline (`3.1.11`).

### 3.4 Document Versioning, Expiry Tracking & ESS Change Requests (`Req 3.1.01`, `3.1.03`, `3.1.05–3.1.07`)
- Supports **Employee & Dependant** statutory and HR documents (`CPR / Civil ID`, `Passport`, `Visa / Residence`, `LMRA Work Permit`, `GOSI / SIO`, `Contract`, `Medical`, plus custom `"Other"` document titles and `Avl` availability flag).
- Automatic document **versioning** preserving previous versions (`VersionNumber`, `PreviousVersionId`, `IsCurrentVersion`), expiry severity indicators (`Expired`, `Critical`, `ExpiringSoon`, `Valid`), renewal cost/status tracking, restricted confidentiality flag (`3.8.07`), and file attachments.
- **Self-Service Profile Change Requests (`3.1.01`):** Employees submit profile update requests routed to HR/Admin Approve/Reject queues with full audit history.

### 3.5 Bulk Employee Spreadsheet Validator & Importer (`Req 3.1.10`)
- **Downloadable CSV Template (`UniGlobal_Employee_Bulk_Upload_Template.csv`):** Pre-populated with active CR, Branch, Business Unit, Department, Nationality, Job Title, Grade, and allowance columns (23 columns).
- **Pre-Commit Validation & Reporting:** Validates duplicates, email syntax, date formats, org/branch foreign keys, GCC rules, salary values, and IBAN length—producing an interactive row/column error grid and downloadable `.csv` error report prior to DB commit.

### 3.6 Loaded Hourly Labour Rate Engine & REST API (`D-HRMS-M1`)
- Calculates full monthly & hourly employer cost per employee across Bahrain (`SIO` 12% GCC / 3% Expat + `LMRA` fee + Art. 116 EOSB accrual) and Kuwait (`PIFSS` 11.5% Kuwaiti + Art. 51 EOSB accrual), plus leave accrual and air ticket cycle accrual (`12 × TicketYears`).
- Consumed internally via `LoadedHourlyRatesPage` (filterable by Business Unit & Jurisdiction with CSV export) and externally by **PROMPT CRM & Project Tracker** via `GET /api/v1/milestone1/loaded-rates` and `/loaded-rates/{employeeCode}`.

### 3.7 Security, Field-Level RBAC & Audit Trail (`Req 3.8.01`, `3.8.02`, `3.8.05`, `3.8.07`)
- **Database-Driven RBAC Matrix (`dbo.RbacRolePermissions`):** Server-side enforcement of View/Create/Edit/Delete/Approve rights, **Field-Level Confidential Salary Masking** (automatically masks salary/IBAN/payroll KPIs for non-authorized roles), and **Restricted Document Isolation**.
- **Comprehensive Auditability:** Automatic EF Core change tracking in `dbo.DataAuditLogs` (Old/New JSON snapshots with large attachment/logo redaction), `dbo.UserInteractionLogs`, and in-app **Audit & Logs** viewer (`LiveDataAuditPage`).

### 3.8 Platform Governance, Dynamic Dashboard & Corporate Branding
- **Dynamic SQL Menus:** Database-driven navigation tree with Admin Menu Builder and per-user drag-and-drop reordering.
- **Customizable Bento Dashboard (`dash_sp*` / `dash_view*`):** Responsive multi-device grid supporting built-in live metrics, custom series, and dynamic SQL Server Stored Procedures (`dash_sp*`) and Views (`dash_view*`) with live preview in Widget Studio.
- **SuperAdmin Company Logo Scope:** Configurable corporate logo applied to **Inner Pages Only** or **Both Inner Pages & Login Pages**.
- **Scrollable Release & Process Timeline:** Built-in change log (`v1.0.0` through `v3.3.0`) with bounded scrollable history.

---

## 4. Roadmap Alignment — Items Scheduled for Milestones 2–4

In strict accordance with the agreed **Module SLA Delivery Schedule**, the following related capabilities span subsequent milestones:

| Req Ref | Capability Description | Target Milestone per SLA | Milestone 1 Coverage |
|---|---|---|---|
| `3.1.02` | Employee self-service Payslip & dynamic HR Letter generation/downloads | **Milestone 3 & Milestone 4** | Document & attachment downloads are live; generated payslips/letters arrive in M3/M4 |
| `3.1.04` | Automated scheduled Email/SMS expiry notifications & escalations | **Milestone 4** | Real-time expiry statuses & `dash_sp_DocumentComplianceAlerts` live; Hangfire notification job scheduled in M4 |
| `3.6.02` / `3.6.03` | 5 Business Unit shared back-office overhead GL apportionment & transfer workflows | **Milestone 4** | BU/Dept hierarchy & full audit history live; cost allocation engine arrives in M4 |
| `3.8.03` / `3.8.04` / `3.8.06` | Workflow delegation rules, formal PDPL consent/retention workflows & 4-eyes payroll run lock | **Milestones 2–4** | RBAC matrix & dual-check foundation established in M1 |
| *Hardening* | Full JWT Bearer token validation middleware on API endpoints | **Pre-Go-Live Security Gate** | Planned alongside Milestone 2/production hardening |

---

## 5. Technical Verification & Live Environment Summary

- **Codebase & Packaging Verified (15 Dec 2026):**
  - Backend `.NET 8` `Release` and `Debug` builds passed with **0 Warnings, 0 Errors**.
  - Frontend `TypeScript` typecheck & `Vite` production bundle passed with **0 Errors**.
  - Git commit `b4b4f8c` pushed cleanly to `origin/main` (`https://github.com/ajitsands/UniGlobalHRMS.git`).
- **Database Schema Automated:** All DDL scripts, Master Configuration seeds (`12` Nationalities, `7` Job Titles, `6` Grades, `5` Allowances, `12` Grade-Allowance Matrix rules), and `4` `dash_sp_*` + `4` `dash_view_*` objects execute idempotently at API startup.

---

## 6. Client UAT Sign-Off

| Role / Organization | Name | Signature | Date |
|---|---|---|---|
| **Client Sponsor (UniGlobal / Prompt Solutions)** | _________________________ | _________________________ | ____ / ____ / 2026 |
| **HR / Operations Lead (Client UAT)** | _________________________ | _________________________ | ____ / ____ / 2026 |
| **Project Manager (SaNDS Lab Middle East W.L.L.)** | _________________________ | _________________________ | ____ / ____ / 2026 |
