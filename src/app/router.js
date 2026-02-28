/**
 * CarOS — Client-side router (hash-based)
 */

import { ROUTES } from '../constants/config.js';
import { icon } from '../constants/icons.js';
import { getState, setState } from '../stores/store.js';

// ── Page modules (lazy loaded) ──
const pageModules = {
  dashboard: () => import('../components/dashboard.js'),
  clients: () => import('../components/clients.js'),
  rdv: () => import('../components/rdv.js'),
  factures: () => import('../components/factures.js'),
  rentabilite: () => import('../components/rentabilite.js'),
  assistant: () => import('../components/assistant.js'),
  settings: () => import('../components/settings.js'),
};

// ── Render navigation ──
function renderNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;

  const { currentPage } = getState();

  nav.innerHTML = ROUTES.map(
    (r) => `
    <a class="nav-item ${r.id === currentPage ? 'active' : ''}"
       href="#${r.id}"
       data-page="${r.id}">
      ${icon(r.icon, 20)}
      <span>${r.label}</span>
    </a>
  `
  ).join('');
}

// ── Navigate to a page ──
async function navigate(pageId) {
  const route = ROUTES.find((r) => r.id === pageId);
  if (!route) return navigate('dashboard');

  setState({ currentPage: pageId });
  renderNav();

  const page = document.getElementById('page');
  if (!page) return;

  // Show loading state
  page.innerHTML = `
    <div class="flex items-center justify-center h-64">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
    </div>
  `;

  try {
    const mod = await pageModules[pageId]();
    if (mod.render) {
      page.innerHTML = '';
      mod.render(page);
    }
    if (mod.init) {
      mod.init();
    }
  } catch (err) {
    console.error(`[CarOS] Failed to load page: ${pageId}`, err);
    page.innerHTML = `
      <div class="empty-state">
        <p class="empty-text">Erreur de chargement de la page.</p>
      </div>
    `;
  }
}

// ── Init router ──
export function initRouter() {
  // Hash change
  window.addEventListener('hashchange', () => {
    const hash = location.hash.slice(1) || 'dashboard';
    navigate(hash);
  });

  // Initial route
  const initial = location.hash.slice(1) || 'dashboard';
  navigate(initial);

  // Mobile menu toggle
  const toggle = document.getElementById('menu-toggle');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');

  if (toggle && sidebar && overlay) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('hidden');
      sidebar.classList.toggle('fixed');
      sidebar.classList.toggle('inset-y-0');
      sidebar.classList.toggle('left-0');
      sidebar.classList.toggle('z-50');
      overlay.classList.toggle('hidden');
    });

    overlay.addEventListener('click', () => {
      sidebar.classList.add('hidden');
      sidebar.classList.remove('fixed', 'inset-y-0', 'left-0', 'z-50');
      overlay.classList.add('hidden');
    });
  }
}
