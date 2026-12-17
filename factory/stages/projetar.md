# Projetar

Use a skill `fabrica-projetar` na issue `#<N>`, a partir do `prd.md` aprovado
(feature) ou da própria issue (bug).

- Num bug, diga no comentário se a correção muda uma regra de negócio: é isso,
  junto com o risco, que decide se o gate `plano` abre.
- Confirme o risco com os arquivos que o plano muda
  (`pnpm factory:risk --files <arquivos>`) e comente "Risco: baixo | alto". Se
  a triagem disse baixo e o plano muda um arquivo fora de `baixo`, o risco vira
  alto.
- Se ninguém souber o comportamento esperado, ou o plano depender de uma regra
  que o PRD não decide, diga qual regra falta: a issue volta para `refinar`.

## Pronto quando

- O `plan.md` está na pasta da tarefa e todo critério de aceite está numa fatia.
- Num bug, reprodução, esperado e causa estão preenchidos.
- O resumo foi comentado na issue.
