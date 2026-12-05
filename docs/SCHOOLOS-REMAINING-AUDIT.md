# SchoolOS — Remaining ERP Features Audit (`docs/SCHOOLOS-REMAINING-AUDIT.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`  
**Repository:** `UmairSiddique-SE/School-Project`

---

## 1. Completed in Previous Phase

- **Parent Portal & Family Accounts (Backend)**: `normalizeCnic`, `maskCnic`, `GET /people/parents/lookup-cnic`, `POST /people/parents/link-student`.
- **Advanced Fee Management (Backend)**: `GET /finance/students/:studentId/ledger`, `GET /finance/defaulters`, `GET /finance/reports/collection`, `POST /finance/payments/:id/partial`.
- **Staff Payroll & Leave (Backend)**: `GET /people/payroll`, `POST /people/payroll/generate`, `PATCH /people/payroll/:id/pay`, `GET/POST/PATCH /people/leaves`.

---

## 2. Remaining Modules Audited

| Module | Current State | Gaps Identified |
| --- | --- | --- |
| **Parent-Teacher Communication** | `Notification` & `Announcement` exist; no dedicated student-scoped parent-teacher messaging threads. | Need `communication` module with student-specific threads, teacher-parent authorization, read/unread status, and attachment validation. |
| **WhatsApp Business Cloud API** | `whatsapp-share` helper exists on frontend for admission slips; no official Meta Cloud API provider abstraction. | Need `whatsapp` provider service with school-level config, approved template dispatch, delivery logs, retry/rate-limit, and honest failure reporting. |
| **Question Paper Generator** | `Exam` & `ExamResult` exist; no question bank or paper generator. | Need `question-paper` module with question bank (subject/class/chapter/topic/difficulty/type), manual + random selection, marks validation, and answer key. |
| **Auth, Onboarding & Super Admin** | JWT + rotating refresh + email OTP + new-device OTP + SuperAdmin dashboard exist and are functional. | Verified `schoolId` isolation and single `Professional — PKR 3,000/month` plan. |

---

## 3. Implementation Plan

1. **Communication Module** (`backend/src/modules/communication/`): Student-scoped parent-teacher threads, role guards, read/unread tracking, attachment size/type validation.
2. **WhatsApp Cloud API Abstraction** (`backend/src/modules/notification/whatsapp-cloud.service.ts`): Official Meta Graph API v19+ template sender, school-level credential config, delivery log & honest failure status.
3. **Question Paper Generator** (`backend/src/modules/exam/question-paper.service.ts` & controller endpoints): Question bank, manual/random paper generation, total marks validation, and answer key.
4. **Tests & Builds**: Unit tests for new services + `npm --prefix backend run build` + `npm --prefix frontend run build`.
