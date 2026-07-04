-- ============================================================================
-- FINANLY — SCHEMA SQL COMPLETO (V1)
-- ============================================================================
-- Banco: Supabase (PostgreSQL)
-- Convenções:
--   - Todas as tabelas de domínio têm user_id referenciando auth.users(id)
--   - RLS habilitado em 100% das tabelas
--   - Timestamps em UTC (timestamptz), created_at/updated_at em tudo
--   - Moeda armazenada em NUMERIC(14,2) — nunca float
--   - IDs em UUID (default gen_random_uuid())
-- ============================================================================

-- ----------------------------------------------------------------------------
-- EXTENSÕES
-- ----------------------------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- ----------------------------------------------------------------------------
-- FUNÇÃO UTILITÁRIA: updated_at automático
-- ----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
-- Estende auth.users com dados de perfil próprios da aplicação.
-- Criado automaticamente via trigger quando um usuário se cadastra.

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  currency text not null default 'BRL',
  locale text not null default 'pt-BR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- Cria profile automaticamente ao registrar usuário no Supabase Auth
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================================
-- 2. USER_CYCLE_SETTINGS
-- ============================================================================
-- Histórico de configurações de ciclo financeiro do usuário.
-- IMPORTANTE: nunca fazemos UPDATE no registro vigente — sempre INSERT de uma
-- nova linha com valid_from = data de hoje. Isso garante que mudanças de ciclo
-- só afetam o futuro, e o histórico de ciclos passados fica intacto para
-- cálculos retroativos corretos (dashboard de meses anteriores, relatórios).
--
-- "Ciclo vigente em uma data D" = a linha com maior valid_from que seja <= D.

create table user_cycle_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cycle_type text not null check (cycle_type in ('monthly', 'weekly', 'biweekly', 'custom')),
  payday_1 smallint check (payday_1 between 1 and 31),
  payday_2 smallint check (payday_2 between 1 and 31), -- usado em biweekly/custom
  custom_days_length smallint check (custom_days_length > 0), -- usado quando cycle_type = 'custom'
  valid_from date not null default current_date,
  created_at timestamptz not null default now()
);

create index idx_user_cycle_settings_user_valid
  on user_cycle_settings (user_id, valid_from desc);

-- Garante que não existam duas configs com a mesma valid_from para o mesmo usuário
create unique index uq_user_cycle_settings_user_date
  on user_cycle_settings (user_id, valid_from);

-- ============================================================================
-- 3. CATEGORIES
-- ============================================================================
-- Categorias padrão do sistema (user_id IS NULL) + categorias customizadas
-- por usuário (user_id = auth.uid()).

create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade, -- NULL = categoria padrão do sistema
  name text not null,
  type text not null check (type in ('income', 'expense')),
  icon text, -- nome do ícone (ex: bootstrap-icons class)
  color text, -- hex color para gráficos
  is_system boolean not null default false,
  created_at timestamptz not null default now(),

  constraint uq_categories_user_name_type unique (user_id, name, type)
);

create index idx_categories_user_type on categories (user_id, type);

-- ============================================================================
-- 4. INCOMES (Receitas)
-- ============================================================================

create table incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  description text not null,
  amount numeric(14,2) not null check (amount > 0),
  income_date date not null,
  is_recurring boolean not null default false,
  recurrence_interval text check (recurrence_interval in ('weekly', 'monthly', 'yearly')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_incomes_recurrence check (
    (is_recurring = false and recurrence_interval is null)
    or (is_recurring = true and recurrence_interval is not null)
  )
);

create trigger trg_incomes_updated_at
  before update on incomes
  for each row execute function set_updated_at();

create index idx_incomes_user_date on incomes (user_id, income_date desc);
create index idx_incomes_user_category on incomes (user_id, category_id);
create index idx_incomes_user_recurring on incomes (user_id) where is_recurring = true;

-- ============================================================================
-- 5. EXPENSES (Despesas)
-- ============================================================================

create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  description text not null,
  amount numeric(14,2) not null check (amount > 0),
  expense_date date not null,
  is_recurring boolean not null default false,
  recurrence_interval text check (recurrence_interval in ('weekly', 'monthly', 'yearly')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint chk_expenses_recurrence check (
    (is_recurring = false and recurrence_interval is null)
    or (is_recurring = true and recurrence_interval is not null)
  )
);

create trigger trg_expenses_updated_at
  before update on expenses
  for each row execute function set_updated_at();

create index idx_expenses_user_date on expenses (user_id, expense_date desc);
create index idx_expenses_user_category on expenses (user_id, category_id);
create index idx_expenses_user_recurring on expenses (user_id) where is_recurring = true;

