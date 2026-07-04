// ============================================================================
// services/auth.service.js
// ============================================================================
// Toda a lógica de autenticação passa por aqui. Páginas/componentes nunca
// chamam supabase.auth diretamente — sempre por estas funções, para manter
// um único ponto de tratamento de erro e formato de retorno.
//
// Convenção de retorno em todas as funções:
//   { data, error }
//   - error é sempre uma string amigável em pt-BR (ou null em caso de sucesso)
//   - quem chama nunca precisa olhar para o objeto de erro bruto do Supabase
// ============================================================================

import { supabase } from '../config/supabase.js';

/**
 * Traduz os erros mais comuns do Supabase Auth para mensagens amigáveis.
 * Erros não mapeados caem num fallback genérico (nunca expomos erro técnico cru).
 */
function translateAuthError(error) {
  if (!error) return null;

  const message = error.message || '';

  const knownErrors = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'User already registered': 'Este e-mail já está cadastrado.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.',
    'Password should be at least 6 characters': 'A senha deve ter no mínimo 6 caracteres.',
    'Unable to validate email address: invalid format': 'O formato do e-mail é inválido.',
    'New password should be different from the old password': 'A nova senha deve ser diferente da atual.',
};

  return knownErrors[message] || 'Não foi possível concluir a operação. Tente novamente em instantes.';
}

/**
 * Cadastro de novo usuário.
 * @param {string} email
 * @param {string} password
 * @param {string} fullName
 */
export async function signUp(email, password, fullName) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName }, // usado pela trigger handle_new_user() no banco
    },
  });

  return { data, error: translateAuthError(error) };
}

/**
 * Login com e-mail e senha.
 * @param {string} email
 * @param {string} password
 */
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error: translateAuthError(error) };
}

/**
 * Encerra a sessão do usuário atual.
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  return { error: translateAuthError(error) };
}

/**
 * Envia e-mail de recuperação de senha. O link redireciona para a página
 * de redefinição de senha da aplicação.
 * @param {string} email
 */
export async function requestPasswordReset(email) {
  const redirectTo = `${window.location.origin}/src/pages/auth/reset-password.html`;

  const { data, error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  return { data, error: translateAuthError(error) };
}

/**
 * Atualiza a senha do usuário autenticado. Usado tanto no fluxo de
 * "esqueci minha senha" (após clicar no link do e-mail) quanto na alteração
 * de senha pelo usuário já logado em Configurações.
 * @param {string} newPassword
 */
export async function updatePassword(newPassword) {
  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  return { data, error: translateAuthError(error) };
}

/**
 * Retorna a sessão atual (ou null se não houver usuário logado).
 */
export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  return { session: data?.session ?? null, error: translateAuthError(error) };
}

/**
 * Retorna o usuário autenticado atual (ou null).
 */
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  return { user: data?.user ?? null, error: translateAuthError(error) };
}

/**
 * Registra um listener para mudanças no estado de autenticação
 * (login, logout, refresh de token). Usado pelo router para proteger rotas.
 * @param {(event: string, session: object|null) => void} callback
 */
export function onAuthStateChange(callback) {
  const { data: subscription } = supabase.auth.onAuthStateChange(callback);
  return subscription;
}
