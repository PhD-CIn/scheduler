# Slice S1: Search route returns fitting rooms, free blocks and outcome

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> `/Users/felipesilvalima/.claude/skills/prj-agentic-mode` is the absolute path of the `prj-agentic-mode` skill folder, filled in by the skill that writes this brief.
> Plan: `../plan.md` · Group: A · Depends on: S0

## Read first

1. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/worker-contract.md`
2. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/principles.md`
3. `../plan.md`: sections Design (Core types and contract, Boundaries), Decisions D1–D5, D7, D10, AC-07

## Goal

`GET /api/rooms/search?people=&duration=&date=` answers with the rooms that fit the group, each with every free block for the duration on that day, and an outcome. Invalid duration and past dates are rejected with the project's usual error body.

## Owns

- `apps/api/src/room-search/room-search.rules.ts` (new)
- `apps/api/src/room-search/room-search.dto.ts` (new)
- `apps/api/src/room-search/room-search.controller.ts` (new)
- `apps/api/src/reservations/reservation-rules.ts`: add `INVALID_DURATION` and `DATE_IN_THE_PAST` to `VIOLATIONS` only
- `apps/api/src/app.module.ts`: register `RoomSearchController`
- `apps/api/test/room-search.rules.test.ts` (new)

## Must not touch

- `apps/web/**`: owned by S2
- `apps/api/test/reservation-rules.test.ts`, `apps/api/test/reservations.service.test.ts`: committed by S0, not edited
- `apps/api/prisma/**`: no schema change
- `apps/api/src/resources/**`, `apps/api/src/reservations/reservations.*`: unchanged
- `pnpm-lock.yaml`, `package.json` files: owned by S0
- `knowledge/**`: `prj-ship` updates the KB

## Shapes to use

From `../plan.md` § Core types and contract, exactly:

- `RoomSearchQueryDto { people; duration; date }`, with `@Type(() => Number)` from `class-transformer` (already a dependency), `@IsInt`, `@Min(1)` on `people`, and the date validators of `DayQueryDto`.
- `RoomSearchResultDto { outcome: 'FOUND' | 'NO_ROOM_FITS' | 'NO_FREE_BLOCK'; largestCapacity: number | null; rooms: RoomOptionDto[] }`, `RoomOptionDto { id; name; capacity; location; blocks: BlockDto[] }`, `BlockDto { start: Date; end: Date }`.
- `checkRoomSearch({ duration, date }, now): RuleViolation | null` → `INVALID_DURATION` (400) or `DATE_IN_THE_PAST` (422).
- `findRoomOptions(resources, busy, { people, duration, date }, now): RoomSearchResult`. A candidate is valid when `checkNewReservation(start, end, now) === null` and it overlaps no busy row of the room. Rooms are filtered by `type === 'ROOM' && capacity !== null && capacity >= people`, sorted by capacity then name, and rooms without blocks are dropped. `largestCapacity` is the max registered capacity among `ROOM` resources.
- Controller: `checkRoomSearch` → `violationError`; Prisma reads `resource.findMany({ where: { type: 'ROOM' } })` and CONFIRMED `reservation.findMany` for those ids overlapping `businessDayRange(date)`; returns `findRoomOptions(..., new Date())`.

## Tests first

Write these in `apps/api/test/room-search.rules.test.ts` before the code. Fixed `now = 2026-12-10T12:00:00Z` (09:00 in São Paulo), `date = '2026-12-11'` unless stated. Expected values come from the PRD rules, not from the code.

| Test | Rule | Expected |
|---|---|---|
| accepts 30 and 240 minutes | R2 | `checkRoomSearch` returns `null` |
| rejects 0, 45 and 270 minutes | R2 | `{ kind: 'INVALID_DURATION' }` |
| rejects yesterday in São Paulo (`2026-12-09`) | R14 | `{ kind: 'DATE_IN_THE_PAST' }` |
| accepts today (`2026-12-10`) | R14 | `null` |
| keeps rooms with capacity ≥ people, smallest first, ties by name | R4, R6 | rooms {4 "P"}, {6 "B"}, {6 "A"}, {null "N"}, {40 "Z"}, one EQUIPMENT; people 5 → order A, B, Z |
| an empty day yields 60-minute blocks from 08:00 to 20:00 in 30-minute steps | R3, R5 | 23 blocks; first 11:00Z–12:00Z, last 22:00Z–23:00Z |
| a reservation 10:00–11:00 local hides only overlapping starts | R5 | busy 13:00Z–14:00Z → no blocks starting 12:30Z, 13:00Z, 13:30Z; blocks starting 12:00Z and 14:00Z remain |
| today hides starts at or before now | R5 | `date = '2026-12-10'`, 30 min → first block starts 12:30Z |
| a fully booked room is dropped | R7 | room busy 11:00Z–23:00Z is absent from `rooms` |
| fitting rooms but no block → NO_FREE_BLOCK | R9 | `{ outcome: 'NO_FREE_BLOCK', rooms: [], largestCapacity: 40 }` |
| more people than the largest room → NO_ROOM_FITS | R8 | people 41 → `{ outcome: 'NO_ROOM_FITS', rooms: [], largestCapacity: 40 }` |
| no room with a capacity → NO_ROOM_FITS with null | R8 | `largestCapacity: null` |
| 4-hour blocks never cross 20:00 | R2, R3 | 240 min on an empty day → last block 19:00Z–23:00Z (16:00–20:00 local), 17 blocks |

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-07 | With `pnpm dev` running, in a terminal: `curl -s -H "X-User-Id: <seed user>" "localhost:3001/api/rooms/search?people=0&duration=60&date=<tomorrow>"`, then `duration=300`, then `duration=45`, then `date=<yesterday>` (`people=5`); show the four bodies | 400 with a `people` message; 400 "Duration must be between 30 minutes and 4 hours, in 30-minute steps" (twice); 422 "The search date cannot be in the past"; each with `traceId` | `../evidence/AC-07-search-validation.png` |
| — | `pnpm test`, `pnpm --filter api lint` | New tests pass alongside the existing 27; lint clean | in the worker report |

## Known premises and environment

- Run with Node 22.13.0 after S0's reinstall; the default PATH has Node 21.
- `ValidationPipe({ whitelist: true, transform: true })` is global (`apps/api/src/main.ts:11`).
- `UserGuard` is global: the route needs `X-User-Id` without any decorator.
- Port 3001 must be the local `pnpm dev` process (S0 stopped `scheduler-api-1`).
- No dependency is added.
