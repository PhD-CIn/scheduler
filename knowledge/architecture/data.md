# Data

Schema: `apps/api/prisma/schema.prisma` (SQLite). The generated client goes to `apps/api/src/generated/prisma` (gitignored, built by `prisma generate`). All ids are UUID strings.

## Models / Entities
### User
- Store: table `User`
- Key fields: id, name, email (unique), createdAt
- Relationships: has many Reservation
- No endpoint creates users; they come from the seed.

### Resource
- Store: table `Resource`
- Key fields: id, type (`ROOM` | `EQUIPMENT`), name, description?, capacity?, location?, createdAt
- Relationships: has many Reservation

### Reservation
- Store: table `Reservation`
- Key fields: id, resourceId, userId, startAt, endAt (UTC instants), status (`CONFIRMED` default | `CANCELLED`), createdAt, cancelledAt?, seriesId? (shared by the dates of a recurring series; there is no series table and the rule is not stored)
- Relationships: belongs to Resource and User (FK, on delete RESTRICT)
- Indexes: (resourceId, startAt), (userId, startAt), (seriesId)
- Lifecycle: created CONFIRMED; cancel sets CANCELLED and cancelledAt. Cancelled rows are kept. API responses rename startAt/endAt to `start`/`end` and embed `resource {id, name, type}` and `user {id, name}` (`reservation.mapper.ts`).
- Overlap is not a DB constraint: the service checks it in a transaction.

## Migrations
- `apps/api/prisma/migrations/20261209053113_init/`: creates the three tables and indexes.
- `apps/api/prisma/migrations/20261225142821_add_reservation_series/`: adds the nullable `Reservation.seriesId` and its index.
- Applied by `prisma migrate deploy` (`pnpm db:setup`, and the API container's start command).

## Seed
`apps/api/prisma/seed.ts` (`prisma db seed`, run with tsx): only if the DB has no users and no resources, inserts 5 users (Ana Souza, Bruno Costa, Carla Mendes, Diego Rocha, Eduarda Alves, `@example.com`) and 10 resources: 5 rooms (Sala Atlântico 8, Sala Pantanal 4, Sala Cerrado 12, Sala Caatinga 6, Auditório Amazônia 40) and 5 equipment items in "Almoxarifado – Térreo".
