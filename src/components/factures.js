/**
 * CarOS — Factures
 */

import { icon } from '../constants/icons.js';
import { formatEur } from '../services/utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Factures</h1>
      <button id="btn-add-facture" class="btn-primary">
        ${icon('plus', 16)}
        <span class="hidden sm:inline">Nouvelle facture</span>
      </button>
    </div>

    <!-- Summary -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <div class="stat-card">
        <span class="stat-label">Total payé</span>
        <span class="stat-value text-green-600" id="total-paye">${formatEur(0)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">En attente</span>
        <span class="stat-value text-yellow-600" id="total-attente">${formatEur(0)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">En retard</span>
        <span class="stat-value text-red-600" id="total-retard">${formatEur(0)}</span>
      </div>
    </div>

    <div id="factures-list">
      <div class="empty-state">
        <div class="empty-icon">${icon('file-text', 48, 'text-gray-300')}</div>
        <p class="empty-text">Aucune facture créée.</p>
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load factures from Firestore, wire up add button
}
