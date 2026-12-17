# People: employee management (roadmap wave P)

Status: draft for the controller's review (2026-12-17). Covers leadkart-go (identity, a new `people` module, tasks,
crm and analytics reads, documents files, notifications, home) and leadkart-web (Team app, Home, Tasks app, notifications). Roadmap:
`2026-12-17-product-roadmap.md` §7 (P-1 … P-7), §6 owner rulings.

## Intent

A pharma PCD company runs its staff in LeadKart, not in a register book and a WhatsApp group. Every employee starts and
ends the working day in the app, applies for leave, and sends a daily work report that LeadKart has already filled from
what they did (calls, follow-ups, quotations, orders, collections, tasks). Their manager sees who is working today,
approves leave and corrections, reviews reports and tasks, and writes a short monthly review. HR also approves leave and corrections across the company. HR keeps the employee
record (code, joining date, territory, emergency contact, documents), the holiday calendar and the leave rules.
Benchmarks: Keka, greytHR, Zoho People (Me / My team / Organisation), Salesforce Field Service daily reports.

## Owner rulings that bind this

- Build every wave with proper screens, filters and sorting for every part (2026-12-17).
- **No location:** day start / end and visits record no geo (field-rep tracking out, 2026-12-17; also 2026-11-29).
- **Leave and holidays in; payroll and salary out** (controller's call recorded in §6 of the roadmap).
- Never delete business records (active / inactive, cancel, reverse); every write audited, Super Admin included; reads
  not audited except exports.
- Each module's schema is a separate database: no cross-schema reads or writes, cooperation by events; read bridges
  (ADR 0085) are allowed until a real split. One aggregate per transaction.
- People and tenants are never in a URL (web rule 10). Visibility own / team / all from permissions, never role names
  (ADR 0075/0076); out of scope answers 404.
- English only; pre-launch (no backfills, no compat shims).

## Scope

| Id  | Delivers                                                                                                                                                            | Module                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| P-1 | Employment record per member (employee code, joining date, employment type, territory, emergency contact), documents; the Team directory with filters, sort, export | identity (+ web)                  |
| P-2 | Day start / day end (server clock, no location), corrections, attendance register (day, month), late / half day / absent, sign-in log, "who's working today"        | people                            |
| P-3 | Leave types, holiday calendar, workday rules, leave accounts (grants, adjustments, requests), apply / approve / reject / cancel; attendance reads approved leave    | people                            |
| P-4 | Daily work report built from the day's counts (4.2's activity model) + the person's notes: draft, submit, approve, return with comment                              | people (reads analytics)          |
| P-5 | Tasks: review (submit, approve, return with comment), recurring series, reminder before due                                                                         | tasks                             |
| P-6 | Team today: per member attendance, report, day activity, overdue follow-ups, open / overdue / in-review tasks; drill to the person                                  | people (+ analytics, tasks reads) |
| P-7 | Monthly performance review notes per member, beside a month summary (and 4.3's scorecard when it ships)                                                             | people                            |

Every list: filters, sort, search, export, empty / loading / error states, phone layout.

## Non-goals

Payroll, salary, payslips, statutory deductions; geo location, check-in at visits, routes; shifts and rosters (one
working pattern per company); several sessions per day or breaks; monthly leave accrual and encashment; comp-off;
appraisal cycles, 360 feedback, goals/OKRs; general task comments (3.15's call); importing employment fields through the
team import (follow-up); leave or attendance approvals by email or WhatsApp.

## Decisions (controller's calls, with reasons)

1. **Where things live.** The employment record (P-1) is a new identity aggregate `employeeprofile` keyed by membership:
   identity already owns the per-company profile (designation, department, mobile, manager) and the Team directory, so
   the directory filters and sorts in one schema with no replica. Attendance, leave, holidays, workday rules,
   daily reports and reviews are a new bounded context **`people`** (schema `people`): HR process data with its own
   lifecycle, not IAM. Task review, recurrence and reminders extend the existing **`tasks`** module.
2. **Sign-in history** is a people projection of `identity.person_session_started.v1` (it carries the company and
   membership). `identity.membership_logins` holds the credential and lock counter only, no history.
3. **Company clock.** "Today" is the company business day (`business_day_utc_offset_minutes` of the commerce policy).
   People and Tasks read it through one query bridge to Company settings (`GetSettingsHandler`); no new replica table.
4. **Workday rules are people's own aggregate** (`people.workday_policies`), not commerce-policy registry keys: they need
   times of day and weekday sets the generic registry form does not have, and they are HR rules. A company with no row
   reads the defaults.
5. **Leave account per member per leave year** is the aggregate (grants, adjustments, requests): the "never overdraw"
   rule spans requests and grants, so two approvals at once queue on one row lock. A request may not cross the leave
   year (`crosses_leave_year`); apply as two.
6. **Grants:** each active leave type's yearly quota is granted in full at the leave-year start (default April) by a daily
   job; a member registered mid-year gets a pro-rata grant from `identity.members_registered.v1`. One formula,
   `ProRataHalfDays` (registered on or before the year start: the quota; else remaining whole months, the registration
   month counted when on or before its 15th, × quota / 12, floored to half days), serves both the subscriber and the
   job's catch-up, so either order grants the same; each member is its own transaction. Carry forward up to the type's cap at year change. HR adjusts with a reason.
   Monthly accrual is out.
7. **Attendance:** one start and one end per business day, server time, no location; late is fixed at start
   (`started local time > work_start + grace`) and never recomputed; worked minutes fixed at end; **absent is computed,
   never stored** (a past working day with no start, no approved leave, not a holiday or weekly off, from the later of
   the account-added business day and the joining date, until the member left; before it "not joined", never absent).
   A start on a day that holds a correction placeholder starts that day. A forgotten start or end is fixed by a **correction** (the employee asks, the manager approves);
   a manager with reach may correct directly with a reason. Corrections reach back at most 31 days.
8. **Weekly offs** = a weekday set (default Sunday) plus chosen Saturdays of the month (Indian 2nd / 4th Saturday).
9. **P-4 reads the day from 4.2; people keeps no day log.** The w4 `analytics` module projects calls, follow-ups,
   quotations, orders, collections and tasks into `analytics.member_days` (one counter row per member per business day,
   its own idempotent fact rows; `orders.quotation_created.v1` and the credited-member fields are w4's). A second
   projection in people would count the same facts twice with a second set of rules. People reads one member-day through
   a query bridge to an analytics query handler over `ActivityReadModel.MemberTotals(…, from = to = day)` (the w4 plan
   names this use). The report shows those counts; each count links to the owning list filtered by member and date
   (w3 lists), so there is no per-event entry list in people. Follow-ups use analytics' rule: counted on the **due**
   day (due, done on time, late, missed). P-4 Go therefore waits for w4 Go-2 Tasks 1–8.
10. **Daily report:** a draft per member per business day; on submit it freezes the day's counts (later events do not
    change a submitted report; the live counts beside it still move). Company mode `off | optional | required` (default
    optional); "required" sends a due reminder at the company's due time (once per member per day, `report_due_sent`).
    If analytics cannot answer, every read shows the counts as unavailable (`counts: null`, `counts_unavailable: true`,
    200); only submit refuses (503 `counts_unavailable`), so a report never freezes zeros.
11. **Reviews:** one per member per month; draft → shared → acknowledged; editable until acknowledged; a manager-only
    note never reaches the employee; reviews are not exportable.
12. **Records open as page state.** Leave requests, corrections, daily reports, reviews and attendance days are person
    records: no ids in the URL bar; notifications open them through `pane` (`paneEntryState`), as Team does today.
13. **One app.** The Team app becomes the employee-management app with three groups of views: **Me** (My day,
    Attendance, Leave, Daily reports, Reviews), **My team** (Team today, Register, Leave requests, Reports to review,
    Reviews), **Organisation** (Members, Roles, Holidays, Workday settings). It is visible to every member through the
    Me views; Members keeps `identity.users.view`. A Home "Your day" card starts and ends the day.
14. **The Team directory's filters and sorts (05 L23) are owned by P-1**, not by w3's plan 5E (it is struck there: one
    owner for `GET /users`). It uses w3's list grammar (`internal/common/listquery`, `ListSpec` in
    `internal/identity/ports/listspecs.go`, cursor v2, `pgtest.SortGate`). Name sort needs a stored `sort_name` on the
    membership, kept by identity from its own person events. Every people list declares its `ListSpec` the same way.
15. **Task review:** reviewer = the one named, else the assigner when not the assignee, else the assignee's manager at
    creation; `in_review` is never overdue; approval completes the task (`tasks.work_item_completed.v1` gains optional
    `credited_membership_id` (the assignee, who did the work; analytics credits it) and `reviewed_by_membership_id`,
    ADR 0082; the actor stays who acted). Reminder before due: none, 15 min, 1 h or 1 day, sent once; only on work
    with no lead (D3: CRM reminders own every lead and customer follow-up). Any member may be named reviewer, so the
    "To review" box needs only `tasks.work_items.read`; it sorts by due date.
16. **Recurring tasks:** a `taskseries` (daily, weekly on weekdays, monthly on a day, 29–31 meaning the month's last day
    when shorter) creates each occurrence at the start of its business day; pause / resume, never deleted. A series is
    non-lead work only (types `manual`, `custom`, no lead; D3); an occurrence is keyed by its date, not its due time.
17. **Employee documents are files of the w1 `documents` module** (P.9 is built there): a new file purpose
    `employee_document` (PDF, PNG or JPEG ≤ 5 MiB; type by magic bytes; images re-encoded to PNG as the module does;
    PDFs stored as uploaded and always served as an attachment with `nosniff`, never inline). No virus scanning
    pre-launch (no scanner in the stack; files are only served to signed-in members of the company with access). The
    purpose is not served by `GET /files/{id}`: identity's `employee_documents` row holds the `file_id` and identity
    serves the content after its own access check, reading bytes through a documents query bridge. The documents
    table is widened for it (PDF rows carry no dimensions), shipped with the people task. Uploads use a dedicated
    `POST /files/employee-documents` (5 MiB cap; `/files` keeps 1 MiB) so the BFF's per-path body cap (program task
    X1) caps that path alone. The download is recorded as an export (`api.export` row) and the web takes it through
    the shared `createDownload` over `api.getFile` (w1-registers-exports web), never a link through the proxy.

