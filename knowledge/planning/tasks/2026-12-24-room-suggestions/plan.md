# Plan: Room suggestions by group size and duration

> Written by `prj-design` (or `prj-bugfix` for a bug), approved by the user, then updated by `prj-builder` (status, deviations).
> Status: `done` · PRD: `prd.md` · Date: 2026-12-24

## Goal

Let someone enter people, duration and day, see the free blocks of every room that fits, and book one on the same screen. The smallest change is one new web page that reuses the Agenda's slot grid and today's API: no new endpoint, no schema change, no new dependency.

## Knowledge read

| KB file | Claim used | Checked in code |
|---|---|---|
| `knowledge/architecture/exports.md` § HTTP routes | `GET /api/resources?type=ROOM` lists rooms by name, with capacity | yes: `apps/api/src/resources/resources.controller.ts:32-39` |
| `knowledge/architecture/exports.md` § HTTP routes | `GET /api/resources/:id/reservations?date=` returns the CONFIRMED reservations of one São Paulo day | yes: `apps/api/src/resources/resources.controller.ts:46-64` |
| `knowledge/architecture/exports.md` § Reservation rules | `POST /api/reservations` checks alignment, 4 h, 08:00–20:00, future and overlap | yes: `apps/api/src/reservations/reservation-rules.ts:66-79`, `reservations.service.ts:40-78` |
| `knowledge/architecture/exports.md` § Booking flow | The Agenda builds 30-minute slots in the browser, each booked, free or past | yes: `apps/web/src/agenda.ts:23-36` |
| `knowledge/architecture/exports.md` § Booking flow | A 409 shows "Este horário acabou de ser reservado por outra pessoa." and the reservations are refetched | yes: `apps/web/src/pages/AgendaPage.tsx:18-19,89-97,121-125` |
| `knowledge/architecture/data.md` § Resource | Capacity is optional | yes: `apps/web/src/api/types.ts:17`, `apps/api/src/resources/resource.dto.ts:11` |
| `knowledge/architecture/config.md` § Fixed business constants | The web repeats slot, hours and maximum duration | yes: `apps/web/src/agenda.ts:4-7` |
| `knowledge/runbook/how-to-run.md` § Test | The repository has no automated tests | yes: no `test` script in any `package.json`, no `apps/api/test/`. `AGENTS.md` is stale: it documents `pnpm test`, `pnpm factory:validate` and `apps/api/test/`, and none of them exists |

`prj-kb-explorer` is not installed in this session; its premise mode was followed by hand from `factory/skills/prj-kb-explorer/SKILL.md`.

## Premises checked

Probes ran in a scratch copy of the project in Claude's cloud workspace (Node 22.24.0, pnpm 10.11.1, versions from the lockfile), on a throwaway database. The user's folder and `dev.db` were only read.

| Premise | How checked | Result | Deviation |
|---|---|---|---|
| The lockfile installs and resolves the documented versions | `pnpm install --frozen-lockfile`; `version` of each installed package | holds: Nest 11.2.12, Prisma 7.10.1, React 19.3.1, React Router 8.5.3, TanStack Query 5.108.7, Vite 8.4.2, date-fns 4.4.0 | none |
| The project builds and lints today | `nest build`; `tsc -b`; `vite build`; `oxlint` in each app | holds. `prisma generate` could not run (its engine host is blocked there), so the build used the client already generated in the user's folder | none |
| The app runs and today's API supports the whole flow | API and Vite running; `curl` through `:5173/api` | holds: 5 rooms listed; create 201; overlap 409; past start 422; day list 200 | none |
| No suggestion or availability endpoint exists | `grep` for `suggest` and `availab` in `apps/api/src`; `GET /api/suggestions` | holds: 0 hits; 404 | none |
| The Agenda's grid is enough to compute R7 and R8 | `tsx` script over the real `buildSlots`: runs of consecutive `free` slots | holds: free 08:00–12:00 with 2 h gives 08:00, 08:30, 09:00, 09:30, 10:00 (the PRD example); at 15:10 the first start is 15:30; at exactly 15:30 it is 16:00; at 19:40 none; past day none | none: no new availability logic |
| One request per room is affordable | browser timing of the room list plus 5 parallel day lists | holds: 40 ms in total | none |
| The data has rooms of different capacities | read-only query on a copy of `dev.db` | holds: 4, 6, 8, 12, 40; migration applied; 0 reservations | the seed has no room without capacity, so the R5 proof needs one added to the scratch database |
| The project has a test runner the slices can use | `pnpm test`; the `package.json` files | false: there is none | no "Tests first" in a runner. S1 writes a rerunnable check script instead, run with the `tsx` already installed |
| Playwright can drive the app and fake its clock | `setup-playwright.sh`; script on the real Agenda with `page.clock.setFixedTime` | holds with the installed Google Chrome (the Chromium download was blocked there): "today" became the faked day, and 15:00 showed Encerrado | none |
| The conflict message can be reproduced | same script: slot opened on screen, booked by another user through the API, then submitted | holds: "Este horário acabou de ser reservado por outra pessoa." | none |
| A number input lets invalid values reach our code | typed `0`, `-2`, `2.5`, `abc` in a `noValidate` form | holds for numbers; `abc` arrives as empty | text counts as "missing" (R1) |

