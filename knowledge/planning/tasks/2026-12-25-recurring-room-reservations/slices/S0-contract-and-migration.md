# Slice S0: Verify the machine, add the column and the shared contract

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: blocking · Depends on: none

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Premises checked, Core types and contract, Shared resources

## Goal

The migration is proven with the real Prisma engine, reservations carry `seriesId` end to end, and the other slices have the types, violation kinds and web client they need. Nothing changes for the user yet.

## Owns

- `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<timestamp>_add_reservation_series/`
- `apps/api/src/reservations/reservation-rules.ts` (only `VIOLATIONS`), `reservation.dto.ts` (`seriesId`), `reservation.mapper.ts`, `overlap.ts` (new), `reservations.service.ts` (only use `overlap.ts`)
- `apps/web/src/api/types.ts`, `client.ts`, `queries.ts`
- Task folder: `evidence/S0-*.txt`, `evidence/scripts/start-scratch.sh`

## Must not touch

- `apps/api/dev.db`: the user's data
- `pnpm-lock.yaml`, `package.json`: no new dependency
- Pages, routes, `app.module.ts`: S1, S2, S3

## Shapes to use

- Column, index and SQL: plan, "Core types and contract". Prefer creating it with `prisma migrate dev --create-only --name add_reservation_series` against the scratch database; the result should equal the plan's SQL.
- `overlap.ts`: `confirmedOverlap(resourceId: string, start: Date, end: Date)` returns the Prisma `where` now written at `reservations.service.ts:51-56`.
- `VIOLATIONS`: the six kinds in the plan's table.
- `client.ts`: `previewSeries(rule)`, `createSeries(rule, bookings)`, `cancelSeries(seriesId)`; dates converted as `toReservation` does. `types.ts`: `SeriesRuleInput` (the request body), `SeriesPreview`, `SeriesOccurrence`, `Reservation.seriesId`.
- `queries.ts`: `seriesPreviewQuery(rule)` with a key under `reservationsKey`, so a booking invalidates it.
- `start-scratch.sh`: copy `../../2026-12-24-room-suggestions/evidence/scripts/start-scratch.sh` without the extra room step, with its own database file name. It refuses a busy port 3001 or 5173 and never stops a process it did not start.

## Tests first

Omitted: the project has no test setup and this slice adds no rule.

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| — | `node scripts/doctor.mjs` | No failure other than Docker or Grafana | `../evidence/S0-environment.txt` |
| — | `start-scratch.sh` (runs `migrate deploy`), then `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma` on that database | Migration applied; the diff is empty | `../evidence/S0-migration.txt` |
| — | `pnpm build`, `pnpm lint` | Both pass | `../evidence/S0-build.txt` |
| — | Book one slot through the API and list it | The response has `"seriesId": null` | `../evidence/S0-series-id.txt` |

## Known premises and environment

- In Claude's cloud workspace `binaries.prisma.sh` is blocked, so `migrate` cannot run there. If there is no terminal on the user's machine, stop and report: do not call the migration verified.
- To only type-check in such a place, `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true npx prisma generate` produces the client.
- The migration was applied by hand to a copy of `dev.db`: all rows kept.
- Changing `prisma/` needs the user's yes; approval of this plan gives it.
