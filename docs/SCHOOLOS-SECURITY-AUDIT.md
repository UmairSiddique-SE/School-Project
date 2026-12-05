# SchoolOS — Security Audit (`docs/SCHOOLOS-SECURITY-AUDIT.md`)

**Date:** 2026-12-06

---

## 1. Authentication & Tenant Isolation

- **JWT & OTP**: Access + rotating refresh tokens, Email OTP verification, new-device login OTP (`LoginOtpChallenge`, `TrustedDevice`).
- **Tenant Scoping**: All queries in `people`, `finance`, `communication`, `exam`, `attendance`, and `notification` enforce `req.user.schoolId`.

## 2. Data Privacy & Financial Integrity

- **CNIC Privacy**: `maskCnic` masks 13-digit CNICs (`*****-*******-X`). Admin confirmation (`confirmed: true`) is required before linking a student to an existing parent.
- **QR Attendance**: Uses 24-byte random tokens stored as SHA-256 `tokenHash` (no PII or sequential IDs).
- **Transactions**: Partial fee payments and payroll payouts execute inside `prisma.$transaction` with automatic `AccountEntry` ledger entries.
