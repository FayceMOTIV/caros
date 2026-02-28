/**
 * CarOS — Dashboard
 */

import { icon } from '../constants/icons.js';
import { formatEur } from '../services/utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Tableau de bord</h1>
      <p class="text-sm text-gray-500">Bienvenue sur CarOS</p>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <div class="stat-card">
        <span class="stat-label">Clients</span>
        <span class="stat-value" id="stat-clients">0</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">RDV aujourd'hui</span>
        <span class="stat-value" id="stat-rdv">0</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Factures en attente</span>
        <span class="stat-value" id="stat-factures">0</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">CA du mois</span>
        <span class="stat-value" id="stat-ca">${formatEur(0)}</span>
      </div>
    </div>

    <!-- Quick actions -->
    <div class="card">
      <h2 class="text-lg font-medium mb-4">Actions rapides</h2>
      <div class="flex flex-wrap gap-3">
        <a href="#clients" class="btn-primary">
          ${icon('plus', 16)}
          Nouveau client
        </a>
        <a href="#rdv" class="btn-secondary">
          ${icon('calendar', 16)}
          Planifier un RDV
        </a>
        <a href="#factures" class="btn-secondary">
          ${icon('file-text', 16)}
          Créer une facture
        </a>
        <a href="#assistant" class="btn-secondary">
          ${icon('message-circle', 16)}
          Assistant IA
        </a>
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load stats from Firestore
}
