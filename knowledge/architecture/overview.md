# Scheduler — Overview

## What it does
Books rooms and equipment in 30-minute slots, within business hours (08:00–20:00 America/Sao_Paulo). It is the base project of the Software Factory course: a small working app whose API is instrumented with OpenTelemetry (traces, logs, metrics) and visualized in Grafana.

## Context (C4 L1)
- **User** (browser): picks a user from a selector (no login), browses resources, books free slots, cancels own reservations.
- **Grafana LGTM stack** (`grafana/otel-lgtm` container): receives the API's telemetry over OTLP HTTP and shows the "Scheduler API" dashboard.
- No outbound calls to third-party services.

## Containers (C4 L2)
| Container | Tech | Port | Uses |
|---|---|---|---|
| `apps/api` | NestJS 11 on Express, Prisma 7 with the better-sqlite3 adapter | 3001, prefix `/api` | SQLite file; OTLP to `lgtm` |
| `apps/web` | React 19 + React Router + TanStack Query, built by Vite | 5173 (`pnpm dev`), 8080 (nginx in Docker) | calls `/api`, proxied to the API |
| `lgtm` | `grafana/otel-lgtm:0.42.0`: Grafana, Loki, Tempo, Prometheus, OTel Collector | 3000 (Grafana), 4317/4318 (OTLP) | provisioned dashboard from `infra/grafana/` |
| SQLite | file database | — | `apps/api/dev.db` locally, `/data/scheduler.db` (volume `api-data`) in Docker |

Monorepo: pnpm workspace with `apps/*`. Business rules for reservations live as pure functions in `apps/api/src/reservations/reservation-rules.ts`; the web app mirrors the slot grid in `apps/web/src/agenda.ts`.
