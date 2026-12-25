# Examples

Drawn from the DTO examples, the rules in `reservation-rules.ts`, the seed and the README. Ids are placeholders for UUIDs from `GET /api/users` and `GET /api/resources`. Sao Paulo is UTC-3, so business hours 08:00–20:00 are 11:00–23:00 UTC.

## List users (no header needed)
```
curl -s http://localhost:3001/api/users
```
→ 200, array of `{ id, name, email }` ordered by name (seed: Ana Souza, Bruno Costa, …).

## List rooms
```
curl -s -H "X-User-Id: $USER_ID" "http://localhost:3001/api/resources?type=ROOM"
```
→ 200, the 5 seeded rooms ordered by name.

## Create a reservation
```
curl -s -X POST http://localhost:3001/api/reservations \
  -H "X-User-Id: $USER_ID" -H "Content-Type: application/json" \
  -d '{"resourceId":"'$RESOURCE_ID'","start":"2026-12-11T13:00:00.000Z","end":"2026-12-11T14:00:00.000Z"}'
```
→ 201
```json
{
  "id": "…", "resource": { "id": "…", "name": "Sala Atlântico", "type": "ROOM" },
  "user": { "id": "…", "name": "Ana Souza" },
  "start": "2026-12-11T13:00:00.000Z", "end": "2026-12-11T14:00:00.000Z",
  "status": "CONFIRMED", "createdAt": "…", "cancelledAt": null
}
```

## Rule violations on create (now = 2026-12-10T12:00Z)
| start → end (UTC) | Result |
|---|---|
| 11:00 → 15:00 on 12-11 | accepted (opening, 4 h limit) |
| 19:00 → 23:00 on 12-11 | accepted (closing, 4 h limit) |
| 13:15 → 14:00 | 400 `start and end must be aligned to 30-minute slots` |
| 13:00 → 13:00 | 400 `end must be after start` |
| 13:00 → 17:30 | 400 `Reservations cannot exceed 4 hours` |
| 10:30 → 11:30 | 400 business hours (starts 07:30 local) |
| 12-12 02:30 → 03:30 | 400 business hours (crosses local midnight) |
| 12-10 11:00 → 12:00 | 422 `Reservations must start in the future` |

## Conflict
Same resource, overlapping range of a CONFIRMED reservation → 409:
```json
{ "statusCode": 409, "error": "Conflict", "message": "Resource already booked for this time range", "traceId": "4bf92f3577b34da6a3ce929d0e0e4736" }
```
To see one in the UI, open the agenda in two tabs with different users and book the same slot in both. Paste the `traceId` into Grafana → Explore → Tempo → Trace ID.

## Day agenda of a resource
```
curl -s -H "X-User-Id: $USER_ID" "http://localhost:3001/api/resources/$RESOURCE_ID/reservations?date=2026-12-11"
```
→ 200, CONFIRMED reservations overlapping 2026-12-11T03:00Z to 2026-12-12T03:00Z.

## My reservations and cancel
```
curl -s -H "X-User-Id: $USER_ID" "http://localhost:3001/api/me/reservations?scope=upcoming"
curl -s -X POST -H "X-User-Id: $USER_ID" http://localhost:3001/api/reservations/$RESERVATION_ID/cancel
```
→ 200 with `status: "CANCELLED"` and `cancelledAt`. Another user → 403; already started or cancelled → 422.

## Missing header
```
curl -s http://localhost:3001/api/resources
```
→ 401 `Missing or invalid X-User-Id header` (unknown UUID → 401 `Unknown user`).

## Grafana queries (from the README)
- Tempo TraceQL: `{resource.service.name="scheduler-api"}`
- Loki: `{service_name="scheduler-api"} | severity_text=~"warn|error"`
- Prometheus: `reservations_created_total`, `reservations_conflicts_total`, `reservations_cancelled_total` (label `resource_type`); `http_server_request_duration_seconds_count` (labels `http_route`, `http_request_method`, `http_response_status_code`).

## Recurring series (rooms only)
Weekly on Tuesday (`weekday` 2) at 15:00 for 1 hour, 4 dates. Monthly adds `"frequency":"monthly","ordinal":-1` (last). Use `until` instead of `count` for an end day. Dates must not be in the past.
```
RULE='"resourceId":"'$ROOM_ID'","time":"15:00","durationMinutes":60,"frequency":"weekly","weekday":2,"startDate":"2027-03-02","count":4'
curl -s -X POST http://localhost:3001/api/reservation-series/preview \
  -H "X-User-Id: $USER_ID" -H "Content-Type: application/json" -d "{$RULE}"
```
→ 200 `{ "problem": null, "occurrences": [{ "date": "2027-03-02", "start": "…", "end": "…", "conflict": false }, …] }`
```
curl -s -X POST http://localhost:3001/api/reservation-series \
  -H "X-User-Id: $USER_ID" -H "Content-Type: application/json" \
  -d "{$RULE,\"bookings\":[{\"date\":\"2027-03-02\",\"time\":\"15:00\"},{\"date\":\"2027-03-09\",\"time\":\"16:00\"}]}"
```
→ 201 `{ "seriesId": "…", "reservations": [ … ] }`; any overlap → 409 and nothing is booked.
```
curl -s -X POST -H "X-User-Id: $USER_ID" http://localhost:3001/api/reservation-series/$SERIES_ID/cancel
```
→ 200, the reservations cancelled now. Another user → 403; unknown series → 404; nothing left to cancel → 422.
