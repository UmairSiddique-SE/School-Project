# SchoolOS — Market Readiness Report (`docs/SCHOOLOS-MARKET-READINESS.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`  
**Plan:** Professional — PKR 3,000/month — Unlimited students and staff

---

## 1. Status Overview

- **Complete and tested**:
  - CNIC normalization & masking (`cnic.util.ts` + `cnic.util.spec.ts`)
  - Backend TypeScript + Prisma build (`prisma generate && nest build`)
  - Frontend TypeScript + Vite production build (`tsc -b && vite build`)
- **Implemented (Backend Persistent via Prisma)**:
  - Parent CNIC lookup & admin-confirmed family linking (`people.controller.ts`, `people.service.ts`)
  - Student Fee Ledger, Defaulters, Collection Reports, Partial Payments (`finance.controller.ts`, `finance.service.ts`)
  - Staff Payroll & Leave workflow (`people.controller.ts`, `people.service.ts`)
  - Parent-Teacher Communication (`CommunicationThread`, `CommunicationMessage`)
  - Question Paper Generator (`QuestionBankItem`, `QuestionPaper`)
  - QR Attendance (`QrAttendanceCredential`, `QrAttendanceScan`)
- **Requires external credentials**:
  - Meta WhatsApp Business Cloud API (`phoneNumberId`, `accessToken` per school)
- **Not deployed**:
  - All changes remain on `feat/remaining-erp-features` awaiting merge approval.
