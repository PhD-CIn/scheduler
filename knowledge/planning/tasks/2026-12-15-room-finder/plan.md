# Plan: Room finder by headcount and duration

> Written by `prj-design`, approved by the user, then updated by `prj-builder` (status, deviations).
> Status: `done` · PRD: `prd.md` · Date: 2026-12-15

## Goal

A user enters headcount, duration and day and gets every room that fits with its free blocks, then books one in a click. The smallest change: one read-only API route whose pure rule function reuses the existing booking rules, one new web page that books through the existing `POST /api/reservations`, and no schema change.

## Knowledge read

| KB file | Claim used | Checked in code |
|---|---|---|
| `knowledge/architecture/data.md § Resource` | Resource has `type` (`ROOM`/`EQUIPMENT`), optional `capacity` and `location` | yes: `apps/api/prisma/schema.prisma:29-38` |
| `knowledge/architecture/data.md § Reservation` | Reservation has resource, user, start, end, status; no headcount; overlap is checked in a transaction, not by the DB | yes: `apps/api/prisma/schema.prisma:40-55`, `apps/api/src/reservations/reservations.service.ts:49-59` |
| `knowledge/architecture/exports.md § Reservation rules` | `checkNewReservation(start, end, now)` enforces alignment, range, ≤ 4 h, business hours, future start, in that order | yes: `apps/api/src/reservations/reservation-rules.ts:66-79` |
| `knowledge/architecture/exports.md § Reservation rules` | Violations map to status and message in one `VIOLATIONS` table; `violationError` turns them into HTTP errors | yes: `apps/api/src/reservations/reservation-rules.ts:11-42`, `apps/api/src/common/rule-violation.ts:4-7` |
| `knowledge/architecture/config.md § Fixed business constants` | Time zone, slot, max duration and hours live in `reservation-rules.ts`, mirrored in `apps/web/src/agenda.ts` and `time.ts` | yes: `apps/api/src/reservations/reservation-rules.ts:4-9`, `apps/web/src/agenda.ts:4-7`, `apps/web/src/time.ts:4` |
| `knowledge/architecture/exports.md § HTTP routes` | `GET /api/resources/:id/reservations?date=` uses `businessDayRange(date)` and CONFIRMED overlap | yes: `apps/api/src/resources/resources.controller.ts:46-64`, `apps/api/src/reservations/reservation-rules.ts:92-98` |
| `knowledge/architecture/exports.md § HTTP routes` | Global `UserGuard` requires `X-User-Id` on non-public routes; global `ValidationPipe` with `whitelist` and `transform` | yes: `apps/api/src/app.module.ts:45`, `apps/api/src/main.ts:11` |
| `knowledge/architecture/exports.md § Booking flow` | Agenda shows "Este horário acabou de ser reservado por outra pessoa." on 409 and invalidates the `reservations` query prefix after a booking | yes: `apps/web/src/pages/AgendaPage.tsx:18-19,89-97,209-211`, `apps/web/src/api/queries.ts:21` |
| `knowledge/architecture/exports.md § UI routes` | Routes live in `main.tsx`; the header nav is the `NAV` array in `Layout.tsx` (Recursos, Agenda, Minhas reservas) | yes: `apps/web/src/main.tsx:20-25`, `apps/web/src/components/Layout.tsx:9-13` |
| `knowledge/architecture/data.md § Seed` | 5 rooms: Pantanal 4, Caatinga 6, Atlântico 8, Cerrado 12, Amazônia 40, all with a location; 5 equipment without capacity | yes: `sqlite3 apps/api/dev.db` read-only query (see Premises) |

## Premises checked

