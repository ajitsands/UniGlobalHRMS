# PROMPT HRMS — Prototype Change Requests Completion & Official Response

- **Prepared by:** SaNDS Lab Middle East W.L.L.
- **Prepared for:** UniGlobal Consultancy Services W.L.L. / Prompt Solutions
- **Reference Document:** `PROMPT_HRMS_Prototype_Change_Requests_SaNDS_Lab.pdf` (29 November 2026)
- **Completion Release:** **`v2.0.0` (`2026-12-02`)** — Live at `https://prompthrms.sandslab.com`

---

## 1. Responses to Open Questions (Page 19)

### 1.1 What does `"CR"` in `"ADMIN-01 • CR-102401"` in the profile menu mean (Item 5.3)?
- **Response:** `"CR-102401"` represented the Bahrain **Commercial Registration (CR)** number of the company. We agree that Commercial Registration is company-level information rather than a personal user attribute.
- **Completed Action:** `"CR-102401"` has been **removed from the Profile Menu**. The Profile Menu now displays `{StaffId} · {ActiveBranchName}` (e.g., `ADMIN-01 · HQ Manama`), while the selected **Company & Branch** (`UniGlobal Consultancy Services W.L.L. · HQ Manama`) appears cleanly in the top Application Header after sign-in (per Item 5.1.5).

### 1.2 Confirmation of Server-Side Masking & OTP Delivery (Items 3.1 & 3.2)
- **Server-Side Masking Confirmation:** **Confirmed and implemented on the `.NET 8` API server** (`POST /api/v1/auth/otp/identify` in `SystemAuthConfigService.cs`). Full `StaffId`, `MobileNumber`, and `Email` are **never transmitted to the browser**:
  - **Staff ID:** Only the last 3 characters are visible (`XXXXX012`).
  - **Registered Mobile:** Country code loaded from `dbo.SystemDefaultValues` (`+973`) + only the last 3 digits visible (`+973 XXXXX456`). If no mobile number is registered on the staff record in SQL Server, the API returns *"No mobile number is registered on your staff record. Please contact HR or use Password sign-in."* and blocks OTP generation.
  - **Registered Email:** Partially masked on the server (`aj***@u******.bh`).
- **OTP Display During UAT Testing vs. Production (Item 3.2):**
  - The hardcoded demo auto-fill badge has been removed, and random 6-digit OTPs are generated on the server and stored in SQL Server (`dbo.UserOtpChallenges`).
  - **UAT Testing vs. Production Policy:** Controlled by the database flag `OTP_TESTING_DISPLAY_ENABLED` in `dbo.SystemDefaultValues` (editable in *Application Settings → 5. Default Values Table*):
    - **During UAT Testing (`OTP_TESTING_DISPLAY_ENABLED = true`):** The generated OTP is shown in a clearly labeled **UAT Testing Mode** indicator so testers can verify the 3-step flow end-to-end before telecom/SMTP credentials are connected.
    - **In Production (`OTP_TESTING_DISPLAY_ENABLED = false`):** With zero code changes, setting this database value to `false` omits the OTP completely from HTTP responses and dispatches the 6-digit code **exclusively via the configured SMS Gateway or from the server to the staff member's Registered Email address**, where the user checks their SMS/Email inbox and enters the code.

### 1.3 Completeness of Default Values Table (`dbo.SystemDefaultValues` — Item 4.1)
- **Response:** Confirmed. All 11 items listed in Section 4.1 are stored in SQL Server table **`dbo.SystemDefaultValues`**, plus additional keys (`COMPANY_NAME`, `PRODUCT_NAME`, `COPYRIGHT_SEPARATOR`, `SIGNIN_HERO_EYEBROW`, `SIGNIN_HERO_HEADLINE`, `SIGNIN_HERO_SUBLINE`, `DEFAULT_BRAND_GRADIENT_END`, and `OTP_TESTING_DISPLAY_ENABLED`) so **zero fixed text or brand hex codes are hardcoded** anywhere in the UI. Module counts (`Companies`, `Branches`, `Business Units`, `Active Staff`) are queried live from `dbo.Companies`, `dbo.Branches`, `dbo.BusinessUnits`, and `dbo.AppUsers`.

---

## 2. Completed Checklist (All 22 Items — Marked Completed)

