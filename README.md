# FINANLY

Plataforma de gestão financeira pessoal. HTML5 + CSS3 + Bootstrap 5 +
JavaScript ES6 Modules + Supabase. Sem frameworks de frontend, sem build step.

## O que já está pronto (V1 em construção)

- ✅ Banco de dados completo (schema + RLS + seed + rotina de overdue)
- ✅ Autenticação: login, cadastro, logout, recuperação e alteração de senha
- ✅ Design system (`src/styles/app.css`)
- ✅ Vendor local: Bootstrap 5.3.8, Bootstrap Icons 1.13.1, Supabase JS 2.108.2
- ⏳ Dashboard, CRUDs (receitas, despesas, parcelamentos, metas, patrimônio,
  assinaturas), fluxo de caixa, relatórios — em construção nas próximas etapas

## Setup

### 1. Banco de dados (Supabase)

No SQL Editor do seu projeto Supabase, rode nesta ordem:

1. `database/001_schema.sql`
2. `database/002_seed.sql`
3. Ative a extensão **pg_cron** em Database → Extensions
4. `database/003_overdue_cron.sql`

### 2. Configurar as credenciais do Supabase

Edite `src/config/supabase.js` e substitua:

```js
const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
const SUPABASE_ANON_KEY = 'SUA_ANON_KEY_AQUI';
```

Pegue esses valores em: Supabase → Project Settings → API.

> A anon key é pública por design — segura para expor no frontend. A
> segurança real vem das RLS policies já criadas no schema. **Nunca** use a
> `service_role key` aqui.

### 3. Servir o projeto localmente

**Importante:** sirva a partir da **raiz do projeto** (`finanly/`), não de
dentro de `src/`. As páginas usam paths absolutos (`/src/...`) nos redirects
de autenticação, então o servidor precisa enxergar a raiz como `/`.

Com Live Server (VS Code): clique com o botão direito em qualquer `.html`
dentro da raiz aberta no editor e "Open with Live Server".

Com `serve`:
```bash
npx serve .
```

Com Vite (preview simples, sem build):
```bash
npx vite
```

### 4. Testar o fluxo de autenticação

Abra `src/pages/auth/signup.html`, crie uma conta, confirme o e-mail (o
Supabase envia automaticamente) e faça login em `src/pages/auth/login.html`.

## Estrutura de pastas

```
finanly/
├── database/         # SQL: schema, seed, rotinas agendadas
├── src/
│   ├── pages/        # Páginas HTML por módulo (auth, dashboard, etc.)
│   ├── components/   # Componentes reutilizáveis (navbar, sidebar, cards...)
│   ├── services/      # Lógica de acesso a dados (um arquivo por domínio)
│   ├── utils/         # Funções utilitárias (moeda, data, cálculos)
│   ├── router/         # Proteção de rotas
│   ├── styles/        # CSS global e design tokens
│   └── config/         # Configuração do client Supabase
└── vendor/            # Bibliotecas de terceiros, baixadas localmente (sem CDN)
```

## Por que vendor/ em vez de CDN?

Para evitar requests externos em produção, risco de a CDN cair, mudar de
versão sem aviso, ou adicionar latência desnecessária. Veja
`vendor/supabase/README.md` para instruções de como atualizar essas libs.