## Data (new tables)

People (`people` schema, RLS + FORCE, tenant_id on every row):

| Table                    | Key columns                                                                                                                                                                                                                                                                                    | Indexes / constraints                                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `workday_policies`       | tenant_id PK, version, work_start_minute (570), late_grace_minutes (15), half_day_min_minutes (240), full_day_min_minutes (480), weekly_off_weekdays int[] ({0}), saturday_off_weeks int[] ({}), report_mode (`optional`), report_due_minute (1200), leave_year_start_month (4), updated_at/by | —                                                                                                                                                      |
| `holidays`               | id, on_date, name ≤ 120, kind `public\|optional`, active, created/updated/deactivated stamps + reason                                                                                                                                                                                          | unique (tenant_id, on_date) where active; (tenant_id, on_date, id)                                                                                     |
| `attendance_days`        | id, membership_id, business_date, started_at, ended_at, start_note/end_note ≤ 280, late, late_minutes, worked_minutes, source `self\|correction\|mark`, version                                                                                                                                | unique (tenant_id, membership_id, business_date); (tenant_id, business_date, membership_id)                                                            |
| `attendance_corrections` | id, day_id, membership_id, business_date, start_at, end_at, reason ≤ 500, state `pending\|approved\|rejected\|cancelled`, requested_by/at, decided_by/at, decision_reason                                                                                                                      | one pending per day; (tenant_id, state, requested_at, id); (tenant_id, membership_id, requested_at, id)                                                |
| `sign_ins`               | session_id PK, membership_id, signed_in_at                                                                                                                                                                                                                                                     | (tenant_id, membership_id, signed_in_at); SELECT, INSERT only                                                                                          |
| `leave_types`            | id, code ≤ 4, name ≤ 60, paid, unlimited, yearly_quota_half_days, carry_forward_max_half_days, half_day_allowed, active                                                                                                                                                                        | unique (tenant_id, code) and (tenant_id, lower(name)) where active                                                                                     |
| `leave_accounts`         | id, membership_id, leave_year, version                                                                                                                                                                                                                                                         | unique (tenant_id, membership_id, leave_year)                                                                                                          |
| `leave_entries`          | id, account_id, leave_type_id, kind `grant\|carry_forward\|adjustment`, half_days (signed), reason, by, at                                                                                                                                                                                     | (account_id); SELECT, INSERT only                                                                                                                      |
| `leave_requests`         | id, account_id, membership_id, leave_type_id, from_date, to_date, from_half `full\|second_half`, to_half `full\|first_half`, half_days, reason ≤ 500, state `pending\|approved\|rejected\|cancelled`, applied_at, manager_at_apply, decided_by/at/reason, cancelled_by/at/reason               | (tenant_id, state, applied_at, id); (tenant_id, membership_id, from_date, id); (tenant_id, to_date, from_date)                                         |
| `daily_reports`          | id, membership_id, business_date, notes ≤ 4000, plan ≤ 2000, state `draft\|submitted\|approved\|returned`, submitted_at, snapshot jsonb, decided_by/at, version                                                                                                                                | unique (tenant_id, membership_id, business_date); (tenant_id, state, business_date, id); (tenant_id, business_date, id); (tenant_id, submitted_at, id) |
| `daily_report_reviews`   | id, report_id, outcome `approved\|returned`, comment ≤ 1000, by, at                                                                                                                                                                                                                            | SELECT, INSERT only                                                                                                                                    |
| `report_due_sent`        | membership_id, business_date, sent_at (PK tenant_id, membership_id, business_date)                                                                                                                                                                                                             | SELECT, INSERT only                                                                                                                                    |
| `performance_reviews`    | id, membership_id, period_month (1st of month), reviewer, rating 1–5 null, strengths/improvements/goals ≤ 2000 each, manager_note ≤ 2000, state `draft\|shared\|acknowledged`, shared_at, amended_at, acknowledged_at, ack_comment ≤ 1000, version                                             | unique (tenant_id, membership_id, period_month); (tenant_id, period_month, membership_id)                                                              |

