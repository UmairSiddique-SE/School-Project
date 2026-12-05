# SchoolOS — Production Readiness (`docs/SCHOOLOS-PRODUCTION-READINESS.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`

---

## 1. Status Matrix

- **Implemented & Persistent (Prisma + PostgreSQL)**:
  - Parent CNIC lookup & admin-confirmed family linking (`GET /people/parents/lookup-cnic`, `POST /people/parents/link-student`)
  - Advanced Fee Ledger, Defaulters, Collection Reports, Partial Payments (`GET /finance/students/:id/ledger`, `GET /finance/defaulters`, `GET /finance/reports/collection`, `POST /finance/payments/:id/partial`)
  - Staff Payroll & Leave (`GET/POST /people/payroll*`, `GET/POST/PATCH /people/leaves*`)
  - Parent-Teacher Communication (`CommunicationThread`, `CommunicationMessage`)
  - WhatsApp Business Cloud API (`WhatsAppConfig`, `WhatsAppDeliveryLog`)
  - Question Paper Generator (`QuestionBankItem`, `QuestionPaper`)
  - QR Attendance (`QrAttendanceCredential`, `QrAttendanceScan`)
- **Awaiting External Credentials**:
  - Meta WhatsApp Business Cloud API (`phoneNumberId`, `accessToken` per school).
- **Not Deployed**:
  - Changes are on `feat/remaining-erp-features` (not merged to `main` or deployed, per instructions).
