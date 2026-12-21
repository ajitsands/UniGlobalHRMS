# How Shift Management & Rotating Rosters Work in PROMPT HRMS

**Document ID:** `DOC-ATT-008`  
**Product:** PROMPT HRMS — UG Suite (`v3.4.0` • Milestone 2 `D-HRMS-M2`)  
**Client:** UniGlobal Consultancy Services W.L.L. / Prompt Solutions  
**Engineered By:** SaNDS Lab Middle East W.L.L.  
**Date:** 15 December 2026  

---

## 1. Executive Summary

The **Shift Management & Roster Engine** in **PROMPT HRMS** automates shift scheduling, working-week rest-day rules, rotating 3-shift operations (**Morning / Evening / Night**), **Department-level shift inheritance**, **Individual employee overrides**, **Ramadan 6-hour statutory caps**, and **attendance punch pairing** (including overnight midnight-crossing night shifts).

It governs:
1. **Expected Work Hours, Late Arrival & Early Departure Penalties, and Overtime** during daily attendance pairing (`DailyAttendanceLogs`).
2. **Working-Day Deduction vs Rest-Day Exclusion** when employees submit Leave Requests (`LeaveRequests`).

---

## 2. Four-Tier Shift Resolution Hierarchy

For every employee and every calendar date (`day`), the backend method `ResolveEffectiveShiftForDateAsync` evaluates shift rules in strict top-down priority order:

```
+-----------------------------------------------------------------------------------+
| Priority 1 (Highest): Active Rotating Shift Roster Plan                           |
|   Tables: dbo.ShiftRosterPlans + dbo.ShiftRosterEmployees                         |
|   Condition: IsActive = 1 AND StartDate <= day <= EndDate                         |
|   -> Automatically picks Cycle/Week Shift (e.g., Wk 1 Morn -> Wk 2 Eve -> Wk 3 Ngt)|
|   -> Applies Weekly Off days fixed directly on the Roster (WeeklyOffDaysCsv)      |
+-----------------------------------------------------------------------------------+
                                         | (if not on an active roster for `day`)
                                         v
+-----------------------------------------------------------------------------------+
| Priority 2: Individual Employee Shift Assignment                                  |
|   Table: dbo.EmployeeShiftAssignments                                             |
|   Condition: EmployeeId = emp.Id AND EffectiveFrom <= day <= EffectiveTo          |
|   -> Explicitly overrides the employee's Department Shift                         |
+-----------------------------------------------------------------------------------+
                                         | (if no individual assignment active)
                                         v
+-----------------------------------------------------------------------------------+
| Priority 3: Department Shift Assignment                                           |
|   Table: dbo.DepartmentShiftAssignments                                           |
|   Condition: DepartmentId = emp.DepartmentId AND EffectiveFrom <= day <= EffTo    |
|   -> Automatically inherited by all active staff in that Department               |
+-----------------------------------------------------------------------------------+
                                         | (if no department rule active)
                                         v
+-----------------------------------------------------------------------------------+
| Priority 4 (Fallback): Global Default Shift                                       |
|   Table: dbo.ShiftDefinitions WHERE IsDefault = 1                                 |
|   -> Seeded default: SHIFT-GULF-STD (08:00-17:00, Sun-Thu, Fri & Sat off)         |
+-----------------------------------------------------------------------------------+
```

On the **Daily Attendance Sheet** (`Attendance & Leave -> Attendance Check-In & Biometrics`), each row displays a **Shift Source badge** showing exactly which tier applied:
- `Roster (<code> • Cycle <n>)`
- `Individual`
- `Department`
- `Default`

---

## 3. Shift Definitions & Working Week Configuration

Stored in **`dbo.ShiftDefinitions`** (`Milestone2Entities.cs`). Administrators can create Fixed, Split, or Rotating shifts and configure working weeks per shift.

### 3.1 Seeded Standard & Rotating Shifts

