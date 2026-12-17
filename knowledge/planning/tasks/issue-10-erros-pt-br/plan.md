# Plano: Mensagens de erro da reserva em português
Issue: #10

## Bug
- Reprodução: `POST /api/reservations` com início e fim fora da grade de 30 minutos (ou duração acima de 4h, fora do horário, no passado, horário já ocupado) e ler o campo `message` da resposta; a tela mostra esse texto ao usuário. Também por teste: `checkNewReservation(...)` em `apps/api/src/reservations/reservation-rules.ts` devolve um `kind` cuja mensagem vem de `VIOLATIONS`.
- Esperado: as mensagens de erro aparecem em português do Brasil, como o resto do app. Regras, códigos HTTP e `kind` não mudam (AC-01).
- Causa: os textos de `VIOLATIONS` (reservation-rules.ts), as mensagens de validação do `reservation.dto.ts` (`start must include a UTC offset`, `end must include a UTC offset`) e os exemplos do `error.dto.ts` foram escritos em inglês.

## Verificação dos testes
Os testes da API não conferem o texto em inglês: `apps/api/test/reservations.service.test.ts` compara com `VIOLATIONS[kind].message`, então seguem passando sem mudança. Nenhum teste em `apps/api/test` contém as frases em inglês. `knowledge/runbook/examples.md` e `openapi.yaml` citam as frases antigas (documentação gerada, fora do escopo; atualizar na entrega se desejado).

## Fatias
| Fatia | O que entrega | Critérios |
|---|---|---|
| S1 | Traduz as mensagens de `VIOLATIONS` e as do `reservation.dto.ts`; atualiza o exemplo em `error.dto.ts`. Só texto: status, `kind` e lógica intactos. `pnpm test` verde. | AC-01 |

## Fora do escopo
- `user.guard.ts` (`Missing or invalid X-User-Id header`, `Unknown user`) e `resource.dto.ts` (`date must be ...`) também estão em inglês, mas fora da área reportada; ficam para outra issue.
