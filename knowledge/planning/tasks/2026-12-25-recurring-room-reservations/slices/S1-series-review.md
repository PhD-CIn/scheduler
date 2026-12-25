# Slice S1: Set up a series and review its dates

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: A · Depends on: S0

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Design, Decisions D1, D5, D9, AC-01 to AC-07

## Goal

From the "Reserva recorrente" menu item a person enters room, time, duration, pattern, start and end, and sees every date of the series with "Livre" or "Conflito", or a notice saying why there is no review. Nothing can be booked yet.

## Owns

- `apps/api/src/reservations/series-rules.ts`, `series.dto.ts`, `series.service.ts`, `series.controller.ts` (new), `apps/api/src/app.module.ts`
- `apps/web/src/series.ts`, `series-review.ts`, `pages/RecurringPage.tsx`, `pages/RecurringPage.module.css` (new), `main.tsx` (route `serie`), `components/Layout.tsx` (menu item)
- Task folder: `evidence/AC-01*` to `AC-07*`, their scripts, `evidence/scripts/series-rules-check.ts`

## Must not touch

- `prisma/`, `apps/web/src/api/`, `reservation-rules.ts`: S0
- `reservations.service.ts`, `reservations.controller.ts`, `MyReservationsPage.*`: S3
- `agenda.ts`, `suggestions.ts`: read-only in this slice

## Shapes to use

- Plan, "Core types and contract": `SeriesRuleBody`, `expandSeries`, the preview response, `parseSeriesForm`, texts.
- `series.service.ts` preview: room exists and `type === 'ROOM'`; `expandSeries`; map series violations to `problem`; `checkNewReservation` on the dates (throw `violationError`); `conflict` = a row found with `confirmedOverlap`.
- Dates and times: `TZDate` in `America/Sao_Paulo`, never the host time zone.
- `reviewRows` in this slice takes no choices: status is `free` or `conflict`.
- Page state: the submitted rule or the problems. A new submit replaces both. Rows are derived.
- Weekly or monthly is a pair of radio buttons; the end is a choice between "vezes" and "até".

## Tests first

No test runner. Write `evidence/scripts/series-rules-check.ts` (`node:assert/strict`, fixed `now`, run with `apps/api/node_modules/.bin/tsx`) before `series-rules.ts`.

| Test | Rule | Expected |
|---|---|---|
| Tuesdays from a Monday, 4 times | R6 | 4 dates, first the next day |
| start date already a match | R6 | it is the first date |
| 4th and last Friday of a 5-Friday month | R2 | two different dates |
| until = a matching date | R3 | included |
| 30 weekly times; until 7 months ahead | R4 | SERIES_TOO_LONG |
| start 31 Aug | R4 | nothing after 28 Feb |
| until = first match | R5 | SERIES_TOO_SHORT |
| start yesterday | R7 | SERIES_START_IN_PAST |
| today, time passed, 4 times | R7 | 4 dates, first in 7 days |
| 15:00 on every date | R8 | 18:00 UTC each |

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-01 to AC-07 | The scenarios in the plan | As in the plan | `../evidence/AC-0<n>-<slug>.png` |

Also: the check script, `pnpm build` and `pnpm lint` pass, with output in the report.

## Known premises and environment

- A series has at most 27 dates. `TZDate` with `addDays`, `addMonths`, `endOfMonth` gave correct weekly and monthly dates under two host time zones.
- The browser clock can be fixed with Playwright; the API clock cannot. Run AC-06 after 08:00 São Paulo.
- Start the app with `evidence/scripts/start-scratch.sh`.
