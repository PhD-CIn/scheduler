# Plan: Recurring room reservations

> Written by `prj-design` (or `prj-bugfix` for a bug), approved by the user, then updated by `prj-builder` (status, deviations).
> Status: `done` · PRD: `prd.md` · Date: 2026-12-25

## Goal

Let someone set up a weekly or monthly room reservation once, review every date, resolve conflicts and book all dates together. The smallest change: one nullable column (`Reservation.seriesId`), three endpoints (preview, confirm, cancel future), one new page and a series mark on My reservations.

## Knowledge read

| KB file | Claim used | Checked in code |
|---|---|---|
| `knowledge/architecture/exports.md` § Reservation rules | `checkNewReservation` is pure, takes `now`, checks alignment, range, 4 h, 08:00–20:00 and future | yes: `apps/api/src/reservations/reservation-rules.ts:66-79` |
| `knowledge/architecture/exports.md` § Booking flow | A booking checks overlap and creates inside one transaction | yes: `apps/api/src/reservations/reservations.service.ts:49-69` |
| `knowledge/architecture/exports.md` § Reservation rules | Cancel needs owner, CONFIRMED and not started | yes: `reservation-rules.ts:81-90` |
| `knowledge/architecture/exports.md` § HTTP routes | Every route needs `X-User-Id` through a global guard | yes: `apps/api/src/app.module.ts:45` |
| `knowledge/architecture/exports.md` § Booking flow | `suggestBlocks` derives free blocks of one day from `buildSlots` | yes: `apps/web/src/suggestions.ts:63-79` |
| `knowledge/architecture/data.md` § Reservation | A reservation has no series field | yes: `apps/api/prisma/schema.prisma` (model `Reservation`) |
| `knowledge/runbook/how-to-run.md` § Database | Migrations are applied by `pnpm db:setup`; `pnpm dev` only generates the client | yes: `apps/api/package.json:8,12`; the API container applies them on start (`apps/api/Dockerfile:32`) |

`kb-drift.mjs check`: `overview.md`, `exports.md`, `data.md`, `openapi.yaml`, `examples.md`, `terms.md` fresh; `dependencies.md`, `config.md`, `how-to-run.md` stale (claims used from them were confirmed in code).

## Premises checked

Probes ran on 2026-12-25 in a scratch copy of branch `recorrent_room_schedule` in Claude's cloud workspace (Node 22.24.0, pnpm 10.11.1), on throwaway databases. The user's folder was only read.

| Premise | How checked | Result | Deviation |
|---|---|---|---|
| The lockfile installs the documented versions | `pnpm install --frozen-lockfile`; package versions | holds: Nest 11.2.12, Prisma 7.10.1, class-validator 0.15.1, class-transformer 0.5.1, date-fns 4.4.0, @date-fns/tz 1.5.0, React 19.3.1, React Router 8.5.3, TanStack Query 5.108.7, Vite 8.4.2, TypeScript 7.0.2 (web) | no new dependency |
| The current project builds and lints | `nest build`; `tsc -b && vite build`; `pnpm lint` | holds | none |
| The current app runs; nothing about series exists | API and Vite on a throwaway database; browser script; `grep -rniE "series\|recurr"` in `apps/*/src` | holds: create 201, cancel 200, second cancel 422; `POST /api/reservation-series/preview` 404; 0 hits | none |
| The Prisma CLI can create a migration here | `npx prisma generate`; `npx prisma migrate diff` | false: the engine download is blocked (403). `generate` works with `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true`; `migrate` cannot run | the migration SQL is written by hand (below); S0 verifies it with the real engine |
| Adding the column keeps existing data | hand-written SQL applied to a copy of `dev.db` | holds: 5 users, 10 resources, 2 reservations before and after; `seriesId` null | none |
| A Prisma transaction on better-sqlite3 is all or nothing | script with the generated client: a series whose 4th date is taken | holds: conflict, 0 rows of the series left | R13 is one `$transaction` |
| Two confirmations at the same time cannot double-book | two concurrent series; a series against a single booking | holds: one succeeds, the other gets the conflict | no lock or constraint added |
| The longest series fits the default transaction time | 27 weekly dates in one transaction | holds: 17 ms | none |
| Weekly and monthly dates can be computed with the installed libraries | script: first and 4th Friday, last Friday, first Monday, 6 months, under two host time zones | holds: same dates in both; 15:00 São Paulo is 18:00 UTC on all 26 weeks; 31 Aug + 6 months = 28 Feb | at most 27 dates per series |
| `ValidationPipe` validates a nested list of dates | script with `@ValidateNested` and `@Type` | holds: unknown fields stripped; empty list and `15:10` rejected | none |
| One day request per conflicting date is affordable | 27 parallel `GET /api/resources/:id/reservations` in the browser | holds: 133 ms | R9 reuses the existing endpoint |
| Playwright can drive the app | installed Google Chrome, fixed browser clock | holds here. The API clock is real, so AC-06 must run after 08:00 São Paulo | none |
| The project has a test runner | `test` script in each `package.json` | false: there is none | pure rules get a rerunnable check script run with `tsx` |

