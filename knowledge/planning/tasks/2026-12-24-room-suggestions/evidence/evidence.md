# Evidence: Room suggestions by group size and duration

> Written by `prj-prove` (per slice, then integrated). Read by `prj-ship` for the PR description.
> Plan: `../plan.md` · Date: 2026-12-24 · Commit: 3755a16 + uncommitted

## Environment

Cópia do projeto no ambiente em nuvem do Claude (não a máquina do usuário). Web em http://localhost:5173, API em http://localhost:3001, Node 22.24.0, pnpm 10.11.1. Banco descartável: migration aplicada com node:sqlite, seed e a "Sala Sem Capacidade"; os engines do Prisma não podem ser baixados ali, então `start-scratch.sh` não foi executado e o cliente Prisma é o já gerado na máquina do usuário. Playwright com Google Chrome (`NODE_PATH=/root/.cache/prj-prove/node_modules`, `PRJ_PROVE_BROWSER=chrome`, CA do proxy). O Chrome de teste mostra datas como mm/dd/yyyy. Sem Docker/Grafana.

## Acceptance criteria

| AC | Status | Screenshot | What it shows | Rerun |
|---|---|---|---|---|
| AC-01 | verified | `AC-01-prefilled.png`, `AC-01-missing.png` | Dia = hoje; depois os três avisos de campo faltando, sem resultados | `node evidence/scripts/AC-01-required-fields.cjs` |
| AC-02 | verified | `AC-02-zero.png`, `AC-02-fraction.png` | Aviso da R2 para 0 e 2.5, sem resultados | `node evidence/scripts/AC-02-people-rule.cjs` |
| AC-03 | verified | `AC-03-duration.png` | Dica do limite, "4 horas", último bloco 16:00–20:00 | `node evidence/scripts/AC-03-duration.cjs` |
| AC-04 | verified | `AC-04-no-room-fits.png` | "Nenhuma sala comporta 41 pessoas. A maior tem capacidade para 40." | `node evidence/scripts/AC-04-no-room-fits.cjs` |
| AC-05 | verified | `AC-05-suggestions.png`, `AC-05-agenda.png` | Cinco salas, sem a "Sala Sem Capacidade"; a Agenda dela com horários livres | `node evidence/scripts/AC-05-no-capacity.cjs` |
| AC-06 | verified | `AC-06-order.png` | Caatinga, Atlântico, Cerrado, Auditório Amazônia; sem Pantanal | `node evidence/scripts/AC-06-order.cjs` |
| AC-07 | verified | `AC-07-every-start.png` | Pantanal com exatamente os cinco blocos do exemplo do PRD | `node evidence/scripts/AC-07-every-start.cjs` |
| AC-08 | verified | `AC-08-no-block.png`, `AC-08-today.png` | Mensagem da R8 para ontem; às 15:10, inícios de 15:30 a 18:00 | `node evidence/scripts/AC-08-future-only.cjs` |
| AC-09 | verified | `AC-09-booked.png`, `AC-09-my-reservations.png` | "Reserva confirmada", blocos sobrepostos somem; reserva em Minhas reservas | `node evidence/scripts/AC-09-book-suggestion.cjs` |
| AC-10 | verified | `AC-10-conflict.png`, `AC-10-conflict-last-block.png` | Mensagem de conflito, campos mantidos, bloco some | `node evidence/scripts/AC-10-conflict.cjs` |
| AC-11 | verified | `AC-11-no-people.png` | Resposta da API no Swagger sem campo de pessoas | `node evidence/scripts/AC-11-no-people.cjs` |
| AC-12 | verified | `AC-12-agenda-booked.png`, `AC-12-agenda-conflict.png` | Agenda: "Reserva confirmada" e depois a mensagem de conflito | `node evidence/scripts/AC-12-agenda-booking.cjs` |
| AC-13 | verified | `AC-13-past-start.png` | "Reservations must start in the future" | `node evidence/scripts/AC-13-past-start.cjs` |

Comandos relativos à pasta da tarefa, com `NODE_PATH` e `PRJ_PROVE_BROWSER` definidos (ver `factory/skills/prj-prove`) e a aplicação no banco descartável.

## Supporting output

Verificações de ambiente: `S0-environment.txt`, `S0-scratch-app.txt`, `S0-browser.txt`.

### Regras puras

