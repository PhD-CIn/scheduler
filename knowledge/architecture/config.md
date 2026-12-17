# Configuration

## Environment variables
| Name | Type | Default | Required | Used by |
|---|---|---|---|---|
| `PORT` | number | `3001` | no | API listen port (`main.ts`) |
| `DATABASE_URL` | string (Prisma SQLite URL) | `file:./dev.db`; Docker: `file:/data/scheduler.db` | no | API, Prisma CLI, seed, doctor (`src/database-url.ts`) |
| `OTEL_SERVICE_NAME` | string | `scheduler-api` | no | OTel service name; the Grafana queries rely on it |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | URL | SDK default; docker-compose `http://lgtm:4318` | no | OTel exporter |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | string | SDK default; docker-compose `http/protobuf` | no | OTel exporter |
| `OTEL_RESOURCE_ATTRIBUTES` | string | docker-compose `deployment.environment=local` | no | OTel resource |
| `CHECKPOINT_DISABLE` | flag | set to `1` by `prisma.config.ts` and the API Dockerfile | no | silences Prisma's update check |
| `NODE_ENV` | string | `production` in the API image | no | runtime mode |
| `GRAFANA_ROOT_URL` | URL | `http://localhost:3000/` | no | docker-compose `GF_SERVER_ROOT_URL`; written to `.env` by `.devcontainer/post-start.sh` in Codespaces |
| `CODESPACES` | flag | unset | no | doctor adjusts its advice inside Codespaces |

No secrets. No feature flags.

## Fixed business constants
In `apps/api/src/reservations/reservation-rules.ts` (mirrored in `apps/web/src/agenda.ts` and `apps/web/src/time.ts`): time zone `America/Sao_Paulo`, slot 30 min, max duration 4 h, opening 08:00, closing 20:00.

The 30-minute step and the 4 h maximum are repeated in `apps/api/src/room-search/room-search.rules.ts` (`STEP_MINUTES`, `MAX_MINUTES`) and in the duration options of `apps/web/src/pages/RoomFinderPage.tsx` (`DURATIONS`). The room search takes business hours from `checkNewReservation`.

## Config files
- `package.json` (root): Node `>=22`, `packageManager` pnpm 10.11.1, workspace scripts.
- `pnpm-workspace.yaml`: `apps/*`, allowed build scripts, `@nestjs/swagger` peer fix for TypeScript.
- `.npmrc`: `update-notifier=false` (versions are pinned on purpose).
- `apps/api/prisma.config.ts`: schema, migrations path, seed command, datasource URL.
- `apps/api/nest-cli.json`: Swagger CLI plugin with `introspectComments` (JSDoc `@example` feeds the OpenAPI doc).
- `apps/api/tsconfig.test.json`: compiles `src` and `test` to `dist-test` for `node --test`.
- `apps/web/vite.config.ts`: `/api` proxy to `localhost:3001`, allows `.app.github.dev` hosts.
- `apps/web/nginx.conf`: serves the SPA on 8080, proxies `/api/` to `api:3001`.
- `docker-compose.yml`: services `lgtm`, `api`, `web`; volume `api-data`.
- `infra/grafana/`: dashboard provider (folder "Scheduler") and the `scheduler-api` dashboard JSON.
- `infra/certs/*.crt` (gitignored): optional corporate CA trusted by both Dockerfiles.
- `.devcontainer/`: Codespaces image (Node 22, docker-in-docker), setup and start scripts, forwarded ports.
- `.oxlintrc.json` (each app), `.prettierrc`: lint and format.
