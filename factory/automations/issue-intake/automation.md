---
displayName: Entrada por issue
triggers:
  - provider: github
    event: issue_labeled
    filter:
      repos:
        - felipeSima/scheduler
      labels:
        in:
          - fabrica:triagem
---

Uma issue do scheduler recebeu a label `fabrica:triagem` e entrou na fábrica.
Comece o blueprint de `factory/factory.yaml` pela triagem dessa issue e siga as
regras do foreman. Todo o diálogo com a pessoa acontece nos comentários da issue.
