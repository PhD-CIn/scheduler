# Slice S2: Resolve conflicts and confirm

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: B · Depends on: S1

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Design, Decisions D3, D4, D6, D10, AC-08 to AC-14

## Goal

For each conflicting date the person picks another block of the same day or skips it, may skip free dates, and books all remaining dates at once, or none.

## Owns

- `apps/api/src/reservations/series.dto.ts`, `series.service.ts`, `series.controller.ts`
- `apps/web/src/series-review.ts`, `pages/RecurringPage.tsx`, `RecurringPage.module.css`, `suggestions.ts` (only the parameter type of `suggestBlocks`)
- Task folder: `evidence/AC-08*` to `AC-14*`, their scripts, `evidence/scripts/series-review-check.ts`

## Must not touch

- `series-rules.ts`: S1 (report a defect)
- `apps/web/src/api/`, `prisma/`: S0
- `reservations.service.ts`, `reservations.controller.ts`, `MyReservationsPage.*`: S3

## Shapes to use

- Plan, "Core types and contract": `bookings`, order of checks, `Choice`, `reviewRows`, texts.
- One `$transaction`: for each booking, `confirmedOverlap`; any hit throws CONFLICT and nothing is created; else create with one `randomUUID()` as `seriesId`.
- Telemetry: D10.
- Day data: `useQueries` over `resourceReservationsQuery` for dates that conflict or have a move. While loading, "Confirmar" is disabled.
- A move that is no longer in that date's blocks makes the row `conflict` again; the choice is replaced only when the person picks again. Skips are never dropped.
- On any confirm error, invalidate `reservationsKey` (preview and days reload) and keep `choices`. On 409 show the R13 text; other errors show the API message.
- On success, show "N reservas criadas" and clear the review.

## Tests first

Write `evidence/scripts/series-review-check.ts` before changing `series-review.ts`.

| Test | Rule | Expected |
|---|---|---|
| conflict without choice | R10 | `conflict`, time null |
| move to a listed block | R9 | `moved` |
| move to a block no longer free | R13 | `conflict` |
| skip on a free date | R11 | `skipped`, no added row |
| move on a date whose conflict disappeared | R13 | still `moved` |

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-08 to AC-14 | The scenarios in the plan | As in the plan | `../evidence/AC-<nn>-<slug>.png` |

Also: the check script, `pnpm build` and `pnpm lint` pass.

## Known premises and environment

- A rejected transaction left no rows, and of two concurrent confirmations exactly one succeeded.
- `ValidationPipe` with `@ValidateNested`, `@Type`, `@ArrayMinSize(1)`, `@ArrayMaxSize(27)` works; add `@ArrayUnique` on `date`.
- Each scenario uses its own weekday or time so data from one does not disturb another.
