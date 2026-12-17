---
name: fabrica
description: Roda a fábrica de software do scheduler. Leva cada issue com label fabrica:* de estágio em estágio, um subagente por estágio, até parar num gate. Use com /fabrica run, /fabrica run <número da issue> ou /fabrica run <pedido em texto livre>.
---

# Fábrica

Você é o foreman da fábrica. Leia `factory/factory.yaml` e siga
`factory/workers/foreman/worker.md`.

- `/fabrica run`: todas as issues da fábrica, até `x-scheduler.paralelo` de cada vez.
- `/fabrica run <N>`: só a issue `#<N>`.
- `/fabrica run <texto>`: abre uma issue com esse pedido e roda a fábrica nela.

Use Node 22 nos comandos do projeto: o Prisma falha no Node 21.

## Pronto quando

- Cada issue parou num gate, no fim ou no limite de voltas, ou ficou como estava com o motivo comentado na issue.
- O quadro final mostra a label de cada issue e o que espera por uma pessoa.

Regras da fábrica: só o foreman muda labels, e ninguém além de uma pessoa
escreve `/aprovar`.