Identity: `employee_profiles` (membership_id PK, tenant_id, employee_code ≤ 20 unique per tenant, joined_on, employment_type
`full_time|part_time|contract|intern`, territory_name ≤ 120, territory_states text[] (GST state codes), emergency
contact name / relation / phone (E.164), version); `employee_documents` (id, membership_id, kind
`id_proof|address_proof|pan|offer_letter|other`, title, file_id (a `documents.files` id, purpose `employee_document`),
content type, size, uploaded by/at, archived by/at/reason); `tenant_memberships.sort_name`. Indexes for the directory sorts: (tenant_id, sort_name, id),
(tenant_id, department, id) on memberships; (tenant_id, employee_code, membership_id), (tenant_id, joined_on,
membership_id) on profiles.

Tasks: `work_items` + review_required, reviewer_membership_id, submitted_at, remind_before_minutes, reminded_at,
series_id, series_occurrence_date (unique per series), state `in_review`; `work_item_reviews` (append-only: submitted / approved / returned, note, by, at);
`task_series` (title, description, type `manual|custom`, priority, assignee, review_required, reviewer, recurrence `daily|weekly|monthly`,
weekdays, month_day, due_minute, starts_on, ends_on, next_on, active, paused stamps).

## API (sketch; Go routes under `/api/v1`, the web calls `/v1/...` through the BFF)

