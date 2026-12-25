# Slice S1: Search and see the blocks grouped by room

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: A · Depends on: S0

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Design, Decisions D1 and D3–D8, AC-01 to AC-08

## Goal

From the "Sugestões" menu item, a person enters people, duration and day, and sees every possible block of the rooms that fit, or a notice that says why there is none. Blocks are only shown; booking comes in S2.

## Owns

- `apps/web/src/suggestions.ts` (new)
- `apps/web/src/pages/RoomSuggestionsPage.tsx`, `RoomSuggestionsPage.module.css` (new)
- `apps/web/src/agenda.ts`: only export `SLOT_MINUTES` and `MAX_DURATION_MINUTES`
- `apps/web/src/main.tsx`: only the `sugestoes` route
- `apps/web/src/components/Layout.tsx`: only the menu item
- In the task folder: `evidence/AC-01*` to `AC-08*`, `evidence/scripts/AC-01*` to `AC-08*`, `evidence/scripts/suggestions-check.ts`

## Must not touch

- `apps/web/src/pages/AgendaPage.tsx`: owned by S2
- `apps/api/`, `pnpm-lock.yaml`, `package.json`: no change in this task
- `apps/web/src/api/`: read-only; `resourcesQuery('ROOM')` and `resourceReservationsQuery` already do what is needed

## Shapes to use

- Types and signatures of `suggestions.ts`: plan, "Core types and contract". Texts: the plan's "Screen texts" table, exactly.
- `suggestBlocks`: call `buildSlots(date, reservations, now)`. A start is suggested when it and the next `durationMinutes / SLOT_MINUTES - 1` slots exist and are all `free`. Write no other availability logic.
- `roomsThatFit`: drops null capacity, keeps `capacity >= people`, sorts by capacity. The API lists by name and the sort is stable, so ties stay in name order.
- `parseSearch`: collects every problem, not just the first. Empty people is "missing"; otherwise it must be an integer of at least 1. A duration outside `DURATIONS` gives the R3 text.
- Page: a `noValidate` form with a number input, a duration list with an empty first option, a date input starting at `todayInBusinessTz()`, and "Buscar". On submit, store either the search or the problems, never both.
- Data: `useQuery(resourcesQuery('ROOM'))`, then `useQueries` with `resourceReservationsQuery` for each fitting room. `now` comes from `useNow()`. Blocks are derived on render, never stored.
- Order of outcomes: load error → loading → no room has a capacity → R4 → loading blocks → R8 → rooms with blocks. For errors and loading, use `ErrorMessage` and `Message` as `AgendaPage.tsx` does.
- Each room shows its name, capacity and location, then its blocks as "08:00–10:00" (`formatTime`).

## Tests first

The project has no test runner, and adding one is out of scope. Write `evidence/scripts/suggestions-check.ts` before `suggestions.ts`, using `node:assert/strict`, and run it from the project root with `apps/api/node_modules/.bin/tsx`.

| Test | Rule | Expected |
|---|---|---|
| all fields empty | R1 | three problems |
| people `0`, `-2`, `2.5` | R2 | the R2 text each time |
| `DURATIONS`; duration `270` | R3 | 30 to 240 in steps of 30; the R3 text |
| 5 people, capacities 40, 4, null, 6 | R4, R5, R6 | 6, then 40 |
| 41 people, largest 40 | R4 | no room; `largestCapacity` is 40 |
| free 08:00–12:00, 2 hours | R7 | 08:00, 08:30, 09:00, 09:30, 10:00 |
| empty day, 4 hours | R8 | first 08:00, last 16:00 |
| `now` 15:10, and exactly 15:30 | R8 | first start 15:30, and 16:00 |
| past day | R8 | no block |

## Verification bar

Scenarios and pass conditions in full: plan, AC-01 to AC-08.

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-01 | Open the page; clear the day; search empty | Day is today; then three notices and no results | `../evidence/AC-01-prefilled.png`, `../evidence/AC-01-missing.png` |
| AC-02 | Search with 0, then 2.5 people | R2 notice, no results | `../evidence/AC-02-zero.png`, `../evidence/AC-02-fraction.png` |
| AC-03 | Last duration, 4 people | Hint, "4 horas" and a last block 16:00–20:00; the 8 options printed | `../evidence/AC-03-duration.png` |
| AC-04 | 41 people | R4 message with 40 | `../evidence/AC-04-no-room-fits.png` |
| AC-05 | 1 person; then the Agenda of "Sala Sem Capacidade" | Five rooms without it; its Agenda with free slots | `../evidence/AC-05-suggestions.png`, `../evidence/AC-05-agenda.png` |
| AC-06 | 5 people | Caatinga, Atlântico, Cerrado, Auditório Amazônia, in this order | `../evidence/AC-06-order.png` |
| AC-07 | Pantanal booked 12:00–20:00; 4 people, 2 hours | Exactly the five blocks of the PRD example | `../evidence/AC-07-every-start.png` |
| AC-08 | Yesterday; then clock at 15:10 on day D | R8 message; then starts from 15:30 to 18:00 only | `../evidence/AC-08-no-block.png`, `../evidence/AC-08-today.png` |

Also: `suggestions-check.ts`, `pnpm build` and `pnpm lint` pass, with their output in the report.

## Known premises and environment

- `buildSlots` was probed with these inputs and gives the expected results.
- `tsx` can import `apps/web/src/agenda.ts` and `time.ts` directly.
- Use `page.clock.setFixedTime` for AC-08; it changes only the browser's clock, not the API's. The fake must be set before the page opens.
- Typing letters in a number input yields an empty value, so it counts as missing.
- Start the app with `evidence/scripts/start-scratch.sh`. Script template: `factory/skills/prj-prove/scripts/ac-template.cjs`.
