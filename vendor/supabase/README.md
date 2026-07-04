# vendor/supabase/

`supabase-js.esm.js` é o pacote `@supabase/supabase-js` v2.108.2, empacotado
como **um único arquivo ESM** sem dependências externas, para uso direto no
browser via `<script type="module">` — sem CDN, sem build step na aplicação.

## Por que não usar a CDN?

Para evitar requests externos em produção e o risco de a CDN ficar fora do
ar, mudar de versão sem aviso, ou adicionar latência. Isso já causou um
problema de performance em outro projeto (scroll travando por conta de libs
carregadas via CDN), então a prática aqui é sempre vendorizar.

## Como foi gerado

```bash
npm install @supabase/supabase-js@2 esbuild
npx esbuild node_modules/@supabase/supabase-js/dist/index.mjs \
  --bundle \
  --format=esm \
  --platform=browser \
  --target=es2020 \
  --minify \
  --outfile=supabase-js.esm.js
```

O pacote oficial (`dist/index.mjs`) importa de outros pacotes internos
(`@supabase/auth-js`, `@supabase/postgrest-js`, `@supabase/realtime-js`,
`@supabase/storage-js`, `@supabase/functions-js`) via `node_modules` — por
isso precisa do `esbuild` para virar um único arquivo auto-contido.

## Como atualizar para uma versão nova

Repita os comandos acima trocando `@supabase/supabase-js@2` pela versão
desejada (ex: `@supabase/supabase-js@2.110.0`), e substitua este arquivo.
Depois teste o login/cadastro antes de subir para produção.

## Uso

```js
import { createClient } from '../../vendor/supabase/supabase-js.esm.js';
```
