# SchoolOS — Performance Audit (`docs/SCHOOLOS-PERFORMANCE-AUDIT.md`)

**Date:** 2026-12-06

---

## 1. Database & API

- **Prisma Indexes**: Added composite indexes on `CommunicationThread`, `CommunicationMessage`, `WhatsAppDeliveryLog`, `QuestionBankItem`, `QuestionPaper`, `QrAttendanceCredential`, and `QrAttendanceScan`.
- **Unique Constraints**: `WhatsAppConfig_schoolId_key`, `QrAttendanceCredential_tokenHash_key`, and `QrAttendanceScan_schoolId_studentId_mode_scanDate_key`.

## 2. Frontend Bundle

- Vite code-splitting per route (`LandingPage`, `Dashboard`, `Students`, `Finance`, `SuperAdminDashboard`) keeps initial landing bundle lightweight.
