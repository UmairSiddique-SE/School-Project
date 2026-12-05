# SchoolOS — Full Project Audit (`docs/SCHOOLOS-AUDIT.md`)

**Date:** 2026-12-06  
**Repository:** `UmairSiddique-SE/School-Project`  
**Stack:** React + TypeScript + Vite + Tailwind CSS (Frontend) · NestJS + TypeScript + Prisma ORM + PostgreSQL (Backend) · Cloudinary · Email/OTP

---

## 1. Existing Working Modules

- **Authentication & Multi-Tenant Isolation (`auth`, `school`, `school-request`)**:
  - JWT access + rotating refresh tokens, Email OTP verification, new-device login OTP (`LoginOtpChallenge`, `TrustedDevice`), `schoolId` tenant isolation on core queries.
  - Public single plan: **Professional — PKR 3,000/month — Unlimited students and staff**.
- **Landing & Public School Websites (`LandingPage.tsx`, `SchoolPublicLanding.tsx`, `public`)**:
  - Main SchoolOS landing page with Dark/Light theme, 5-portal showcase, print previews, and 3-step registration flow.
  - Per-school public website (`/school/:schoolSlug`) with Website Management Studio in `Settings.tsx`.
- **Academics, Classes, Subjects, Attendance, Exams, Homework, Google Classroom**:
  - `Class`, `Section`, `Subject`, `ClassSubject`, `Attendance`, `Exam`, `ExamResult`, `Homework`, `HomeworkSubmission`, `GoogleClassroomConnection`.
- **Students & Admissions (`Students.tsx`, `people`)**:
  - Student CRUD, bulk import, promotion, transfer, gate pass, student portal credentials, admission slip printing.
- **Super Admin Dashboard (`SuperAdminDashboard`, `admin`)**:
  - School approval, onboarding payment verification, platform settings, announcements, support tickets.

---

## 2. Incomplete Modules & Gaps

### A. Parent Portal & Family Accounts (Phase 2)

- **Existing**: `Parent` and `StudentParent` models exist in `schema.prisma` (`fatherCnic`, `motherCnic`, `userId`, `StudentParent` many-to-many). `ParentPortal.tsx` and `Parents.tsx` exist.
- **Gaps**:
  1. No normalized CNIC lookup endpoint (`GET /people/parents/lookup-cnic`) during student admission.
  2. No explicit admin-confirmed linking workflow (`POST /people/parents/link-student`) to prevent duplicate `Parent` records for the same CNIC in the same school.
  3. CNIC masking (`*****-*******-*`) is not consistently applied in parent/student API responses and UI.
  4. Parent portal child-switcher and scoped data views (attendance, results, homework, fee records) need strict `StudentParent` ownership verification.

### B. Advanced Fee Management (Phase 3)

- **Existing**: `FeeStructure`, `FeePayment`, `AccountEntry` models exist. `finance.controller.ts` only exposes basic `structures` (GET/POST), `payments` (GET/POST), `accounts` (GET/POST), `summary` (GET).
- **Gaps**:
  1. Missing partial payment tracking (`paidAmount`, `balanceDue`, `PAID` / `PARTIAL` / `PENDING` / `OVERDUE` status transitions) and duplicate payment submission protection.
  2. Missing student-specific fee assignment / challan generation, late fee/fine calculation, and arrears/outstanding balance aggregation.
  3. Missing defaulter list endpoint, student fee ledger endpoint, date-wise & class-wise collection reports, and fee reminder notifications.
  4. Missing printable receipt/challan view and parent fee visibility endpoint.

### C. Staff Payroll & Leave Management (Phase 4)

- **Existing**: `Staff`, `Teacher`, `Payroll`, `LeaveRequest` models exist in `schema.prisma`. `people.controller.ts` only has `POST /people/teachers/:id/pay-salary` and basic `staff` CRUD.
- **Gaps**:
  1. No dedicated `payroll` / `leave` endpoints for monthly salary generation (basic + allowances/bonuses - deductions - attendance-based deductions - salary advances).
  2. No `Payroll` status workflow (generated vs paid, payment history, printable payslip).
  3. No `LeaveRequest` submission, approval/rejection, or leave balance & history endpoints for teachers/staff.
  4. `Staff.tsx` needs full Payroll & Leave Management UI tabs.

---

## 3. Security & Data Integrity Issues

1. **CNIC Exposure**: Full CNIC values should be masked in list/summary responses unless explicitly required for authorized verification.
2. **Duplicate Parent Records**: Without normalized CNIC matching (`digits-only`) scoped by `schoolId`, admissions can create duplicate `Parent` rows.
3. **Payment Transaction Safety**: `FeePayment` updates and `AccountEntry` creation must run inside `prisma.$transaction` with idempotency/duplicate guards.
4. **Cross-School Isolation**: Every new endpoint (parent lookup, fee ledger, payroll, leave) must enforce `req.user.schoolId` and role guards (`SCHOOL_ADMIN`, `ACCOUNTANT`, `HR`, `PARENT`, `TEACHER`, `STAFF`).

---

## 4. Recommended Implementation Order

1. **Phase 2 — Parent Portal & Family Accounts**: CNIC normalization & masking utility, `lookup-cnic` & `link-student` APIs, admission form integration, and Parent Portal multi-child switcher.
2. **Phase 3 — Advanced Fee Management**: Transaction-safe partial payments, challan/receipt generation, student fee ledger, defaulter list, date/class reports, and parent fee visibility.
3. **Phase 4 — Staff Payroll & Leave**: Monthly payroll generation (with bonuses, advances, attendance deductions), payslip & payment history, and LeaveRequest workflow.
4. **Phase 5 — Verification**: Unit tests, frontend lint/build, backend build, `prisma validate`, and `docs/SCHOOLOS-IMPLEMENTATION-REPORT.md`.
