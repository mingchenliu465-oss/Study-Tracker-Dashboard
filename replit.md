# Study Planner

A focused study planner web app for high school students to organize daily tasks, track study sessions, run Pomodoro timers, and monitor progress across subjects.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/study-planner run dev` — run the frontend (port auto-assigned)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + Shadcn UI + Recharts + Framer Motion + Wouter
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — Drizzle ORM tables: subjects, tasks, study_sessions
- `artifacts/api-server/src/routes/` — Express route handlers (subjects, tasks, sessions, stats)
- `artifacts/study-planner/src/pages/` — React pages: dashboard, tasks, timer, progress
- `artifacts/study-planner/src/components/layout.tsx` — Sidebar navigation layout

## Architecture decisions

- OpenAPI-first: all endpoints defined in `openapi.yaml`, types/hooks generated via Orval codegen
- Frontend is 100% client-side React with real-time query invalidation via React Query
- Pomodoro timer is implemented entirely in React state — no backend required for timing
- Study sessions are saved to DB on timer completion via `useCreateSession` mutation
- Stats endpoints aggregate raw data with SQL (no materialized views) — fine for student-scale usage

## Product

- **Dashboard** — today's date, quick stats (focus time, tasks, sessions, progress %), today's tasks, recent sessions
- **To-do List** — add/edit/delete tasks with subject tagging, priority levels (low/medium/high), date picker, mark complete
- **Focus Timer** — Pomodoro-style 25/5/15 min cycles, subject selector, session saved on completion with notes
- **Progress** — 7-day study bar chart, per-subject breakdown with progress bars, overall stats (streak, total time, completion rate)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec change
- `pnpm --filter @workspace/db run push` syncs schema to development DB only
- Never import generated hooks with relative paths — always use `@workspace/api-client-react`
- Naming page components the same as an imported UI component causes duplicate declaration errors in Babel

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
