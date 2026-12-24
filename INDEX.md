# scheduler

> Books rooms and equipment in 30-minute slots: a NestJS + Prisma/SQLite API and a React web app. The API sends traces, logs and metrics through OpenTelemetry to Grafana. It is the base project of the Software Factory course.

## For LLM readers
Start from `knowledge/_meta.json`. It maps every section to the topics it
covers (`covers` tags) so you can open only the file relevant to your question
and read the minimum number of tokens. Do not read the whole tree.

## Map
| Area | Path | Use it to learn |
|---|---|---|
| Architecture | `knowledge/architecture/` | what it does, routes and reservation rules, telemetry, data model, config |
| Runbook | `knowledge/runbook/` | how to set up, run, build and lint it, the API contract, curl examples |
| Glossary | `knowledge/glossary/` | domain terms and acronyms |

## Contracts
- API: `knowledge/runbook/openapi.yaml` (the running API also serves Swagger at `http://localhost:3001/api/docs`)

## Ownership & contacts
- Owner: Rick Silva
- Team: Cin
- Channel: rbsa2@cin.ufpe.br

## External references
- Repository: https://github.com/felipeSima/scheduler
- Grafana (local): http://localhost:3000 → Dashboards → Scheduler → Scheduler API
