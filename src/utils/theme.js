const THEME_STORAGE_KEY = 'finanly.theme';
const THEMES = new Set(['light', 'dark']);

function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredTheme() {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.has(storedTheme) ? storedTheme : null;
  } catch {
    return null;
  }
}

export function getCurrentTheme() {
  const theme = document.documentElement.dataset.theme || getStoredTheme() || getSystemTheme();
  return THEMES.has(theme) ? theme : 'light';
}

export function applyTheme(theme) {
  const nextTheme = THEMES.has(theme) ? theme : getSystemTheme();
  document.documentElement.dataset.theme = nextTheme;
  window.dispatchEvent(new CustomEvent('finanly:themechange', { detail: { theme: nextTheme } }));
  return nextTheme;
}

export function setTheme(theme) {
  const nextTheme = applyTheme(theme);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch {
    // Preference persistence is progressive enhancement.
  }

  return nextTheme;
}

export function toggleTheme() {
  return setTheme(getCurrentTheme() === 'dark' ? 'light' : 'dark');
}

export function syncThemeWithSystemPreference() {
  applyTheme(getStoredTheme() || getSystemTheme());

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!getStoredTheme()) applyTheme(getSystemTheme());
  });
}
