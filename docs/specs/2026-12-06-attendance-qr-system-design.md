# SchoolOS Attendance & QR Check-in — Design Specification

**Status:** Draft for user review  
**Branch:** `feat/attendance-qr-system`  
**Base commit audited:** `855015bb9edb08fc6f2de776da084ad8658b16d4`

## 1. Goal
Upgrade the existing SchoolOS attendance module rather than creating a parallel module. Preserve current school workflows and add secure QR check-in using ordinary teacher/admin smartphones and printed student ID cards.

## 2. Current implementation audit
The audited codebase already contains:
- NestJS attendance endpoints for student self-view, school summary, section/date lookup, and manual marking.
- Manual statuses: `PRESENT`, `ABSENT`, `LATE`, `LEAVE`.
- Section ownership checks: teachers can manage only their assigned section; school admins can manage school attendance.
- School-scoped student/section queries and validation that submitted students belong to the selected section.
- Parent/user in-app notifications on attendance updates, controlled by `notifyParents`.
- A teacher-facing `AttendanceLive` page with section/date selection, bulk Present, status toggles, remarks, summary counts, and save.
- An IndexedDB offline queue utility with an ATTENDANCE category and idempotency-key metadata.

Gaps confirmed in the audited files:
- No QR attendance endpoints or server-side student QR credential lifecycle were found in the attendance module.
- The current `AttendanceLive` component does not call the offline queue utility; offline attendance save is therefore not established by that page.
- The existing absent-alert button only displays a preview toast; it does not send an SMS.
- The attendance summary endpoint returns all-time status counts, not date/class/month reports.
- The Attendance Prisma model has indexes for school/date and student/date but no explicit composite unique constraint for school + student + attendance date/session. Existing manual writes use a deterministic ID in the service; do not assume this protects every attendance pathway.
- QR content must not expose student names, CNIC/B-Form, phone, email, or sequential database IDs.

## 3. User-facing scope

### 3.1 Manual attendance
- Retain section/date selection and the four existing statuses.
- Keep teacher section authorization and school-admin permissions.
- Add clear unmarked-state handling, search/filter, bulk status actions, confirmation for bulk changes, and visible save/sync state.
- Validate date, student membership, duplicate student rows, and school scope on the server.
- Provide audit metadata for edits (actor and timestamp) where supported by existing audit conventions.

### 3.2 QR credentials and student ID cards
- Generate a cryptographically random opaque QR credential for each student; QR payload must not contain personal data or a guessable student ID.
- Store only a secure hash server-side where practical; never store or log the raw secret unnecessarily.
- School admins can issue, reissue/rotate, revoke, and print QR credentials.
- Add QR to the existing student ID-card print/view flow, without breaking current card layouts.
- QR credential lookup must always be scoped to the authenticated user's school.
- Reissued/revoked credentials must immediately invalidate the old QR.

### 3.3 QR scanner and attendance sessions
- Add a responsive scanner view usable from a normal mobile browser camera; request camera permission only after the user opens scanner.
- Support two explicit modes: **Gate Check-in** and **Classroom Check-in**.
- An authorized school user opens a time-bounded attendance session; session configuration determines allowed school, date, mode, section/class scope, and check-in window.
- Scanner requires an authenticated account and an authorized/registered scanner device or an admin-approved device enrollment flow.
- On scan, server validates credential, school, student active status, session status/window, mode/scope, and duplicate policy before writing attendance.
- Return clear outcomes: accepted, already checked in, invalid/revoked QR, wrong school/scope, session closed, or not authorized.
- Prevent duplicate scans with a database-enforced idempotent attendance/session key, not only a frontend debounce.
- A static QR can be photographed/shared; explain this limitation in the UI. Use staff-supervised scanning, short-lived sessions, authorized devices, and optional location checks as risk-reduction measures. GPS alone must never be treated as proof of identity or attendance.
- Do not add hidden/background location tracking.

### 3.4 Reports and alerts
- Daily, weekly, monthly, student-wise, and class/section-wise summaries.
- Present/absent/late/leave counts and attendance percentage with clearly defined denominator rules.
- Late arrival and early departure timestamps where the selected attendance mode supports them.
- CSV/PDF export only through existing export patterns or a reviewed implementation.
- Keep existing in-app notification behavior. Parent WhatsApp/SMS alerts must use an existing configured provider/integration; do not claim delivery from a preview UI. Provider setup and consent/configuration must be explicit.

### 3.5 Offline behavior
- Integrate the existing IndexedDB queue for manual attendance drafts/submit only after reviewing the current sync provider and idempotency handling.
- Show queued, syncing, synced, and failed states; allow safe retry.
- QR scans require online server validation by default. Do not silently mark a scan as final while offline. If offline scan capture is later supported, label it **pending verification** and reconcile duplicates on reconnect.
- Never lose a teacher's unsynced manual work without a clear warning.

### 3.6 Biometric
Keep biometric attendance out of this implementation. Document it as a future optional integration requiring compatible hardware/vendor API and school approval.

## 4. Security and data integrity
- Enforce tenant isolation in every query and mutation.
- Apply role/section authorization on the backend; frontend hiding is not authorization.
- Use rate limits for credential lookup/scanning and device enrollment.
- Store opaque credential hashes; support rotation/revocation.
- Avoid personal data in QR payloads, URLs, logs, and scanner responses.
- Enforce database uniqueness/idempotency for the relevant attendance scope after checking existing production data and migration compatibility.
- Use additive, backward-compatible Prisma migrations only. Do not delete or rewrite existing attendance records.
- Never run migrations against production, modify production data, or test with real student records without explicit user authorization.
- Do not introduce mandatory geolocation permission or continuous location collection.

## 5. Testing requirements
Backend tests:
- valid QR accepted; invalid, expired/revoked, and cross-school QR rejected;
- inactive student, closed/out-of-window session, and wrong section rejected;
- duplicate scan is idempotent under repeated and concurrent requests;
- teacher section restrictions and admin permissions enforced;
- revoked/reissued credential invalidates previous QR;
- manual attendance behavior and existing notifications remain backward compatible;
- tenant isolation on every new endpoint.

Frontend tests:
- scanner permission denial and unsupported camera handling;
- accepted/duplicate/error scan states;
- responsive mobile scanner and accessible controls;
- ID-card QR rendering/printing;
- offline manual queue status, retry, and conflict/error display.

Run backend tests, frontend lint/typecheck/tests/build, Prisma schema validation, and migration review before opening a PR. Report exact commands and results; do not claim checks passed unless executed.

## 6. Delivery sequence
1. Finish audit of routes, auth guards, sync provider, ID-card print implementation, report patterns, and notification integrations.
2. Implement backend QR credential/session primitives and tests.
3. Implement mobile scanner UI and integrate QR into existing ID-card print flow.
4. Improve manual attendance offline queue and report views.
5. Add parent alert integration only where a configured provider exists.
6. Run verification, review migration SQL for additive safety, and open a PR to `main`.
7. Do not merge or deploy automatically; report Vercel/Render deployment status separately.

## 7. Acceptance criteria
- Existing manual attendance continues to work for authorized school admins and assigned teachers.
- Each active student can receive a unique, revocable QR credential and printable ID card.
- A teacher/admin can scan from an ordinary supported smartphone browser without a dedicated scanner machine.
- Server-side authorization, school isolation, session validation, and duplicate protection are enforced.
- Attendance reports show correct scoped/date-filtered data.
- Offline manual work is recoverable and its sync state is visible.
- Tests and builds are reported with real results.
- Existing production student and attendance records remain unchanged.
