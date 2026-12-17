# Revisão de segurança

Procure no diff o que pode expor dados ou deixar alguém fazer o que não pode.

## Bloqueia

- Segredo no código ou nos arquivos (token, senha, chave).
- Entrada da pessoa que chega à API sem validação no DTO.
- Checagem de dono ou de usuário (`X-User-Id`) removida ou ausente numa rota
  que lê ou muda dados de alguém.
- Consulta ao banco montada com texto vindo da pessoa.
- Dado pessoal em log ou em mensagem de erro.
- Dependência nova sem motivo no plano.
- Mudança em `factory/`, `.github/` ou `.claude/` que afrouxa uma regra da
  fábrica.

## Não bloqueia

Endurecimento opcional que o diff não piora. Anote como observação.