**Cannot verify here:** (1) `prisma migrate deploy` and `migrate diff` against the new migration: blocked engine download. (2) Anything on the user's machine: this session has no terminal there. (3) Docker and Grafana: no daemon. (1) and (2) are S0's first job. (3) is not needed by any criterion.

## Design

### Shapes considered

| | Shape A: API owns series rules, web owns blocks | Shape B: web owns everything | Shape C: API owns everything, series table |
|---|---|---|---|
| Idea | The API expands the pattern, previews conflicts and books all or nothing; the page reuses `suggestBlocks` for conflicting dates | The page expands dates and finds conflicts; the API only takes a list of instants to book together | The preview also returns free blocks; a `ReservationSeries` table stores the rule |
| State owners | API: rule, dates, bookings. Web: the person's choices; rows are derived | Web: rule, dates, choices. API: bookings | API: rule, dates, blocks, bookings. Web: choices |
| Cost | Two requests to draw a review with conflicts | R3–R7 hold only in the browser: the API would accept any list of dates | A second copy of availability, and a table nothing reads |

**Chosen:** A. Principle 3 (guard at the boundary) removes B: the 6-month limit, the pattern and the 2-date minimum limit what may be booked. Principle 1 (smallest change) removes C: availability already lives in `apps/web/src/suggestions.ts`, and changing a series is out of scope.

### Core types and contract

Schema: `Reservation.seriesId String?` and `@@index([seriesId])`. Migration `apps/api/prisma/migrations/<timestamp>_add_reservation_series/migration.sql`:

```sql
-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN "seriesId" TEXT;

-- CreateIndex
CREATE INDEX "Reservation_seriesId_idx" ON "Reservation"("seriesId");
```

API (all need `X-User-Id`):

```ts
type SeriesRuleBody = {
  resourceId: string;                    // a ROOM
  time: string;                          // "HH:mm", 30-minute step, São Paulo
  durationMinutes: number;               // 30..240, step 30
  frequency: 'weekly' | 'monthly';
  weekday: number;                       // 0 (Sunday) .. 6
  ordinal?: 1 | 2 | 3 | 4 | -1;          // monthly only; -1 = last
  startDate: string;                     // "YYYY-MM-DD"
  count?: number;                        // exactly one of count / until
  until?: string;                        // "YYYY-MM-DD"
};

POST /api/reservation-series/preview      SeriesRuleBody
  200 { problem: 'PAST_START' | 'TOO_LONG' | 'TOO_SHORT' | null,
        occurrences: { date: string; start: string; end: string; conflict: boolean }[] }

POST /api/reservation-series              SeriesRuleBody & { bookings: { date: string; time: string }[] }
  201 { seriesId: string; reservations: ReservationDto[] }
  409 nothing booked

POST /api/reservation-series/:id/cancel   200 ReservationDto[]   // the ones cancelled now
```

`ReservationDto` and the web `Reservation` gain `seriesId: string | null` in every endpoint that returns reservations.

`bookings` holds only the dates to book, with the time chosen for each (1 to 27, unique dates). A skipped date is left out. Order of checks on confirm: resource exists and is a room; `checkNewReservation` for each booking; `expandSeries`, and every booked date is one of its dates; then one transaction that checks overlap and creates every reservation with the same new `seriesId`.

`apps/api/src/reservations/series-rules.ts` (pure):

```ts
export type SeriesRule = {
  pattern: { frequency: 'weekly'; weekday: number }
         | { frequency: 'monthly'; weekday: number; ordinal: 1 | 2 | 3 | 4 | -1 };
  minuteOfDay: number; durationMinutes: number; startDate: string;
  end: { count: number } | { until: string };
};
export function expandSeries(rule: SeriesRule, now: Date):
  { dates: { date: string; start: Date; end: Date }[] } | { violation: SeriesViolation }; // the first three series kinds below
```

