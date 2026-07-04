// ============================================================================
// config/supabase.js
// ============================================================================
// Cliente Supabase único e centralizado. Todo o resto da aplicação importa
// a instância `supabase` daqui — nunca cria um novo client em outro lugar.
//
// SEGURANÇA: a SUPABASE_ANON_KEY abaixo é a chave pública (anon/public).
// Ela é segura para expor no frontend: o acesso real aos dados é controlado
// pelas RLS policies no banco, não por essa chave. NUNCA coloque aqui a
// service_role key — essa sim dá acesso total e ignora RLS.
// ============================================================================

import { createClient } from '../../vendor/supabase/supabase-js.esm.js';

const SUPABASE_URL = 'https://jzaqbvnxqnwzuvhdcnvl.supabase.co'; // TODO: substituir pela sua Project URL
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6YXFidm54cW53enV2aGRjbnZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE5MDg5MDIsImV4cCI6MjA5NzQ4NDkwMn0.cY1OCK2JGyBE-wrUxjT8e3Oz--m9-vjwD0psHeShgSg'; // TODO: substituir pela sua anon public key

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true, // necessário para o fluxo de recuperação de senha (magic link na URL)
  },
});