| Shift Code | Shift Name | Timing | Type | Working Week | Rest Days | Daily Hrs | Break |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `SHIFT-GULF-STD` | Standard Gulf Corporate *(Default)* | `08:00` – `17:00` | `Fixed` | `SunThu` | `Fri,Sat` | `8.00` | `60m` |
| `SHIFT-6DAY-OPS` | 6-Day Operations & Retail Shift | `08:30` – `17:00` | `Fixed` | `SatThu` | `Fri` | `7.50` | `60m` |
| `SHIFT-SPLIT-SITE` | Split Client Support Shift | `08:00–12:30` & `15:30–19:00` | `Split` | `SunThu` | `Fri,Sat` | `8.00` | `180m` |
| `SHIFT-01-MORN` | First Shift — Morning | `06:00` – `14:00` | `Rotating` | `SatThu` | `Fri` | `8.00` | `0m` |
| `SHIFT-02-EVE` | Second Shift — Evening | `14:00` – `22:00` | `Rotating` | `SatThu` | `Fri` | `8.00` | `0m` |
| `SHIFT-03-NIGHT` | Third Shift — Night *(Overnight)* | `22:00` – `06:00` | `Rotating` | `SatThu` | `Fri` | `8.00` | `0m` |

### 3.2 Configurable Shift Parameters

- **Working Week Presets (`WorkingWeekPreset`):**
  - `SunThu` → normalizes rest days to `Fri,Sat` (5-day corporate week)
  - `SatThu` → normalizes rest days to `Fri` (6-day operations / retail week)
  - `Custom` → supports any comma-separated weekday list (e.g., `Sunday`, `Thu,Fri`)
- **Grace & Penalty Rules:**
  - `GraceInMinutes` (e.g., `10–15` min): late arrival penalty triggers only if actual check-in exceeds `StartTime + GraceInMinutes`.
  - `GraceOutMinutes`: early departure triggers only if actual check-out is earlier than `ExpectedEnd - GraceOutMinutes`.
  - `LatePenaltyPerHourFactor`: multiplier applied to late hours (`(lateMinutes / 60) * LatePenaltyPerHourFactor`).
  - `RamadanReducedHours`: expected workday cap during Ramadan (statutory `6.00` hours).

---

## 4. Department Shift Inheritance & Individual Overrides

### 4.1 Assigning a Shift to a Department

- **Authorized Roles:** `SuperAdmin`, `Admin`, `HRManager`, `PayrollManager` (`EnsureShiftRosterAdminRole`).
- **UI Location:** *Attendance & Leave → Attendance Check-In & Biometrics → Shifts, Dept & Rotating Rosters → Assign Dept Shift*.
- **How It Works:**
  1. Creating a `DepartmentShiftAssignment` (`DepartmentId`, `ShiftId`, `EffectiveFrom`, optional `EffectiveTo`, `RamadanEligible`) automatically end-dates any overlapping previous open rule for that Department (`EffectiveTo = EffectiveFrom - 1 day`), preserving full audit history.
  2. All active employees under that `DepartmentId` automatically use the Department's shift—unless they have a Priority 2 **Individual Override** or Priority 1 **Rotating Shift Roster**.
  3. **Optional Bulk Cleanup Toggle (`ClearIndividualOverridesInDepartment`):** When checked while assigning a Department Shift, any existing open individual `EmployeeShiftAssignments` for staff inside that department are automatically end-dated so every employee in the department inherits the new Department Shift immediately.

### 4.2 Assigning or Removing an Individual Employee Shift

- **Assigning an Override:** Click **`Assign Employee Shift`**, select the Employee, Shift Definition, Effective From Date, and Ramadan Eligibility. Any prior open individual assignment is end-dated (`EffectiveFrom - 1 day`). This employee's attendance now evaluates under their **Individual** shift regardless of their Department's rule.
- **Reverting to Department Shift:** Click **`Remove Override`** on the employee's row inside *Individual Employee Shift Assignments*. With no individual override present, the employee automatically falls back to their **Department Shift** (`Department`).

---

## 5. Rotating Shift Rosters (1st Morning → 2nd Evening → 3rd Night)

Stored in **`dbo.ShiftRosterPlans`** and **`dbo.ShiftRosterEmployees`**. Designed for operations, factory, security, support, or clinical teams rotating continuously across a month or multi-month window.

### 5.1 How Auto-Rotation Calculates Each Day's Shift

Given a Roster Plan with `StartDate`, `EndDate`, `RotationIntervalDays` (default `7` for weekly rotation), `ShiftSequenceIds` (e.g., `[Morning, Evening, Night]`), and `WeeklyOffDaysCsv`:

$$\text{cycleStep} = \left\lfloor \frac{(\text{day} - \text{StartDate}).\text{TotalDays}}{\max(1, \text{RotationIntervalDays})} \right\rfloor + \text{PhaseOffsetSteps}$$

$$\text{sequenceIndex} = \text{cycleStep} \bmod \text{ShiftSequenceIds.Count}$$