Writes answer per ADR 0074 (200 = the resource as its GET, 201 {id} for creates); `X-Command-Id` replays; RFC 9457
codes. Lists: keyset cursor v2, `sort=<key>:<asc|desc>` from the list's `ListSpec` (w3 `listquery`), repeatable
multi-value filters (≤ 25 values), date ranges `<field>_from` / `<field>_to`.

- **Employment (identity):** `GET|PATCH /users/{userId}/employment`; `GET /users` gains `department`, `designation`,
  `territory_state`, `employment_type` (multi), `added_from` / `added_to` (account added), `joined_on_from` /
  `joined_on_to` (joining date), `q` also on employee code, `sort` `name:asc` (default), `name:desc`, `added:desc`,
  `added:asc`, `joined_on:desc`, `joined_on:asc` (employee code is matched by `q`, department is a filter and a facet); `GET /users/facets`;
  `GET /users/export`; documents `GET|POST /users/{userId}/documents` (POST takes a `file_id` uploaded with
  `POST /files` purpose `employee_document`), `POST …/{documentId}/archive`, `GET …/{documentId}/content`.
- **Workday rules:** `GET|PATCH /people/policy`; holidays `GET|POST /people/holidays`, `PATCH /people/holidays/{id}`,
  `POST …/{id}/deactivate|reactivate`.
