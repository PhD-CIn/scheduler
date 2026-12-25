# Evidence: Recurring room reservations

> Written by `prj-prove` (per slice, then integrated). Read by `prj-ship` for the PR description.
> Plan: `../plan.md` · Date: 2026-12-25 · Commit: 74e8653 + uncommitted

## Environment

Cópia do projeto no ambiente em nuvem do Claude (**não a máquina do usuário**), com a S2 sobre o commit 74e8653. Web em http://localhost:5173, API em http://localhost:3001, Node 22.24.0, pnpm 10.11.1, banco descartável novo criado por `start-scratch.sh` (nunca o `dev.db`). O download dos engines do Prisma é bloqueado ali, então a migration usa o schema engine copiado do `node_modules` do usuário (`PRISMA_SCHEMA_ENGINE_BINARY`). Playwright com Google Chrome (`NODE_PATH=/root/.cache/prj-prove/node_modules`, `PRJ_PROVE_BROWSER=chrome`, CA do proxy). O Chrome de teste mostra os campos de data como mm/dd/yyyy. Sem Docker/Grafana: log e métricas não foram conferidos no Grafana.

As imagens são de uma execução única de AC-01 a AC-17, em ordem, sobre o código final.

No ship (25/12), depois de mover `formatDuration` para `time.ts` e retirar comentários, AC-01 a AC-17 foram reexecutados no mesmo tipo de ambiente (26 PASS, 0 FAIL), com o banco criado a partir dos SQLs das migrations; as sugestões de sala também (28 PASS, 0 FAIL). As imagens são as da execução anterior.

## Acceptance criteria

| AC | Status | Screenshot | What it shows | Rerun |
|---|---|---|---|---|
| AC-01 | verified | `AC-01-missing-fields.png`, `AC-01-missing-fields-monthly.png` | Um aviso para cada campo faltando (mensal pede também a posição), sem revisão | `node evidence/scripts/AC-01-required-fields.cjs` |
| AC-02 | verified | `AC-02-weekly.png`, `AC-02-monthly.png` | 4 terças com 7 dias entre elas; 3 últimas sextas | `node evidence/scripts/AC-02-patterns.cjs` |
| AC-03 | verified | `AC-03-end-date.png` | 4 datas, a última igual à data final | `node evidence/scripts/AC-03-end-date.cjs` |
| AC-04 | verified | `AC-04-too-long.png` | Aviso dos 6 meses, sem revisão | `node evidence/scripts/AC-04-too-long.cjs` |
| AC-05 | verified | `AC-05-too-short.png` | Aviso de pelo menos 2 datas | `node evidence/scripts/AC-05-too-short.cjs` |
| AC-06 | verified | `AC-06-yesterday.png`, `AC-06-today-time-gone.png` | Aviso de início no passado; hoje às 08:00 começa na semana seguinte | `node evidence/scripts/AC-06-past-start.cjs` |
| AC-07 | verified | `AC-07-business-hours.png`, `AC-07-conflict.png` | Mensagem do horário comercial; a segunda imagem mostra a linha em "Conflito" (R8) | `node evidence/scripts/AC-07-reservation-rules.cjs` |
| AC-08 | verified | `AC-08-conflict-blocks.png` | 11/01 em "Conflito" com os 20 blocos livres de 1 hora; as outras "Livre" | `node evidence/scripts/AC-08-conflict-blocks.cjs` |
| AC-09 | verified | `AC-09-full-day.png` | "Nenhum horário livre neste dia." e só "Pular" | `node evidence/scripts/AC-09-full-day.cjs` |
| AC-10 | verified | `AC-10-unresolved.png` | Aviso cita 13/01/2027 e a linha fica destacada; nada criado | `node evidence/scripts/AC-10-unresolved.cjs` |
| AC-11 | verified | `AC-11-choices.png`, `AC-11-created.png`, `AC-11-my-reservations.png` | "2 datas serão reservadas", "2 reservas criadas" e as 2 em Minhas reservas, uma no novo horário | `node evidence/scripts/AC-11-confirm.cjs` |
| AC-12 | verified | `AC-12-skip-all.png` | "Nenhuma data para reservar."; nada criado | `node evidence/scripts/AC-12-skip-all.cjs` |
| AC-13 | verified | `AC-13-taken-meanwhile.png` | Aviso da R13, as duas linhas em "Conflito", a pulada continua pulada | `node evidence/scripts/AC-13-taken-meanwhile.cjs` |
| AC-14 | verified | `AC-14-equipment.png`, `AC-14-outside-pattern.png` | Swagger: 400 para equipamento e para data fora do padrão | `node evidence/scripts/AC-14-rooms-and-pattern.cjs` |
| AC-15 | verified | `AC-15-mark-and-cancel-one.png`, `AC-15-agenda.png` | Datas com "Série"; só uma cancelada; a Agenda mostra a data como qualquer reserva | `node evidence/scripts/AC-15-mark-and-cancel-one.cjs` |
| AC-16 | verified | `AC-16-before.png`, `AC-16-cancel-future.png`, `AC-16-past.png` | As 3 futuras viram "Cancelada"; a passada não | `node evidence/scripts/AC-16-cancel-future.cjs` |
| AC-17 | verified | `AC-17-not-owner.png` | Swagger: 403 para outro usuário | `node evidence/scripts/AC-17-not-owner.cjs` |