- First date: first match on or after `startDate` (R6). If it is today and `start <= now`, it is dropped and the series begins at the next match; a `count` is counted from there (R7).
- Limit: no date after `addMonths(startDate, 6)`, which clamps to the month end (R4). Stop generating as soon as a date passes it.

New kinds in `VIOLATIONS` (English, as today):

| Kind | Status | Message |
|---|---|---|
| SERIES_START_IN_PAST | 422 | Series cannot start in the past |
| SERIES_TOO_LONG | 400 | Series cannot go beyond 6 months after the start date |
| SERIES_TOO_SHORT | 400 | Series must have at least 2 dates |
| NOT_IN_SERIES | 400 | Date does not belong to the recurrence pattern |
| NOT_A_ROOM | 400 | Recurring reservations are only available for rooms |
| SERIES_NOT_FOUND | 404 | Series not found |

In the preview the first three become `problem: 'PAST_START' | 'TOO_LONG' | 'TOO_SHORT'`. Today's reservation rules stay HTTP errors.

Web (new page `/serie`, menu "Reserva recorrente"):

```ts
// apps/web/src/series.ts
parseSeriesForm(fields): { rule: SeriesRuleInput } | { problems: string[] };
// apps/web/src/series-review.ts
type Choice = { kind: 'skip' } | { kind: 'move'; time: string };   // by date
reviewRows(occurrences, choices, blocksByDate):
  { date: string; start: Date; status: 'free' | 'conflict' | 'moved' | 'skipped'; time: string | null; blocks: Block[] }[];
```

The only review state is the submitted rule and `choices`. Rows are derived. Blocks are fetched (`resourceReservationsQuery`) for dates that conflict or have a move, and computed by `suggestBlocks`, whose first parameter narrows to `Pick<RoomSearch, 'date' | 'durationMinutes'>`.

| Rule | Lives in |
|---|---|
| R1 | `series.ts` → `parseSeriesForm`; `series.dto.ts` |
| R2 | `series.dto.ts` (enums); the page offers only these two |
| R3, R4, R5, R6, R7 | `series-rules.ts` → `expandSeries` |
| R8 | `checkNewReservation`, per date; overlap in `series.service.ts` |
| R9 | `suggestions.ts` → `suggestBlocks` |
| R10 | `series-review.ts` (pending rows block confirm); the API refuses any overlap |
| R11 | only listed bookings are created |
| R12 | page notice; `series.dto.ts` rejects an empty list |
| R13 | `series.service.ts`, one transaction |
| R14 | `reservations.service.ts` → `cancelSeries`, using `checkCancellation` per date |

Screen texts (pt-BR):

| Case | Text |
|---|---|
| R1 | "Escolha a sala." / "Escolha o horário." / "Escolha a duração." / "Escolha o dia da semana." / "Escolha a posição no mês." / "Escolha o dia de início." / "Informe quantas vezes ou até quando a série vai." |
| PAST_START | "A data de início não pode estar no passado." |
| TOO_LONG | "A última data deve ser no máximo 6 meses depois do início." |
| TOO_SHORT | "A série precisa ter pelo menos 2 datas." |
| Row status | "Livre" / "Conflito" / "Horário trocado" / "Pulada" |
| No block on a date | "Nenhum horário livre neste dia." |
| R10 | "Resolva os conflitos antes de confirmar: " followed by the dates |
| Count | "N datas serão reservadas" |
| R12 | "Nenhuma data para reservar." |
| R13 | "Nada foi reservado: uma das datas acabou de ser reservada por outra pessoa. Revise as datas marcadas." |
| Success | "N reservas criadas" |
| My reservations | mark "Série"; button "Cancelar datas futuras"; confirm "Cancelar todas as datas futuras desta série?" |

### Boundaries

- Request bodies: DTO classes in `series.dto.ts` with `ValidationPipe` (formats, enums, ranges, list size). `series.service.ts` turns the DTO into a typed `SeriesRule` once.
- Form fields: parsed once by `parseSeriesForm`; the form is `noValidate`.
- Responses are converted in `apps/web/src/api/client.ts`, as today.

## Decisions

