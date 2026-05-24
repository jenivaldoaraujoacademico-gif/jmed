# JMED.com: passo a passo rapido

Dominio recomendado para o app:

- `app.jmed.com`

Sugestao comercial:

- `www.jmed.com`: pagina institucional e vendas
- `app.jmed.com`: sistema clinico com login

## Variaveis do Render para a JMED

Use estes valores:

```text
PUBLIC_BASE_URL=https://app.jmed.com
COOKIE_DOMAIN=app.jmed.com
SEARCH_INDEXING_ENABLED=true
COOKIE_SECURE=true
UPA_SYSTEM_PROMPT_PATH=server/clinical-system-prompt.txt
```

E complete tambem:

```text
OPENAI_API_KEY=sua-chave
UPA_ADMIN_PASSWORD=sua-senha-forte
```

## DNS esperado

No Render:

1. Adicione `app.jmed.com` em `Custom Domains`.
2. O Render vai mostrar o registro DNS exato que precisa criar.
3. No painel do dominio `JMED.com`, crie o registro pedido pelo Render.

Depois:

- `https://app.jmed.com` deve abrir o sistema
- `https://app.jmed.com/api/health` deve responder `status: ok`
- `https://app.jmed.com/sitemap.xml` deve existir

## Google

Depois do dominio no ar:

1. Adicione `https://app.jmed.com` no Google Search Console.
2. Envie o sitemap:

```text
https://app.jmed.com/sitemap.xml
```

Observacao:

- Como o sistema principal exige login, o Google vai indexar melhor a pagina inicial publica.
- Para vender melhor, o ideal depois e criar um site comercial em `www.jmed.com`.