Comandos relativos à pasta da tarefa, com `NODE_PATH` e `PRJ_PROVE_BROWSER` definidos (ver `factory/skills/prj-prove`) e a aplicação no banco descartável (`bash evidence/scripts/start-scratch.sh`).

## Supporting output

### AC-01 a AC-17

```text
PASS AC-01 weekly 6 notices
PASS AC-01 monthly also asks for the position
PASS AC-02 weekly from 2027-01-04 = 2027-01-05 2027-01-12 2027-01-19 2027-01-26
PASS AC-02 monthly last Friday = 2027-01-29 2027-02-26 2027-03-26
PASS AC-03 until 2027-01-26 = 2027-01-05 2027-01-12 2027-01-19 2027-01-26
PASS AC-04 30 times from 2027-01-04
PASS AC-05 until 2027-01-05
PASS AC-06 start 2026-12-24 -> past start notice
PASS AC-06 today 2026-12-25 08:00 = 2027-01-01 2027-01-08 2027-01-15 2027-01-22
PASS AC-07 19:00 + 2h -> business hours notice, no review
PASS R8 overlap on 2027-01-12 -> Conflito, others Livre
PASS AC-08 11/01/2027 Conflito, 20 blocks; the others Livre
PASS AC-09 19/01/2027 no block, only Pular
PASS AC-10 notice names 13/01/2027 ; nothing booked
PASS AC-11 2 booked: 14/01/2027 14:00 and 28/01/2027 10:00
PASS AC-12 nothing to book, nothing booked
PASS AC-13 409 notice; 11/01/2027 and 25/01/2027 Conflito; 18/01/2027 still Pulada
PASS AC-14 400 Recurring reservations are only available for rooms
PASS AC-14 400 Date does not belong to the recurrence pattern
PASS AC-15 marked 4 dates; cancelled only 01/01/2027
PASS AC-15 Agenda of 15/01/2027 shows the date as any reservation
PASS AC-16 cancelled 01/01/2027 15/01/2027 22/01/2027 ; the single reservation stays
PASS AC-16 past date 18/12/2026 has no "Cancelada" mark
PASS AC-16 nothing left: 422 Only confirmed reservations that have not started can be cancelled
PASS AC-17 Bruno Costa got 403 and nothing changed
PASS AC-17 unknown series 404, bad id 400, no user 401
26 PASS, 0 FAIL
```

### Confirmação pela API (R8, R13)

```text
after closing: 400 "Reservations must fit within business hours (08:00-20:00 America/Sao_Paulo) on a single day"
past date: 422 "Reservations must start in the future"
reservations after all refusals: 0
moved time: 201 2 created, same seriesId: true
one date taken: 409 "Resource already booked for this time range"
other user has, after a refused series: 0
concurrent statuses: 201 409 | rows: 5
series vs single statuses: 201 409 | reservations on the shared date: 1
```

### Regressão

| Verificação | Antes da S2 | Depois |
|---|---|---|
| `pnpm test` | sai com 1: não existe script `test` | igual |
| `pnpm build` / `pnpm lint` | passam | passam |
| `series-rules-check.ts` | passa | passa |
| `series-review-check.ts` | falha (não havia o código) | 6 de 6 |
| Sugestões de sala no navegador | 28 PASS, 0 FAIL | 28 PASS, 0 FAIL |
| Transcrição da API (rotas que já existiam) | — | idêntica à de antes |

## Found while proving

- O script da AC-07 (S1) lia o status no fim do texto da linha; com os botões da S2 ele quebrou. A tela estava certa; o script foi ajustado.
- Mover a data de hoje para um bloco mais tarde e confirmar depois que o horário da série passou respondia "Date does not belong to the recurrence pattern". A decisão D6 pede o aviso de passado. Reproduzido às 12:11 (400) e corrigido em `series.service.ts` (12:12: 422 "Reservations must start in the future").
