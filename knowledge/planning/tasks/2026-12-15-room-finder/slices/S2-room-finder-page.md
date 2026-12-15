# Slice S2: "Encontrar sala" page — search, results, book from a block

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> `/Users/felipesilvalima/.claude/skills/prj-agentic-mode` is the absolute path of the `prj-agentic-mode` skill folder, filled in by the skill that writes this brief.
> Plan: `../plan.md` · Group: A (codes against the contract; proved after S1) · Depends on: S0; S1 for proof

## Read first

1. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/worker-contract.md`
2. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/principles.md`
3. `../plan.md`: sections Design (Core types and contract: Web, Messages), Decisions D3, D4, D6, D8, D9, AC-01 … AC-06, AC-08 … AC-10

## Goal

A user clicks "Encontrar sala" in the header and enters people, duration and day. They see the fitting rooms with their free blocks, or the right message when nothing fits. They book a block after a confirmation, and the results refresh.

## Owns

- `apps/web/src/pages/RoomFinderPage.tsx` (new)
- `apps/web/src/pages/RoomFinderPage.module.css` (new)
- `apps/web/src/api/types.ts`: add `Block`, `RoomOption`, `RoomSearchResult`
- `apps/web/src/api/client.ts`: add `searchRooms`
- `apps/web/src/api/queries.ts`: add `roomSearchQuery`
- `apps/web/src/main.tsx`: route `encontrar-sala`
- `apps/web/src/components/Layout.tsx`: `NAV` item "Encontrar sala"
- `apps/web/src/pages/AgendaPage.tsx`: `export` on `CONFLICT_MESSAGE` and `isConflict` only

## Must not touch

- `apps/api/**`: owned by S1
- `apps/web/src/agenda.ts`, `apps/web/src/time.ts`: read and import only
- `pnpm-lock.yaml`, `package.json` files: owned by S0; no new dependency
- `knowledge/**`: `prj-ship` updates the KB

## Shapes to use

From `../plan.md` § Core types and contract:

- `searchRooms({ people, duration, date })` → `GET /api/rooms/search?people=&duration=&date=`. `duration` is in minutes; convert block `start`/`end` strings to `Date`.
- `roomSearchQuery(people, duration, date)` with key `[...reservationsKey, 'room-search', people, duration, date]`. It does not run until the inputs pass R1 and R14.
- Form: people `<input type="number" min="1" step="1">`; duration `<select>` labelled "Duração (máx. 4 h)" with values 30…240 shown as "0,5 h" … "4 h"; date `<input type="date" min={todayInBusinessTz()}>` defaulting to today.
- Results: one group per room in API order, each with name, "{capacity} pessoas", location, and block buttons `formatTime(start)–formatTime(end)`. Clicking a block opens an inline confirmation naming room and time with a "Confirmar" button. `useMutation(createReservation)` with `onSettled` invalidating `reservationsKey` (same pattern as `AgendaPage.tsx:89-97`).
- Messages: the exact pt-BR texts in `../plan.md` § Messages; conflict uses `CONFLICT_MESSAGE`; other API errors use `ErrorMessage`.
- Outcome → view: `FOUND` → list; `NO_ROOM_FITS` → R8 message with `largestCapacity`; `NO_FREE_BLOCK` → R9 message with the duration in hours.

## Tests first

The web app has no test runner (premise checked: no `test` script in `apps/web/package.json`), and none is added (principle 1). The acceptance criteria below are the tests. `pnpm --filter web build` and `pnpm --filter web lint` must pass.

## Verification bar

Run on `http://localhost:5173/encontrar-sala` with `pnpm dev` (S0) and S1 merged. Run the criteria in this order, because the setups stack on tomorrow's data.

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-01 | Click "Encontrar sala"; search 5 people, 1 h, tomorrow | "Encontrar sala" active; Sala Caatinga (6), Sala Atlântico (8), Sala Cerrado (12), Auditório Amazônia (40) in that order with capacity and location; no Pantanal, no equipment; no block before 08:00 or after 20:00 | `../evidence/AC-01-search-results.png` |
| AC-02 | Setup via API for tomorrow: Atlântico 10:00–11:00; Caatinga 08:00–12:00, 12:00–16:00, 16:00–20:00. Search 5 people, 1 h, tomorrow | Caatinga absent; Atlântico shows 09:00–10:00 and 11:00–12:00 but no 09:30, 10:00 or 10:30 start | `../evidence/AC-02-busy-and-full-rooms.png` |
| AC-03 | Search 5 people, 30 min, today | Before 19:30, no block starts at or before the current time; after 19:30, the R9 message | `../evidence/AC-03-today-past-hidden.png` |
| AC-04 | Search 50 people, 1 h, tomorrow | "Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas." | `../evidence/AC-04-no-room-fits.png` |
| AC-05 | Setup for tomorrow: Amazônia 10:00–12:00, 14:00–16:00, 18:00–19:00. Search 13 people, 4 h, tomorrow | "Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia." | `../evidence/AC-05-no-free-block.png` |
| AC-06 | Enter 0 people; open the duration select; set the date to yesterday | The people message and the date message show without results; the select lists exactly the 8 values under "Duração (máx. 4 h)" | `../evidence/AC-06-form-limits.png` |
| AC-08 | Search 5 people, 1 h, tomorrow; click Sala Atlântico 14:00–15:00; confirm; open "Minhas reservas" | The confirmation names room and time. Then "Reserva confirmada: Sala Atlântico, 14:00–15:00." shows and starts 13:30, 14:00 and 14:30 are gone. "Minhas reservas" lists the booking | `../evidence/AC-08-book-from-block.png` |
| AC-09 | Open a block's confirmation; book the same block as another user via `curl`; click "Confirmar" | "Este horário acabou de ser reservado por outra pessoa." and the block disappears | `../evidence/AC-09-conflict.png` |
| AC-10 | As the header user, book Sala Cerrado 09:00–10:00 tomorrow; search 5 people, 1 h, tomorrow | Sala Atlântico lists 09:00–10:00; Sala Cerrado does not list 09:00 | `../evidence/AC-10-own-reservation-ignored.png` |

## Known premises and environment

- Run with Node 22.13.0 after S0's reinstall; before it, Vite and oxlint fail for lack of native bindings.
- The Vite dev proxy sends `/api` to `localhost:3001`, which must be the local API (S0 stopped `scheduler-api-1`).
- Seed rooms: Pantanal 4 (2º andar), Caatinga 6 (3º andar), Atlântico 8 (2º andar), Cerrado 12 (3º andar), Amazônia 40 (Térreo). There are 11 existing reservations; if one falls tomorrow, it shows as missing blocks, which is correct behavior.
- Times display in America/Sao_Paulo through `formatTime` in `apps/web/src/time.ts`.