**Example (Monthly 3-Shift Weekly Rotation starting `2026-12-01` to `2026-12-28`, `RotationIntervalDays = 7`, Weekly Off = `Friday`):**
- **Week 1 (`2026-12-01` → `2026-12-07`):** `cycleStep = 0` → **1st Shift (`SHIFT-01-MORN` `06:00–14:00`)**, Weekly Off: `Friday`
- **Week 2 (`2026-12-08` → `2026-12-14`):** `cycleStep = 1` → **2nd Shift (`SHIFT-02-EVE` `14:00–22:00`)**, Weekly Off: `Friday`
- **Week 3 (`2026-12-15` → `2026-12-21`):** `cycleStep = 2` → **3rd Shift (`SHIFT-03-NIGHT` `22:00–06:00`)**, Weekly Off: `Friday`
- **Week 4 (`2026-12-22` → `2026-12-28`):** `cycleStep = 3` (`3 % 3 = 0`) → **Cycles back to 1st Shift (`SHIFT-01-MORN` `06:00–14:00`)**, Weekly Off: `Friday`

The system continues rotating automatically across 1-month, 3-month, or custom date ranges without manual weekly re-assignment.

### 5.2 Configurable Weekly Off & Multi-Employee Selection

- **Fixed Weekly Off (`WeeklyOffDaysCsv`):** `SuperAdmin`, `Admin`, `HRManager`, or `PayrollManager` selects one or more weekdays (`Sunday` through `Saturday`) directly on the Roster modal. During the Roster period, these days are treated as Rest Days (`ExpectedHours = 0`, status `RestDay` if unworked) overriding individual shift rest-day defaults.
- **Employee Selection:** Select any combination of employees manually across departments, or select a department filter and click **`Select All in Dept`** to add all employees in that department in one click.
- **Schedule Preview:** Click **`View Schedule`** on any Roster to inspect the cycle-by-cycle generated table via `GET /api/v1/milestone2/rosters/{id}/schedule`.

---

## 6. Daily Attendance Pairing, Overnight Night Shifts & Ramadan Rules

Implemented in `PairEmployeeDayAsync` (`Milestone2Service.cs`):

1. **Payroll Cut-Off Lock Check:** If the company/branch month is locked in `AttendancePeriodLocks`, existing attendance logs remain frozen (`IsLocked = true`).
2. **Resolve Active Shift & Rest Day:** Resolves `(Shift, RestDaysCsv, RamadanEligible, ShiftSource)` via the 4-tier hierarchy.
3. **Ramadan Statutory Cap (`RamadanPeriods`):** If the date falls within an active Ramadan calendar period (e.g., `2026-02-18` to `2026-03-19`) **and** `RamadanEligible = true` (and the day is not a Rest Day), `ExpectedHours` reduces automatically to `RamadanPeriods.DailyCapHours` (`6.00h`).
4. **Overnight Midnight-Crossing Night Shift Pairing:**
   - A shift is treated as overnight when `EndTime <= StartTime` (e.g., `22:00` → `06:00`).
   - **For the overnight shift date `day`:** punches are collected across `[day + StartTime - 4h, nextDay + EndTime + 6h]` (for `22:00–06:00`, this captures punches from `18:00` on `day` up to `12:00` noon on `day + 1`), pairing `22:02` (IN) with `06:03` (OUT) = `8.02` worked hours.
   - **Next-Day Cleanup:** When the following calendar day (`day + 1`) is a daytime shift or transition day, any early-morning clock-out punch belonging to the previous night's shift (`<= prevEnd + 3h`) is excluded from `day + 1` so it is never miscounted as a daytime check-in.
5. **Status & Metrics:**
   - **Approved Leave** overlapping `day` → status `OnLeave`
   - **0 punches** → `RestDay` (if weekly off) or `Absent`
   - **1 punch** → `MissingPunch` (`MissingPunchFlag = true`, prompting Missed Punch Regularization)
   - **2+ punches** → computes `FirstInTime`, `LastOutTime`, `WorkedHours` (after `BreakMinutes` if gross shift > 5h), `LateMinutes` (beyond `GraceInMinutes`), `EarlyLeaveMinutes`, `OvertimeHours` (`WorkedHours - ExpectedHours`), `PenaltyDeductionHours`, and status `Late`, `Present`, or `RestDay`.

