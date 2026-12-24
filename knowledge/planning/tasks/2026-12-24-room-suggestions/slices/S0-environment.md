# Slice S0: Verify the machine and prepare the scratch database

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: blocking · Depends on: none

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Premises checked, Acceptance criteria (intro), Shared resources

## Goal

The builder knows that the app builds, runs and can be screenshotted on the real machine, and one script starts it on a throwaway database.

## Owns

Paths are relative to the task folder.

- `evidence/S0-environment.txt`, `evidence/S0-scratch-app.txt`, `evidence/S0-browser.txt`
- `evidence/scripts/start-scratch.sh`, `evidence/scripts/scratch-data.ts`

## Must not touch

- `apps/`, `pnpm-lock.yaml`, `package.json`: nothing changes in this slice
- `apps/api/dev.db`: the user's data

## Shapes to use

- `start-scratch.sh`: sets `DATABASE_URL=file:<absolute path of a throwaway file outside the project>`, recreates that file, runs `pnpm --filter api db:setup`, runs `scratch-data.ts`, then `pnpm dev`. It stops with a clear message if 3001 or 5173 is already in use; it never stops a process it did not start.
- `scratch-data.ts`: opens the database as `apps/api/prisma/seed.ts` does, and adds one ROOM named "Sala Sem Capacidade" with `capacity: null`. It refuses to run when `DATABASE_URL` is unset or ends in `dev.db`. Run it with the `tsx` in `apps/api/node_modules/.bin`.

## Tests first

Omitted: the project has no test setup, and this slice adds no product code.

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| — | `node scripts/doctor.mjs`, `pnpm build`, `pnpm lint` | Build and lint pass. The doctor reports no failure other than Docker or Grafana, which this task does not need | `../evidence/S0-environment.txt` |
| — | Start with `start-scratch.sh`; list the rooms through `http://localhost:5173/api/resources?type=ROOM` with an `X-User-Id` | 6 rooms, one with `capacity: null`; the size and modification time of `dev.db` are unchanged | `../evidence/S0-scratch-app.txt` |
| — | `bash factory/skills/prj-prove/scripts/setup-playwright.sh` from the project root | `PRJ_PROVE_BROWSER` is `chromium` or `chrome` | `../evidence/S0-browser.txt` |

## Known premises and environment

- None of this has been run on the user's machine; that is why the slice exists.
- The Vite proxy points at `localhost:3001`, so the scratch API must use that port. The user's own `pnpm dev` must be stopped first; if it is running, report it.
- Installing system software, or using `sudo`, needs the user's yes (`AGENTS.md`).