- [x] **1.1** Left panel uses `#9E007E` with a lighter gradient (`#9E007E` → `#C84AA5`); `"Maroon"` set to `#9E007E` everywhere.
- [x] **1.2** `Open Module` button removed from all module tabs on the Sign-In left panel.
- [x] **1.3** `Attendance` tab removed from left panel (tabs are *Employees*, *Leave*, *Payroll*, *Self-Service*, *Recruitment & KPI*).
- [x] **1.4** Left panel text loaded from `dbo.SystemDefaultValues`; counts loaded live from SQL Server tables.
- [x] **2.1** Date, time zone, and live time shown together (`DD-MM-YYYY (Asia/Bahrain) · hh:mm:ss AM/PM`) from DB defaults.
- [x] **2.2** `"Standalone or Integrated ERP Sign-In"` label removed.
- [x] **2.3** Heading updated to `"Sign in to your account"` on desktop and mobile; `"Welcome back"` and `"continue"` sub-line removed.
- [x] **2.4** `"Quick Interactive Persona Fill"` removed completely from Sign-In.
- [x] **2.5** `Company CR & Branch` field removed from Sign-In (moved to post-sign-in DB-allocated step 5.1).
- [x] **2.6** `"or enterprise SSO"` divider and `"Sign in with your PROMPT ERP account"` button removed.
- [x] **2.7** Colour swatches and `"Carry color into HRMS on Sign-In"` removed from Sign-In (always uses `#9E007E`).
- [x] **2.8** `"Open Attendance Check-In immediately"` (off by default) added directly under Password (above *Remember me*) and on One-Time Code Step 3.
- [x] **3.1** 3-Step One-Time Code verification added (*Identify* → *Server-Masked Read-Only Verify* → *Enter 6-Digit Code*) with `Not you? Start again` and missing-mobile check.
- [x] **3.2** Prototype `"Auto-Fill Demo"` badge removed; OTP controlled by DB `OTP_TESTING_DISPLAY_ENABLED` flag (UAT testing vs. Production SMS Gateway / Registered Email).
- [x] **4.1** All fixed values loaded from SQL Server `dbo.SystemDefaultValues` (editable live in *Application Settings → Default Values Table*).
- [x] **4.2** Single consistent company name (`UniGlobal Consultancy Services W.L.L.`) and separator (`·`) used across Sign-In, Header, Welcome message, Lock Screen, and Dashboard Footer.
- [x] **5.1** Post-sign-in Branch Selection driven 100% from SQL Server (`dbo.Branches` & `dbo.UserBranchAllocations`): 0 branches blocked, 1 branch auto-selected & skipped, 2+ branches shown on *Select branch* screen.
- [x] **5.2** Colour/Theme customizer shown inside the dashboard **only** for users with `CanCustomizeTheme = 1` in `dbo.AppUsers`; user colour applies after sign-in while Sign-In stays `#9E007E`.
- [x] **5.3** `"CR"` removed from the Profile Menu.
- [x] **5.4** Per-user `LastVisitedMenuId` saved in SQL Server `dbo.AppUsers` and automatically re-opened on next sign-in (fallback to `Dashboard` on first sign-in).
- [x] **6.1** Demo showcase bar removed everywhere; Sign-In form and `Sign in →` button visible on the first screen of a phone (`375px` / `390×844px`) without scrolling.
- [x] **6.2** Mobile screens match expected designs 1–5 (compact header, horizontal chip scroll, ≥ `48px` inputs, ≥ `52px` buttons, Arabic RTL mirroring, mobile Branch Selection).

---

## 3. SQL Server UAT Test Accounts (`Password: Prompt@2026`)

| Staff ID | Email | Role | Allocated Branches in SQL Server | Mobile Status | Theme Permission | Test Scenario |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ADMIN-01` | `ajit@uniglobal.bh` | `SuperAdmin` | **3 Branches** (*HQ Manama*, *Seef Branch*, *Muharraq Branch*) | Registered (`XXXXX100`) | **Yes** | Multi-branch selector (5.1.3) + Dashboard colour permission (5.2) |
| `HR-102` | `amina@uniglobal.bh` | `HRManager` | **2 Branches** (*HQ Manama*, *Riffa Operations Branch*) | Registered (`XXXXX233`) | **Yes** | Multi-branch HR Manager + User colour |
| `PAY-204` | `khalid@uniglobal.bh` | `PayrollManager` | **2 Branches** (*HQ Manama*, *Muharraq Branch*) | Registered (`XXXXX766`) | **No** | Multi-branch without Customize button (5.2) |
| `EMP-1012` | `fatima@uniglobal.bh` | `Employee` | **1 Branch** (*HQ Manama*) | Registered (`XXXXX456`) | **No** | **Auto-skips Branch Selection** (5.1.2) + No Customize button |
| `EMP-1015` | `yusuf@uniglobal.bh` | `Employee` | **1 Branch** (*Seef Branch*) | **No Mobile** | **No** | **Blocked on OTP Step 2** with HR contact message (3.1.6) |
| `EMP-1099` | `sara@uniglobal.bh` | `Employee` | **0 Branches** | Registered (`XXXXX890`) | **No** | **Blocked after login** with *"No branch is assigned..."* (5.1.4) |
