// ============================================================================
// services/subscription.service.js
// ============================================================================

import { supabase } from '../config/supabase.js';

export async function listSubscriptions() {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, categories(id, name, color)')
    .eq('user_id', user.id)
    .order('is_active', { ascending: false })
    .order('billing_day');
  return { data: data ?? [], error };
}

export async function createSubscription(payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('subscriptions')
    .insert({
      user_id: user.id,
      name: payload.name,
      amount: payload.amount,
      billing_day: payload.billing_day,
      category_id: payload.category_id || null,
      started_at: payload.started_at || new Date().toISOString().slice(0, 10),
    })
    .select().single();
  return { data, error };
}

export async function updateSubscription(id, payload) {
  const { data, error } = await supabase
    .from('subscriptions')
    .update({
      name: payload.name,
      amount: payload.amount,
      billing_day: payload.billing_day,
      category_id: payload.category_id || null,
    })
    .eq('id', id)
    .select().single();
  return { data, error };
}

export async function cancelSubscription(id) {
  const { data, error } = await supabase
    .from('subscriptions')
    .update({ is_active: false, canceled_at: new Date().toISOString().slice(0, 10) })
    .eq('id', id)
    .select().single();
  return { data, error };
}

export async function deleteSubscription(id) {
  const { error } = await supabase.from('subscriptions').delete().eq('id', id);
  return { error };
}
