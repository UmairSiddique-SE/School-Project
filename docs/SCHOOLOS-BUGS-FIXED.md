# SchoolOS — Bugs Fixed (`docs/SCHOOLOS-BUGS-FIXED.md`)

**Date:** 2026-12-06  
**Branch:** `feat/remaining-erp-features`

---

## 1. Root Causes & Fixes

1. **Missing `Query` import in `people.controller.ts`**: Added `Query` to `@nestjs/common` imports.
2. **Implicit `any[]` in `question-paper.service.ts`**: Typed `selected` as `Awaited<ReturnType<typeof this.prisma.questionBankItem.findMany>>`.
3. **Missing Jest types in `cnic.util.spec.ts`**: Added `/// <reference types="jest" />`.
4. **In-memory `Map`s in Communication, WhatsApp, QuestionPaper**: Replaced with persistent Prisma models (`CommunicationThread`, `CommunicationMessage`, `WhatsAppConfig`, `WhatsAppDeliveryLog`, `QuestionBankItem`, `QuestionPaper`) + additive migration `20261206000000_erp_persistent_modules`.
5. **Markdownlint formatting**: Fixed `MD022`, `MD032`, `MD060` across `docs/*.md`.
