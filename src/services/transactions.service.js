// ============================================================================
// services/transactions.service.js
// ============================================================================
// CRUD de receitas (incomes) e despesas (expenses).
// Ambas as tabelas têm estrutura idêntica — a função recebe `type` ('income'
// ou 'expense') e direciona para a tabela correta.
// ============================================================================

import { supabase } from '../config/supabase.js';

const TABLE = { income: 'incomes', expense: 'expenses' };
const DATE_FIELD = { income: 'income_date', expense: 'expense_date' };

// ---- Categorias ----

/**
 * Retorna categorias do sistema + categorias customizadas do usuário,
 * filtradas pelo tipo ('income' ou 'expense').
 */
export async function getCategories(type) {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, color, icon, is_system')
    .eq('type', type)
    .or('user_id.is.null,user_id.eq.' + (await supabase.auth.getUser()).data.user?.id)
    .order('is_system', { ascending: false })
    .order('name');

  return { data: data ?? [], error };
}

/**
 * Cria uma categoria customizada para o usuário.
 */
export async function createCategory({ name, type, color }) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('categories')
    .insert({ user_id: user.id, name, type, color, is_system: false })
    .select()
    .single();
  return { data, error };
}

// ---- Listagem ----

/**
 * Lista transações com filtros opcionais.
 * @param {'income'|'expense'} type
 * @param {{ startDate, endDate, categoryId, search }} filters
 */
export async function listTransactions(type, filters = {}) {
  const { data: { user } } = await supabase.auth.getUser();
  const dateField = DATE_FIELD[type];

  let query = supabase
    .from(TABLE[type])
    .select('*, categories(id, name, color)')
    .eq('user_id', user.id)
    .order(dateField, { ascending: false });

  if (filters.startDate) query = query.gte(dateField, filters.startDate);
  if (filters.endDate)   query = query.lte(dateField, filters.endDate);
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
  if (filters.search)    query = query.ilike('description', `%${filters.search}%`);

  const { data, error } = await query;
  return { data: data ?? [], error };
}

// ---- CRUD ----

/**
 * Cria uma nova receita ou despesa.
 */
export async function createTransaction(type, payload) {
  const { data: { user } } = await supabase.auth.getUser();
  const dateField = DATE_FIELD[type];

  const row = {
    user_id: user.id,
    description: payload.description,
    amount: payload.amount,
    category_id: payload.category_id || null,
    [dateField]: payload.date,
    is_recurring: payload.is_recurring ?? false,
    recurrence_interval: payload.is_recurring ? payload.recurrence_interval : null,
    notes: payload.notes || null,
  };

  const { data, error } = await supabase
    .from(TABLE[type])
    .insert(row)
    .select()
    .single();

  return { data, error };
}

/**
 * Atualiza uma receita ou despesa existente.
 */
export async function updateTransaction(type, id, payload) {
  const dateField = DATE_FIELD[type];

  const row = {
    description: payload.description,
    amount: payload.amount,
    category_id: payload.category_id || null,
    [dateField]: payload.date,
    is_recurring: payload.is_recurring ?? false,
    recurrence_interval: payload.is_recurring ? payload.recurrence_interval : null,
    notes: payload.notes || null,
  };

  const { data, error } = await supabase
    .from(TABLE[type])
    .update(row)
    .eq('id', id)
    .select()
    .single();

  return { data, error };
}

/**
 * Remove uma receita ou despesa.
 */
export async function deleteTransaction(type, id) {
  const { error } = await supabase
    .from(TABLE[type])
    .delete()
    .eq('id', id);
  return { error };
}
