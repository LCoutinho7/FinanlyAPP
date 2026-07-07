(function () {
  const storageKey = 'finanly.theme';
  const themes = new Set(['light', 'dark']);

  try {
    const storedTheme = localStorage.getItem(storageKey);
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const theme = themes.has(storedTheme) ? storedTheme : systemTheme;

    document.documentElement.dataset.theme = theme;
  } catch {
    document.documentElement.dataset.theme = 'light';
  }
})();
