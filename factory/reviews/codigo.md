# Revisão de código

Confira se o branch faz o que o plano pede, e só isso. Rode `pnpm lint`,
`pnpm build` e `pnpm test`.

## Bloqueia

- `pnpm lint`, `pnpm build` ou `pnpm test` falha.
- Um critério de aceite do plano não está implementado, ou o código contradiz
  o plano ou o PRD.
- Bug: um caso que o código trata errado (limite, valor vazio, fuso horário,
  erro não tratado).
- Regra nova na API sem teste, ou teste apagado ou enfraquecido para passar.
- Mudança fora do escopo do plano.

## Não bloqueia

Estilo, nomes e preferências de estrutura. Anote como observação.
