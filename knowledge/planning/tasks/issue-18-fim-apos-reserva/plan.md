# Plano: Campo Fim não pode passar do início da próxima reserva
Issue: #18

## Bug
- Reprodução: executei `endOptions(date, start, reservations)` de `apps/web/src/agenda.ts` com início às 10:00 e uma reserva das 11:00 às 12:00 (bundle com esbuild, fuso America/Sao_Paulo). Saída: `10:30 11:00 11:30 12:00`. Os horários 11:30 e 12:00 ficam por cima da reserva; escolher um deles faz a API recusar (409, "Este horário acabou de ser reservado por outra pessoa").
- Esperado: o campo Fim só oferece horários até o início da próxima reserva (AC-01). No exemplo: `10:30 11:00`. É a regra que já existe (reservas do mesmo recurso não se sobrepõem, checada pela API), então nenhuma regra de negócio muda.
- Causa: em `endOptions` (`agenda.ts:46-48`) o limite é o menor `r.end` entre as reservas com `r.end > start`. Deveria ser o menor `r.start` entre as reservas com `r.start > start`. Confirmado com os casos de borda (saída atual, início 10:00):

| Caso | Saída atual | Esperado |
|---|---|---|
| reserva 11:00-12:00 | 10:30 11:00 11:30 12:00 | 10:30 11:00 |
| reserva 10:30-11:00 (colada no início) | 10:30 11:00 | 10:30 |
| reservas 14:00-15:00 e 11:00-12:00 | 10:30 11:00 11:30 12:00 | 10:30 11:00 |
| reserva anterior 08:00-09:00 | até 14:00 (teto de 4h) | igual (sem efeito) |
| reserva 09:00-10:00 (termina no início) | até 14:00 | igual (sem efeito) |
| sem reservas | até 14:00 | igual |

Reserva que começa antes do início já é ignorada hoje pelo filtro `> start`; ao trocar para `r.start` o filtro continua descartando essas reservas. Uma reserva que cobre o início não ocorre, porque o horário de início só abre quando o slot está livre (`buildSlots`).

## Verificação
- O front (`apps/web`) não tem testes nem runner: `pnpm test` roda só a API (`node --test`) e não cobre `agenda.ts`. Não vou criar infraestrutura de teste (fora do escopo).
- A correção é verificada assim: (1) reexecutar o mesmo script de reprodução e conferir a coluna "Esperado" da tabela acima, incluindo as bordas; (2) `pnpm build` (tsc) e `pnpm lint` sem erro; (3) `pnpm test` da API continua verde (não tocada); (4) no app rodando, abrir a Agenda com uma reserva às 11:00-12:00, clicar no slot das 10:00 e conferir que o Fim lista só 10:30 e 11:00 (screenshot na entrega).

## Fatias
| Fatia | O que entrega | Critérios |
|---|---|---|
| S1 | Em `endOptions`, trocar `r.end` por `r.start` no limite (mapa e filtro). Só `apps/web/src/agenda.ts`. | AC-01 |

## Critérios de aceite
- AC-01: com início às 10:00 e reserva das 11:00 às 12:00, o campo Fim oferece só 10:30 e 11:00; sem reserva à frente, nada muda (teto de 4h e fechamento às 20:00 intactos).

## Fora do escopo
- Criar runner de testes no front; mudar a API ou a mensagem de conflito.
