# SchoolOS — Migration Safety (`docs/SCHOOLOS-MIGRATION-SAFETY.md`)

**Date:** 2026-12-06  
**Migration:** `backend/prisma/migrations/20261206000000_erp_persistent_modules/migration.sql`

---

## 1. Safety Audit

- **Additive Only**: Uses `CREATE TABLE IF NOT EXISTS`, `CREATE UNIQUE INDEX IF NOT EXISTS`, and `DO $$ BEGIN ... EXCEPTION WHEN duplicate_object THEN null; END $$;`.
- **Zero Destructive SQL**: No `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or `DELETE` statements.
- **Backward Compatible**: Existing `School`, `Student`, `Parent`, `Staff`, `FeePayment`, and `Payroll` tables are untouched.
- **Rollback**: New tables can be safely ignored or dropped if needed without affecting existing production data.
