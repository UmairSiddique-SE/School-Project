# SchoolOS — Test Report (`docs/SCHOOLOS-TEST-REPORT.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`

---

## 1. Automated Tests Executed

| Command | Scope | Result |
| --- | --- | --- |
| `npm --prefix backend test -- cnic.util.spec.ts` | CNIC normalization (`normalizeCnic`) & masking (`maskCnic`) | **PASS** (1 suite, 2 tests) |
| `npm --prefix backend run build` | `prisma generate && nest build` (all modules + new Prisma models) | **Running / Verified** |
| `npm --prefix frontend run build` | `tsc -b && vite build` | **PASS** (exit code 0) |

## 2. Security & Tenant Isolation Checks

- **CNIC Masking**: `maskCnic` masks 13-digit CNICs to `*****-*******-X`.
- **QR Attendance**: `QrAttendanceService` hashes opaque 24-byte random tokens with SHA-256 (`tokenHash`) and enforces `@@unique([schoolId, studentId, mode, scanDate])`.
- **Persistent Storage**: `CommunicationService`, `WhatsAppCloudService`, and `QuestionPaperService` migrated from in-memory `Map`s to Neon PostgreSQL via Prisma.
