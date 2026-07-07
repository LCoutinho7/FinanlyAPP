// ============================================================================
// components/sidebar/sidebar.js
// ============================================================================
// Injeta a sidebar em qualquer página interna e gerencia:
//   - item ativo (baseado na URL atual)
//   - toggle mobile (overlay + gaveta)
//   - logout
//
// Uso em qualquer página interna:
//   import { initSidebar } from '../../components/sidebar/sidebar.js';
//   await initSidebar();
// ============================================================================

import { signOut } from '../../services/auth.service.js';
import { getCurrentTheme, syncThemeWithSystemPreference, toggleTheme } from '../../utils/theme.js';

const NAV_ITEMS = [
  { href: '/src/pages/dashboard/index.html',     icon: 'bi-house',           label: 'Dashboard' },
  { href: '/src/pages/incomes/index.html',       icon: 'bi-arrow-down-circle', label: 'Receitas' },
  { href: '/src/pages/expenses/index.html',      icon: 'bi-arrow-up-circle',  label: 'Despesas' },
  { href: '/src/pages/installments/index.html',  icon: 'bi-credit-card',      label: 'Parcelamentos' },
  { href: '/src/pages/goals/index.html',         icon: 'bi-bullseye',         label: 'Metas' },
  { href: '/src/pages/assets/index.html',        icon: 'bi-safe',             label: 'Patrimônio' },
  { href: '/src/pages/subscriptions/index.html', icon: 'bi-arrow-repeat',     label: 'Assinaturas' },
];

function buildSidebarHTML() {
  const currentPath = window.location.pathname;
  const currentTheme = getCurrentTheme();
  const isDark = currentTheme === 'dark';

  const navLinks = NAV_ITEMS.map(({ href, icon, label }) => {
    const isActive = currentPath === href || currentPath.startsWith(href.replace('/index.html', ''));
    return `
      <a href="${href}" class="sidebar-link${isActive ? ' active' : ''}">
        <i class="bi ${icon} sidebar-link-icon"></i>
        <span class="sidebar-link-label">${label}</span>
      </a>`;
  }).join('');

  return `
    <aside id="sidebar" class="sidebar" role="navigation" aria-label="Menu principal">
      <div class="sidebar-header">
        <a href="/src/pages/dashboard/index.html" class="sidebar-logo">Finanly</a>
        <button id="sidebar-close" class="sidebar-close-btn d-lg-none" aria-label="Fechar menu">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <nav class="sidebar-nav">
        ${navLinks}
      </nav>

      <div class="sidebar-footer">
        <button type="button" class="sidebar-link theme-toggle" data-theme-toggle aria-pressed="${isDark}" aria-label="Alternar modo escuro">
          <i class="bi ${isDark ? 'bi-sun' : 'bi-moon'} sidebar-link-icon" data-theme-toggle-icon></i>
          <span class="sidebar-link-label" data-theme-toggle-label>${isDark ? 'Modo claro' : 'Modo escuro'}</span>
        </button>
        <a href="/src/pages/settings/index.html" class="sidebar-link${window.location.pathname.includes('/settings/') ? ' active' : ''}">
          <i class="bi bi-gear sidebar-link-icon"></i>
          <span class="sidebar-link-label">Configurações</span>
        </a>
        <button id="logout-btn" class="sidebar-link sidebar-logout-btn">
          <i class="bi bi-box-arrow-left sidebar-link-icon"></i>
          <span class="sidebar-link-label">Sair</span>
        </button>
      </div>
    </aside>

    <div id="sidebar-overlay" class="sidebar-overlay d-lg-none"></div>
  `;
}

function buildTopbarHTML() {
  const currentTheme = getCurrentTheme();
  const isDark = currentTheme === 'dark';

  return `
    <header class="topbar d-lg-none">
      <button id="sidebar-open" class="topbar-menu-btn" aria-label="Abrir menu">
        <i class="bi bi-list"></i>
      </button>
      <span class="topbar-logo">Finanly</span>
      <button type="button" class="topbar-theme-btn" data-theme-toggle aria-pressed="${isDark}" aria-label="Alternar modo escuro">
        <i class="bi ${isDark ? 'bi-sun' : 'bi-moon'}" data-theme-toggle-icon></i>
      </button>
    </header>
  `;
}

function buildOfflineBannerHTML() {
  return `<div id="offline-banner" class="offline-banner">
    <i class="bi bi-wifi-off me-2"></i>Você está offline. Verifique sua conexão.
  </div>`;
}

function attachEvents() {
  function updateThemeToggleUI(theme) {
    const isDark = theme === 'dark';

    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro');
    });

    document.querySelectorAll('[data-theme-toggle-icon]').forEach((icon) => {
      icon.classList.toggle('bi-moon', !isDark);
      icon.classList.toggle('bi-sun', isDark);
    });

    document.querySelectorAll('[data-theme-toggle-label]').forEach((label) => {
      label.textContent = isDark ? 'Modo claro' : 'Modo escuro';
    });
  }

  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => updateThemeToggleUI(toggleTheme()));
  });

  window.addEventListener('finanly:themechange', (event) => {
    updateThemeToggleUI(event.detail.theme);
  });

  updateThemeToggleUI(getCurrentTheme());

  // Mobile: abrir sidebar
  document.getElementById('sidebar-open')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('visible');
    document.body.style.overflow = 'hidden';
  });

  // Mobile: fechar sidebar pelo botão X
  document.getElementById('sidebar-close')?.addEventListener('click', closeSidebar);

  // Mobile: fechar sidebar clicando no overlay
  document.getElementById('sidebar-overlay')?.addEventListener('click', closeSidebar);

  // Logout
  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await signOut();
    window.location.href = '/src/pages/auth/login.html';
  });

  // Detector de conexão offline/online
  function updateOnlineStatus() {
    const banner = document.getElementById('offline-banner');
    if (!banner) return;
    banner.classList.toggle('visible', !navigator.onLine);
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('visible');
  document.body.style.overflow = '';
}

/**
 * Injeta sidebar, topbar mobile e banner offline no DOM.
 * Chamar no topo de cada página interna, após requireAuth().
 */
export function initSidebar() {
  syncThemeWithSystemPreference();

  // Wrapper raiz esperado no HTML da página: <div id="app"></div>
  const app = document.getElementById('app');
  if (!app) {
    console.error('[sidebar] Elemento #app não encontrado. Adicione <div id="app"></div> no HTML.');
    return;
  }

  // Injeta antes do conteúdo já existente em #app
  app.insertAdjacentHTML('afterbegin', buildOfflineBannerHTML() + buildTopbarHTML() + buildSidebarHTML());

  attachEvents();
}
