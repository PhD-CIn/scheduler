# Exports

## HTTP routes
Global prefix `/api`. Auth is a global `UserGuard`: every route except `@Public()` ones needs header `X-User-Id` with the UUID of an existing user, else 401. It identifies, it does not authenticate (no secret). Full contract: `runbook/openapi.yaml`; live Swagger UI at `/api/docs`.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/users` | List users (id, name, email) by name; feeds the user selector | public |
| GET | `/api/resources?type=ROOM\|EQUIPMENT` | List resources, optional type filter, by name | X-User-Id |
| GET | `/api/resources/:id` | One resource; 404 if unknown | X-User-Id |
| GET | `/api/resources/:id/reservations?date=YYYY-MM-DD` | CONFIRMED reservations of a resource overlapping that Sao Paulo day | X-User-Id |
| POST | `/api/reservations` | Create a reservation for the current user | X-User-Id |
| POST | `/api/reservations/:id/cancel` | Cancel own future CONFIRMED reservation (200) | X-User-Id |
| GET | `/api/me/reservations?scope=upcoming\|past` | Current user's reservations (all statuses); upcoming = `endAt > now` asc, past = `endAt <= now` desc | X-User-Id |
| GET | `/api/rooms/search?people=&duration=&date=` | Rooms with capacity >= `people` and their free blocks of `duration` minutes on that Sao Paulo day; read-only | X-User-Id |
| GET | `/api/docs` | Swagger UI (Nest Swagger, not a controller) | public |
| GET | `/api/docs-json` | Generated OpenAPI JSON (used by the doctor to detect the API) | public |

### Reservation rules (create / cancel)
Checked in this order by `checkNewReservation` / `checkCancellation` (`apps/api/src/reservations/reservation-rules.ts`); each violation maps to a status and message in `VIOLATIONS`.

| Kind | Status | Rule |
|---|---|---|
| MISALIGNED | 400 | start and end on 30-minute boundaries |
| INVALID_RANGE | 400 | end after start |
| TOO_LONG | 400 | at most 4 hours |
| OUTSIDE_BUSINESS_HOURS | 400 | same local day, 08:00–20:00 America/Sao_Paulo |
| IN_THE_PAST | 422 | start strictly after now |
| RESOURCE_NOT_FOUND | 404 | resource exists |
| CONFLICT | 409 | no overlapping CONFIRMED reservation of the same resource (checked in a transaction) |
| RESERVATION_NOT_FOUND | 404 | reservation exists (cancel) |
| NOT_OWNER | 403 | only the owner cancels |
| NOT_CANCELLABLE | 422 | only CONFIRMED and not yet started |

Every error body is `{ statusCode, error, message, traceId }` (`AllExceptionsFilter`); 5xx hide the message as `Internal server error`.

### Room search rules
`people` is an integer >= 1 and `date` a strict `YYYY-MM-DD`, else 400 from the `ValidationPipe`. Then `checkRoomSearch` (`apps/api/src/room-search/room-search.rules.ts`):

| Kind | Status | Rule |
|---|---|---|
| INVALID_DURATION | 400 | `duration` in minutes, 30 to 240, in 30-minute steps |
| DATE_IN_THE_PAST | 422 | `date` is today or later in America/Sao_Paulo |

`findRoomOptions` offers every 30-minute start that `checkNewReservation` accepts and that overlaps no CONFIRMED reservation of the room. Rooms without a capacity or without a free block are left out; the rest are sorted by capacity, then name. The response is `{ outcome, largestCapacity, rooms }` with `outcome` `FOUND`, `NO_ROOM_FITS` or `NO_FREE_BLOCK`; `rooms` is empty unless `FOUND`.

### Booking flow (end to end)
One call creates a reservation: `POST /api/reservations`. Both `/agenda` and `/encontrar-sala` book through it.

Web (`apps/web`):
1. `/agenda`: pick a resource and a date → `GET /api/resources/:id/reservations?date=` → `buildSlots` (`agenda.ts`) shows 24 slots of 30 minutes, 08:00–20:00, each booked, free or past.
2. Click a free slot, pick the end from `endOptions`: at most 4 h, not after 20:00, not past the next reservation.
3. `createReservation` (`api/client.ts`) sends `POST /api/reservations` with header `X-User-Id` (user chosen in the header selector) and body `{ resourceId, start, end }` as UTC ISO strings. `/api` reaches the API through the Vite proxy (dev) or nginx (Docker).
4. On settle the agenda invalidates the `reservations` queries; on 409 it shows "Este horário acabou de ser reservado por outra pessoa." (`pages/AgendaPage.tsx`).

From `/encontrar-sala` (`pages/RoomFinderPage.tsx`): the search runs as the user types (`GET /api/rooms/search`, no request until people and date are valid), a click on a free block opens an inline confirmation, and "Confirmar" calls the same `createReservation`. Its query key is under `reservations`, so the same invalidation refreshes the results; a 409 shows the agenda's conflict message.

API (`apps/api`):
1. `UserGuard` resolves `X-User-Id` to a user, else 401.
2. `ValidationPipe` + `CreateReservationDto`: UUID `resourceId`, strict ISO 8601 `start`/`end` with offset, else 400.
3. `ReservationsController.create` → `ReservationsService.create`:
   - `checkNewReservation` (rules above, 400/422);
   - resource lookup, else 404;
   - transaction: find an overlapping CONFIRMED reservation of the resource (`startAt < end`, `endAt > start`); if found 409, else create with status CONFIRMED;
   - counter `reservations.created` or `reservations.conflicts`, log `Reservation created` or `Reservation conflict`, return 201 with the reservation.

## Telemetry emitted
Not a messaging surface; OTLP to the `lgtm` stack, service name `scheduler-api`.

| Signal | Name | Attributes |
|---|---|---|
| Counter | `reservations.created` (`reservations_created_total` in Prometheus) | `resource.type` |
| Counter | `reservations.conflicts` | `resource.type` |
| Counter | `reservations.cancelled` | `resource.type` |
| Span attributes | `user.id`, `resource.id`, `reservation.id` | set by guard, service, controller |
| Logs | one `request completed` per request (method, route, status, duration_ms, user.id); `Reservation created`, `Reservation conflict` (warn), `Reservation cancelled` | pino via nestjs-pino |

## UI routes
| Path | Screen |
|---|---|
| `/recursos` | Resources list with filter Todos / Salas / Equipamentos; link to the agenda |
| `/agenda?resourceId=&date=` | Day agenda of one resource: 30-minute slots 08:00–20:00, book a free slot and pick the end |
| `/encontrar-sala` | Room finder: people, duration and day; fitting rooms with their free blocks, book a block after a confirmation |
| `/minhas-reservas` | My reservations, tabs Próximas / Anteriores, cancel |
| `*` | Redirects to `/recursos` |

The header holds the user selector; the chosen user id is kept in `localStorage` key `scheduler.userId` and sent as `X-User-Id`.

## CLI commands
- `node scripts/doctor.mjs` (`pnpm run doctor`): checks Node, pnpm, dependencies, database, Docker, Grafana and ports, and prints the fix for each failure.
