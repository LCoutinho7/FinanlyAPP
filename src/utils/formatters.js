// ============================================================================
// utils/formatters.js
// ============================================================================
// Funções de formatação de valores para exibição na UI.
// Sempre usar estas funções em vez de formatar inline no HTML.
// ============================================================================

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
});

const PERCENT_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC', // evita shift de fuso em datas do banco (tipo date sem hora)
});

const DATE_SHORT_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * Formata um número como moeda brasileira (R$ 1.234,56).
 * @param {number} value
 */
export function formatCurrency(value) {
  return CURRENCY_FORMATTER.format(value ?? 0);
}

/**
 * Formata um número como percentual (0.1234 → "12,3%").
 * @param {number} value — valor entre 0 e 1
 */
export function formatPercent(value) {
  return PERCENT_FORMATTER.format(value ?? 0);
}

/**
 * Formata uma string de data ISO (YYYY-MM-DD) para DD/MM/AAAA.
 * @param {string} isoDate
 */
export function formatDate(isoDate) {
  if (!isoDate) return '—';
  return DATE_FORMATTER.format(new Date(isoDate));
}

/**
 * Formata uma string de data ISO para "12 jan", "05 fev", etc.
 * @param {string} isoDate
 */
export function formatDateShort(isoDate) {
  if (!isoDate) return '—';
  return DATE_SHORT_FORMATTER.format(new Date(isoDate));
}

/**
 * Retorna a data de hoje no formato YYYY-MM-DD (para inputs date e queries).
 */
export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
