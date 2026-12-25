# Glossary

<!-- AUTO entries are seeded by static analysis. Human entries are preserved verbatim. -->

| Term | Definition | Source |
|---|---|---|
| Resource | A bookable thing: a room (`ROOM`, with capacity) or a piece of equipment (`EQUIPMENT`). UI: "Recurso" | auto |
| Reservation | A user's booking of one resource for a time range; `CONFIRMED` or `CANCELLED`. UI: "Reserva" | auto |
| Slot | A 30-minute unit; reservations start and end on slot boundaries. The agenda shows 24 slots, 08:00–20:00 | auto |
| Business hours | 08:00–20:00 in America/Sao_Paulo, single day (`BUSINESS_TZ`) | auto |
| Scope | Filter of `GET /api/me/reservations`: `upcoming` (not yet ended) or `past` (ended) | auto |
| Violation | A broken reservation rule (`RuleViolation.kind`), mapped to an HTTP status and message in `VIOLATIONS` | auto |
| Conflict | A create attempt overlapping a CONFIRMED reservation of the same resource; 409 and the `reservations.conflicts` metric | auto |
| X-User-Id | Request header naming the acting user by UUID; replaces login | auto |
| traceId | OpenTelemetry trace id returned in every error body, used to find the request in Tempo | auto |
| LGTM | `grafana/otel-lgtm` image: Grafana, Loki (logs), Tempo (traces), Prometheus (metrics) and an OpenTelemetry Collector | auto |
| OTLP | OpenTelemetry Protocol; the API exports over HTTP to port 4318 | auto |
| Doctor | `scripts/doctor.mjs`, environment checker that prints a fix per failure | auto |
| Agenda | Web screen `/agenda`: one resource's slots for one day | auto |
| Almoxarifado | Stockroom; location of the seeded equipment ("Almoxarifado – Térreo") | auto |
| Software Factory | The course this project is the base of | auto |
| Suggestions | Web screen `/sugestoes` (UI: "Sugestões"): free blocks of every room that fits a group, for one duration and day | auto |
| Block | A run of consecutive free slots as long as the asked duration, offered on `/sugestoes` | auto |
| Series | The dates of one recurring room reservation, weekly or monthly, sharing a `seriesId`. UI: "Série", "Reserva recorrente" | auto |
| Review | The list of a series' dates on `/serie`, where conflicts are resolved before anything is booked | auto |