**Cannot verify here:** nothing could be run on the user's own computer, only its files read. Whether Node, pnpm, `pnpm db:setup`, ports 3001 and 5173 and a Playwright browser work there is unknown. `apps/api/dist` was built there today, which suggests that the build works. Consequence: blocking slice S0 checks this first. Docker and Grafana were not checked and are not needed.

## Design

### Shapes considered

| | Shape A: web page over today's API | Shape B: new API endpoint |
|---|---|---|
| Idea | The page lists rooms, loads each fitting room's day, and derives blocks from `buildSlots` | `GET /api/suggestions?people=&duration=&date=` returns rooms with their blocks |
| State owners | API: rooms and reservations. Web: blocks, derived on render and never stored, as in the Agenda | API: rooms, reservations and blocks. Web: the Agenda still derives its own slots |
| Cost | One request per fitting room; "future" uses the browser's clock, as in the Agenda | New public contract, DTOs and OpenAPI; availability computed in two places; blocks go stale as time passes until refetched |

**Chosen:** A, because of principle 1 (smallest change) and principle 13 (derive, do not sync): the availability rule already exists once, in `buildSlots`, and `POST /api/reservations` stays the authority on every booking.

### Core types and contract

API contract: unchanged. Uses `GET /api/resources?type=ROOM`, `GET /api/resources/:id/reservations?date=` and `POST /api/reservations` with `{ resourceId, start, end }`.

`apps/web/src/suggestions.ts` (new; pure functions, `now` passed in):

```ts
export type RoomSearch = { people: number; durationMinutes: number; date: string };
export type Room = Resource & { capacity: number };
export type Block = { start: Date; end: Date };

export const DURATIONS: number[]; // 30, 60, … 240, from the constants in agenda.ts
export function parseSearch(
  input: { people: string; duration: string; date: string },
): { search: RoomSearch } | { problems: string[] };
export function roomsThatFit(resources: Resource[], people: number): Room[];
export function largestCapacity(resources: Resource[]): number | null;
export function suggestBlocks(
  search: RoomSearch, reservations: Reservation[], now: Date,
): Block[];
```

`apps/web/src/useBooking.ts` (new): `useBooking(clearSelection: () => void)`, the mutation now inside `AgendaPage.tsx:89-97`, plus `isConflict`. `apps/web/src/components/BookingFeedback.tsx` (new): the success, conflict and error messages now at `AgendaPage.tsx:120-125`.

| Rule | Lives in |
|---|---|
| R1, R2, R3 | `suggestions.ts` → `parseSearch`, `DURATIONS` |
| R4, R5, R6 | `suggestions.ts` → `roomsThatFit`, `largestCapacity` |
| R7, R8 | `suggestions.ts` → `suggestBlocks`, over `agenda.ts` → `buildSlots` |
| R9 | unchanged: `apps/api/src/reservations/reservation-rules.ts` and `reservations.service.ts` |
| R10 | `createReservation` in `apps/web/src/api/client.ts`: its input has no people field |