### Re-Pairing Existing Logs After Shift Changes
Whenever Department Shifts, Individual Overrides, or Rotating Rosters are added or edited for current/past dates, click **`Re-Pair Daily Logs`** (`POST /api/v1/milestone2/attendance/reprocess`) so open daily records immediately reflect the updated shift rules and `ShiftSource`.

---

## 7. Leave Calculation Integration

When an employee submits a Leave Request (`SubmitLeaveRequestAsync`), the system scans **every calendar date** from `FromDate` to `ToDate` using `ResolveEffectiveShiftForDateAsync`:
- Any date matching that day's resolved `RestDaysCsv` (including a **Roster's Fixed Weekly Off** or **Department Shift's rest days**) is automatically excluded from `TotalWorkingDays`, ensuring accurate prorated leave deduction for both 5-day corporate (`Fri,Sat` off) and 6-day rotating roster (`Fri` off) teams.

---

## 8. Database Tables & API Endpoints Reference

### 8.1 SQL Server Tables (`dbo.*`)

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `ShiftDefinitions` | Master shift timings, presets & tolerances | `ShiftCode`, `StartTime`, `EndTime`, `WorkingWeekPreset`, `RestDaysCsv`, `GraceInMinutes`, `RamadanReducedHours` |
| `DepartmentShiftAssignments` | Effective-dated shifts per Department | `DepartmentId`, `ShiftId`, `EffectiveFrom`, `EffectiveTo`, `RamadanEligible` |
| `EmployeeShiftAssignments` | Individual employee shift overrides | `EmployeeId`, `ShiftId`, `EffectiveFrom`, `EffectiveTo`, `RamadanEligible` |
| `ShiftRosterPlans` | Rotating roster schedules & fixed weekly offs | `RosterCode`, `StartDate`, `EndDate`, `RotationIntervalDays`, `ShiftSequenceJson`, `WeeklyOffDaysCsv` |
| `ShiftRosterEmployees` | Employees enrolled on each Roster Plan | `ShiftRosterPlanId`, `EmployeeId`, `PhaseOffsetSteps` |
| `RamadanPeriods` | Statutory Ramadan date ranges & hour caps | `Year`, `StartDate`, `EndDate`, `DailyCapHours`, `WeeklyCapHours` |
| `DailyAttendanceLogs` | Paired daily logs storing applied shift | `EmployeeId`, `AttendanceDate`, `ShiftId`, `ShiftCode`, `ShiftSource`, `WorkedHours`, `AttendanceStatus` |

### 8.2 Authenticated REST API Endpoints (`Milestone2Controller.cs` — Bearer JWT Required)

| Method & Route | Purpose | Role Enforcement |
| :--- | :--- | :--- |
| `GET /api/v1/milestone2/shifts` | List all shift definitions | Authenticated |
| `POST /api/v1/milestone2/shifts` | Create / update shift definition | Authenticated (HR/Admin UI) |
| `GET /api/v1/milestone2/department-shift-assignments` | List Department shift rules | Authenticated |
| `POST /api/v1/milestone2/department-shift-assignments` | Assign shift to Department | `SuperAdmin`, `Admin`, `HRManager`, `PayrollManager` |
| `DELETE /api/v1/milestone2/department-shift-assignments/{id}` | Remove Department shift rule | `SuperAdmin`, `Admin`, `HRManager`, `PayrollManager` |
| `GET /api/v1/milestone2/shift-assignments` | List individual employee overrides | Authenticated |
| `POST /api/v1/milestone2/shift-assignments` | Assign individual employee shift override | Authenticated (HR/Admin UI) |
| `DELETE /api/v1/milestone2/shift-assignments/{id}` | Remove individual override (revert to Dept) | Authenticated |
| `GET /api/v1/milestone2/rosters` | List rotating shift roster plans | Authenticated |
| `POST /api/v1/milestone2/rosters` | Create / update rotating roster + Weekly Off | `SuperAdmin`, `Admin`, `HRManager`, `PayrollManager` |
| `DELETE /api/v1/milestone2/rosters/{id}` | Delete rotating shift roster plan | `SuperAdmin`, `Admin`, `HRManager`, `PayrollManager` |
| `GET /api/v1/milestone2/rosters/{id}/schedule` | Preview cycle-by-cycle generated schedule | Authenticated |
| `POST /api/v1/milestone2/attendance/reprocess` | Re-pair punches against updated shift rules | Authenticated |

---

*Prepared for UniGlobal Consultancy Services W.L.L. / Prompt Solutions — Engineered by SaNDS Lab Middle East W.L.L.*
