---
name: fabrica-projetar
description: Estágio de projeto da fábrica de software do scheduler. Transforma um prd.md aprovado num plan.md com premissas verificadas, fatias verticais pequenas e cada critério de aceite ligado a uma fatia e à forma de prová-lo. Use quando a issue estiver no estágio projetar ou quando alguém pedir para planejar a implementação de um PRD aprovado.
---

# Projetar

Estágio 3 de 5: triagem → refinar → **projetar** → construir → entregar.

Decide como construir. A saída é um `plan.md` que uma pessoa aprova antes de qualquer código.

## Contrato

- **Entrada:** o `prd.md` aprovado na pasta da tarefa.
- **Saída:** o `plan.md` na mesma pasta, seguindo o modelo [assets/plan-template.md](assets/plan-template.md).
- **Gate `plano`:** a pessoa comenta `/aprovar` ou `/revisar <o que mudar>`.
- **Próximo estágio:** `construir`, depois do `/aprovar`. Volta para `refinar` quando faltar uma regra de negócio.
- Não mude labels: quem move a issue entre estágios é o foreman.
- Nunca escreva `/aprovar` ou `/revisar` num comentário. Esses comandos são só para pessoas.

## Passos

1. Leia o `prd.md`, o `INDEX.md` e os arquivos de `knowledge/` que cobrem a área.
2. Liste as premissas de que o plano depende, como versões, comportamento atual e endpoints que já existem. Verifique cada uma rodando um comando ou lendo o código, e anote como verificou. Uma premissa falsa muda o plano: corrija antes de seguir.
3. Escolha o desenho mais simples que atende o PRD. Registre numa frase por que descartou a alternativa principal.
4. Corte o trabalho em fatias verticais. Cada fatia entrega algo que funciona de ponta a ponta, da API à tela quando couber, e pode ser commitada sozinha. Prefira de 1 a 3 fatias.
5. Ligue cada critério de aceite a uma fatia e diga como ele será provado: teste automatizado, screenshot ou os dois.
6. Liste os arquivos de cada fatia. Duas fatias que mexem no mesmo arquivo não podem rodar em paralelo.
7. Grave o `plan.md` e comente na issue um resumo com as fatias, os critérios de cada uma e as decisões. Termine com: "Comente `/aprovar` para seguir ou `/revisar` com o que mudar."

Quando o plano depender de uma regra de negócio que o PRD não decide, não invente: comente a pergunta na issue e indique a volta para `refinar`.

## Critérios de conclusão

- Toda premissa tem a forma de verificação anotada.
- Todo critério de aceite do PRD aparece em pelo menos uma fatia, com a forma de prova.
- Nenhum arquivo aparece em duas fatias marcadas como paralelas.
- A issue tem um `/aprovar` escrito por uma pessoa depois do último resumo.