-- ============================================================================
-- 6. INSTALLMENTS (Parcelamentos) + INSTALLMENT_PAYMENTS
-- ============================================================================
-- installments = a "compra parcelada" (cabeçalho)
-- installment_payments = cada parcela individual gerada automaticamente

create table installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  description text not null,
  total_amount numeric(14,2) not null check (total_amount > 0),
  installments_count smallint not null check (installments_count > 0),
  purchase_date date not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_installments_updated_at
  before update on installments
  for each row execute function set_updated_at();

create index idx_installments_user on installments (user_id, purchase_date desc);

create table installment_payments (
  id uuid primary key default gen_random_uuid(),
  installment_id uuid not null references installments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, -- desnormalizado para RLS direto
  installment_number smallint not null check (installment_number > 0),
  amount numeric(14,2) not null check (amount > 0),
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),

  constraint uq_installment_payment_number unique (installment_id, installment_number)
);

create index idx_installment_payments_user_due on installment_payments (user_id, due_date);
create index idx_installment_payments_installment on installment_payments (installment_id);
create index idx_installment_payments_status on installment_payments (user_id, status);

-- Função: gera as parcelas automaticamente ao criar um installment
-- Regra simples: divide total_amount em N parcelas iguais (ajusta centavos
-- na última parcela para fechar o total exato), uma por mês a partir de purchase_date.
create or replace function generate_installment_payments()
returns trigger as $$
declare
  base_amount numeric(14,2);
  last_amount numeric(14,2);
  i smallint;
begin
  base_amount := round(new.total_amount / new.installments_count, 2);
  last_amount := new.total_amount - (base_amount * (new.installments_count - 1));

  for i in 1..new.installments_count loop
    insert into installment_payments (
      installment_id, user_id, installment_number, amount, due_date, status
    ) values (
      new.id,
      new.user_id,
      i,
      case when i = new.installments_count then last_amount else base_amount end,
      (new.purchase_date + (interval '1 month' * i))::date,
      'pending'
    );
  end loop;

  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_generate_installment_payments
  after insert on installments
  for each row execute function generate_installment_payments();

-- ============================================================================
-- 7. GOALS (Metas financeiras) + GOAL_CONTRIBUTIONS
-- ============================================================================

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0 check (current_amount >= 0),
  monthly_contribution numeric(14,2) check (monthly_contribution >= 0),
  target_date date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_goals_updated_at
  before update on goals
  for each row execute function set_updated_at();

create index idx_goals_user on goals (user_id, is_completed);

create table goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  contribution_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index idx_goal_contributions_goal on goal_contributions (goal_id, contribution_date desc);
create index idx_goal_contributions_user on goal_contributions (user_id);

-- Mantém goals.current_amount sincronizado automaticamente com a soma dos aportes
create or replace function recalc_goal_current_amount()
returns trigger as $$
declare
  target_goal_id uuid;
begin
  target_goal_id := coalesce(new.goal_id, old.goal_id);

  update goals
  set current_amount = (
    select coalesce(sum(amount), 0)
    from goal_contributions
    where goal_id = target_goal_id
  ),
  is_completed = (
    select coalesce(sum(amount), 0) >= target_amount
    from goal_contributions
    where goal_id = target_goal_id
  )
  where id = target_goal_id;

  return null;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_goal_contributions_after_change
  after insert or update or delete on goal_contributions
  for each row execute function recalc_goal_current_amount();

-- ============================================================================
-- 8. ASSETS (Patrimônio)
-- ============================================================================

