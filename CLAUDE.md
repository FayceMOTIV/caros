# CarOS — Documentation technique

## Vue d'ensemble
CarOS est un SaaS B2B pour garagistes indépendants avec IA intégrée (ARIA).
URL de production : https://caros-prod.web.app

## Stack technique
- **Frontend** : React 18 + Vite 6 + Tailwind CSS 3.4 + Zustand + React Router 6
- **Backend** : Firebase (Auth, Firestore, Storage, Hosting, Cloud Functions Node.js 20)
- **IA** : Anthropic Claude claude-sonnet-4-6 via Cloud Function `ariaChat`
- **Région Functions** : `europe-west1`

## Structure du projet
```
src/
  components/
    auth/         LoginPage
    layout/       Sidebar, TopBar
    pages/        Dashboard, ARIA, Clients, Devis, Factures,
                  SourcingVO, DiffusionVO, CA, Parametres
    ui/           Card, Button, Badge, Input, Spinner, Modal
  hooks/          useAuth
  services/
    firebase.js   CRUD, subscribe, uploadPhoto, httpsCallable
    aria.js       sendARIAMessage (via Cloud Function)
    publish.js    publishVehicle, deleteVehicleAd, getIntegrationStatus
  stores/
    useStore.js   Zustand store global

functions/
  index.js        Toutes les Cloud Functions
```

## Collections Firestore
Toutes les collections filtrent par `garageId == uid` :
- `garages/{uid}` — profil garage + intégrations API (credentials)
- `clients` — clients du garage
- `devis` — devis (statut: brouillon | envoye | accepte | refuse)
- `factures` — factures (statut: brouillon | envoyee | payee | impayee)
- `vehicules_vo` — stock VO (statut: recherche | negociation | disponible | vendu)
- `counters/{uid}_devis`, `{uid}_factures` — numérotation atomique

## Cloud Functions déployées (europe-west1)
| Fonction | Description |
|---|---|
| `ariaChat` | Assistant ARIA via Claude Sonnet 4.6 |
| `publishMobileDe` | Publication sur Mobile.de (Basic Auth) |
| `deleteMobileDe` | Suppression annonce Mobile.de |
| `publishMetaCatalog` | Publication catalogue véhicules Facebook/Meta |
| `deleteMetaCatalog` | Suppression annonce Meta |
| `publishAutoTraderUK` | Publication AutoTrader UK (OAuth 2.0) |
| `publishUbiflow` | Multidiffusion France via Ubiflow |
| `deleteUbiflow` | Suppression annonce Ubiflow |
| `publishOlxGroup` | Publication Otomoto/Standvirtual/Autovit (OLX) |
| `getIntegrationStatus` | Statut des intégrations configurées |
| `health` | Health check HTTP |

## Intégrations API de publication
Les credentials sont stockés dans Firestore `garages/{uid}.integrations.*` (jamais côté client).

| Plateforme | Prérequis |
|---|---|
| **Mobile.de** | Contactez service@team.mobile.de pour accès API Seller. Docs: services.mobile.de |
| **Facebook/Meta** | Business Manager + Page Access Token + Catalog ID véhicules |
| **AutoTrader UK** | Abonnement AutoTrader Retailer + demande partner.support@autotrader.co.uk |
| **Ubiflow** | Abonnement Ubiflow (~41€/mois). Couvre LeBonCoin, La Centrale, ParuVendu +10 |
| **OLX Group** | Inscription developer.olxgroup.com → Motors API. Couvre PL/PT/RO |

## Règles de développement
1. Firebase → uniquement via `src/services/firebase.js`
2. Publication annonces → uniquement via `src/services/publish.js`
3. IA → uniquement via `src/services/aria.js`
4. Les credentials API ne doivent jamais transiter côté client (gérés dans Cloud Functions)
5. `npm run build` doit passer sans erreur avant tout deploy
6. Deploy : `firebase deploy --only hosting,functions --force`

## Variables d'environnement
Côté client (`.env`): `VITE_FIREBASE_*`
Côté functions (`.env` dans `/functions`): `ANTHROPIC_API_KEY`

## Sourcing VO
- 33 sites France + 13 pays Europe (DE, GB, ES, IT, BE, NL, PT, PL, CH, AT, SE, NO, DK)
- URL builders dynamiques via `useMemo`
- Toggle France/Europe + sélecteur pays

## DiffusionVO
- **Publication directe** : 5 plateformes API (Mobile.de, Facebook, AutoTrader UK, Ubiflow, OLX Group)
- **Publication manuelle** : 12 plateformes (copie annonce + ouverture onglet)
- Les IDs d'annonces externes sont stockés dans `vehicules_vo.externalAds`
- Les annonces sont auto-générées au chargement pour les VO disponibles
