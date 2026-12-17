---
name: fabrica-projetar
description: Estágio de projeto da fábrica de software do scheduler. Escreve um plan.md curto a partir de um PRD aprovado ou de uma issue de bug, ligando cada critério de aceite a uma fatia de trabalho. Use quando a issue estiver no estágio projetar.
---

# Projetar

- **Entrada:** o `prd.md` aprovado (feature) ou a issue (bug).
- **Saída:** `plan.md` em `knowledge/planning/tasks/issue-<N>-<slug>/`.
- **Gate:** `/aprovar` na feature. No bug, só quando a correção mudar uma regra de negócio.
- **Próximo estágio:** `construir`.

## Passos

1. Leia o `prd.md` ou a issue, e use o `INDEX.md` para achar o código envolvido.
2. Num bug, reproduza o erro e encontre a causa antes de planejar. Se ninguém souber qual é o comportamento esperado, não é bug: indique a volta para `refinar`.
3. Divida o trabalho em 1 a 3 fatias que funcionam sozinhas.
4. Grave o `plan.md` no modelo abaixo e comente o resumo na issue.

## Modelo

```markdown
# Plano: <título>
Issue: #<N>

## Bug (só para bug)
- Reprodução: <passos>
- Esperado: <regra atual>, que vira o AC-01
- Causa: <por que acontece>

## Fatias
| Fatia | O que entrega | Critérios |
|---|---|---|
| S1 | <entrega> | AC-01 |
```

## Pronto quando

- Todo critério de aceite está numa fatia.
- Num bug, reprodução, esperado e causa estão preenchidos.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca escreva `/aprovar` você mesmo.