create table assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  asset_type text not null check (asset_type in (
    'checking_account', 'savings', 'cdb', 'treasury', 'stocks',
    'etf', 'crypto', 'fgts', 'other'
  )),
  current_value numeric(14,2) not null default 0 check (current_value >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_assets_updated_at
  before update on assets
  for each row execute function set_updated_at();

create index idx_assets_user_type on assets (user_id, asset_type);

-- ============================================================================
-- 9. SUBSCRIPTIONS (Assinaturas)
-- ============================================================================

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name text not null,
  amount numeric(14,2) not null check (amount > 0),
  billing_day smallint not null check (billing_day between 1 and 31),
  is_active boolean not null default true,
  started_at date not null default current_date,
  canceled_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_subscriptions_updated_at
  before update on subscriptions
  for each row execute function set_updated_at();

create index idx_subscriptions_user_active on subscriptions (user_id, is_active);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
-- Regra geral: usuário só vê/edita as próprias linhas (user_id = auth.uid()).
-- Exceção: categories permite leitura de categorias do sistema (user_id IS NULL)
-- por qualquer usuário autenticado, além das próprias.

alter table profiles enable row level security;
alter table user_cycle_settings enable row level security;
alter table categories enable row level security;
alter table incomes enable row level security;
alter table expenses enable row level security;
alter table installments enable row level security;
alter table installment_payments enable row level security;
alter table goals enable row level security;
alter table goal_contributions enable row level security;
alter table assets enable row level security;
alter table subscriptions enable row level security;

-- ---- PROFILES ----
create policy "profiles_select_own" on profiles
  for select using (auth.uid() = id);

create policy "profiles_update_own" on profiles
  for update using (auth.uid() = id);
-- Sem policy de insert/delete: profile é criado só via trigger handle_new_user (security definer).

-- ---- USER_CYCLE_SETTINGS ----
create policy "cycle_settings_select_own" on user_cycle_settings
  for select using (auth.uid() = user_id);

create policy "cycle_settings_insert_own" on user_cycle_settings
  for insert with check (auth.uid() = user_id);

-- Sem update/delete: histórico é imutável por design (sempre INSERT de nova linha).

-- ---- CATEGORIES ----
create policy "categories_select_own_or_system" on categories
  for select using (user_id is null or auth.uid() = user_id);

create policy "categories_insert_own" on categories
  for insert with check (auth.uid() = user_id);

create policy "categories_update_own" on categories
  for update using (auth.uid() = user_id and is_system = false);

create policy "categories_delete_own" on categories
  for delete using (auth.uid() = user_id and is_system = false);

-- ---- INCOMES ----
create policy "incomes_select_own" on incomes for select using (auth.uid() = user_id);
create policy "incomes_insert_own" on incomes for insert with check (auth.uid() = user_id);
create policy "incomes_update_own" on incomes for update using (auth.uid() = user_id);
create policy "incomes_delete_own" on incomes for delete using (auth.uid() = user_id);

-- ---- EXPENSES ----
create policy "expenses_select_own" on expenses for select using (auth.uid() = user_id);
create policy "expenses_insert_own" on expenses for insert with check (auth.uid() = user_id);
create policy "expenses_update_own" on expenses for update using (auth.uid() = user_id);
create policy "expenses_delete_own" on expenses for delete using (auth.uid() = user_id);

-- ---- INSTALLMENTS ----
create policy "installments_select_own" on installments for select using (auth.uid() = user_id);
create policy "installments_insert_own" on installments for insert with check (auth.uid() = user_id);
create policy "installments_update_own" on installments for update using (auth.uid() = user_id);
create policy "installments_delete_own" on installments for delete using (auth.uid() = user_id);

-- ---- INSTALLMENT_PAYMENTS ----
-- Insert não é exposto ao client: parcelas são geradas só pelo trigger (security definer).
create policy "installment_payments_select_own" on installment_payments
  for select using (auth.uid() = user_id);

create policy "installment_payments_update_own" on installment_payments
  for update using (auth.uid() = user_id); -- necessário para marcar como "paga"

-- ---- GOALS ----
create policy "goals_select_own" on goals for select using (auth.uid() = user_id);
create policy "goals_insert_own" on goals for insert with check (auth.uid() = user_id);
create policy "goals_update_own" on goals for update using (auth.uid() = user_id);
create policy "goals_delete_own" on goals for delete using (auth.uid() = user_id);

-- ---- GOAL_CONTRIBUTIONS ----
create policy "goal_contributions_select_own" on goal_contributions for select using (auth.uid() = user_id);
create policy "goal_contributions_insert_own" on goal_contributions for insert with check (auth.uid() = user_id);
create policy "goal_contributions_update_own" on goal_contributions for update using (auth.uid() = user_id);
create policy "goal_contributions_delete_own" on goal_contributions for delete using (auth.uid() = user_id);

-- ---- ASSETS ----
create policy "assets_select_own" on assets for select using (auth.uid() = user_id);
create policy "assets_insert_own" on assets for insert with check (auth.uid() = user_id);
create policy "assets_update_own" on assets for update using (auth.uid() = user_id);
create policy "assets_delete_own" on assets for delete using (auth.uid() = user_id);

-- ---- SUBSCRIPTIONS ----
create policy "subscriptions_select_own" on subscriptions for select using (auth.uid() = user_id);
create policy "subscriptions_insert_own" on subscriptions for insert with check (auth.uid() = user_id);
create policy "subscriptions_update_own" on subscriptions for update using (auth.uid() = user_id);
create policy "subscriptions_delete_own" on subscriptions for delete using (auth.uid() = user_id);