Screen texts (pt-BR):

| Case | Text |
|---|---|
| Missing people / duration / day | "Informe o número de pessoas." / "Escolha a duração." / "Escolha o dia." |
| R2 | "O número de pessoas deve ser um número inteiro, a partir de 1." |
| R3 (hint always visible; also the notice) | "A duração vai de 30 minutos a 4 horas, em intervalos de 30 minutos." |
| R4 | "Nenhuma sala comporta 41 pessoas. A maior tem capacidade para 40." |
| R8 | "Nenhum horário livre para esta busca. Tente outro dia ou uma duração menor." |
| No room has a capacity | "Nenhuma sala tem capacidade cadastrada." |

### Boundaries

- Form input enters as strings and is parsed once, by `parseSearch`, on submit. The form is `noValidate`, so the notices are ours and not the browser's.
- API responses are converted in `apps/web/src/api/client.ts`, as today.
- The API validates every booking again.

## Decisions

| ID | Decision | Contested | Settled by | Outcome |
|---|---|---|---|---|
| D1 | Where suggestions are computed: web page or new endpoint | yes | weighed by hand; `prj-challenge` is not installed in this session, so no independent reviewers ran | Web page (Shape A). Deciding finding: `buildSlots` (`agenda.ts:23-36`) already yields the exact R7 example (premise 5). Rejected the endpoint: it adds a public contract and a second copy of availability, to save requests that take 40 ms. Revisit if another client needs suggestions or rooms grow to dozens |
| D2 | Share the Agenda's booking code or copy it | no | plan | Extract `useBooking` and `BookingFeedback`. One source for the conflict rule and text (principle 1). The Agenda's file changes, its behavior does not; AC-12 proves it |
| D3 | Duration field | no | plan | A list with the 8 valid values, so an invalid duration cannot be entered, plus the limit always visible as a hint (R3) |
| D4 | Where the search is kept | no | plan | Page state, not the URL. Reloading clears it |
| D5 | Rooms that fit but have no free block | no | plan | Not listed, since the PRD shows blocks grouped by room. The R8 message appears only when no room has a block |
| D6 | Previous results after an invalid search | no | plan | Cleared, so old blocks never sit under a notice |
| D7 | Loading or failure of one room | no | plan | Results wait for every room. Any failure shows one error, so R8 never appears early or from partial data |
| D8 | Route and menu | no | plan | `/sugestoes`, menu item "Sugestões" after "Agenda" |

## Acceptance criteria

Every scenario runs in the app at `http://localhost:5173` on the scratch database that S0 prepares, never on `dev.db`. "Day D" is a future day unique to each criterion. "Search" means filling in the form at `/sugestoes` and pressing "Buscar".

| ID | Covers | Scenario | Pass when (visible on screen) |
|---|---|---|---|
| AC-01 | R1 | Open Sugestões and check the day; clear the day; search with all three fields empty | First shot: the day is today. Second shot: the three "missing" notices, and no results |
| AC-02 | R2 | Search with 0 people, then with 2.5, with valid duration and day | Each shot shows the R2 notice, and no results |
| AC-03 | R3 | Choose the last duration in the list; search for 4 people on day D | The limit hint and "4 horas" are visible, and the blocks last 4 hours, the last one 16:00–20:00. The script also prints the 8 options |
| AC-04 | R4 | Search for 41 people | "Nenhuma sala comporta 41 pessoas. A maior tem capacidade para 40." |
| AC-05 | R5 | Search for 1 person on day D; then open the Agenda of "Sala Sem Capacidade" | First shot: five rooms, without "Sala Sem Capacidade". Second shot: its Agenda with free slots |
| AC-06 | R4, R6 | Search for 5 people on day D | Rooms in this order: Caatinga (6), Atlântico (8), Cerrado (12), Auditório Amazônia (40). Pantanal (4) is absent |
| AC-07 | R7, R8 | Book Sala Pantanal 12:00–20:00 on day D; search for 4 people, 2 hours | Sala Pantanal shows exactly 08:00–10:00, 08:30–10:30, 09:00–11:00, 09:30–11:30, 10:00–12:00 |
| AC-08 | R8 | Search yesterday; then, with the browser clock at 15:10 on day D, search day D for 2 hours | First shot: the R8 message. Second shot: starts from 15:30 to 18:00 only |
| AC-09 | R9, main flow | Search, pick a block, confirm; then open Minhas reservas | First shot: "Reserva confirmada", and the overlapping blocks are gone. Second shot: the reservation with the same room, day and time |
| AC-10 | Conflict edge case | Pick a block; another user books it through the API; confirm | The conflict message; the three fields keep their values; the block is gone |
| AC-11 | R10 | After AC-09, run `GET /api/me/reservations?scope=upcoming` in Swagger | The reservation's response shows no people field |
| AC-12 | R9, Agenda unchanged | In the Agenda, book a free slot; then repeat with a slot that another user has just taken | First shot: "Reserva confirmada". Second shot: the conflict message |
| AC-13 | R9 | With the browser clock set to yesterday 07:00, search yesterday, pick a block, confirm | The same notice the Agenda shows for a past start: "Reservations must start in the future" |

