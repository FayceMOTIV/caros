/**
 * CarOS — Rendez-vous
 */

import { icon } from '../constants/icons.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Rendez-vous</h1>
      <button id="btn-add-rdv" class="btn-primary">
        ${icon('plus', 16)}
        <span class="hidden sm:inline">Nouveau RDV</span>
      </button>
    </div>

    <!-- Filters -->
    <div class="flex gap-2 mb-4">
      <button class="btn-secondary text-xs" data-filter="today">Aujourd'hui</button>
      <button class="btn-secondary text-xs" data-filter="week">Cette semaine</button>
      <button class="btn-secondary text-xs" data-filter="all">Tous</button>
    </div>

    <div id="rdv-list" class="space-y-2">
      <div class="empty-state">
        <div class="empty-icon">${icon('calendar', 48, 'text-gray-300')}</div>
        <p class="empty-text">Aucun rendez-vous planifié.</p>
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load RDV from Firestore, wire up filters + add button
}
