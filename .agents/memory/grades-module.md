---
name: Grades Module Integration
description: How the grade statistics system was added to Study OS and why Python/SQLite was abandoned.
---

# Grades Module — Study OS Integration

## What was built
Three pages added to study-planner frontend (`/grades`, `/grades-exams`, `/grades-analysis`) backed by Express routes at `/grades-api/*`.

## Key decisions

**Why not Python FastAPI + SQLite:**
- `better-sqlite3` failed to install (native compilation issues in this Replit env).
- No Python artifact type exists in `createArtifact`, so `/grades-api` routing couldn't be registered via artifact.toml.
- `verifyAndReplaceArtifactToml` requires an existing artifact.toml — can't bootstrap new Python artifacts this way.

**Why:** Use existing Express API server (port 8080) — add `/grades-api` as a second path in its artifact.toml, then mount a new Express router at that prefix. Uses existing PostgreSQL via Drizzle ORM.

**How to apply:** For future Python backend needs, either proxy through Express or rethink the approach. For new DB tables, add to `lib/db/src/schema/`, update `index.ts`, run `pnpm --filter @workspace/db run push`, then `typecheck:libs`.

## Files
- Schema: `lib/db/src/schema/exams.ts`, `lib/db/src/schema/exam_grades.ts`
- Routes: `artifacts/api-server/src/routes/grades.ts` (mounted at `/grades-api` in `app.ts`)
- Frontend client: `artifacts/study-planner/src/lib/grades-client.ts` (plain fetch, no generated hooks)
- Pages: `artifacts/study-planner/src/pages/grades-dashboard.tsx`, `grades-exams.tsx`, `grades-analysis.tsx`
- Seed data auto-runs on startup if exams table is empty.
