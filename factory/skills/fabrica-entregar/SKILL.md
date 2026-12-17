---
name: fabrica-entregar
description: Último estágio da fábrica de software do scheduler. Prova cada critério de aceite com um screenshot do app rodando e abre o pull request que fecha a issue. Use quando a issue estiver no estágio entregar.
---

# Entregar

- **Entrada:** o branch construído.
- **Saída:** screenshots em `evidence/` e um PR aberto.
- **Gate:** uma pessoa revisa e faz o merge. Nunca faça o merge.
- **Próximo estágio:** `fim`.

## Passos

1. Rode `pnpm dev` e, para cada critério de aceite, salve um screenshot em `evidence/AC-<id>.png` na pasta da tarefa, com um script Playwright em `evidence/scripts/`. Se o Chromium faltar, rode `pnpm exec playwright install chromium`. Se um critério falhar, volte para `construir`.
2. Faça commit das evidências e abra o PR com `gh pr create --base main --body-file <arquivo>`. O corpo tem `Closes #<N>` e a lista de critérios, cada um com o seu screenshot.
3. Comente o link do PR na issue.

## Pronto quando

- Todo critério de aceite tem um screenshot.
- O PR tem `Closes #<N>` e o CI está verde.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca escreva `/aprovar` você mesmo.
