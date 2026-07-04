-- ============================================================================
-- FINANLY — SEED INICIAL
-- ============================================================================
-- Categorias padrão do sistema (user_id = NULL, visíveis a todos os usuários).
-- Rodar uma única vez, após o schema (001_schema.sql).
-- ============================================================================

insert into categories (user_id, name, type, icon, color, is_system) values
  -- Receitas
  (null, 'Salário',        'income', 'bi-cash-stack',       '#16a34a', true),
  (null, 'Freelance',      'income', 'bi-laptop',            '#0ea5e9', true),
  (null, 'PJ',             'income', 'bi-briefcase',         '#6366f1', true),
  (null, 'Investimentos',  'income', 'bi-graph-up-arrow',    '#22c55e', true),
  (null, 'Outros',         'income', 'bi-three-dots',        '#94a3b8', true),

  -- Despesas
  (null, 'Moradia',        'expense', 'bi-house-door',       '#ef4444', true),
  (null, 'Alimentação',    'expense', 'bi-cup-straw',        '#f97316', true),
  (null, 'Transporte',     'expense', 'bi-car-front',        '#eab308', true),
  (null, 'Saúde',          'expense', 'bi-heart-pulse',      '#ec4899', true),
  (null, 'Academia',       'expense', 'bi-bicycle',          '#14b8a6', true),
  (null, 'Educação',       'expense', 'bi-book',             '#8b5cf6', true),
  (null, 'Lazer',          'expense', 'bi-controller',       '#06b6d4', true),
  (null, 'Tecnologia',     'expense', 'bi-cpu',              '#3b82f6', true),
  (null, 'Assinaturas',    'expense', 'bi-arrow-repeat',     '#a855f7', true),
  (null, 'Outros',         'expense', 'bi-three-dots',       '#94a3b8', true);