Coverage: R1–R10 and both edge cases are covered. No gaps.

## Slices

| ID | Goal | Owns (files/folders) | Depends on | Group | ACs | Status |
|---|---|---|---|---|---|---|
| S0 | Verify the real machine and prepare the scratch database | `evidence/S0-*.txt`, `evidence/scripts/start-scratch.sh`, `evidence/scripts/scratch-data.ts` | — | blocking | — | done (cloud copy only) |
| S1 | Search and see the blocks grouped by room | `apps/web/src/suggestions.ts`, `apps/web/src/agenda.ts`, `apps/web/src/pages/RoomSuggestionsPage.tsx`, `apps/web/src/pages/RoomSuggestionsPage.module.css`, `apps/web/src/main.tsx`, `apps/web/src/components/Layout.tsx`, `evidence/AC-01*`–`AC-08*`, `evidence/scripts/` (`AC-01*`–`AC-08*`, `suggestions-check.ts`) | S0 | A | AC-01 to AC-08 | done |
| S2 | Book a block from the suggestions | `apps/web/src/useBooking.ts`, `apps/web/src/components/BookingFeedback.tsx`, `apps/web/src/pages/AgendaPage.tsx`, `apps/web/src/pages/RoomSuggestionsPage.tsx`, `apps/web/src/pages/RoomSuggestionsPage.module.css`, `evidence/AC-09*`–`AC-13*`, `evidence/scripts/AC-09*`–`AC-13*` | S1 | B | AC-09 to AC-13 | done |

The slices run one after another: S2 adds booking to the page that S1 creates.

### Shared resources

| Resource | Owner | Rule for others |
|---|---|---|
| `pnpm-lock.yaml`, `package.json` files | `prj-builder` | No change expected; report a needed change instead of making it |
| `apps/api/` (including `prisma/`) | nobody in this task | Read-only |
| `apps/web/src/main.tsx`, `components/Layout.tsx` (routes and menu) | S1 | S2 reports a needed change |
| `RoomSuggestionsPage.tsx` and its CSS | S1, then S2 once S1 is done | Never edited by both at the same time |
| `apps/api/dev.db` | the user | Never used by a proof |
| `knowledge/` outside this task, `AGENTS.md` | `prj-ship` | Report. `exports.md` (UI routes, "books only from `/agenda`") and `config.md` need an update; the stale test commands in `AGENTS.md` need the user's yes |

## Approval

- [x] Approved by the user on 2026-12-24

## Deviation log

| Date | Slice | Plan said | Reality | Decision | Carried back to |
|---|---|---|---|---|---|
| 2026-12-24 | S0 | Run the checks on the user's machine; `start-scratch.sh` runs `db:setup` and `pnpm dev` | The build session had file access to the machine but no terminal; its cloud copy cannot download Prisma's engines | Build and prove in the cloud copy (base `3755a16`, branch `baseline`), with the migration applied by `node:sqlite`. `start-scratch.sh` is written but not run. No branch or commits: files are written into the working tree | pending: real-machine check by the user |
