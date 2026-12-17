# Triagem

Decida o caminho da issue antes de qualquer trabalho. Este estágio não escreve
código nem documentos de planejamento.

## Passos

1. Leia a issue e os comentários: `gh issue view <N> --comments`.
2. Procure duplicadas entre issues abertas e fechadas:
   `gh issue list --state all --search "<palavras-chave>"`. Leia cada candidata
   antes de concluir.
3. Leia o `INDEX.md` para localizar a área afetada. Abra só os arquivos
   necessários para confirmar o comportamento atual.
4. Classifique o pedido com a tabela abaixo e estime o risco (veja Risco).
5. Publique o comentário de triagem na issue.

## Classificação

| Classe      | Quando                                                                                                                      | Próximo estágio |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- | --------------- |
| duplicada   | Outra issue já pede a mesma mudança.                                                                                        | `fim`           |
| pergunta    | Pede uma informação, não uma mudança. Responda no próprio comentário.                                                       | `fim`           |
| bug pequeno | O comportamento atual contradiz uma regra que já existe, a correção cabe numa área, e nenhuma regra nova é criada.          | `projetar`      |
| feature     | O pedido cria ou muda uma regra de negócio, uma tela, um endpoint ou um modelo, ou o comportamento esperado não está claro. | `refinar`       |

Na dúvida entre bug pequeno e feature, escolha feature: pular o refinamento
custa mais caro do que fazê-lo.

## Risco

Liste os arquivos que o pedido deve mudar e confira com
`pnpm factory:risk --files <arquivos>`, que usa o mapa de `factory/risco.yaml`.
O risco é baixo só se todos estiverem em `baixo`. Na dúvida, é alto: com risco
baixo, a fábrica pula as aprovações do PRD e do plano.

## Comentário de triagem

```markdown
### Triagem

- Classe: bug pequeno | feature | duplicada | pergunta
- Área: <pastas afetadas, como apps/api/src/reservations>
- Risco: baixo | alto (<arquivos previstos fora de `baixo`, se houver>)
- Motivo: <uma ou duas frases>
- Duplicada de: #<M> (só quando for duplicada)
- Resposta: <só quando for pergunta>
- Próximo estágio: refinar | projetar | fim
```

## Pronto quando

- O comentário de triagem está na issue com todos os campos da classe.
- Uma duplicada aponta a issue original.
- Nenhum arquivo do repositório foi alterado.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca
escreva `/aprovar` ou `/revisar`: esses comandos são só para pessoas.
