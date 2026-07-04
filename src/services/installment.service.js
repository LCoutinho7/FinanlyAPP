// ============================================================================
// services/installment.service.js
// ============================================================================
// CRUD de parcelamentos (installments) + gerenciamento de parcelas
// individuais (installment_payments).
//
// IMPORTANTE: as parcelas (installment_payments) são geradas automaticamente
// pelo trigger generate_installment_payments() no banco ao inserir um
// installment — este service nunca insere parcelas manualmente, só lê e
// atualiza o status delas.
// ============================================================================

import { supabase } from '../config/supabase.js';

/**
 * Lista todos os parcelamentos do usuário, já com as parcelas aninhadas
 * e métricas calculadas (pagas/total, progresso, próxima parcela).
 */
export async function listInstallments() {
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from('installments')
    .select(`
      id, description, total_amount, installments_count, purchase_date, notes,
      categories(id, name, color),
      installment_payments(id, installment_number, amount, due_date, status, paid_at)
    `)
    .eq('user_id', user.id)
    .order('purchase_date', { ascending: false });

  if (error) return { data: [], error };

  const enriched = (data ?? []).map(inst => {
    const payments = [...(inst.installment_payments ?? [])]
      .sort((a, b) => a.installment_number - b.installment_number);

    const paid = payments.filter(p => p.status === 'paid').length;
    const overdue = payments.filter(p => p.status === 'overdue').length;
    const total = inst.installments_count;
    const progress = total > 0 ? Math.round((paid / total) * 100) : 0;
    const nextPending = payments.find(p => p.status !== 'paid');
    const isComplete = paid === total;

    return { ...inst, payments, paid, overdue, total, progress, nextPending, isComplete };
  });

  return { data: enriched, error: null };
}

/**
 * Cria um novo parcelamento. As parcelas são geradas automaticamente
 * pelo trigger do banco — não precisamos (nem devemos) inseri-las aqui.
 */
export async function createInstallment(payload) {
  const { data: { user } } = await supabase.auth.getUser();

  const row = {
    user_id: user.id,
    description: payload.description,
    total_amount: payload.total_amount,
    installments_count: payload.installments_count,
    purchase_date: payload.purchase_date,
    category_id: payload.category_id || null,
    notes: payload.notes || null,
  };

  const { data, error } = await supabase
    .from('installments')
    .insert(row)
    .select()
    .single();

  return { data, error };
}

/**
 * Atualiza os dados do cabeçalho de um parcelamento.
 * NOTA: alterar total_amount ou installments_count após a criação não
 * recalcula as parcelas já geradas — por simplicidade, a edição cobre
 * apenas descrição, categoria e observação. Para mudar valor/parcelas,
 * oriente o usuário a excluir e recriar.
 */
export async function updateInstallment(id, payload) {
  const row = {
    description: payload.description,
    category_id: payload.category_id || null,
    notes: payload.notes || null,
  };

  const { data, error } = await supabase
    .from('installments')
    .update(row)
    .eq('id', id)
    .select()
    .single();

  return { data, error };
}

/**
 * Remove um parcelamento (e suas parcelas, via ON DELETE CASCADE no banco).
 */
export async function deleteInstallment(id) {
  const { error } = await supabase
    .from('installments')
    .delete()
    .eq('id', id);
  return { error };
}

/**
 * Marca uma parcela específica como paga (ou volta para pendente).
 * @param {string} paymentId
 * @param {'paid'|'pending'} status
 */
export async function setPaymentStatus(paymentId, status) {
  const row = {
    status,
    paid_at: status === 'paid' ? new Date().toISOString() : null,
  };

  const { data, error } = await supabase
    .from('installment_payments')
    .update(row)
    .eq('id', paymentId)
    .select()
    .single();

  return { data, error };
}
