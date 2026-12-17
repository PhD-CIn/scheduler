# Evidence: Room finder by headcount and duration

> Written by `prj-prove` (per slice, then integrated). Read by `prj-ship` for the PR description.
> Plan: `../plan.md` · Date: 2026-12-15 · Commit: 389db14

Screenshots of the real surface are the primary evidence. Each one sits in this folder, is named `AC-<id>-<slug>.png`, and shows the pass condition on screen. The command or steps sit beside it as text so anyone can rerun them.

Screenshots come from the Playwright scripts in `scripts/`, so running them again regenerates the evidence. A screenshot taken with the built-in browser instead is marked `(manual)` in the table, with the reason Playwright could not run.

The real surface is where a user of that criterion meets the system: the app screen for UI criteria, the API response (Swagger or a terminal running the real request) for API criteria, the observability tool for telemetry criteria. A screenshot of a mock or a unit test run is not the real surface.

## Environment

- Integrated run on branch `docs/knowledge-base` at `389db14`, 2026-12-15 20:56–21:05 America/Sao_Paulo ("today" is 2026-12-15, "tomorrow" 2026-12-16), rerun by `prj-ship` after its cleanup of the branch diff.
- Local `pnpm dev` on Node 22.13.0: web on `http://localhost:5173`, API on `http://localhost:3001`. `docker compose` is not available on this machine, so the containers were not used.
- `NODE_PATH=$HOME/.npm/_npx/3d55143a3497ce4a/node_modules` (Playwright already on disk, nothing downloaded), `PRJ_PROVE_BROWSER=chrome` (Google Chrome 159), `CA=none`.
- UI criteria run on the real page at `:5173`. Each script starts the real API build on `:3102` against a temporary copy of `apps/api/dev.db`, routes the page's `/api` calls to it and creates its own setup reservations there. `dev.db` was byte-identical after the run. AC-07 sends read-only requests to `:3001`.
- AC-01, 02, 08, 09 and 10 assume tomorrow has no booking in `dev.db` on the blocks they use. In this run `dev.db` also held Sala Atlântico 12:00–14:00 tomorrow, which hides its starts from 11:30 to 13:30: in AC-08 the 13:30 start was already absent before the booking, and the booking removed 14:00 and 14:30.
- AC-03 has one branch per time of day. The main one (before 19:30) was run with the clock of the script and of its API started at 14:10 through `scripts/_clock-at.cjs`; the other ran on the real clock.

Every Rerun command below is run from the project root, after:

```bash
export PATH="$HOME/.nvm/versions/node/v22.13.0/bin:$PATH"
export NODE_PATH=$HOME/.npm/_npx/3d55143a3497ce4a/node_modules PRJ_PROVE_BROWSER=chrome
S=knowledge/planning/tasks/2026-12-15-room-finder/evidence/scripts
```

## Acceptance criteria

| AC | Status | Screenshot | What it shows | Rerun |
|---|---|---|---|---|
| AC-01 | verified | `AC-01-search-results.png` | "Encontrar sala" active; Caatinga 6, Atlântico 8, Cerrado 12, Amazônia 40 in that order with location; no Pantanal, no equipment; blocks from 08:00 to 20:00 | `node $S/AC-01-search-results.cjs` |
| AC-02 | verified | `AC-02-busy-and-full-rooms.png` | Fully booked Caatinga is absent; Atlântico shows 09:00–10:00 and 11:00–12:00 and no 09:30, 10:00 or 10:30 start | `node $S/AC-02-busy-and-full-rooms.cjs` |
| AC-03 | verified | `AC-03-today-past-hidden-before-19h30.png`, `AC-03-today-past-hidden.png` | With the clock at 14:10, the first block offered is 14:30–15:00. On the real clock at 20:56, the R9 message for today | `PROVE_NOW=2026-12-15T14:10:00-03:00 NODE_OPTIONS="--require $PWD/$S/_clock-at.cjs" node $S/AC-03-today-past-hidden.cjs` (rename the screenshot), then `node $S/AC-03-today-past-hidden.cjs` |
| AC-04 | verified | `AC-04-no-room-fits.png` | "Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas." and no room list | `node $S/AC-04-no-room-fits.cjs` |
| AC-05 | verified | `AC-05-no-free-block.png` | "Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia." and no room list | `node $S/AC-05-no-free-block.cjs` |
| AC-06 | verified | `AC-06-form-limits.png` | The people message for 0 and the date message for yesterday, no results; the select under "Duração (máx. 4 h)" lists the 8 values (drawn open with `size=8`, since headless Chrome does not draw an open native select) | `node $S/AC-06-form-limits.cjs` |
| AC-07 | verified | `AC-07-search-validation.png` | Four real `curl` calls: 400 `people`, 400 duration twice, 422 past date, each with a `traceId` | `node $S/AC-07-search-validation.cjs` |
| AC-08 | verified | `AC-08-book-from-block-1-confirm.png`, `AC-08-book-from-block.png`, `AC-08-book-from-block-2-minhas-reservas.png` | Confirmation naming room and time; then the success message with 13:30, 14:00 and 14:30 gone; then the booking in "Minhas reservas" | `node $S/AC-08-book-from-block.cjs` |
| AC-09 | verified | `AC-09-conflict.png` | "Este horário acabou de ser reservado por outra pessoa." and the 15:00–16:00 block gone after the refresh | `node $S/AC-09-conflict.cjs` |
| AC-10 | verified | `AC-10-own-reservation-ignored.png` | With the header user holding Cerrado 09:00–10:00, Atlântico still lists 09:00–10:00 and Cerrado does not list 09:00 | `node $S/AC-10-own-reservation-ignored.cjs` |