```text
$ apps/api/node_modules/.bin/tsx evidence/scripts/suggestions-check.ts
(10 verificações ok)
PASS suggestions-check
```

### Build e lint

```text
$ pnpm --filter web build   -> built
$ pnpm --filter api exec nest build   -> exit 0
$ pnpm lint   -> web: Done, api: Done
```

### AC-01

```text
$ node evidence/scripts/AC-01-required-fields.cjs
PASS AC-01 day field = 2026-12-24
PASS AC-01 notices = [
```

### AC-02

```text
$ node evidence/scripts/AC-02-people-rule.cjs
PASS AC-02 people = 0 -> [ 'O número de pessoas deve ser um número inteiro, a partir de 1.' ] rooms = 0
PASS AC-02 people = 2.5 -> [ 'O número de pessoas deve ser um número inteiro, a partir de 1.' ] rooms = 0
```

### AC-03

```text
$ node evidence/scripts/AC-03-duration.cjs
PASS AC-03 Sala Pantanal 17 blocks, 08:00–12:00 .. 16:00–20:00
PASS AC-03 Sala Caatinga 17 blocks, 08:00–12:00 .. 16:00–20:00
PASS AC-03 Sala Atlântico 17 blocks, 08:00–12:00 .. 16:00–20:00
```

### AC-04

```text
$ node evidence/scripts/AC-04-no-room-fits.cjs
PASS AC-04 Nenhuma sala comporta 41 pessoas. A maior tem capacidade para 40.
```

### AC-05

```text
$ node evidence/scripts/AC-05-no-capacity.cjs
PASS AC-05 suggested = [
PASS AC-05 free slots in the Agenda of Sala Sem Capacidade = 24
```

### AC-06

```text
$ node evidence/scripts/AC-06-order.cjs
PASS AC-06 order = [
```

### AC-07

```text
$ node evidence/scripts/AC-07-every-start.cjs
PASS AC-07 Sala Pantanal = [
```

### AC-08

```text
$ node evidence/scripts/AC-08-future-only.cjs
PASS AC-08 2026-12-23 -> Nenhum horário livre para esta busca. Tente outro dia ou uma duração menor.
PASS AC-08 2027-04-11 at 15:10, Sala Pantanal starts = 15:30 16:00 16:30 17:00 17:30 18:00
PASS AC-08 2027-04-11 at 15:10, Sala Caatinga starts = 15:30 16:00 16:30 17:00 17:30 18:00
```

### AC-09

```text
$ node evidence/scripts/AC-09-book-suggestion.cjs
PASS AC-09 Sala Caatinga 2027-01-14 gone = 08:30–09:30 09:00–10:00 09:30–10:30 sent = {"resourceId":"cee9f875-aa7f-4619-a58d-7b8edb8b3937","start":"2027-01-14T12:00:00.000Z","end":"2027-01-14T13:00:00
PASS AC-09 Minhas reservas -> Sala Caatinga14/01/2027 · 09:00–10:00Cancelar
```

### AC-10

```text
$ node evidence/scripts/AC-10-conflict.cjs
PASS AC-10 2027-02-03 09:00 taken by Bruno Costa -> Este horário acabou de ser reservado por outra pessoa.
PASS AC-10 last block 2027-03-15 -> conflict message and the R8 message together
```

### AC-11

```text
$ node evidence/scripts/AC-11-no-people.cjs
PASS AC-11 keys = id, resource, user, start, end, status, createdAt, cancelledAt | AC-09 start = 2027-01-13T12:00:00.000Z
```

### AC-12

```text
$ node evidence/scripts/AC-12-agenda-booking.cjs
PASS AC-12 Sala Cerrado 2027-02-24 09:00 -> Reserva confirmada
PASS AC-12 Sala Cerrado 2027-02-24 14:00 taken by Bruno Costa -> Este horário acabou de ser reservado por outra pessoa.
```

### AC-13

```text
$ node evidence/scripts/AC-13-past-start.cjs
PASS AC-13 2026-12-23 08:00 -> Reservations must start in the future
```

## Found while proving

Nenhum defeito. Não coberto por critério: estados de carregamento, erro de carga e "Nenhuma sala tem capacidade cadastrada." não foram vistos na tela. Clicar de novo no bloco escolhido e fazer nova busca limpam a seleção (conferido com um script avulso, não salvo).