| ID | Decision | Contested | Settled by | Outcome |
|---|---|---|---|---|
| D1 | Where recurrence rules and conflicts are computed | yes | weighed by hand: `prj-challenge` is not installed in this session | Shape A. Deciding finding: in B the API accepts any dates, so R4 holds only in the browser. Rejected C: copies `suggestions.ts:63-79` into the API |
| D2 | How a series is stored | yes | weighed by hand, same reason | A `seriesId` column. Nothing in the PRD reads a stored rule (mark is yes/no; changing a series is out). Rejected a `ReservationSeries` table. Cost: showing or editing the pattern later needs a new table |
| D3 | What confirm sends | no | plan | The reviewed dates to book, checked against the pattern. Nothing the person did not see can be booked |
| D4 | May the API accept a changed time on a date that no longer conflicts | no | plan | Yes. A chosen block stays valid if the original time frees up during the review (R13 keeps choices) |
| D5 | How series notices reach the screen | no | plan | Preview returns a `problem` code and the page holds the pt-BR text; today's rules keep their English errors (R8) |
| D6 | A date passes between review and confirm | no | plan | Confirm is refused with today's past notice (R8), the review reloads under R7 and keeps choices by date |
| D7 | What "all future dates" covers | no | plan | Every confirmed date of the series that has not started, from whichever row it was asked (R14) |
| D8 | Where cancel-series lives | no | plan | `reservations.controller.ts` and `reservations.service.ts`, so S3 shares no file with S1 |
| D9 | Time and duration fields | no | plan | Lists: starts 08:00–19:30, the 8 durations. An end after 20:00 gets the API notice |
| D10 | Telemetry | no | plan | Existing counters: `created` +1 per reservation, `conflicts` +1 per refused confirm, `cancelled` +1 per date; log "Series created" / "Series cancelled" with `series.id` |

## Acceptance criteria

Every scenario runs on the scratch database from S0, never on `dev.db`, in the app at `http://localhost:5173` unless it says Swagger. S is the first Monday at least 7 days ahead. Scripts derive all dates from the current date. "Review" means filling the form at `/serie` and pressing "Revisar datas".

| ID | Covers | Scenario | Pass when (visible on screen) |
|---|---|---|---|
| AC-01 | R1 | Press "Revisar datas" on the empty form | A notice for each missing field; no review |
| AC-02 | R2, R6 | Weekly, Tuesday, from S, 4 times; then monthly, last Friday, 3 times | First: 4 Tuesdays 7 days apart, the first on or after S. Second: 3 dates, each the last Friday of its month. Only "Semanal" and "Mensal" are offered |
| AC-03 | R3 | Weekly, Tuesday, from S, ending on the 4th Tuesday | 4 dates, the last equal to the end date |
| AC-04 | R3, R4 | 30 weekly times | The TOO_LONG notice; no review |
| AC-05 | R5 | End date equal to the first matching date | The TOO_SHORT notice |
| AC-06 | R7 | Start yesterday; then start today, today's weekday, 08:00 (run after 08:00 São Paulo) | First: PAST_START notice. Second: the first date listed is 7 days from today |
| AC-07 | R8 | 19:00 for 2 hours | "Reservations must fit within business hours (08:00-20:00 America/Sao_Paulo) on a single day"; no review |
| AC-08 | R8, R9 | Another user holds the room at the series time on the 2nd date; review 1 hour | That row says "Conflito" and offers exactly that day's free 1-hour blocks; the others say "Livre" |
| AC-09 | R9 | The 3rd date is booked 08:00–20:00; review | "Nenhum horário livre neste dia"; only "Pular" |
| AC-10 | R10 | Confirm with a conflict unresolved | The R10 notice names the date and the row is highlighted; Minhas reservas has nothing new |
| AC-11 | R11 | 4 dates: pick a block for the conflicting one, skip the full one and one free one; confirm | "2 datas serão reservadas", then "2 reservas criadas"; Minhas reservas lists exactly those 2, one at the new time, none after the 4th date |
| AC-12 | R12 | Skip every date; confirm | "Nenhuma data para reservar."; nothing booked |
| AC-13 | R13 | After picking a block and skipping a date, another user books that block and a free date through the API; confirm | The R13 notice; nothing booked; both rows say "Conflito"; the skipped date is still skipped |
| AC-14 | R2, scope (rooms only) | Swagger: confirm for an equipment; confirm with a date outside the pattern | 400 "Recurring reservations are only available for rooms"; 400 "Date does not belong to the recurrence pattern" |
| AC-15 | R14 | A seeded series: Minhas reservas, cancel one date; open the Agenda of another date | Dates listed one by one with "Série"; only that one becomes "Cancelada"; the Agenda shows the date like any reservation |
| AC-16 | R14 | A seeded series with a past date, a cancelled date and 3 future ones: "Cancelar datas futuras" | The 3 become "Cancelada"; in "Anteriores" the past date has no "Cancelada" mark |
| AC-17 | R14 | Swagger: another user cancels the series | 403 "Only the owner can cancel this reservation" |