| Premise | How checked | Result | Deviation |
|---|---|---|---|
| Node ≥ 22 is the runtime (`engines`) | `node -v`; `which -a node`; `ls ~/.nvm/versions/node` | false on the default PATH: `v21.3.0` (`/opt/homebrew/bin/node`). Node `v22.13.0` and `v22.11.0` are installed under nvm | S0: every command runs with Node 22 (`nvm use 22.13.0`) |
| Dependencies are installed and usable | `node scripts/doctor.mjs`; `ls` of native binding folders; `npx vite build`, `pnpm lint` in the repo | false: native binaries are missing. `better-sqlite3/build/Release/` is empty; `@rolldown/binding-darwin-arm64` and `@oxlint/binding-darwin-arm64` hold only `package.json`; vite build and oxlint fail "Cannot find native binding"; doctor: "O driver do SQLite (better-sqlite3) não carregou" | S0 reinstalls dependencies (doctor's own fix) |
| A clean install fixes it | Copy of the repo without `node_modules` in a scratch folder, `pnpm install --frozen-lockfile` with Node 22.13.0, then `pnpm --filter web build`, `pnpm lint`, `pnpm test`, doctor | holds: install "Done in 1m 53.7s"; web "✓ built"; lint passes for api and web; tests "# pass 27 # fail 0"; doctor all green except `docker compose` | none |
| Network reaches the npm registry | `npm ping` | holds: "PONG 585ms" | none |
| Framework versions | `require('<app>/node_modules/<pkg>/package.json').version` | holds: NestJS 11.2.12, Prisma 7.10.1, class-validator 0.15.1, date-fns 4.4.0, @date-fns/tz 1.5.0, TS 6.0.3 (api); React 19.3.1, react-router 8.5.3, TanStack Query 5.108.7, Vite 8.4.2, TS 7.0.2 (web) | none: no dependency is added or upgraded |
| The API has a test runner the slices can use | `apps/api/package.json` `test` script; `pnpm test` on the clean copy; `git status` | holds, but uncommitted: `node --test` over `apps/api/test/*.test.ts` (27 pass). The script, `apps/api/test/`, `apps/api/tsconfig.test.json`, the root `test` script and `.gitignore`'s `dist-test` are uncommitted work in the working tree | D11: S0 commits that setup as its own commit before any feature work |
| The web app has a test runner | `apps/web/package.json` scripts | false: no `test` script, no test dependency | S2 has no "Tests first"; its behavior is proven by acceptance criteria. No test runner is added (principle 1) |
| Migrations applied, seed present | `sqlite3 apps/api/dev.db` read-only: resources, reservation and user counts | holds: 10 resources (rooms and capacities as in Knowledge read), 11 reservations, 5 users | none |
| No availability or search route exists | `git grep -n --untracked -iE "availab\|search\|capacity" -- apps/api/src apps/web/src` | holds: only `capacity` fields and react-router's `useSearchParams`; no search route or rule | none |
| Port 3001 is free for the local API | `lsof -nP -iTCP:3001 -sTCP:LISTEN`; `docker ps` | false: container `scheduler-api-1` (image `scheduler-api:latest`, old code) listens on 3001 through podman's `gvproxy`; `scheduler-web-1` on 8080 | S0 stops `scheduler-api-1` (`docker stop scheduler-api-1`) so `pnpm dev` serves the new code on 3001, which the Vite proxy targets |
| Containers can be rebuilt with compose | `docker compose version` | false: "'compose' is not a docker command" (Docker 27.3.1 via podman) | Proof runs on local `pnpm dev`, not on containers |
| Port 5173 is free for the web dev server | doctor | holds: "Porta 5173 livre" | none |
| Grafana stack is up | doctor | holds: "Grafana e coletor OpenTelemetry no ar" | none (no telemetry criterion) |

**Cannot verify here:** `pnpm dev` booting both servers on this machine after the reinstall was not run (it would write to the real `node_modules` and needs port 3001 freed). S0 verifies it first and records `S0-dev.txt`; S1 and S2 proofs depend on it.

## Design

### Shapes considered

| | Shape A: search route in the API | Shape B: compute in the browser | Shape C: API returns raw day bookings for all rooms |
|---|---|---|---|
| Idea | `GET /api/rooms/search?people&duration&date` returns fitting rooms with free blocks and an outcome; the page renders it | The page fetches `/resources?type=ROOM` and each room's `/reservations?date=` and computes blocks client-side with `agenda.ts` logic | A new route returns every room with its CONFIRMED reservations for a day; the page computes fit, blocks and outcome |
| State owners | API owns R2–R9 and R14 in one pure function next to the booking rules; web owns only the form and messages | Web owns R4–R9 and R14, a second copy of the booking rules beyond today's mirror | Rules split: API owns the data shape, web owns all decisions |
| Cost | One route, one rules file, one page. Rules are tested with the existing `node --test` runner. One request per search | No API change, but N + 1 requests per search and all new rule logic lives where there is no test runner | New route and the rules are still untested in web: the costs of A and B together |

**Chosen:** A, because each rule has one owner next to the booking rules it reuses (principle 2, one source of truth): a candidate block is valid exactly when `checkNewReservation` accepts it. External input is parsed once at the route (principle 3), and the rules can be tested on behavior with the runner the project already has (principle 8). B saves a route but doubles the rule copies in the one app that cannot test them.

### Core types and contract

**API route:** `GET /api/rooms/search?people=<int>&duration=<minutes>&date=<YYYY-MM-DD>`, requires `X-User-Id` (global guard), tag `rooms`.

```ts
// apps/api/src/room-search/room-search.dto.ts
class RoomSearchQueryDto extends DayQueryDto {                 // `date` and its validators come from DayQueryDto
  @Type(() => Number) @IsInt() @Min(1) people: number;        // R1
  @Type(() => Number) @IsInt() duration: number;               // minutes; range is R2 in the rules
}
class BlockDto { start: Date; end: Date }
class RoomOptionDto { id: string; name: string; capacity: number; location: string | null; blocks: BlockDto[] }
class RoomSearchResultDto {
  @ApiProperty({ enum: ['FOUND', 'NO_ROOM_FITS', 'NO_FREE_BLOCK'] })
  outcome: 'FOUND' | 'NO_ROOM_FITS' | 'NO_FREE_BLOCK';
  largestCapacity: number | null;   // largest registered room capacity, for the R8 message
  rooms: RoomOptionDto[];           // empty unless FOUND
}
```

**Pure rules:** `apps/api/src/room-search/room-search.rules.ts` (no Nest import):

```ts
export function checkRoomSearch(q: { duration: number; date: string }, now: Date): RuleViolation | null;
// INVALID_DURATION when duration < 30, > 240 or not a multiple of 30 (R2)
// DATE_IN_THE_PAST when date is before today in America/Sao_Paulo (R14)

export function findRoomOptions(
  resources: { id: string; type: 'ROOM' | 'EQUIPMENT'; name: string; capacity: number | null; location: string | null }[],
  busy: { resourceId: string; startAt: Date; endAt: Date }[],   // CONFIRMED only, overlapping the day
  q: { people: number; duration: number; date: string },
  now: Date,
): RoomSearchResult;
```

`findRoomOptions` keeps rooms with `type === 'ROOM'` and `capacity >= people` (R4). For each 30-minute start from 08:00 on `date` in America/Sao_Paulo, the candidate `[start, start + duration)` becomes a block when `checkNewReservation(start, end, now) === null` (R3, R5: hours, past) and it overlaps no `busy` row of that room (`startAt < end && endAt > start`). Rooms with no block are dropped (R7). Rooms are sorted by capacity, then name (R6). Outcome: `NO_ROOM_FITS` when no room fits (R8), `NO_FREE_BLOCK` when rooms fit but none has a block (R9), else `FOUND`. It takes no user, so the user's own reservations elsewhere never matter (R13). The 30-minute step and the 4-hour maximum are private in `reservation-rules.ts`, so this file repeats them as `STEP_MINUTES` and `MAX_MINUTES`; business hours are not repeated.

**Violations:** `VIOLATIONS` in `apps/api/src/reservations/reservation-rules.ts` gains two kinds:
- `INVALID_DURATION`: 400, "Duration must be between 30 minutes and 4 hours, in 30-minute steps".
- `DATE_IN_THE_PAST`: 422, "The search date cannot be in the past".

**Controller:** `apps/api/src/room-search/room-search.controller.ts`. It runs `checkRoomSearch` and throws via `violationError`. Then it loads resources with `type: 'ROOM'` and the CONFIRMED reservations of those rooms overlapping `businessDayRange(date)`, and returns `findRoomOptions(...)`. It is registered in `apps/api/src/app.module.ts`.

**Web:**
- `apps/web/src/api/types.ts`: `Block { start: Date; end: Date }`, `RoomOption`, `RoomSearchResult` (mirrors the DTO).
- `apps/web/src/api/client.ts`: `searchRooms({ people, duration, date })` parses block dates.
- `apps/web/src/api/queries.ts`: `roomSearchQuery(people, duration, date)` with key `[...reservationsKey, 'room-search', people, duration, date]`, so the existing invalidation after a booking refreshes it (R11).
- `apps/web/src/pages/RoomFinderPage.tsx` (+ `.module.css`): form with people (number, min 1), duration (select of 0,5 h … 4 h, 8 options), date (`type="date"`, `min` = `todayInBusinessTz()`, default today). There is no submit button: the search runs as the user types. Results grouped per room: name, "N pessoas", location, block buttons `HH:mm–HH:mm`. Clicking a block opens an inline confirmation ("Reservar <sala>, <início>–<fim>?" + "Confirmar"). Confirming calls `createReservation`.
- Route `encontrar-sala` in `apps/web/src/main.tsx`; `NAV` item `{ to: '/encontrar-sala', label: 'Encontrar sala' }` in `apps/web/src/components/Layout.tsx`.
- `apps/web/src/pages/AgendaPage.tsx`: export `CONFLICT_MESSAGE` and `isConflict` (no behavior change) so the finder shows the same conflict text (R10).

**Messages (pt-BR, on the page):**
- R1 invalid people: "Informe um número inteiro de pessoas, a partir de 1."
- R14 past date: "Escolha hoje ou uma data futura."
- R8: "Nenhuma sala comporta {N} pessoas. A maior sala comporta {largestCapacity} pessoas." (when `largestCapacity` is null: "Nenhuma sala com capacidade cadastrada.")
- R9: "Nenhuma sala está livre por {X} h neste dia. Tente uma duração menor ou outro dia."
- R11: "Reserva confirmada: {sala}, {início}–{fim}."
- R10 conflict: `CONFLICT_MESSAGE` from `AgendaPage.tsx`.
- API errors other than these: `ErrorMessage` with the API message (covers R2 for direct calls).

**Rule locations:**

| Rule | Lives in |
|---|---|
| R1 | `room-search.dto.ts` (`@IsInt @Min(1)`), page form check |
| R2 | `room-search.rules.ts` `checkRoomSearch` → `INVALID_DURATION`; page select offers only valid values |
| R3, R5 | `room-search.rules.ts` `findRoomOptions` via `checkNewReservation` |
| R4, R6, R7 | `room-search.rules.ts` `findRoomOptions` |
| R8, R9 | `findRoomOptions` outcome; message text in `RoomFinderPage.tsx` |
| R10 | existing `POST /api/reservations`; confirmation and conflict text in `RoomFinderPage.tsx` |
| R11 | `RoomFinderPage.tsx` success message; `roomSearchQuery` key under `reservationsKey` |
| R12 | no schema or DTO change |
| R13 | `findRoomOptions` signature takes no user |
| R14 | `checkRoomSearch` → `DATE_IN_THE_PAST`; page `min` and form check |

### Boundaries

- HTTP query → `RoomSearchQueryDto` through the global `ValidationPipe` (`transform: true`): `people` and `duration` become integers, `date` a validated `YYYY-MM-DD`. Malformed input → 400 before the controller.
- `checkRoomSearch` runs first in the controller; past this point `duration` and `date` are trusted.
- Database rows → plain arrays handed to `findRoomOptions`; the rule function never touches Prisma or Nest.
- Web: the form converts inputs to `{ people: number; duration: number; date: string }` once and does not query until they pass R1/R14. `client.ts` converts JSON date strings to `Date` once.

## Decisions

| ID | Decision | Contested | Settled by | Outcome |
|---|---|---|---|---|
| D1 | Compute rooms and blocks in the API (Shape A) | no | plan | Principles 2, 3, 8: one owner next to the booking rules, testable with the existing runner |
| D2 | A candidate block is valid when `checkNewReservation` accepts it, plus no CONFIRMED overlap | no | plan | Reuses the booking rule instead of re-deriving hours, past and length (one source of truth) |
| D3 | `duration` is sent in minutes (integer) | no | plan | Matches the 30-minute unit of every existing rule; the page converts hours to minutes |
| D4 | The response carries an explicit `outcome` and `largestCapacity` | no | plan | Principle 2: R8/R9 are encoded as a union, so the page does not re-derive business logic |
| D5 | Two new kinds in `VIOLATIONS`: `INVALID_DURATION` 400, `DATE_IN_THE_PAST` 422 | no | plan | Same table and error format as every rule today; 422 mirrors `IN_THE_PAST` |
| D6 | Duration is a select of 8 values (0,5 h … 4 h) labelled "Duração (máx. 4 h)"; the R2 message reaches users only through direct API calls | no | plan | A user cannot enter an invalid duration in the UI, and the label states the limit. Flagged at the gate |
| D7 | New `RoomSearchController` at `GET /api/rooms/search`, not a method on `ResourcesController` | no | plan | Principle 6: a new file per slice; `resources.controller.ts` stays untouched |
| D8 | Booking reuses `createReservation` and the agenda's conflict text, exported from `AgendaPage.tsx` | no | plan | One conflict message (R10) and no new write path. oxlint warns `react(only-export-components)` on the exported `isConflict`; lint passes |
| D9 | `roomSearchQuery` key under `reservationsKey` | no | plan | The existing post-booking invalidation in both pages refreshes the search (R11) with no new code |
| D10 | No new metric or log line; automatic traces and the request log cover the route | no | plan | Principle 1: the PRD asks for no telemetry |
| D11 | S0 commits the existing uncommitted test setup (`apps/api/test/`, `apps/api/tsconfig.test.json`, both `test` scripts, `.gitignore` `dist-test`) as its own commit | no | plan (needs the user's yes at the gate) | S1's tests run on it. `README.md`'s change is not part of S0; it ships as its own commit, at the user's request |
| D12 | S0 repairs the local environment: Node 22.13.0; `rm -rf node_modules && pnpm install --frozen-lockfile`; `docker stop scheduler-api-1`; proof on `pnpm dev` | no | plan (needs the user's yes at the gate) | Premises: Node 21 on PATH, empty native binaries, port 3001 held by an old container, no `docker compose` |

## Acceptance criteria

UI: `http://localhost:5173/encontrar-sala`, logged in through the header selector. API: a terminal running `curl` against `http://localhost:3001/api` with `X-User-Id`. "Tomorrow" is the next day in America/Sao_Paulo; setup reservations are created through `POST /api/reservations` with a seed user. Each UI script runs the API build on `:3102` against a temporary copy of `dev.db`, creates its setup there and routes the page's `/api` calls to it, so reruns do not collide and `dev.db` is not written.

| ID | Covers | Scenario | Pass when (visible on screen) |
|---|---|---|---|
| AC-01 | R3, R4, R6 | Click "Encontrar sala" in the header; search 5 people, 1 h, tomorrow | The header shows "Encontrar sala" as active. The list shows, in order, Sala Caatinga (6), Sala Atlântico (8), Sala Cerrado (12), Auditório Amazônia (40), each with capacity and location. No Sala Pantanal, no equipment. No block starts before 08:00 or ends after 20:00. Run before AC-02's setup |
| AC-02 | R5, R7 | Setup for tomorrow: Sala Atlântico 10:00–11:00; Sala Caatinga 08:00–12:00, 12:00–16:00, 16:00–20:00. Search 5 people, 1 h, tomorrow | Sala Caatinga is absent. Sala Atlântico shows 09:00–10:00 and 11:00–12:00 but no 09:30, 10:00 or 10:30 start, and blocks advance in 30-minute steps |
| AC-03 | R5 | Search 5 people, 30 min, today, before 19:30 (or, after 19:30, the R9 message appears) | Before 19:30: no block starts at or before the current time shown on the device clock. After 19:30: the R9 message for today |
| AC-04 | R8 | Search 50 people, 1 h, tomorrow | "Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas." and no room list |
| AC-05 | R9 | Setup for tomorrow: Auditório Amazônia 10:00–12:00, 14:00–16:00, 18:00–19:00. Search 13 people, 4 h, tomorrow | "Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia." and no room list |
| AC-06 | R1, R2, R14 | On the page: enter 0 people; open the duration select; set the date to yesterday | For 0 people and for a past date, the matching message shows and no results appear. The open select lists exactly 0,5 h, 1 h, 1,5 h, 2 h, 2,5 h, 3 h, 3,5 h, 4 h, under the label "Duração (máx. 4 h)" (headless Chrome does not draw an open native select, so the script asserts the options from the DOM and sets `size=8` for the screenshot) |
| AC-07 | R1, R2, R14 | Terminal: `curl` the route with `people=0`, then `duration=300`, then `duration=45`, then `date=<yesterday>` | Four error bodies: 400 with a `people` message; 400 "Duration must be between 30 minutes and 4 hours, in 30-minute steps" (twice); 422 "The search date cannot be in the past". Each body has a `traceId` |
| AC-08 | R10, R11, R12 | Search 5 people, 1 h, tomorrow; click Sala Atlântico 14:00–15:00; confirm; then open "Minhas reservas" | The confirmation names the room and time before booking. After booking: "Reserva confirmada: Sala Atlântico, 14:00–15:00." and Sala Atlântico no longer lists starts 13:30, 14:00 or 14:30. "Minhas reservas" shows the reservation like any agenda booking (room, date, time, no headcount) |
| AC-09 | R10 | Search, click a block and leave the confirmation open; book the same block as another user via `curl`; click "Confirmar" | "Este horário acabou de ser reservado por outra pessoa." shows, and the block disappears after the refresh |
| AC-10 | R13 | Setup: the current user books Sala Cerrado 09:00–10:00 tomorrow. Search 5 people, 1 h, tomorrow as that user | Sala Atlântico still lists 09:00–10:00, so the user's own reservation does not hide blocks in other rooms. Sala Cerrado does not list 09:00 |

**Coverage:** R1 (AC-06, AC-07), R2 (AC-06, AC-07), R3 (AC-01), R4 (AC-01), R5 (AC-02, AC-03), R6 (AC-01), R7 (AC-02), R8 (AC-04), R9 (AC-05), R10 (AC-08, AC-09), R11 (AC-08), R12 (AC-08), R13 (AC-10), R14 (AC-06, AC-07). No gaps.

## Slices

| ID | Goal | Owns (files/folders) | Depends on | Group | ACs | Status |
|---|---|---|---|---|---|---|
| S0 | Working local environment and committed test runner | `node_modules/` (reinstall only), the commit of `apps/api/test/`, `apps/api/tsconfig.test.json`, `apps/api/package.json` (`test` script), `package.json` (`test` script), `.gitignore` | — | blocking | — | done |
| S1 | Search route returns fitting rooms, free blocks and outcome | `apps/api/src/room-search/` (new), `apps/api/src/reservations/reservation-rules.ts` (`VIOLATIONS` additions only), `apps/api/src/app.module.ts`, `apps/api/test/room-search.rules.test.ts` (new) | S0 | A | AC-07 | done |
| S2 | "Encontrar sala" page: search, results, book from a block | `apps/web/src/pages/RoomFinderPage.tsx` (new), `apps/web/src/pages/RoomFinderPage.module.css` (new), `apps/web/src/api/types.ts`, `apps/web/src/api/client.ts`, `apps/web/src/api/queries.ts`, `apps/web/src/main.tsx`, `apps/web/src/components/Layout.tsx`, `apps/web/src/pages/AgendaPage.tsx` (exports only) | S0; S1 for proof | A (codes against the contract above), proved after S1 | AC-01 … AC-06, AC-08 … AC-10 | done |

S0's verification bar: `S0-env.txt` (`node -v` = 22.x, doctor output with SQLite driver ✔, `pnpm lint` and `pnpm --filter web build` passing), `S0-tests.txt` (`pnpm test`: 27 pass, 0 fail, from the committed setup), `S0-dev.txt` (`docker stop scheduler-api-1`, then `pnpm dev`: `GET http://localhost:3001/api/docs-json` 200 served by the local process, `http://localhost:5173` 200).

### Shared resources

| Resource | Owner | Rule for others |
|---|---|---|
| `pnpm-lock.yaml`, `node_modules/` | S0 | No slice adds or upgrades a dependency; report a need instead |
| `apps/api/src/app.module.ts` (controller list) | S1 | — |
| `apps/api/src/reservations/reservation-rules.ts` (`VIOLATIONS`) | S1 | Add the two kinds only; existing rules unchanged |
| `apps/api/test/` | S0 commits the existing files; S1 adds only `room-search.rules.test.ts` | Existing test files are not edited |
| `apps/web/src/main.tsx` (routes), `apps/web/src/components/Layout.tsx` (`NAV`) | S2 | — |
| `apps/web/src/pages/AgendaPage.tsx` | S2 | Export `CONFLICT_MESSAGE` and `isConflict` only; no behavior change |
| `apps/api/dev.db` | nobody (no schema change) | AC setup data is created through the API by `prj-prove`; the file is never deleted |
| `knowledge/` (`exports.md`, `openapi.yaml`, UI routes, glossary) | `prj-ship` | Slices report KB drift instead of editing |
| Container `scheduler-api-1` | S0 stops it | Nobody restarts it during the build |

## Approval

- [x] Approved by the user on 2026-12-15

## Deviation log

| Date | Slice | Plan said | Reality | Decision | Carried back to |
|---|---|---|---|---|---|
| 2026-12-15 | S2 (proof) | AC setup reservations are created through the API on `:3001`, which uses `apps/api/dev.db`, and the setups stack in AC order | The same ACs run at least three times (worker, builder review, integrated proof): stacked setups collide on rerun and would leave test reservations in the user's `dev.db` | Each mutating AC script runs the real API build on `:3102` against a temporary copy of `dev.db`, creates its own setup there, and routes the page's `/api` calls to it. The UI stays on `:5173` | plan.md Acceptance criteria |
| 2026-12-15 | S1 | Tests first lists 13 tests; the DTO uses the date validators of `DayQueryDto` | The "no overlapping busy row *of the room*" rule had no test of its own; the validators can be inherited | Accepted: one extra test ("ignores busy rows of other rooms"); `RoomSearchQueryDto extends DayQueryDto` | plan.md Design |
| 2026-12-15 | S1 | `reservation-rules.ts` gets the two `VIOLATIONS` kinds and nothing else | Its 30-minute and 4-hour constants are private, and `checkRoomSearch` needs both | Accepted: `STEP_MINUTES` and `MAX_MINUTES` are repeated in `room-search.rules.ts`. Business hours are not repeated; they come through `checkNewReservation` | plan.md Design; knowledge/architecture/config.md |
| 2026-12-15 | S2 | D8: export `CONFLICT_MESSAGE` and `isConflict` from `AgendaPage.tsx` | oxlint warns `react(only-export-components)` on the exported function; lint still exits 0 | Accepted as planned. Moving both exports to a non-component file would clear the warning | plan.md D8 |
| 2026-12-15 | S2 | A form with people, duration and date; no submit control is specified | A choice was needed for when the search runs | Accepted: it runs as the user types, and no request is sent until R1 and R14 pass | plan.md Design; knowledge/architecture/exports.md |
| 2026-12-15 | S2 (proof) | AC-06: the open duration select lists the 8 values | Headless Chrome does not draw an open native `<select>` | Accepted: the script asserts the options from the DOM and sets `size=8` on the real select for the screenshot only | plan.md AC-06 |
| 2026-12-15 | ship | D11: `README.md`'s uncommitted change is left alone | The user asked to commit it after the proof | Shipped as its own commit (how to run the API unit tests) | plan.md D11 |
