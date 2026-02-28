/**
 * CarOS — Configuration centrale
 */

export const APP_NAME = 'CarOS';
export const APP_VERSION = 'v1';
export const APP_TITLE = 'CarOS — L\'assistant IA pour garagistes';

// Navigation routes
export const ROUTES = [
  { id: 'dashboard', label: 'Tableau de bord', icon: 'home' },
  { id: 'clients', label: 'Clients', icon: 'users' },
  { id: 'rdv', label: 'Rendez-vous', icon: 'calendar' },
  { id: 'factures', label: 'Factures', icon: 'file-text' },
  { id: 'rentabilite', label: 'Rentabilité', icon: 'bar-chart' },
  { id: 'assistant', label: 'Assistant IA', icon: 'message-circle' },
  { id: 'settings', label: 'Paramètres', icon: 'settings' },
];

// Firebase config — à remplir avec les vrais credentials
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: 'caros-prod.firebaseapp.com',
  projectId: 'caros-prod',
  storageBucket: 'caros-prod.appspot.com',
  messagingSenderId: '',
  appId: '',
};