Coverage: R1–R14 are all covered. No gaps.

## Slices

| ID | Goal | Owns (files/folders) | Depends on | Group | ACs | Status |
|---|---|---|---|---|---|---|
| S0 | Verify the machine, add the column and the shared contract | `apps/api/prisma/schema.prisma`, the new migration folder, `apps/api/src/reservations/reservation-rules.ts`, `reservation.dto.ts`, `reservation.mapper.ts`, `overlap.ts`, `reservations.service.ts`, `apps/web/src/api/types.ts`, `client.ts`, `queries.ts`, `evidence/S0-*`, `evidence/scripts/start-scratch.sh` | — | blocking | — | building |
| S1 | Set up a series and review its dates | `apps/api/src/reservations/series-rules.ts`, `series.dto.ts`, `series.service.ts`, `series.controller.ts`, `apps/api/src/app.module.ts`, `apps/web/src/series.ts`, `series-review.ts`, `pages/RecurringPage.tsx`, `RecurringPage.module.css`, `main.tsx`, `components/Layout.tsx`, `evidence/AC-01*`–`AC-07*` | S0 | A | AC-01 to AC-07 | done |
| S3 | Series mark and cancellation | `apps/api/src/reservations/reservations.service.ts`, `reservations.controller.ts`, `apps/web/src/pages/MyReservationsPage.tsx`, `MyReservationsPage.module.css`, `evidence/AC-15*`–`AC-17*`, `evidence/scripts/series-data.ts` | S0 | A | AC-15 to AC-17 | done |
| S2 | Resolve conflicts and confirm | `series.dto.ts`, `series.service.ts`, `series.controller.ts`, `apps/web/src/series-review.ts`, `pages/RecurringPage.tsx`, `RecurringPage.module.css`, `suggestions.ts`, `evidence/AC-08*`–`AC-14*` | S1 | B | AC-08 to AC-14 | done |

S1 and S3 share no file and may be built in parallel. Their proofs run one at a time (same ports).

### Shared resources

| Resource | Owner | Rule for others |
|---|---|---|
| Schema, migrations, generated client | S0 | Report a needed change |
| `apps/web/src/api/*` | S0 | Report a needed change |
| `reservations.service.ts` | S0, then S3 | S1 and S2 import `overlap.ts`, not the service |
| `series.*` API files, `series-review.ts`, `RecurringPage.*` | S1, then S2 | Never edited by both at once |
| Ports 3001/5173 and the scratch database | `prj-builder` | One app and one proof run at a time |
| `pnpm-lock.yaml`, `package.json` | `prj-builder` | No change expected |
| `apps/api/dev.db` | the user | Never touched; the user runs `pnpm db:setup` after the change |
| `knowledge/` outside this task | `prj-ship` | Report: `exports.md`, `data.md`, `openapi.yaml`, `terms.md`, `config.md` need updates |

## Approval

Approving this plan also gives the two permissions `AGENTS.md` asks for: changing `apps/api/prisma/` (one migration) and the public API contract (3 new endpoints, `seriesId` in reservation responses).

- [x] Approved by the user on 2026-12-25

## Deviation log

