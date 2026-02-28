/**
 * CarOS — Rentabilité
 */

import { formatEur } from '../services/utils.js';

export function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Rentabilité</h1>
      <select id="period-select" class="input w-auto">
        <option value="month">Ce mois</option>
        <option value="quarter">Ce trimestre</option>
        <option value="year">Cette année</option>
      </select>
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <div class="stat-card">
        <span class="stat-label">Chiffre d'affaires</span>
        <span class="stat-value" id="kpi-ca">${formatEur(0)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Charges</span>
        <span class="stat-value" id="kpi-charges">${formatEur(0)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Bénéfice net</span>
        <span class="stat-value" id="kpi-benefice">${formatEur(0)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Marge</span>
        <span class="stat-value" id="kpi-marge">0 %</span>
      </div>
    </div>

    <!-- Chart placeholder -->
    <div class="card">
      <h2 class="text-lg font-medium mb-4">Évolution mensuelle</h2>
      <div id="chart-container" class="h-64 flex items-center justify-center text-gray-400 text-sm">
        Graphique à venir
      </div>
    </div>
  `;
}

export function init() {
  // TODO: Load financial data from Firestore, render chart
}
