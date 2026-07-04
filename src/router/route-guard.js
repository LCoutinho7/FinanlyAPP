// ============================================================================
// router/route-guard.js
// ============================================================================
// Proteção de páginas autenticadas. Sem framework de rotas (SPA real não faz
// parte do escopo), cada página HTML protegida importa este módulo no topo
// do <script type="module">. Ele verifica a sessão e redireciona para o
// login caso não exista usuário autenticado.
//
// Uso em qualquer página protegida (ex: dashboard/index.html):
//
//   import { requireAuth } from '../../router/route-guard.js';
//   const user = await requireAuth();
//   // a partir daqui, `user` está garantidamente autenticado
// ============================================================================

import { getSession, onAuthStateChange } from '../services/auth.service.js';

const LOGIN_PATH = '/src/pages/auth/login.html';

/**
 * Garante que existe uma sessão ativa. Se não houver, redireciona para o
 * login (preservando a URL atual para retorno pós-login via ?redirect=).
 * Deve ser chamado no topo de toda página protegida, antes de renderizar dados.
 *
 * @returns {Promise<object>} o usuário autenticado
 */
export async function requireAuth() {
  const { session } = await getSession();

  if (!session) {
    const redirectTo = encodeURIComponent(window.location.pathname);
    window.location.href = `${LOGIN_PATH}?redirect=${redirectTo}`;
    // Interrompe a execução do restante do script da página atual.
    return new Promise(() => {});
  }

  // Mantém a página sincronizada caso a sessão expire/seja encerrada
  // em outra aba enquanto o usuário está nesta página.
  onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      window.location.href = LOGIN_PATH;
    }
  });

  return session.user;
}

/**
 * Para páginas públicas (login, cadastro): se já existir sessão ativa,
 * redireciona direto para o dashboard em vez de mostrar o formulário de novo.
 */
export async function redirectIfAuthenticated() {
  const { session } = await getSession();
  if (session) {
    window.location.href = '/src/pages/dashboard/index.html';
  }
}
