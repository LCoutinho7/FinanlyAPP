-- ============================================================================
-- FINANLY — 003: ROTINA AGENDADA (overdue automático)
-- ============================================================================
-- Marca automaticamente como 'overdue' qualquer installment_payment cujo
-- due_date já passou e ainda está 'pending'.
--
-- Requer a extensão pg_cron, disponível no Supabase em:
--   Database > Extensions > pg_cron (ativar antes de rodar este arquivo)
--
-- IMPORTANTE: pg_cron no Supabase roda no schema "cron" e exige permissão de
-- superuser para criar o agendamento — isso é feito automaticamente pelo
-- próprio Supabase ao ativar a extensão pela UI. Rode este SQL no SQL Editor
-- do painel Supabase (não no client da aplicação).
-- ============================================================================

create extension if not exists pg_cron with schema extensions;

-- ----------------------------------------------------------------------------
-- Função que faz a atualização em si
-- ----------------------------------------------------------------------------
create or replace function mark_overdue_installment_payments()
returns void as $$
begin
  update installment_payments
  set status = 'overdue'
  where status = 'pending'
    and due_date < current_date;
end;
$$ language plpgsql security definer set search_path = public;

-- ----------------------------------------------------------------------------
-- Agendamento: todos os dias à 01:00 (horário do servidor, UTC por padrão)
-- ----------------------------------------------------------------------------
-- Se já existir um job com esse nome (re-execução deste script), remove antes
-- de recriar. cron.unschedule(text) retorna apenas true/false e NÃO lança erro
-- quando o job não existe — seguro para rodar este arquivo várias vezes.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'finanly_mark_overdue_installments') then
    perform cron.unschedule('finanly_mark_overdue_installments');
  end if;
end;
$$;

select cron.schedule(
  'finanly_mark_overdue_installments',
  '0 1 * * *',
  $$ select mark_overdue_installment_payments(); $$
);

-- ----------------------------------------------------------------------------
-- Conferir se o job foi criado corretamente
-- ----------------------------------------------------------------------------
-- select * from cron.job where jobname = 'finanly_mark_overdue_installments';
