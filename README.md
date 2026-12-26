**StudyOS 2.0 — [中文启动、迁移和测试说明](README-CN.md)**

# StudyOS

A focused study planner for high school students. Plan daily tasks, run distraction-free focus sessions, and see where your study time actually goes.

## Features

- **Dashboard** — View today's focus time, tasks, completed sessions, and overall progress at a glance.
- **Task Management** — Create, edit, and complete tasks with subjects, priorities, and due dates.
- **Focus Timer** — Use Pomodoro-style focus and break cycles, then save completed sessions with notes.
- **Progress Analytics** — Track your seven-day study trend, subject distribution, streak, total focus time, and task completion rate.
- **Subject Tracking** — Organize tasks and study sessions by subject to identify where your time is going.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Data & Charts | TanStack Query, Recharts |
| UI & Routing | Framer Motion, Wouter |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL, Drizzle ORM |
| API & Validation | OpenAPI, Orval, Zod |
| Workspace | pnpm workspaces |

## Getting Started

### Prerequisites

- Node.js 24
- pnpm
- A PostgreSQL database

### Installation

```bash
git clone https://github.com/mingchenliu465-oss/Study-Tracker-Dashboard.git
cd Study-Tracker-Dashboard
pnpm install
```

Set the database connection string in your environment:

```bash
export DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
```

Push the database schema to your development database:

```bash
pnpm --filter @workspace/db run push
```

### Run Locally

Start the API server in one terminal:

```bash
pnpm --filter @workspace/api-server run dev
```

Start the web app in another terminal:

```bash
pnpm --filter @workspace/study-planner run dev
```

The API server runs on port `8080`. Vite prints the frontend URL and port in the terminal.

## Useful Commands

```bash
# Type-check the entire workspace
pnpm run typecheck

# Type-check and build all packages
pnpm run build

# Regenerate API hooks and Zod schemas after changing the OpenAPI spec
pnpm --filter @workspace/api-spec run codegen
```

## Project Structure

```text
.
├── artifacts/
│   ├── api-server/          # Express API and route handlers
│   └── study-planner/       # React web application
├── lib/
│   ├── api-client-react/    # Generated React API client
│   ├── api-spec/            # OpenAPI contract
│   ├── api-zod/             # Generated Zod schemas
│   └── db/                  # Drizzle schema and database configuration
└── package.json             # Workspace scripts and shared tooling
```

The project follows an OpenAPI-first workflow: API contracts live in `lib/api-spec/openapi.yaml`, and client hooks and validation schemas are generated from that specification.

## Author

Created and maintained by **Mingchen Liu**.

GitHub: [@mingchenliu465-oss](https://github.com/mingchenliu465-oss)
