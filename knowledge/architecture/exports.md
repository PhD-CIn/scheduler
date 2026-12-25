# Exports

## HTTP routes
Global prefix `/api`. Auth is a global `UserGuard`: every route except `@Public()` ones needs header `X-User-Id` with the UUID of an existing user, else 401. It identifies, it does not authenticate (no secret). Full contract: `runbook/openapi.yaml`; live Swagger UI at `/api/docs`.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/users` | List users (id, name, email) by name; feeds the user selector | public |
| GET | `/api/resources?type=ROOM\|EQUIPMENT` | List resources, optional type filter, by name | X-User-Id |
| GET | `/api/resources/:id` | One resource; 404 if unknown | X-User-Id |
| GET | `/api/resources/:id/reservations?date=YYYY-MM-DD` | CONFIRMED reservations of a resource overlapping that Sao Paulo day, by start | X-User-Id |
| POST | `/api/reservations` | Create a reservation for the current user | X-User-Id |
| POST | `/api/reservations/:id/cancel` | Cancel own future CONFIRMED reservation (200) | X-User-Id |
| POST | `/api/reservation-series/preview` | Dates of a recurrence rule, each flagged with `conflict`; books nothing (200) | X-User-Id |
| POST | `/api/reservation-series` | Book every listed date of a series, or none (201) | X-User-Id |
| POST | `/api/reservation-series/:id/cancel` | Cancel every future CONFIRMED date of own series (200) | X-User-Id |
| GET | `/api/me/reservations?scope=upcoming\|past` | Current user's reservations (all statuses); upcoming = `endAt > now` asc, past = `endAt <= now` desc | X-User-Id |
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

### Series rules (rooms only)
`expandSeries` (`series-rules.ts`) turns a rule (weekly, or monthly by first/second/third/fourth/last weekday; ending after `count` dates or `until` a day, included) into dates. The first date is the first match on or after `startDate`; if it is today and the time has passed, the series starts at the next match. Every date also follows the reservation rules above.

| Kind | Status | Rule |
|---|---|---|
| NOT_A_ROOM | 400 | the resource is a room |
| SERIES_START_IN_PAST | 422 | `startDate` is not before today (Sao Paulo) |
| SERIES_TOO_LONG | 400 | no date after `startDate` + 6 months (clamped to the month end) |
| SERIES_TOO_SHORT | 400 | at least 2 dates |
| NOT_IN_SERIES | 400 | every booked date is one of the rule's dates |
| SERIES_NOT_FOUND | 404 | the series exists (cancel) |

The preview answers 200 with `problem: PAST_START | TOO_LONG | TOO_SHORT` for the three middle series rules; other violations stay HTTP errors.

Every error body is `{ statusCode, error, message, traceId }` (`AllExceptionsFilter`); 5xx hide the message as `Internal server error`.

### Booking flow (end to end)
`POST /api/reservations` creates one reservation (from `/agenda` and `/sugestoes`); `POST /api/reservation-series` creates the dates of a series together (from `/serie`).

Web (`apps/web`):
1. `/agenda`: pick a resource and a date → `GET /api/resources/:id/reservations?date=` → `buildSlots` (`agenda.ts`) shows 24 slots of 30 minutes, 08:00–20:00, each booked, free or past.
2. Click a free slot, pick the end from `endOptions`: at most 4 h, not after 20:00, not past the next reservation.
3. `createReservation` (`api/client.ts`) sends `POST /api/reservations` with header `X-User-Id` (user chosen in the header selector) and body `{ resourceId, start, end }` as UTC ISO strings. `/api` reaches the API through the Vite proxy (dev) or nginx (Docker).
4. `useBooking` (`useBooking.ts`) invalidates the `reservations` queries on settle; on 409 `BookingFeedback` (`components/BookingFeedback.tsx`) shows "Este horário acabou de ser reservado por outra pessoa."

Suggestions (`/sugestoes`, no dedicated endpoint):
1. The user enters people, duration (30 min to 4 h) and day; `parseSearch` (`suggestions.ts`) validates on submit.
2. `GET /api/resources?type=ROOM`, then `roomsThatFit` keeps rooms with `capacity >= people`, smallest first; rooms without capacity are never suggested.
3. One `GET /api/resources/:id/reservations?date=` per fitting room; `suggestBlocks` returns every run of free `buildSlots` slots of the asked duration.
4. Picking a block and pressing "Reservar" follows steps 3 and 4 above. The number of people is not sent.

API (`apps/api`):
1. `UserGuard` resolves `X-User-Id` to a user, else 401.
2. `ValidationPipe` + `CreateReservationDto`: UUID `resourceId`, strict ISO 8601 `start`/`end` with offset, else 400.
3. `ReservationsController.create` → `ReservationsService.create`:
   - `checkNewReservation` (rules above, 400/422);
   - resource lookup, else 404;
   - transaction: find an overlapping CONFIRMED reservation of the resource (`startAt < end`, `endAt > start`); if found 409, else create with status CONFIRMED;
   - counter `reservations.created` or `reservations.conflicts`, log `Reservation created` or `Reservation conflict`, return 201 with the reservation.

Recurring series (`/serie`):
1. The user picks room, time, duration, weekly or monthly pattern, start and end; `parseSeriesForm` (`series.ts`) reports missing fields.
2. "Revisar datas" sends the rule to the preview. `reviewRows` (`series-review.ts`) derives one row per date: free, conflict, moved or skipped.
3. A conflicting date gets the free blocks of that day (`GET /api/resources/:id/reservations?date=` + `suggestBlocks`); the user picks a block or skips it. Free dates can be skipped too.
4. "Confirmar" refuses while a conflict is pending; otherwise it sends the rule plus `bookings: [{ date, time }]` (skipped dates left out, 1 to 27).
5. `SeriesService.create`: room check, `checkNewReservation` per booking, every date must belong to the rule, then one transaction that checks every overlap and creates all rows with a new `seriesId`. Any overlap → 409, nothing booked; the page reloads the review keeping the choices.

Cancelling: `POST /api/reservation-series/:id/cancel` cancels, in one transaction, the dates that are CONFIRMED and not started; other owner → 403, none left → 422.

## Telemetry emitted
Not a messaging surface; OTLP to the `lgtm` stack, service name `scheduler-api`.

| Signal | Name | Attributes |
|---|---|---|
| Counter | `reservations.created` (`reservations_created_total` in Prometheus) | `resource.type` |
| Counter | `reservations.conflicts` | `resource.type` |
| Counter | `reservations.cancelled` | `resource.type` |
| Span attributes | `user.id`, `resource.id`, `reservation.id`, `series.id` | set by guard, service, controller |
| Logs | one `request completed` per request (method, route, status, duration_ms, user.id); `Reservation created`, `Reservation conflict` (warn), `Reservation cancelled`; `Series created`, `Series conflict` (warn), `Series cancelled` | pino via nestjs-pino |

A series counts one `created` or `cancelled` per date and one `conflicts` per refused confirmation.

## UI routes
| Path | Screen |
|---|---|
| `/recursos` | Resources list with filter Todos / Salas / Equipamentos; link to the agenda |
| `/agenda?resourceId=&date=` | Day agenda of one resource: 30-minute slots 08:00–20:00, book a free slot and pick the end |
| `/sugestoes` | Room suggestions by group size, duration and day: free blocks per fitting room, book on the same screen |
| `/serie` | Recurring room reservation (menu "Reserva recorrente"): form, review of the dates, confirm |
| `/minhas-reservas` | My reservations, tabs Próximas / Anteriores, cancel; series dates marked "Série", with "Cancelar datas futuras" |
| `*` | Redirects to `/recursos` |

The header holds the user selector; the chosen user id is kept in `localStorage` key `scheduler.userId` and sent as `X-User-Id`.

## CLI commands
- `node scripts/doctor.mjs` (`pnpm run doctor`): checks Node, pnpm, dependencies, database, Docker, Grafana and ports, and prints the fix for each failure.
