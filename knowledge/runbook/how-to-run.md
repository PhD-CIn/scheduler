# How to run

Needs Node 22 (`engines.node >=22`; the README asks for exactly 22) and pnpm 10.11.1 via corepack. Docker is needed for Grafana and the container run.

## Check the machine first
```
node scripts/doctor.mjs        # same as: pnpm run doctor  (plain `pnpm doctor` is pnpm's own command)
```
Apply the fixes in the order printed and rerun until it reports no problems.

## Run locally (dev)
```
corepack enable pnpm
pnpm install
pnpm db:setup                  # prisma generate + migrate deploy + seed; creates apps/api/dev.db, safe to rerun
docker compose up -d lgtm      # Grafana stack; stop with: docker compose stop lgtm
pnpm dev                       # API in watch mode on 3001 (with OTel), Vite on 5173 proxying /api
```
| What | URL |
|---|---|
| App | http://localhost:5173 |
| Swagger | http://localhost:3001/api/docs |
| Grafana (anonymous admin) | http://localhost:3000 → Dashboards → Scheduler → Scheduler API |

## Codespaces
The `.devcontainer` does the setup on create (pinned pnpm, `pnpm install --frozen-lockfile`, `pnpm db:setup`, `docker compose pull lgtm`) and starts `lgtm` on each start. Then run `pnpm dev`.

## Run all in containers
```
docker compose up --build      # lgtm + api + web; app on http://localhost:8080
```
The API container runs `prisma migrate deploy && prisma db seed` before starting; data lives in volume `api-data`. Stop `pnpm dev` first (port 3001).

## Build
```
pnpm build                     # api: prisma generate && nest build; web: tsc -b && vite build
```

## Test
```
pnpm test                      # = pnpm --filter api test
```
API unit tests only (`apps/api/test/*.test.ts`, `node:test`): `prisma generate && tsc -p tsconfig.test.json && node --test dist-test/test/*.test.js`. No database or Docker needed. The web app has no tests.

## Lint and format
```
pnpm lint                      # oxlint in each app (api: --type-aware src/ prisma/)
pnpm format                    # prettier --write .
```

## Database
```
pnpm --filter api db:migrate   # prisma migrate dev (new migration)
pnpm --filter api db:seed      # prisma db seed (skips if data exists)
```
`apps/api/dev.db` holds local data; deleting it loses it.

## Deploy
Not deployed: the project runs only locally, in Codespaces, or with `docker compose up --build`. There is no CI pipeline. (Confirmed by the owner.)
