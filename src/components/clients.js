/**
 * CarOS — Clients
 */

import { icon } from '../constants/icons.js';
import { escHtml } from '../services/utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Clients</h1>
      <div class="flex gap-2">
        <div class="relative">
          <input type="text" id="client-search" class="input pl-9" placeholder="Rechercher..." />
          <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            ${icon('search', 16, 'text-gray-400')}
          </div>
        </div>
        <button id="btn-add-client" class="btn-primary">
          ${icon('plus', 16)}
          <span class="hidden sm:inline">Ajouter</span>
        </button>
      </div>
    </div>

    <div id="clients-list" class="space-y-2">
      <div class="empty-state">
        <div class="empty-icon">${icon('users', 48, 'text-gray-300')}</div>
        <p class="empty-text">Aucun client pour l'instant.</p>
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load clients from Firestore, wire up search + add button
}
