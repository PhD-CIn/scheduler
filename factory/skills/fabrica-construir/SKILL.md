---
name: fabrica-construir
description: Estágio de construção da fábrica de software do scheduler. Implementa o plan.md fatia por fatia num branch próprio, com o teste antes do código na API e lint, build e testes passando. Use quando a issue estiver no estágio construir ou quando o CI de um PR da fábrica falhar.
---

# Construir

- **Entrada:** o `plan.md` da tarefa.
- **Saída:** o branch `fabrica/issue-<N>-<slug>` publicado no GitHub.
- **Próximo estágio:** `entregar`.

## Passos

1. Use o branch `fabrica/issue-<N>-<slug>` da issue (crie a partir de `main` se não existir) e rode `pnpm install`. Se `apps/api/dev.db` não existir, rode `pnpm db:setup`.
2. Para cada fatia, escreva primeiro o teste que falha em `apps/api/test/` e depois o código. No front, confira a tela com `pnpm dev`.
3. Rode `pnpm lint`, `pnpm build` e `pnpm test`. Os três precisam passar.
4. Faça um commit por fatia com `Refs #<N>` na mensagem e publique o branch.

Se o CI falhar, leia o log com `gh run view <id> --log-failed`, corrija e faça push. Nunca desligue um teste para o CI passar.

## Pronto quando

- `pnpm lint`, `pnpm build` e `pnpm test` passam.
- O branch está no GitHub.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca escreva `/aprovar` você mesmo.
