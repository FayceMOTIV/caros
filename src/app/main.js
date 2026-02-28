/**
 * CarOS v1 — Point d'entrée
 * L'assistant IA pour garagistes
 */

import { initRouter } from './router.js';

// Boot
document.addEventListener('DOMContentLoaded', () => {
  console.log('[CarOS] v1 — Démarrage');
  initRouter();
});
