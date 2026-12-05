# SchoolOS — Staging Readiness (`docs/SCHOOLOS-STAGING-READINESS.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`

---

## 1. Required Environment Variables (Staging)

- **Backend (Render / Staging)**: `DATABASE_URL` (staging Neon PostgreSQL), `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `MAIL_*` (OTP delivery), `CLOUDINARY_*` (media uploads).
- **Frontend (Vercel / Staging)**: `VITE_API_URL` (`https://api.schoolos.click` or staging API URL).
- **Optional Per-School**: Meta WhatsApp Cloud API (`phoneNumberId`, `accessToken`) stored in `WhatsAppConfig`.

## 2. Staging Deployment Steps

1. Provision a separate staging Neon PostgreSQL branch/database.
2. Run `npx prisma migrate deploy` against the staging `DATABASE_URL` only.
3. Deploy `feat/remaining-erp-features` to staging Render + Vercel preview.
4. Verify health-check, login/OTP, and new endpoints before any production merge.
