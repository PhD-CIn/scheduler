# Slice S0: Working local environment and committed test runner

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> `/Users/felipesilvalima/.claude/skills/prj-agentic-mode` is the absolute path of the `prj-agentic-mode` skill folder, filled in by the skill that writes this brief.
> Plan: `../plan.md` · Group: blocking · Depends on: none

## Read first

1. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/worker-contract.md`
2. `/Users/felipesilvalima/.claude/skills/prj-agentic-mode/references/principles.md`
3. `../plan.md`: sections Premises checked, Decisions D11 and D12, Shared resources

## Goal

The machine runs the project on Node 22 with working native dependencies, the API test runner is committed, and `pnpm dev` serves the local code on ports 3001 and 5173. Every later slice can build, test, lint and be proven.

## Owns

- `node_modules/` (reinstall only, from the existing `pnpm-lock.yaml`)
- The commit of the existing, uncommitted test setup: `apps/api/test/reservation-rules.test.ts`, `apps/api/test/reservations.service.test.ts`, `apps/api/tsconfig.test.json`, the `test` script in `apps/api/package.json`, the `test` script in `package.json`, and `dist-test` in `.gitignore`
- Stopping the container `scheduler-api-1`

## Must not touch

- `pnpm-lock.yaml`: install with `--frozen-lockfile`; a lockfile change is a stop-and-report
- `README.md`: the user's uncommitted change, not part of this task
- `apps/api/dev.db`: never deleted or reset
- Any source file under `apps/*/src`

## Shapes to use

Steps, in order:

1. `export PATH="$HOME/.nvm/versions/node/v22.13.0/bin:$PATH"` (or `nvm use 22.13.0`) in every shell of this build; `node -v` must print `v22.13.0`.
2. `rm -rf node_modules apps/api/node_modules apps/web/node_modules && pnpm install --frozen-lockfile` (the doctor's fix for "O driver do SQLite (better-sqlite3) não carregou").
3. `node scripts/doctor.mjs`: all checks pass except "sem o comando `docker compose`", which is expected.
4. Commit the test setup files listed under Owns as one commit, after confirming the test files are unchanged from what the plan read (27 tests pass).
5. `docker stop scheduler-api-1` to free port 3001, then `pnpm dev`.

## Tests first

Not applicable: this slice changes no behavior. Its checks are the verification bar.

## Verification bar

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| — | `node -v`; `node scripts/doctor.mjs`; `pnpm lint`; `pnpm --filter web build` | Node 22.13.0; the doctor shows "Banco pronto (10 recursos)" and no SQLite driver failure; lint and build exit 0 | `../evidence/S0-env.txt` |
| — | `pnpm test` after the commit | `# pass 27`, `# fail 0` | `../evidence/S0-tests.txt` |
| — | `docker stop scheduler-api-1`; `pnpm dev`; `curl -s -o /dev/null -w '%{http_code}' localhost:3001/api/docs-json`; `curl -s -o /dev/null -w '%{http_code}' localhost:5173`; `lsof -nP -iTCP:3001 -sTCP:LISTEN` | Both 200, and port 3001 is held by a local `node` process, not `gvproxy` | `../evidence/S0-dev.txt` |

## Known premises and environment

- The default `node` on PATH is 21.3.0 (`/opt/homebrew/bin/node`); Node 22.13.0 is under `~/.nvm/versions/node/`.
- The current `node_modules` has empty native binaries (better-sqlite3, rolldown, oxlint). A clean install with Node 22.13.0 was verified in a scratch copy: build, lint, 27 tests and the doctor pass.
- The npm registry is reachable (`npm ping` → PONG).
- Port 3001 is held by container `scheduler-api-1` (old image) through podman; `docker compose` is not available, so containers cannot be rebuilt here.