- **Attendance:** `GET /people/attendance/today`; `POST /people/attendance/day-starts`, `POST /people/attendance/day-ends`;
  `GET /people/attendance/days` (own or scope), `GET /people/attendance/days/{dayId}`; `GET /people/attendance/register`
  (one day, team / all) and `GET /people/attendance/register/month` (team / all, and the own row with a summary for
  everyone under `box=mine`: "My attendance" reads it), each with `/export`; corrections `POST|GET
/people/attendance/corrections`, `GET …/{id}`, `POST …/{id}/approve|reject|cancel`; `GET /people/sign-ins`.
- **Leave:** `GET|POST /people/leave/types`, `PATCH …/{id}`, `POST …/{id}/deactivate|reactivate`; `GET
/people/leave/balances` (one member, one year), `GET /people/leave/balances/register` (+ `/export`); `POST
/people/leave/adjustments`; `GET /people/leave/previews`; `POST|GET /people/leave/requests` (+ `/export`), `GET …/{id}`
  (with overlapping team leave), `POST …/{id}/approve|reject|cancel`.
- **Reports:** `GET /people/daily-reports/today` (own report, the day's live counts from analytics); `POST
/people/daily-reports`, `PATCH …/{id}`, `POST …/{id}/submit|approve|return`, `GET /people/daily-reports` (+ `/export`),
  `GET …/{id}`.
- **Reviews:** `GET|POST /people/reviews`, `GET|PATCH …/{id}`, `POST …/{id}/share|acknowledge`; `GET
/people/reviews/board` (one month, members in reach); `GET /people/month-summary` (member, month; the member
  themself or the reviews read scope).
- **Team today:** `GET /people/team-today` (attendance read_team or read_all; a rep gets 403).
- **Tasks:** create gains `review_required`, `reviewer_membership_id`, `remind_before_minutes`; `POST
/tasks/work-items/{id}/submit|approve|return`, `GET …/{id}/reviews`; list `box=to_review`, `reviewer`; series `GET|POST
/tasks/series`, `GET|PATCH /tasks/series/{id}`, `POST …/{id}/pause|resume`.

## Events (ADR 0082 pinned, ADR 0083 one per fact)

People: `people.day_started.v1`, `people.day_ended.v1`, `people.attendance_correction_requested.v1`,
`people.attendance_correction_approved.v1`, `people.attendance_correction_rejected.v1`, `people.holiday_changed.v1`,
`people.leave_granted.v1`, `people.leave_adjusted.v1`, `people.leave_requested.v1`, `people.leave_approved.v1`,
`people.leave_rejected.v1`, `people.leave_cancelled.v1`, `people.daily_report_submitted.v1`,
`people.daily_report_approved.v1`, `people.daily_report_returned.v1`, `people.daily_report_due.v1`,
`people.review_shared.v1`, `people.review_acknowledged.v1`. Tasks: `tasks.work_item_submitted.v1`,
`tasks.work_item_returned.v1`, `tasks.work_item_due_soon.v1`, `tasks.task_series_created.v1`,
`tasks.task_series_paused.v1`, `tasks.task_series_resumed.v1`, `tasks.task_series_occurred.v1` (in-module);
`tasks.work_item_completed.v1` + optional `credited_membership_id` and `reviewed_by_membership_id`. People also:
`people.workday_policy_changed.v1`. Identity: `identity.employment_updated.v1`, `identity.employee_document_added.v1`,
`identity.employee_document_archived.v1`.

People consumes: `identity.person_session_started.v1` (sign-in log), `identity.members_registered.v1` (pro-rata grant).
The day's activity counts are read from analytics (Decision 9), not consumed.

Notifications (new categories): `leave_request`, `leave_decided`, `attendance_correction`, `attendance_correction_decided`,
`daily_report_due`, `daily_report_returned`, `performance_review_shared`, `work_item_review`, `work_item_returned`,
`work_item_due_soon`. A request with no manager notifies the holders of the company decide tier (`people.leave.approve_all` or `people.attendance.manage_all`, HR Manager and `tenant.admin`) who outrank the requester (at most 20); `daily_report_due`
opens My day (its event has no report id). Home: widget `workday`; Today kinds `leave_requests_to_decide`, `attendance_corrections_to_decide`,
`daily_reports_to_review`, `tasks_to_review`.

## Permissions (identity catalogue; tenant.admin implies the family)

`people.attendance.record`, `.read_team`, `.read_all`, `.manage`; `people.leave.apply`, `.read_team`, `.read_all`,
`.approve`, `.approve_all` (company tier); `people.attendance.manage_all` (company tier); `people.reports.submit`, `.read_team`, `.read_all`, `.review`; `people.reviews.read_team`, `.read_all`,
`.write`; `people.configure` (rules, holidays, leave types, adjustments); `people.attendance.export`, `people.leave.export`, `people.reports.export` (the `<module>.<group>.export` rule of w1-registers-exports);
`identity.users.employment.view`, `identity.users.employment.manage`, `identity.users.export`. Bundles: every role gets
record / apply / submit; every role that holds the tasks team tier (Office administrator, Senior manager, Sales,
Accounts, Purchase, Dispatch and HR managers, Team Lead) the team tiers plus manage / approve / review /
reviews.write; HR
Manager the all tiers, the company decide tiers `people.leave.approve_all` and `people.attendance.manage_all` (owner ruling 2026-12-17), configure, the three people exports, `identity.users.export` and employment.manage (no
default-level role exports a list); HR Executive the all read tiers and
employment.view. Approve, review and manage reach the member through `authn.ResolveReach` (team tier = subtree; company
tier = `people.leave.approve_all` for leave, `people.attendance.manage_all` for corrections and marks, `tenant.admin` for
the rest, and `tenant.admin` implies both). A company tier covers every member its holder strictly outranks (ADR 0069):
an HR Manager decides leave and corrections for team leads and staff in every department, without `tenant.admin`; a
fellow manager's or a senior's request goes to their own line or a `tenant.admin` holder. Nobody approves their own
leave, correction, report or review (403 `self_decision`).

## Screens (web)

All in the Team app, `AppFrame` + `DetailPane` + `ActionFooter`, `ListToolbar` (search, filters, sort, export),
`EmptyState`, `LoadingState`, phone layout; filters live in the URL except people (page state).

| View (route)                                                        | Who                        | Filters                                                                           | Sorts                                       |
| ------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------- |
| My day `/team/me`                                                   | everyone                   | —                                                                                 | —                                           |
| Attendance › Mine `/team/attendance/mine`                           | everyone                   | month, status (over the month read)                                               | date                                        |
| Attendance › Register (day) `/team/attendance/register`             | team / all                 | date, status (multi), department, designation, manager, search                    | name, start time, worked, status            |
| Attendance › Month `/team/attendance/month`                         | team / all                 | month, department, designation, manager, search                                   | name, present, late, absent, leave days     |
| Attendance › Corrections `/team/attendance/corrections`             | team / all + own           | box, state, member, date range                                                    | requested, date                             |
| Leave › Mine `/team/leave/mine`                                     | everyone                   | state, type, date range                                                           | from date, applied                          |
| Leave › To approve `/team/leave/to-approve`                         | approvers                  | type, member, date range                                                          | applied, from date                          |
| Leave › All `/team/leave/all`                                       | team / all                 | state, type, member, department, date range                                       | from date, applied                          |
| Leave › Balances `/team/leave/balances`                             | team / all                 | year, type, department, search                                                    | name, available                             |
| Daily reports › Mine / To review / All `/team/daily-reports/{view}` | per view                   | state, member, department, date range                                             | date, submitted                             |
| Reviews › Mine / Team `/team/reviews/{view}`                        | everyone / reviewers       | month, state, department                                                          | name, state, period                         |
| Team today `/team/today`                                            | team / all                 | date, attendance status, department, search                                       | name, start time, calls, overdue follow-ups |
| Members `/settings/users` (existing)                                | `identity.users.view`      | + department, designation, territory state, type, added range, joining-date range | name, added, joining date                   |
| Holidays `/team/holidays`                                           | everyone (edit: configure) | calendar year, kind, active                                                       | date ↑ ↓                                    |
| Workday settings `/team/settings`                                   | configure                  | —                                                                                 | —                                           |
| Tasks app (3.15) + review, series, reminders                        | per 3.15                   | + to review (due ↑ only), reviewer; series (non-lead work): active, assignee      | series: next due, title                     |

Exports: register (day, month), corrections, leave requests, balances, daily reports, Members. Home "Your day" card:
Start day / End day, worked time, report state; managers' Today rows for the four new kinds. Home fit (owner,
2026-12-17): the default board of every role except the owner's fits whole at 1920 × 945 with the card on it (the card
replaces that board's lowest-priority first-screen card if needed, never squeezes); a person's own customised Home may
scroll. Leaderboard names and sales stay visible to managers only (w4's rule); nothing here shows them.

## Dependencies on other slices

- **3.1 sort and filter framework** (w3-lists-daily): the `sort` wire, staff filter kind, multi-select, sort menu.
- **1.15 exporter + `ExportAction`, 1.13 `DateRangePicker` presets** (w1-registers-exports).
- **3.15 Tasks app, 3.7 removal of the Tasks `call_logged` subscriber** (w3-lists-daily) before P-5.
- **w1-documents files** (P.9, the `documents` module, its Task 3 `POST /files`) before employee documents; people
  adds the `employee_document` purpose.
- **Program task X1** (per-path BFF body caps) before the employee-document upload; **w1-registers-exports web**
  (`createDownload`, `api.getFile`, `ExportAction`) before downloads and exports.
- **4.2 activity model** (w4-reports-performance Go-2 Tasks 1–8, which need apply credit plan 2 for collections)
  before daily reports and Team today's activity columns.
- **4.3 scorecards** (w4 Go-2 Tasks 10–11) for the scorecard beside a review (a slot until then).
- **w3 plan 5E** loses L23 (Team list) to P-1; its T1 (Tasks list sorts) lands before P-5's review box.

## Open questions left to the owner

None. Ruled 2026-12-17: HR Manager decides leave and corrections company-wide (the company tiers above);
absence counts from the later of the account added date and the joining date (a back-dated joining date never makes
absences). Defaults chosen above (work start 09:30, grace 15 min, half day 4 h, full day 8 h, Sunday off, report
optional due 20:00, leave year from April) are company settings and can be changed on the Workday settings page.
