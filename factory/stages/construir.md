# Construir

Use a skill `fabrica-construir` com o `plan.md` da issue `#<N>`.

Numa volta, comece pelo motivo: o critério que falhou, o log do CI
(`gh run view <id> --log-failed`) ou os comentários da revisão do PR.

## Pronto quando

- `pnpm lint`, `pnpm build` e `pnpm test` passam.
- Há um commit por fatia com `Refs #<N>` na mensagem.
- O branch `fabrica/issue-<N>-<slug>` está publicado no GitHub.
