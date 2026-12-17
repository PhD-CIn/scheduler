---
name: fabrica-refinar
description: Estágio de refinamento da fábrica de software do scheduler. Transforma uma issue de feature em regras de negócio e critérios de aceite confirmados, conversando pelos comentários da issue, e grava o prd.md da tarefa. Use quando a issue estiver no estágio refinar ou quando alguém pedir para refinar um pedido antes de planejar.
---

# Refinar

Estágio 2 de 5: triagem → **refinar** → projetar → construir → entregar.

Pergunta o quê e por quê, nunca como. A saída é um `prd.md` que a pessoa que pediu aprova.

## Contrato

- **Entrada:** uma issue triada como feature.
- **Saída:** `knowledge/planning/tasks/issue-<N>-<slug>/prd.md`, seguindo o modelo [assets/prd-template.md](assets/prd-template.md).
- **Gate `prd`:** a pessoa comenta `/aprovar` ou `/revisar <o que mudar>`.
- **Próximo estágio:** `projetar`, depois do `/aprovar`.
- Não mude labels: quem move a issue entre estágios é o foreman.
- Nunca escreva `/aprovar` ou `/revisar` num comentário. Esses comandos são só para pessoas.

## Canal

Converse onde o pedido está. Numa execução da fábrica, use os comentários da issue: `gh issue comment <N> --body-file <arquivo>`. Numa conversa direta, pergunte no chat.

Uma execução da fábrica nunca espera resposta: ela publica as perguntas e termina. A próxima execução lê as respostas.

## Passos

1. Leia a issue com os comentários e o `INDEX.md`. Liste as regras de negócio existentes que o pedido toca, em `knowledge/` ou no código.
2. Escreva o rascunho do PRD com o que já se sabe.
3. Liste o que falta decidir. Cada pergunta traz o ponto em aberto, uma opção recomendada e o motivo.
4. Havendo perguntas, publique-as num único comentário, numeradas, no máximo 5 por rodada, e termine a execução. Na execução seguinte, leia as respostas e volte ao passo 2.
5. Sem perguntas em aberto, grave o `prd.md` e comente na issue um resumo com o fluxo principal, as regras, os critérios de aceite e o que fica fora de escopo. Termine com: "Comente `/aprovar` para seguir ou `/revisar` com o que mudar."
6. Recebendo `/revisar`, ajuste o `prd.md` e publique o novo resumo.

## Regras de escrita

- Todo critério de aceite tem um ID (`AC-01`, `AC-02`…) e o formato Dado / Quando / Então.
- Todo critério pode ser verificado por alguém usando o app ou a API, sem ler código.
- O PRD não fala de tecnologia: nada de tabela, endpoint ou componente.
- Uma suposição que ninguém confirmou vai para "Perguntas em aberto", nunca para uma regra.

## Critérios de conclusão

- O `prd.md` existe e tem todas as seções do modelo.
- Todo critério de aceite tem ID e formato Dado / Quando / Então.
- "Fora de escopo" está preenchido e "Perguntas em aberto" está vazio.
- A issue tem um `/aprovar` escrito por uma pessoa depois do último resumo.
