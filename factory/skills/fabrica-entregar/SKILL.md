---
name: fabrica-entregar
description: Último estágio da fábrica de software do scheduler. Prova cada critério de aceite no app real com screenshots ou respostas da API, registra as evidências e abre o pull request que fecha a issue. Use quando a issue estiver no estágio entregar ou quando alguém pedir para provar uma tarefa construída e abrir o PR.
---

# Entregar

Estágio 5 de 5: triagem → refinar → projetar → construir → **entregar**.

## Contrato

- **Entrada:** o branch da tarefa, com lint, build e testes passando.
- **Saída:** a pasta `evidence/` na pasta da tarefa e um PR aberto com `Closes #<N>`.
- **Gate `merge`:** uma pessoa revisa e faz o merge. Nunca faça o merge.
- **Próximo estágio:** `fim`, porque o merge fecha a issue. Volta para `construir` quando um critério falhar.
- Não mude labels: quem move a issue entre estágios é o foreman.
- Nunca escreva `/aprovar` ou `/revisar` num comentário. Esses comandos são só para pessoas.

## Provar

1. Suba o app com `pnpm dev`: web em `http://localhost:5173`, API em `http://localhost:3001`.
2. Para cada critério de aceite, crie pelo próprio app os dados de que ele precisa, reproduza o Dado e o Quando, e capture a tela que mostra o Então. Salve em `evidence/AC-<id>-<slug>.png`.
3. Num critério de API, a prova é a resposta real da requisição, salva em `evidence/AC-<id>-<slug>.txt` junto com o comando usado.
4. Escreva `evidence/evidence.md` com uma linha por critério: o arquivo, os passos para repetir e o resultado.
5. Um critério que não passa volta para `construir`. Nunca abra o PR com um critério falhando.

## Abrir o PR

1. Faça commit das evidências com a mensagem `docs(evidence): prova da issue #<N>` e faça push.
2. Escreva o corpo do PR com o modelo [assets/pr-template.md](assets/pr-template.md) e abra: `gh pr create --base main --title "<título>" --body-file <arquivo>`.
3. Acompanhe o CI com `gh pr checks <PR>`. Se falhar, volte para `construir`.
4. Comente na issue o link do PR e peça a revisão.

## Critérios de conclusão

- Todo critério de aceite tem um arquivo em `evidence/` e uma linha em `evidence.md`, e todos passaram.
- O PR aponta para `main`, tem `Closes #<N>` e liga cada critério à sua evidência.
- O CI do PR está verde.
- A issue tem um comentário com o link do PR.