Status values:

- **verified**: the screenshot shows the pass condition on the real surface.
- **inferred**: the evidence is real but indirect (a terminal output, a log, a mock); say what is inferred.
- **not verified**: no evidence; say why and what would provide it.

## Supporting output

Setup checks of slice S0, which have no acceptance criterion: `S0-env.txt` (Node, doctor, lint, web build), `S0-tests.txt` (the 27 tests that existed before the feature), `S0-dev.txt` (`pnpm dev` on 3001 and 5173).

### AC-01

```text
$ node $S/AC-01-search-results.cjs
date 2026-12-16 nav aria-current page
Sala Caatinga | 6 pessoas · 3º andar | 23 blocks | first 08:00–09:00 | last 19:00–20:00
Sala Atlântico | 8 pessoas · 2º andar | 18 blocks | first 08:00–09:00 | last 19:00–20:00
Sala Cerrado | 12 pessoas · 3º andar | 23 blocks | first 08:00–09:00 | last 19:00–20:00
Auditório Amazônia | 40 pessoas · Térreo | 23 blocks | first 08:00–09:00 | last 19:00–20:00
PASS AC-01
```

### AC-02

```text
$ node $S/AC-02-busy-and-full-rooms.cjs
rooms Sala Atlântico, Sala Cerrado, Auditório Amazônia
Sala Atlântico starts 08:00 08:30 09:00 11:00 14:00 14:30 15:00 15:30 16:00 16:30 17:00 17:30 18:00 18:30 19:00
PASS AC-02
```

### AC-03

```text
$ PROVE_NOW=2026-12-15T14:10:00-03:00 NODE_OPTIONS="--require $PWD/$S/_clock-at.cjs" node $S/AC-03-today-past-hidden.cjs
clock 15/12/2026, 14:10:03 (America/Sao_Paulo); earliest start 14:30
PASS AC-03

$ node $S/AC-03-today-past-hidden.cjs
clock 15/12/2026, 20:56:18 (America/Sao_Paulo) >= 19:30: R9 message shown
PASS AC-03
```

### AC-04

```text
$ node $S/AC-04-no-room-fits.cjs
message: Nenhuma sala comporta 50 pessoas. A maior sala comporta 40 pessoas.
PASS AC-04
```

### AC-05

```text
$ node $S/AC-05-no-free-block.cjs
message: Nenhuma sala está livre por 4 h neste dia. Tente uma duração menor ou outro dia.
PASS AC-05
```

### AC-06

```text
$ node $S/AC-06-form-limits.cjs
date 2026-12-14 | options: 0,5 h, 1 h, 1,5 h, 2 h, 2,5 h, 3 h, 3,5 h, 4 h
PASS AC-06
```

### AC-07

```text
$ node $S/AC-07-search-validation.cjs
ok people=0&duration=60&date=2026-12-16 -> HTTP 400 {"statusCode":400,"error":"Bad Request","message":"people must not be less than 1","traceId":"e1dd73192c6904ab48961d0a44801e40"}
ok people=5&duration=300&date=2026-12-16 -> HTTP 400 {"statusCode":400,"error":"Bad Request","message":"Duration must be between 30 minutes and 4 hours, in 30-minute steps","traceId":"b3df6b737fbd1436889f1889bf46b290"}
ok people=5&duration=45&date=2026-12-16 -> HTTP 400 {"statusCode":400,"error":"Bad Request","message":"Duration must be between 30 minutes and 4 hours, in 30-minute steps","traceId":"d586160569b3e2d6e16864baec7cd0c9"}
ok people=5&duration=60&date=2026-12-14 -> HTTP 422 {"statusCode":422,"error":"Unprocessable Entity","message":"The search date cannot be in the past","traceId":"35b756c4ddd8a8e5826ac8d431d5d4dc"}
PASS AC-07 400 400 400 422
```

### AC-08

```text
$ node $S/AC-08-book-from-block.cjs
Atlântico starts after booking 08:00 08:30 09:00 09:30 10:00 10:30 11:00 15:00 15:30 16:00 16:30 17:00 17:30 18:00 18:30 19:00
Minhas reservas row: Sala Atlântico 16/12/2026 · 14:00–15:00 Cancelar
PASS AC-08
```

### AC-09

```text
$ node $S/AC-09-conflict.cjs
curl as Bruno Costa: HTTP 201
Atlântico starts after conflict 08:00 08:30 09:00 09:30 10:00 10:30 11:00 14:00 16:00 16:30 17:00 17:30 18:00 18:30 19:00
PASS AC-09
```

### AC-10

```text
$ node $S/AC-10-own-reservation-ignored.cjs
header user Ana Souza; Atlântico has 09:00–10:00; Cerrado starts 08:00 10:00 10:30 11:00 11:30 12:00 12:30 13:00 13:30 14:00 14:30 15:00 15:30 16:00 16:30 17:00 17:30 18:00 18:30 19:00
PASS AC-10
```

## Found while proving

No defect in the integrated run. The builder's review before it found one that no criterion exercises: a failed search showed a generic text instead of the API's message (plan, Messages). It was fixed before `02fdab5` and checked on the real page with the search request rewritten to `duration=45`.