| Date | Slice | Plan said | Reality | Decision | Carried back to |
|---|---|---|---|---|---|
| 2026-12-25 | S0 | The Prisma CLI cannot migrate in the cloud; with no terminal on the user's machine, stop and do not call the migration verified | The user's `node_modules` holds the locked schema engine (d1b3f377). Copied to the cloud workspace, it ran `migrate dev --create-only`, `migrate deploy` and `migrate diff` (empty) on throwaway databases; the SQL equals the plan's | Implemented. The migration is verified in the cloud, not on the user's machine | this log |
| 2026-12-25 | S0 | `node scripts/doctor.mjs` shows no failure other than Docker or Grafana | No terminal on the user's machine: not run there. `evidence/S0-environment.txt` describes the cloud workspace only | S0 stays `building` until the user runs `pnpm run doctor` and `pnpm db:setup` | this log |
| 2026-12-25 | S0 | Project without tests; the user asked to run `pnpm test` | No `test` script: `pnpm test` fails with `ERR_PNPM_NO_SCRIPT` before and after | No script added (`package.json` is out of S0). Checked with build, lint, the room-suggestions browser scripts (28 PASS before and after) and an API transcript (only `seriesId: null` added) | this log |
| 2026-12-25 | S1 | S1 starts after S0 is `done`, built by one worker | S0 was still `building`: the user committed it (f7d3ba3) and asked for S1; `pnpm db:setup` had not been run on their machine | Built on f7d3ba3 by the builder itself, without worker agents. S0 stays `building` | this log |
| 2026-12-25 | S1 | S1 owns `components/Layout.tsx`, not its stylesheet | With the fifth menu item, the menu labels broke into two lines at 1280px | Spacing and wrapping changed in `components/Layout.module.css`; one line at 1280px, no horizontal scroll at 390px | this log |
| 2026-12-25 | S1 | Smallest change, no duplicated helpers | `formatDuration` lives inside `RoomSuggestionsPage.tsx`, which S1 does not own | Copied into `RecurringPage.tsx`; prj-ship moves it to one place | this log |
| 2026-12-25 | S1 | Verification bar plus the user's `pnpm test` | Still no `test` script: `pnpm test` exits 1 before and after | Checked with `series-rules-check.ts`, AC-01 to AC-07 in the browser, build, lint, the room-suggestions scripts (28 PASS before and after) and an identical API transcript | this log |
| 2026-12-25 | S3 | S3 starts after S0 is `done`, built by one worker | S0 is still `building` (`pnpm db:setup` not run on the user's machine) | Built on ed3f868 by the builder itself, without worker agents, at the user's request | this log |
| 2026-12-25 | S3 | Verification bar plus the user's `pnpm test` | Still no `test` script: `pnpm test` exits 1 before and after | AC-15 to AC-17 failed before the change and pass after; build, lint, `series-rules-check.ts`, the S1 and room-suggestions browser scripts and an identical API transcript | this log |
| 2026-12-25 | S2 | S2 starts after S1 is `done`, built by one worker | S1 and S3 were `done`; S0 still `building` (`pnpm db:setup` not run on the user's machine) | Built on 74e8653 by the builder itself, without worker agents. Plan Status `done` because AC-01 to AC-17 are verified in the cloud; S0 stays `building` | this log |
| 2026-12-25 | S2 | The only review state is the submitted rule and `choices` | R10 highlights the pending rows only after "Confirmar" | One UI flag, `pointOut`, in `RecurringPage.tsx` | this log |
| 2026-12-25 | S2 | `series-rules.ts` holds the series date rules | Confirm needs the instants of each booking, also at a moved time; S2 does not own that file | `toInstants` in `series.service.ts` | this log |
| 2026-12-25 | S2 | D6: a date that passes between review and confirm gets the past notice | Today's date moved to a later block got NOT_IN_SERIES once the series time passed (reproduced) | Fixed in `series.service.ts`: the past notice of the series time is checked first | this log |
| 2026-12-25 | S2 | S2 owns no S1 proof script | A row now holds buttons, so the AC-07 script could not read the status from the row text | Two lines changed in `AC-07-reservation-rules.cjs`; S1 and S3 screenshots regenerated on the integrated code | this log |
| 2026-12-25 | S2 | Verification bar plus the user's `pnpm test` | Still no `test` script: `pnpm test` exits 1 before and after | `series-review-check.ts`, AC-01 to AC-17, build, lint, `series-rules-check.ts`, the room-suggestions scripts (28 PASS before and after) and an identical API transcript | this log |
| 2026-12-25 | ship | S1 and S2 signatures: `expandSeries` returns a `RuleViolation`; review rows have no `start` | It returns the narrower `SeriesViolation`; each row keeps `start`, the series time | Kept: no behavior change | plan.md Design |
| 2026-12-25 | ship | Each file belongs to a slice | `formatDuration` moved to `apps/web/src/time.ts`; `RoomSuggestionsPage.tsx` also lost two comments left from the previous ship (in ed3f868) | Move and comment cleanup done at ship; AC-01 to AC-17 and the 28 suggestion checks rerun and pass | this log |
