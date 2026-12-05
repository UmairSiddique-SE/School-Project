# SchoolOS — Release Checklist (`docs/SCHOOLOS-RELEASE-CHECKLIST.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`

---

## 1. Pre-Merge & Deployment Steps

1. Review PR from `feat/remaining-erp-features` → `main`.
2. Run `npx prisma migrate deploy` on Neon PostgreSQL (applies additive `20261206000000_erp_persistent_modules` migration).
3. Verify Render (backend) and Vercel (frontend) deployments.
4. Configure per-school Meta WhatsApp Cloud API credentials in `WhatsAppConfig` when ready.
