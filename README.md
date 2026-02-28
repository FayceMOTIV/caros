# CarOS

**L'assistant IA pour garagistes.**

## Stack

- **Frontend** : Vite + Tailwind CSS (vanilla JS, modules ES)
- **Backend** : Firebase (Auth, Firestore, Hosting, Cloud Functions)
- **IA** : Claude API (via proxy sécurisé)

## Structure

```
src/
  app/          → Point d'entrée, router, styles
  components/   → Pages (dashboard, clients, rdv, factures, rentabilité, assistant, settings)
  hooks/        → Logique réutilisable (auth, etc.)
  services/     → Firebase, utilitaires
  stores/       → State management
  constants/    → Config, icônes
functions/      → Cloud Functions Firebase
public/         → Assets statiques
```

## Développement

```bash
npm install
npm run dev
```

## Déploiement

```bash
npm run deploy
```

## Licence

Propriétaire — Tous droits réservés.
