# Slice S3: Series mark and cancellation

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: A · Depends on: S0

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Design, Decisions D7, D8, D10, AC-15 to AC-17

## Goal

In My reservations, series dates are marked; the owner cancels one date as today, or all dates that have not started.

## Owns

- `apps/api/src/reservations/reservations.service.ts`, `reservations.controller.ts`
- `apps/web/src/pages/MyReservationsPage.tsx`, `MyReservationsPage.module.css`
- Task folder: `evidence/AC-15*` to `AC-17*`, their scripts, `evidence/scripts/series-data.ts`

## Must not touch

- `series.*`, `app.module.ts`, `RecurringPage.*`: S1 and S2
- `apps/web/src/api/`, `prisma/`, `reservation-rules.ts`: S0

## Shapes to use

- `cancelSeries(user, seriesId)` in one transaction: no reservation with that id → SERIES_NOT_FOUND; another owner → NOT_OWNER; cancel every one for which `checkCancellation` returns null; none → NOT_CANCELLABLE; return the cancelled ones.
- Route `POST reservation-series/:id/cancel`, `@HttpCode(200)`, `ParseUUIDPipe`, `@ApiResponse` entries as on the single cancel.
- Page: badge "Série" when `seriesId` is set, in both tabs; "Cancelar datas futuras" on rows that are confirmed, not started and in a series; `window.confirm` first.
- `series-data.ts`: writes, with Prisma, one series with a past date, a cancelled date and 3 future ones for the first user. It refuses a `DATABASE_URL` that is unset or ends in `dev.db`.

## Tests first

Omitted: no test runner; the rule used (`checkCancellation`) is unchanged.

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-15 | Cancel one date; open the Agenda of another | As in the plan | `../evidence/AC-15-mark-and-cancel-one.png` |
| AC-16 | "Cancelar datas futuras", then "Anteriores" | As in the plan | `../evidence/AC-16-cancel-future.png` |
| AC-17 | Swagger as another user | 403 and the owner message | `../evidence/AC-17-not-owner.png` |

Also: `pnpm build` and `pnpm lint` pass.

## Known premises and environment

- `seriesId` is already in the responses and `cancelSeries` in the web client (S0).
- Single cancel answered 200, and 422 the second time.
- AC-17 needs two users from the seed.
