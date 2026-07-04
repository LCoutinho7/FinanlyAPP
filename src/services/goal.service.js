// ============================================================================
// services/goal.service.js
// ============================================================================

import { supabase } from '../config/supabase.js';

export async function listGoals() {
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('goals')
    .select(`
      id, name, description, target_amount, current_amount,
      monthly_contribution, target_date, is_completed, created_at,
      goal_contributions(id, amount, contribution_date, notes)
    `)
    .eq('user_id', user.id)
    .order('is_completed', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) return { data: [], error };

  const enriched = (data ?? []).map(g => {
    const pct = g.target_amount > 0
      ? Math.min(100, Math.round((g.current_amount / g.target_amount) * 100))
      : 0;
    const remaining = Math.max(0, g.target_amount - g.current_amount);
    const monthsLeft = g.monthly_contribution > 0
      ? Math.ceil(remaining / g.monthly_contribution)
      : null;
    const contributions = [...(g.goal_contributions ?? [])]
      .sort((a, b) => new Date(b.contribution_date) - new Date(a.contribution_date));
    return { ...g, pct, remaining, monthsLeft, contributions };
  });

  return { data: enriched, error: null };
}

export async function createGoal(payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: user.id,
      name: payload.name,
      description: payload.description || null,
      target_amount: payload.target_amount,
      monthly_contribution: payload.monthly_contribution || null,
      target_date: payload.target_date || null,
    })
    .select().single();
  return { data, error };
}

export async function updateGoal(id, payload) {
  const { data, error } = await supabase
    .from('goals')
    .update({
      name: payload.name,
      description: payload.description || null,
      target_amount: payload.target_amount,
      monthly_contribution: payload.monthly_contribution || null,
      target_date: payload.target_date || null,
    })
    .eq('id', id)
    .select().single();
  return { data, error };
}

export async function deleteGoal(id) {
  const { error } = await supabase.from('goals').delete().eq('id', id);
  return { error };
}

export async function addContribution(goalId, payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('goal_contributions')
    .insert({
      goal_id: goalId,
      user_id: user.id,
      amount: payload.amount,
      contribution_date: payload.date,
      notes: payload.notes || null,
    })
    .select().single();
  return { data, error };
}

export async function deleteContribution(id) {
  const { error } = await supabase.from('goal_contributions').delete().eq('id', id);
  return { error };
}
