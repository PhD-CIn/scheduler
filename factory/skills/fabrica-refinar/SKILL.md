---
name: fabrica-refinar
description: Estágio de refinamento da fábrica de software do scheduler. Transforma uma issue de feature num prd.md com regras de negócio e critérios de aceite aprovados por uma pessoa. Use quando a issue estiver no estágio refinar.
---

# Refinar

Pergunte o quê e por quê, nunca como.

- **Entrada:** uma issue de feature.
- **Saída:** `knowledge/planning/tasks/issue-<N>-<slug>/prd.md`.
- **Gate:** uma pessoa comenta `/aprovar` na issue.
- **Próximo estágio:** `projetar`.

## Passos

1. Leia a issue e os comentários: `gh issue view <N> --comments`.
2. Se faltar alguma regra, pergunte num comentário da issue e termine. A próxima execução lê as respostas.
3. Com tudo claro, grave o `prd.md` no modelo abaixo e comente na issue um resumo pedindo `/aprovar`.

## Modelo

```markdown
# PRD: <título>
Issue: #<N>

## Regras
- R1: <regra>

## Critérios de aceite
- AC-01: Dado <contexto>, quando <ação>, então <resultado>.

## Fora de escopo
- <item>
```

## Pronto quando

- Todo critério de aceite segue Dado / Quando / Então.
- A issue tem um `/aprovar` de uma pessoa.

Regras da fábrica: não mude labels, porque isso é tarefa do foreman, e nunca escreva `/aprovar` você mesmo.
