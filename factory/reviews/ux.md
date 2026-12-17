# Revisão de UX

Confira o que a pessoa vê nas telas que o diff afeta, inclusive mensagens que
vêm da API.

## Como

1. Se o diff não muda nada que apareça na tela (só documentação, por exemplo),
   aprove e diga isso.
2. Senão, rode `pnpm db:setup` se faltar o banco e suba o app com `pnpm dev`.
3. Com um script Playwright (`playwright` já é dependência do projeto; se o
   Chromium faltar, rode `pnpm exec playwright install chromium`), abra as
   telas afetadas, siga o fluxo de cada critério de aceite e tire screenshots.
   Eles servem só para a sua revisão: não faça commit deles.
4. Ao terminar, pare o `pnpm dev` que você subiu.

## Bloqueia

- Texto em inglês, com erro de português ou que não explica o que fazer.
- Fluxo de um critério de aceite que não funciona na tela.
- Tela quebrada: elemento cortado, sobreposto ou fora do lugar.
- Erro ou lista vazia sem mensagem para a pessoa.

## Não bloqueia

Preferências visuais (cor, espaçamento, ordem). Anote como observação.
