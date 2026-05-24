# Deploy de Producao no Render

Este projeto ja esta preparado para deploy publico com:

- backend Node servindo frontend e API
- disco persistente para `storage/knowledge-base.sqlite`
- cookies prontos para HTTPS
- `robots.txt` e `sitemap.xml`
- system prompt clinico empacotado no proprio projeto

## 1. Publicar o repositorio

1. Suba a pasta do projeto para um repositorio no GitHub.
2. Confirme que estes arquivos estao no repo:
   - `render.yaml`
   - `server/clinical-system-prompt.txt`
   - `package.json`
   - `server/index.mjs`

## 2. Criar o servico no Render

1. Entre no Render.
2. Clique em `New +`.
3. Escolha `Blueprint`.
4. Conecte o repositorio do GitHub.
5. Aponte para o arquivo `render.yaml`.

O Blueprint vai criar um Web Service Node com:

- `buildCommand`: `npm install && npm run build`
- `startCommand`: `node server/index.mjs`
- `healthCheckPath`: `/api/health`
- disco persistente montado em `storage`

## 3. Configurar variaveis de ambiente

No Render, configure pelo menos estas variaveis:

- `OPENAI_API_KEY`
- `UPA_ADMIN_PASSWORD`
- `PUBLIC_BASE_URL`
- `COOKIE_DOMAIN`
- `SEARCH_INDEXING_ENABLED=true`
- `COOKIE_SECURE=true`
- `UPA_SYSTEM_PROMPT_PATH=server/clinical-system-prompt.txt`

Exemplo:

```text
OPENAI_API_KEY=...
UPA_ADMIN_PASSWORD=uma-senha-forte
PUBLIC_BASE_URL=https://app.seudominio.com
COOKIE_DOMAIN=app.seudominio.com
SEARCH_INDEXING_ENABLED=true
COOKIE_SECURE=true
UPA_SYSTEM_PROMPT_PATH=server/clinical-system-prompt.txt
```

## 4. Configurar dominio proprio

Exemplo recomendado:

- app principal: `app.seudominio.com`
- pagina institucional: `www.seudominio.com`

Para este projeto, o caminho mais simples e:

1. Adicionar `app.seudominio.com` em `Custom Domains` no Render.
2. Criar o registro DNS no provedor do dominio conforme o Render indicar.
3. Verificar o dominio no painel do Render.
4. Confirmar que o HTTPS foi emitido automaticamente.

Se quiser, depois voce pode desabilitar o subdominio `onrender.com`.

## 5. Ajustar indexacao para Google

Depois que o dominio estiver funcionando:

1. Acesse `https://app.seudominio.com/robots.txt`
2. Acesse `https://app.seudominio.com/sitemap.xml`
3. Cadastre o dominio no Google Search Console.
4. Envie o sitemap.
5. Solicite indexacao da URL principal.

Observacao:

- Como a area clinica exige login, o Google tende a indexar apenas a pagina publica inicial.
- Para marketing forte, o ideal depois e criar uma landing page institucional separada em `www.seudominio.com`.

## 6. Checklist de validacao

Depois do deploy, teste:

1. `https://app.seudominio.com/api/health`
2. Cadastro de usuario
3. Login
4. Chat clinico
5. Painel do servidor
6. Upload de base `.md`
7. `robots.txt`
8. `sitemap.xml`

## 7. Antes de comercializar

Este projeto ja fica publicavel, mas para venda recorrente eu recomendo fortemente:

1. Migrar de SQLite para Postgres gerenciado.
2. Adicionar recuperacao de senha por email.
3. Adicionar verificacao de email.
4. Adicionar rate limiting no login e no chat.
5. Adicionar logs de auditoria.
6. Adicionar cobrança e controle de assinatura.
7. Revisar LGPD, termo de uso e politica de privacidade.
8. Rotacionar a chave atual da OpenAI, porque ela ja foi exposta no chat.

## 8. Arquitetura recomendada para venda

Fase 1:

- Render Web Service unico
- dominio `app.seudominio.com`
- SQLite em disco persistente

Fase 2:

- Render Web Service
- Postgres gerenciado
- provedor de email
- provedor de pagamentos
- pagina comercial separada

Fase 3:

- filas para jobs
- observabilidade
- politicas de acesso por plano
- auditoria clinica
