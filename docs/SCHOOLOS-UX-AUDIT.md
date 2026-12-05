# SchoolOS — UX Audit (`docs/SCHOOLOS-UX-AUDIT.md`)

**Date:** 2026-12-06

---

## 1. Public Website & Landing Page

- **Dark & Light Theme**: Full-page theme isolation on `/` (`LandingPage.tsx`), with `PortalsShowcase`, `PrintsShowcase`, `JoinSteps`, `Pricing` (single PKR 3,000/month plan), and `FAQ`.
- **SEO**: Added `robots.txt` and `sitemap.xml` in `frontend/public/` for `https://schoolos.click`.

## 2. Internal ERP Portals

- **Responsive Design**: Tailwind CSS responsive grids across `Dashboard`, `Students`, `ClassesLive`, `Finance`, `Staff`, `ParentPortal`, `StudentPortal`, and `SuperAdminDashboard`.
- **Print-Ready Outputs**: Admission slips, fee challans, result cards, and student ID cards formatted for A4/thermal printing.
