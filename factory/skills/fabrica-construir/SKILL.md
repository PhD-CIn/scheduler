---
name: fabrica-construir
description: Estágio de construção da fábrica de software do scheduler. Implementa um plano aprovado ou um bug pequeno triado, fatia por fatia, com o teste escrito antes do código na API e com lint, build e testes passando antes de cada commit. Use quando a issue estiver no estágio construir ou quando o CI de um PR da fábrica falhar.
---

# Construir

Estágio 4 de 5: triagem → refinar → projetar → **construir** → entregar.

## Contrato

- **Entrada:** o `plan.md` aprovado, ou uma issue triada como bug pequeno. Num bug pequeno, o critério de aceite é o resultado esperado descrito na issue.
- **Saída:** o branch `fabrica/issue-<N>-<slug>`, com um commit por fatia, publicado no GitHub.
- **Próximo estágio:** `entregar`.
- Não mude labels: quem move a issue entre estágios é o foreman.
- Nunca escreva `/aprovar` ou `/revisar` num comentário. Esses comandos são só para pessoas.

## Antes de começar

1. Crie o branch a partir de `main`. Nunca faça commit em `main`.
2. Rode `pnpm install`. Se `apps/api/dev.db` não existir, rode `pnpm db:setup`. Nunca apague o `dev.db`.
3. Num bug pequeno sem pasta de tarefa, crie `knowledge/planning/tasks/issue-<N>-<slug>/plan.md` com uma única fatia e o critério `AC-01` igual ao resultado esperado da issue.

## Para cada fatia

1. **API:** escreva primeiro o teste que falha em `apps/api/test/`, rode `pnpm test` para vê-lo falhar e só então escreva o código que o faz passar.
2. **Web:** o front não tem testes automatizados. Rode `pnpm dev`, abra `http://localhost:5173` e confira a tela antes de seguir.
3. Rode `pnpm lint`, `pnpm build` e `pnpm test` na raiz. Os três precisam passar.
4. Faça um commit por fatia, com a mensagem `feat(api): <o que muda>` ou `feat(web): <o que muda>` (`fix` num bug) e a linha `Refs #<N>`.
5. Quando algo sair diferente do plano, anote em "Registro de desvios" no `plan.md`: o que mudou e por quê.

Ao terminar todas as fatias, publique o branch: `git push -u origin fabrica/issue-<N>-<slug>`.

## Quando o CI falha

1. Leia o log da falha: `gh run view <id> --log-failed`.
2. Reproduza o erro localmente, corrija no mesmo branch e faça push.
3. Nunca desative, apague ou pule um teste para o CI passar.

## Critérios de conclusão

- Todo critério de aceite tem a prova do plano pronta: um teste passando ou a tela funcionando para o screenshot.
- `pnpm lint`, `pnpm build` e `pnpm test` passam no último commit.
- Há um commit por fatia, todos com `Refs #<N>`.
- Os desvios do plano estão registrados.
- O branch está no GitHub.
