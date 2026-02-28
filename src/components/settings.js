/**
 * CarOS — Paramètres
 */

import { APP_NAME, APP_VERSION } from '../constants/config.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Paramètres</h1>
    </div>

    <div class="space-y-6 max-w-2xl">
      <!-- Garage info -->
      <div class="card">
        <h2 class="text-lg font-medium mb-4">Informations du garage</h2>
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Nom du garage</label>
            <input type="text" id="setting-garage-name" class="input" placeholder="Mon Garage" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Adresse</label>
            <input type="text" id="setting-address" class="input" placeholder="123 rue du Garage" />
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
              <input type="tel" id="setting-phone" class="input" placeholder="06 12 34 56 78" />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" id="setting-email" class="input" placeholder="contact@garage.fr" />
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">SIRET</label>
            <input type="text" id="setting-siret" class="input" placeholder="123 456 789 00012" />
          </div>
          <button id="btn-save-settings" class="btn-primary">Enregistrer</button>
        </div>
      </div>

      <!-- API Keys -->
      <div class="card">
        <h2 class="text-lg font-medium mb-4">Clés API</h2>
        <div class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Clé API IA</label>
            <input type="password" id="setting-api-key" class="input" placeholder="sk-..." />
            <p class="text-xs text-gray-400 mt-1">Stockée localement, jamais envoyée au serveur.</p>
          </div>
        </div>
      </div>

      <!-- About -->
      <div class="card">
        <h2 class="text-lg font-medium mb-4">À propos</h2>
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between">
            <dt class="text-gray-500">Application</dt>
            <dd class="font-medium">${APP_NAME}</dd>
          </div>
          <div class="flex justify-between">
            <dt class="text-gray-500">Version</dt>
            <dd class="font-medium">${APP_VERSION}</dd>
          </div>
        </dl>
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load settings from localStorage/Firestore, wire up save button
}
