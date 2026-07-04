// ============================================================================
// services/dashboard.service.js
// ============================================================================
// Busca e computa todos os dados exibidos no dashboard.
// Toda a lógica de "ciclo atual" fica aqui — o dashboard.html só renderiza.
// ============================================================================

import { supabase } from '../config/supabase.js';

/**
 * Retorna as datas de início e fim do ciclo financeiro vigente para o usuário.
 * Lê a configuração mais recente de user_cycle_settings cuja valid_from <= hoje.
 * Se não houver configuração, assume ciclo mensal (dia 1 ao último dia do mês).
 */
async function getCurrentCycleDates(userId) {
  const today = new Date();

  const { data: settings } = await supabase
    .from('user_cycle_settings')
    .select('*')
    .eq('user_id', userId)
    .lte('valid_from', today.toISOString().slice(0, 10))
    .order('valid_from', { ascending: false })
    .limit(1)
    .maybeSingle();

  const cycleType = settings?.cycle_type ?? 'monthly';
  const payday1 = settings?.payday_1 ?? 1;

  let start, end, label;
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();

  if (cycleType === 'monthly') {
    // Ciclo: do payday_1 deste mês até o dia anterior ao payday_1 do próximo mês
    if (d >= payday1) {
      start = new Date(y, m, payday1);
      end = new Date(y, m + 1, payday1 - 1);
    } else {
      start = new Date(y, m - 1, payday1);
      end = new Date(y, m, payday1 - 1);
    }
    label = `Ciclo ${start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}`;

  } else if (cycleType === 'biweekly') {
    const payday2 = settings?.payday_2 ?? 15;
    if (d >= payday2) {
      start = new Date(y, m, payday2);
      end = new Date(y, m + 1, payday1 - 1);
    } else if (d >= payday1) {
      start = new Date(y, m, payday1);
      end = new Date(y, m, payday2 - 1);
    } else {
      start = new Date(y, m - 1, payday2);
      end = new Date(y, m, payday1 - 1);
    }
    label = `Quinzena ${start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`;

  } else if (cycleType === 'weekly') {
    // Semana começa na segunda-feira
    const dayOfWeek = today.getDay();
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1 - dayOfWeek);
    start = new Date(today);
    start.setDate(today.getDate() + diffToMonday);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    label = `Semana ${start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`;

  } else {
    // custom: usa custom_days_length a partir do payday_1 mais próximo
    const days = settings?.custom_days_length ?? 30;
    if (d >= payday1) {
      start = new Date(y, m, payday1);
    } else {
      start = new Date(y, m - 1, payday1);
    }
    end = new Date(start);
    end.setDate(start.getDate() + days - 1);
    label = `Ciclo ${start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`;
  }

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    label,
  };
}

/**
 * Carrega todos os dados necessários para o dashboard em paralelo.
 * Retorna { data, error }.
 */
export async function loadDashboard(userId) {
  try {
    const { start, end, label } = await getCurrentCycleDates(userId);

    // Todas as queries em paralelo para minimizar latência
    const [
      incomesRes,
      expensesRes,
      installmentsRes,
      assetsRes,
      subscriptionsRes,
      goalsRes,
    ] = await Promise.all([
      // Receitas do ciclo atual
      supabase.from('incomes')
        .select('amount')
        .eq('user_id', userId)
        .gte('income_date', start)
        .lte('income_date', end),

      // Despesas do ciclo atual com categoria (para o gráfico)
      supabase.from('expenses')
        .select('amount, category_id, categories(name, color)')
        .eq('user_id', userId)
        .gte('expense_date', start)
        .lte('expense_date', end),

      // Parcelamentos ativos: cabeçalho + parcelas pagas/total
      supabase.from('installments')
        .select(`
          id, description,
          installments_count,
          installment_payments(id, status, amount, due_date)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),

      // Patrimônio
      supabase.from('assets')
        .select('current_value')
        .eq('user_id', userId),

      // Assinaturas ativas (ordenadas por dia de cobrança)
      supabase.from('subscriptions')
        .select('name, amount, billing_day')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('billing_day', { ascending: true }),

      // Metas não concluídas
      supabase.from('goals')
        .select('name, current_amount, target_amount')
        .eq('user_id', userId)
        .eq('is_completed', false)
        .order('created_at', { ascending: true }),
    ]);

    // ---- Indicadores ----
    const cycleIncome = (incomesRes.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
    const cycleExpense = (expensesRes.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
    const cycleSavings = cycleIncome - cycleExpense;
    const savingsRate = cycleIncome > 0 ? cycleSavings / cycleIncome : 0;
    const totalInvested = (assetsRes.data ?? []).reduce((s, r) => s + Number(r.current_value), 0);
    const netWorth = totalInvested; // evolui quando adicionarmos passivos
    const balance = cycleIncome - cycleExpense; // simplificado; o saldo real virá com histórico

    // ---- Despesas por categoria (para o gráfico de rosca) ----
    const categoryMap = {};
    for (const exp of expensesRes.data ?? []) {
      const name = exp.categories?.name ?? 'Outros';
      const color = exp.categories?.color ?? '#94a3b8';
      if (!categoryMap[name]) categoryMap[name] = { name, color, total: 0 };
      categoryMap[name].total += Number(exp.amount);
    }
    const expensesByCategory = Object.values(categoryMap).sort((a, b) => b.total - a.total);

    // ---- Parcelamentos ativos ----
    const activeInstallments = (installmentsRes.data ?? [])
      .map(inst => {
        const payments = inst.installment_payments ?? [];
        const paid = payments.filter(p => p.status === 'paid').length;
        const total = inst.installments_count;
        const remaining = payments.filter(p => p.status !== 'paid');
        const monthlyAmount = remaining.length > 0 ? Number(remaining[0].amount) : 0;
        const progress = Math.round((paid / total) * 100);
        return { ...inst, paid, total, monthlyAmount, progress };
      })
      .filter(inst => inst.paid < inst.total); // apenas com parcelas pendentes

    return {
      data: {
        cycleLabel: label,
        balance,
        cycleIncome,
        cycleExpense,
        cycleSavings,
        savingsRate,
        totalInvested,
        netWorth,
        expensesByCategory,
        activeInstallments,
        upcomingSubscriptions: subscriptionsRes.data ?? [],
        goals: goalsRes.data ?? [],
      },
      error: null,
    };

  } catch (err) {
    console.error('[dashboard.service] erro:', err);
    return { data: null, error: err.message };
  }
}
