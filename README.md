# Clinical Markdown UPA

Site simples para:

- receber um arquivo `.md` de ate 150 MB
- salvar o conteudo em SQLite local
- indexar os trechos para busca
- abrir um chat que responde somente com base nessa base cadastrada
- exigir login de usuario antes do uso do chat
- separar o painel do servidor em area restrita por senha

## Como funciona

1. O frontend React envia o markdown bruto para a API local.
2. O backend Node valida extensao e tamanho, quebra o texto em trechos e salva tudo em `storage/knowledge-base.sqlite`.
3. Quando o usuario manda um caso clinico, a API busca os trechos mais relevantes no banco.
4. So esses trechos sao enviados ao modelo de IA, com instrucao forte para nao usar conhecimento externo.

## Requisitos

- Node 24+
- chave da OpenAI para habilitar o chat

## Configuracao

Crie um arquivo `.env` na raiz a partir do modelo:

```powershell
Copy-Item .env.example .env
```

Depois preencha:

```text
OPENAI_API_KEY=sua_chave
OPENAI_MODEL=gpt-4.1-mini
UPA_ADMIN_PASSWORD=1999
UPA_SYSTEM_PROMPT_PATH=server/clinical-system-prompt.txt
PUBLIC_BASE_URL=https://app.jmed.com
SEARCH_INDEXING_ENABLED=true
COOKIE_SECURE=true
COOKIE_DOMAIN=app.jmed.com
```

## Rodar em desenvolvimento

```bash
npm install
npm run dev
```

Isso sobe:

- frontend Vite em `http://localhost:5173`
- backend Node em `http://localhost:8787`

## Build e execucao

```bash
npm run build
npm run start
```

Depois do build, o backend tambem serve o frontend compilado.

## Deploy publico

Arquivos preparados para hospedagem:

- `render.yaml`: deploy direto no Render com disco persistente
- `Dockerfile`: deploy em hosts que aceitem container
- `.node-version`: fixa Node 24
- `server/clinical-system-prompt.txt`: prompt clinico empacotado no projeto

Passos sugeridos:

1. Suba este repositório para o GitHub.
2. Crie um Web Service no Render usando o `render.yaml`.
3. Configure `OPENAI_API_KEY`, `UPA_ADMIN_PASSWORD`, `PUBLIC_BASE_URL` e `COOKIE_DOMAIN`.
4. Aponte seu domínio para o serviço e ative HTTPS.
5. Depois do domínio no ar, envie `https://seu-dominio.com/sitemap.xml` no Google Search Console.

Observação importante:

- O projeto está pronto para deploy em instância única com disco persistente.
- Para comercialização em escala, o ideal é evoluir de SQLite local para Postgres gerenciado, adicionar cobrança, trilha de auditoria, rate limiting e política de acesso por assinatura.

## Abrir com um clique

- `start-upa.bat`: garante que o backend esteja no ar e abre `http://127.0.0.1:8787/`
- `start-upa-public.bat`: garante que o backend esteja no ar, sobe um Cloudflare Tunnel publico e salva a URL em `storage/public-url.txt`

Atalhos gerados na area de trabalho:

- `UPA.lnk`
- `Publicar UPA.lnk`

## Estrutura principal

```text
server/
  index.mjs        API HTTP + SQLite + chamada da IA
scripts/
  dev.mjs          sobe frontend e backend juntos
src/
  App.tsx          tela unica com upload, bases e chat
  index.css        visual da interface
storage/
  knowledge-base.sqlite
```

## Observacoes de seguranca

- Este MVP adiciona validacao de extensao, limite de upload, login de usuario e painel administrativo separado.
- O painel do servidor usa `UPA_ADMIN_PASSWORD`, com fallback para `1999` se a variavel nao estiver definida.
- O link publico via Cloudflare Tunnel depende deste computador estar ligado e com o processo `cloudflared` em execucao.
- Em producao, use `PUBLIC_BASE_URL`, `COOKIE_SECURE=true` e dominio proprio com HTTPS.
- Para uso real em ambiente assistencial, o ideal e acrescentar auditoria, trilha de acesso, endurecimento de senha e revisao clinica formal dos prompts e protocolos.
