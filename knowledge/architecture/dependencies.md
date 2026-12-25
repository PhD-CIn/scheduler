# Dependencies

## Datastores
| Store | Type | Used for | Connection (env var) |
|---|---|---|---|
| SQLite | file DB through Prisma 7 + `@prisma/adapter-better-sqlite3` | users, resources, reservations | `DATABASE_URL` (default `file:./dev.db`, resolved from `apps/api`) |

## Observability backend
| Service | Purpose | Endpoint | Config |
|---|---|---|---|
| `grafana/otel-lgtm` (docker-compose service `lgtm`) | receives traces, metrics, logs over OTLP HTTP; Grafana UI on 3000 | `http://localhost:4318` by default, `http://lgtm:4318` in docker-compose | `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES` |

Instrumentation (`apps/api/src/instrumentation.ts`, loaded with `node --require`): OTel NodeSDK with auto-instrumentations (outgoing HTTP, fs, dns, net and router disabled) plus `PrismaInstrumentation`.

## Internal services
- `apps/web` reaches the API at relative path `/api`: Vite dev proxy to `http://localhost:3001`, nginx `proxy_pass http://api:3001` in Docker.

## Third-party APIs
None. The API makes no outbound calls.

## Key libraries
| Area | API | Web |
|---|---|---|
| Framework | NestJS 11, Express 5 | React 19, React Router 8 |
| Data | Prisma 7.10.1 | TanStack Query 5 |
| Validation / docs | class-validator, class-transformer, @nestjs/swagger | — |
| Time | date-fns 4, @date-fns/tz | date-fns 4, @date-fns/tz |
| Logging | nestjs-pino, pino | — |
| Tooling | TypeScript 6, oxlint, tsx, Nest CLI | TypeScript 7, Vite 8, oxlint |
