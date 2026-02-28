/**
 * CarOS — Utility functions
 */

/**
 * Escape HTML to prevent XSS
 */
export function escHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Format a number as currency (EUR)
 */
export function formatEur(n) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(n || 0);
}

/**
 * Format a date string
 */
export function formatDate(str) {
  if (!str) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(str));
}

/**
 * Format a date with time
 */
export function formatDateTime(str) {
  if (!str) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(str));
}

/**
 * Generate a short ID
 */
export function shortId() {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Debounce a function
 */
export function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

/**
 * Show a toast notification
 */
export function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast-${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  });
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(1rem)';
    setTimeout(() => el.remove(), 300);
  }, 3000);
}
