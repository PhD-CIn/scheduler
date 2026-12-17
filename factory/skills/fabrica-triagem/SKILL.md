---
name: fabrica-triagem
description: Primeiro estágio da fábrica de software do scheduler. Lê uma issue nova, procura duplicadas e classifica o pedido como bug pequeno, feature ou duplicada, indicando o próximo estágio. Use quando uma issue entrar na fábrica pelo estágio de triagem ou quando alguém pedir para triar um pedido.
---

# Triagem

Estágio 1 de 5: **triagem** → refinar → projetar → construir → entregar.

Decide o caminho do pedido antes de qualquer trabalho. Este estágio não escreve código nem documentos de planejamento.

## Contrato

- **Entrada:** o número da issue.
- **Saída:** um comentário de triagem na issue, no formato abaixo.
- **Próximo estágio:** `refinar`, `construir` ou `fim`.
- Não mude labels: quem move a issue entre estágios é o foreman.
- Nunca escreva `/aprovar` ou `/revisar` num comentário. Esses comandos são só para pessoas.

## Passos

1. Leia a issue e os comentários: `gh issue view <N> --comments`.
2. Procure duplicadas entre issues abertas e fechadas: `gh issue list --state all --search "<palavras-chave>"`. Leia cada candidata antes de concluir.
3. Leia o `INDEX.md` para localizar a área afetada. Abra só os arquivos necessários para confirmar o comportamento atual.
4. Classifique o pedido com a tabela abaixo.
5. Publique o comentário de triagem.

## Classificação

| Classe | Quando | Próximo estágio |
|---|---|---|
| duplicada | Outra issue já pede a mesma mudança. | `fim` |
| bug pequeno | O comportamento atual contradiz uma regra que já existe, a correção cabe numa área e num commit, e nenhuma regra nova é criada. | `construir` |
| feature | O pedido cria ou muda uma regra de negócio, uma tela, um endpoint ou um modelo, ou o comportamento esperado não está claro. | `refinar` |

Na dúvida entre bug pequeno e feature, escolha feature: pular o refinamento custa mais caro do que fazê-lo.

## Comentário de triagem

```markdown
### Triagem
- Classe: bug pequeno | feature | duplicada
- Área: <pastas afetadas, como apps/api/src/reservations>
- Motivo: <uma ou duas frases>
- Duplicada de: #<M> (só quando for duplicada)
- Próximo estágio: refinar | construir | fim
```

## Critérios de conclusão

- O comentário de triagem está na issue com todos os campos.
- Uma duplicada aponta a issue original.
- Nenhum arquivo do repositório foi alterado.
