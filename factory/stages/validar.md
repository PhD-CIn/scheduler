# Validar

Você é um dos três revisores deste estágio. O foreman diz qual revisão é a sua
(código, UX ou segurança) e te passa o prompt dela, de `factory/reviews/`.
Revise o branch `fabrica/issue-<N>-<slug>` contra `main`. Não mude código: quem
corrige é o `construir`.

## Passos

1. Abra o código da issue sem criar branch local:
   `git fetch origin && git switch --detach origin/fabrica/issue-<N>-<slug>`.
   Você só lê, e as três revisões rodam ao mesmo tempo: o Git deixa um branch
   aberto em uma worktree só.
2. Leia a issue (`gh issue view <N> --comments`), o `plan.md` e, numa feature,
   o `prd.md` da pasta da tarefa.
3. Leia o diff: `git diff origin/main...HEAD`.
4. Siga o prompt da sua revisão e devolva o veredito ao foreman. Quem comenta
   na issue é o foreman, com as três revisões juntas.

## Veredito

- **Reprovado** só por um problema que a sua revisão lista como bloqueio.
  Sugestão de melhoria não reprova: vai em observações.
- Cada bloqueio diz onde está (arquivo e linha, ou tela), o problema e o que
  precisa mudar. É isso que o `construir` recebe como motivo da volta.

```markdown
### Revisão de <código | UX | segurança>

- Veredito: aprovado | reprovado
- Bloqueios: <lista, ou "nenhum">
- Observações: <lista curta, ou "nenhuma">
```

## Pronto quando

- O veredito voltou ao foreman no formato acima.
- Nenhum arquivo do repositório foi alterado.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca
escreva `/aprovar` ou `/revisar`: esses comandos são só para pessoas.
