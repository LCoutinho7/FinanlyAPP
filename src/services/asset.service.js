// ============================================================================
// services/asset.service.js
// ============================================================================

import { supabase } from '../config/supabase.js';

export const ASSET_TYPE_LABELS = {
  checking_account: 'Conta corrente',
  savings:          'Poupança',
  cdb:              'CDB',
  treasury:         'Tesouro Direto',
  stocks:           'Ações',
  etf:              'ETF',
  crypto:           'Cripto',
  fgts:             'FGTS',
  other:            'Outros',
};

export const ASSET_TYPE_ICONS = {
  checking_account: 'bi-bank',
  savings:          'bi-piggy-bank',
  cdb:              'bi-receipt',
  treasury:         'bi-building-check',
  stocks:           'bi-graph-up',
  etf:              'bi-bar-chart-steps',
  crypto:           'bi-currency-bitcoin',
  fgts:             'bi-briefcase',
  other:            'bi-safe',
};

export async function listAssets() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .eq('user_id', user.id)
    .order('asset_type')
    .order('name');
  return { data: data ?? [], error };
}

export async function createAsset(payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('assets')
    .insert({
      user_id: user.id,
      name: payload.name,
      asset_type: payload.asset_type,
      current_value: payload.current_value,
      notes: payload.notes || null,
    })
    .select().single();
  return { data, error };
}

export async function updateAsset(id, payload) {
  const { data, error } = await supabase
    .from('assets')
    .update({
      name: payload.name,
      asset_type: payload.asset_type,
      current_value: payload.current_value,
      notes: payload.notes || null,
    })
    .eq('id', id)
    .select().single();
  return { data, error };
}

export async function deleteAsset(id) {
  const { error } = await supabase.from('assets').delete().eq('id', id);
  return { error };
}
