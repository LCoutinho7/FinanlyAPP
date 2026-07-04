// ============================================================================
// services/settings.service.js
// ============================================================================

import { supabase } from '../config/supabase.js';

// ---- Perfil ----

export async function getProfile() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  return { data, error, user };
}

export async function updateProfile(payload) {
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.auth.updateUser({ data: { full_name: payload.full_name } });
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: payload.full_name, currency: payload.currency })
    .eq('id', user.id)
    .select()
    .single();
  return { data, error };
}

// ---- Ciclo financeiro ----

export async function getCurrentCycleSettings() {
  const { data: { user } } = await supabase.auth.getUser();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from('user_cycle_settings')
    .select('*')
    .eq('user_id', user.id)
    .lte('valid_from', today)
    .order('valid_from', { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data, error };
}

export async function getCycleHistory() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('user_cycle_settings')
    .select('*')
    .eq('user_id', user.id)
    .order('valid_from', { ascending: false });
  return { data: data ?? [], error };
}

export async function saveCycleSettings(payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const today = new Date().toISOString().slice(0, 10);

  const payday_1 = payload.payday_1 ? parseInt(payload.payday_1, 10) : null;
  const payday_2 = payload.payday_2 ? parseInt(payload.payday_2, 10) : null;
  const custom_days_length = payload.custom_days_length
    ? parseInt(payload.custom_days_length, 10) : null;

  if (payday_1 !== null && (payday_1 < 1 || payday_1 > 31))
    return { data: null, error: 'Dia de pagamento deve ser entre 1 e 31.' };
  if (payday_2 !== null && (payday_2 < 1 || payday_2 > 31))
    return { data: null, error: 'Segundo dia deve ser entre 1 e 31.' };

  const { data, error } = await supabase.rpc('upsert_cycle_settings', {
    p_user_id:            user.id,
    p_cycle_type:         payload.cycle_type,
    p_payday_1:           payday_1,
    p_payday_2:           payday_2,
    p_custom_days_length: custom_days_length,
    p_valid_from:         today,
  });

  console.log('[saveCycleSettings] data:', data, '| error:', error);

  // RPC void retorna data=null com error=null em caso de sucesso —
  // só considera erro se error.message existir
  if (error?.message) {
    return { data: null, error: error.message };
  }

  return { data: true, error: null };
}
