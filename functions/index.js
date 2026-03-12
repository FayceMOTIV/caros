const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https')
const { setGlobalOptions } = require('firebase-functions/v2')
const admin = require('firebase-admin')
const Anthropic = require('@anthropic-ai/sdk')
const axios = require('axios')

admin.initializeApp()
setGlobalOptions({ region: 'europe-west1' })

// ─── SYSTÈME PROMPT ARIA ─────────────────────────────────────────────────────

const SYSTEM_PROMPT = `Tu es ARIA, l'assistante IA de CarOS — le logiciel de gestion pour garagistes indépendants.
Tu aides les garagistes à piloter leur activité : devis, factures, véhicules d'occasion, clients.
Tu parles toujours en français, de façon professionnelle, concise et directement utile.
Tu analyses les données du garage fournies dans le contexte et tu réponds avec précision.
Si une information n'est pas dans le contexte, dis-le clairement plutôt que d'inventer.`

// ─── HELPERS ─────────────────────────────────────────────────────────────────

async function getIntegrations(uid) {
  const snap = await admin.firestore().doc(`garages/${uid}`).get()
  return snap.data()?.integrations || {}
}

function mapFuelMobileDe(carburant) {
  const map = {
    'Essence': 'PETROL', 'Diesel': 'DIESEL', 'Électrique': 'ELECTRIC',
    'Hybride': 'HYBRID_PETROL', 'Hybride rechargeable': 'PLUGIN_HYBRID_PETROL',
    'GPL': 'LPG', 'GNV': 'NATURAL_GAS', 'Hydrogène': 'HYDROGEN',
  }
  return map[carburant] || 'OTHER'
}

function mapGearMobileDe(transmission) {
  if (!transmission) return undefined
  return transmission.toLowerCase().includes('auto') ? 'AUTOMATIC' : 'MANUAL'
}

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────

exports.health = onRequest((req, res) => {
  res.json({ status: 'ok', service: 'CarOS', version: '2.0.0', timestamp: new Date().toISOString() })
})

// ─── ARIA — ASSISTANT IA ──────────────────────────────────────────────────────

exports.ariaChat = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentification requise')
  }

  const { message, history = [], context = {} } = request.data

  if (!message || typeof message !== 'string') {
    throw new HttpsError('invalid-argument', 'Message invalide')
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  const buildContext = (ctx) => {
    const lines = []
    if (ctx.clients?.length) {
      lines.push(`CLIENTS (${ctx.clients.length}) :`)
      ctx.clients.slice(0, 15).forEach(c => {
        lines.push(`  • ${c.nom} ${c.prenom || ''} — ${c.email || 'sans email'} — ${c.telephone || 'sans tél'}`)
      })
    }
    if (ctx.devis?.length) {
      lines.push(`\nDEVIS (${ctx.devis.length}) :`)
      ctx.devis.slice(0, 15).forEach(d => {
        lines.push(`  • ${d.numero || '?'} — ${d.clientNom || '?'} — ${d.vehicule?.marque || ''} ${d.vehicule?.modele || ''} ${d.vehicule?.immatriculation || ''} — ${d.totalTTC?.toFixed(2) || '0'}€ — ${d.statut}`)
      })
    }
    if (ctx.factures?.length) {
      lines.push(`\nFACTURES (${ctx.factures.length}) :`)
      ctx.factures.slice(0, 15).forEach(f => {
        lines.push(`  • ${f.numero || '?'} — ${f.clientNom || '?'} — ${f.totalTTC?.toFixed(2) || '0'}€ — ${f.statut}`)
      })
    }
    if (ctx.vehiculesVO?.length) {
      lines.push(`\nVÉHICULES VO (${ctx.vehiculesVO.length}) :`)
      ctx.vehiculesVO.slice(0, 15).forEach(v => {
        lines.push(`  • ${v.marque} ${v.modele} ${v.annee} — ${v.kilometrage?.toLocaleString('fr-FR') || '?'} km — ${v.statut} — Vente : ${v.prixVente?.toLocaleString('fr-FR') || '?'}€`)
      })
    }
    return lines.join('\n') || 'Aucune donnée disponible.'
  }

  const systemWithContext = `${SYSTEM_PROMPT}\n\n--- DONNÉES DU GARAGE ---\n${buildContext(context)}`

  const safeHistory = []
  const rawHistory = history.slice(-10)
  for (const msg of rawHistory) {
    if (msg.role === 'user' || msg.role === 'assistant') {
      if (safeHistory.length === 0 || safeHistory[safeHistory.length - 1].role !== msg.role) {
        safeHistory.push({ role: msg.role, content: msg.content })
      }
    }
  }

  const messages = [...safeHistory, { role: 'user', content: message }]

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemWithContext,
      messages,
    })
    return { reply: response.content[0].text }
  } catch (err) {
    console.error('Anthropic error:', err)
    throw new HttpsError('internal', 'Erreur lors de la communication avec ARIA')
  }
})

// ─── MOBILE.DE — SELLER API ──────────────────────────────────────────────────
// Docs: https://services.mobile.de/docs/seller-api.html
// Auth: HTTP Basic Auth (username:password) + sellerId
// Accès: contacter service@team.mobile.de avec numéro client

exports.publishMobileDe = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { vehicle, adText } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.mobile_de

  if (!creds?.username || !creds?.password || !creds?.sellerId) {
    throw new HttpsError('failed-precondition', 'Identifiants Mobile.de non configurés → Paramètres > Intégrations')
  }

  const authHeader = 'Basic ' + Buffer.from(`${creds.username}:${creds.password}`).toString('base64')

  const body = {
    vehicleClass: 'Car',
    condition: 'USED',
    make: vehicle.marque,
    model: vehicle.modele,
    modelDescription: `${vehicle.marque} ${vehicle.modele}`.trim(),
    mileage: vehicle.kilometrage || 0,
    ...(vehicle.annee && { firstRegistration: `${vehicle.annee}-01` }),
    fuel: mapFuelMobileDe(vehicle.caracteristiques?.carburant),
    ...(vehicle.caracteristiques?.transmission && {
      gearbox: mapGearMobileDe(vehicle.caracteristiques.transmission),
    }),
    description: adText || '',
    price: { consumerPriceGross: vehicle.prixVente || 0, currency: 'EUR', type: 'FIXED' },
    ...(vehicle.photos?.length > 0 && {
      images: vehicle.photos.slice(0, 20).map(url => ({ url })),
    }),
  }

  try {
    const resp = await axios.post(
      `https://services.mobile.de/seller-api/sellers/${creds.sellerId}/ads`,
      body,
      {
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        timeout: 15000,
      }
    )
    const adId = String(resp.data.id || resp.data.adId || '')
    return { adId, url: resp.data.link?.href || `https://www.mobile.de/voiture-occasion/${adId}` }
  } catch (err) {
    const msg = err.response?.data?.message || err.response?.data?.error || err.message
    console.error('Mobile.de publish error:', err.response?.data)
    throw new HttpsError('internal', `Mobile.de : ${msg}`)
  }
})

exports.deleteMobileDe = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { adId } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.mobile_de

  if (!creds?.username || !creds?.password || !creds?.sellerId) {
    throw new HttpsError('failed-precondition', 'Identifiants Mobile.de non configurés')
  }

  const authHeader = 'Basic ' + Buffer.from(`${creds.username}:${creds.password}`).toString('base64')

  try {
    await axios.delete(
      `https://services.mobile.de/seller-api/sellers/${creds.sellerId}/ads/${adId}`,
      { headers: { Authorization: authHeader }, timeout: 10000 }
    )
    return { success: true }
  } catch (err) {
    const msg = err.response?.data?.message || err.message
    throw new HttpsError('internal', `Mobile.de : ${msg}`)
  }
})

// ─── META / FACEBOOK — VEHICLE CATALOG API ───────────────────────────────────
// Docs: https://developers.facebook.com/docs/marketing-api/reference/product-catalog/vehicles/
// Auth: Page Access Token (via Facebook Business Manager) + Catalog ID
// Prérequis: compte Business Manager + catalogue véhicules créé

exports.publishMetaCatalog = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { vehicle, adText } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.facebook

  if (!creds?.accessToken || !creds?.catalogId) {
    throw new HttpsError('failed-precondition', 'Identifiants Facebook non configurés → Paramètres > Intégrations')
  }

  const params = new URLSearchParams()
  params.append('access_token', creds.accessToken)
  params.append('vehicle_id', vehicle.id)
  params.append('make', vehicle.marque)
  params.append('model', vehicle.modele)
  if (vehicle.annee) params.append('year', String(vehicle.annee))
  params.append('mileage', JSON.stringify({ value: vehicle.kilometrage || 0, unit: 'KM' }))
  params.append('state_of_vehicle', 'used')
  params.append('availability', 'available')
  params.append('price', `${vehicle.prixVente || 0} EUR`)
  params.append('description', (adText || '').slice(0, 5000))
  params.append('title', `${vehicle.marque} ${vehicle.modele} ${vehicle.annee || ''}`.trim())
  params.append('url', creds.listingBaseUrl || 'https://caros-prod.web.app')
  params.append('body_style', 'Unspecified')
  params.append('address', JSON.stringify({
    addr1: creds.adresse || '',
    city: creds.ville || '',
    country: 'FR',
    postal_code: creds.codePostal || '',
  }))
  if (vehicle.photos?.[0]) params.append('image[0][url]', vehicle.photos[0])
  if (vehicle.photos?.[1]) params.append('image[1][url]', vehicle.photos[1])
  if (vehicle.photos?.[2]) params.append('image[2][url]', vehicle.photos[2])

  try {
    const resp = await axios.post(
      `https://graph.facebook.com/v24.0/${creds.catalogId}/vehicles`,
      params,
      { timeout: 15000 }
    )
    const adId = String(resp.data.id || '')
    return { adId, url: `https://www.facebook.com/marketplace/item/${adId}` }
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message
    console.error('Meta publish error:', err.response?.data)
    throw new HttpsError('internal', `Facebook : ${msg}`)
  }
})

exports.deleteMetaCatalog = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { adId } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.facebook

  if (!creds?.accessToken) {
    throw new HttpsError('failed-precondition', 'Identifiants Facebook non configurés')
  }

  try {
    await axios.delete(
      `https://graph.facebook.com/v24.0/${adId}`,
      { params: { access_token: creds.accessToken }, timeout: 10000 }
    )
    return { success: true }
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message
    throw new HttpsError('internal', `Facebook : ${msg}`)
  }
})

// ─── AUTOTRADER UK — CONNECT API ──────────────────────────────────────────────
// Docs: https://developers.autotrader.co.uk/api
// Auth: OAuth 2.0 client_credentials
// Prérequis: abonnement AutoTrader Retailer actif + demande accès API

exports.publishAutoTraderUK = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { vehicle, adText } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.autotrader_uk

  if (!creds?.clientId || !creds?.clientSecret || !creds?.retailerId) {
    throw new HttpsError('failed-precondition', 'Identifiants AutoTrader UK non configurés → Paramètres > Intégrations')
  }

  // OAuth token
  let accessToken
  try {
    const tokenResp = await axios.post(
      'https://api.autotrader.co.uk/oauth/token',
      new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
    )
    accessToken = tokenResp.data.access_token
  } catch (err) {
    throw new HttpsError('unauthenticated', `AutoTrader UK auth : ${err.response?.data?.error_description || err.message}`)
  }

  const body = {
    retailer_id: creds.retailerId,
    make: vehicle.marque,
    model: vehicle.modele,
    year: vehicle.annee,
    mileage: vehicle.kilometrage,
    price: vehicle.prixVente,
    fuel_type: vehicle.caracteristiques?.carburant,
    transmission: vehicle.caracteristiques?.transmission,
    colour: vehicle.caracteristiques?.couleur,
    description: adText,
    ...(vehicle.photos?.length > 0 && { images: vehicle.photos.slice(0, 10) }),
  }

  try {
    const resp = await axios.post(
      'https://api.autotrader.co.uk/vehicles',
      body,
      {
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        timeout: 15000,
      }
    )
    const adId = String(resp.data.id || resp.data.vehicle_id || '')
    return { adId, url: resp.data.url || `https://www.autotrader.co.uk/car-details/${adId}` }
  } catch (err) {
    const msg = err.response?.data?.message || err.message
    console.error('AutoTrader UK error:', err.response?.data)
    throw new HttpsError('internal', `AutoTrader UK : ${msg}`)
  }
})

// ─── UBIFLOW — MULTIDIFFUSION FRANCE ─────────────────────────────────────────
// Agrégateur couvrant : LeBonCoin, La Centrale, ParuVendu, L'Argus,
// AutoReflex, Automobile.fr, OuestFrance Auto, VivaStreet, etc.
// Prérequis: abonnement Ubiflow (à partir de 41€/mois)
// Contact: ubiflow.net

exports.publishUbiflow = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { vehicle, adText, canaux } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.ubiflow

  if (!creds?.apiKey || !creds?.accountId) {
    throw new HttpsError('failed-precondition', 'Identifiants Ubiflow non configurés → Paramètres > Intégrations')
  }

  const body = {
    reference: vehicle.id,
    marque: vehicle.marque,
    modele: vehicle.modele,
    annee: vehicle.annee,
    kilometrage: vehicle.kilometrage,
    carburant: vehicle.caracteristiques?.carburant,
    transmission: vehicle.caracteristiques?.transmission,
    puissance: vehicle.caracteristiques?.puissance,
    couleur: vehicle.caracteristiques?.couleur,
    immatriculation: vehicle.immatriculation,
    prix: vehicle.prixVente,
    description: adText,
    photos: vehicle.photos || [],
    plateformes: canaux || ['leboncoin', 'lacentrale', 'paruvendu', 'largus', 'autoreflex'],
  }

  try {
    const resp = await axios.post(
      `https://api.ubiflow.net/v1/accounts/${creds.accountId}/listings`,
      body,
      {
        headers: { 'X-API-Key': creds.apiKey, 'Content-Type': 'application/json' },
        timeout: 20000,
      }
    )
    const adId = String(resp.data.id || resp.data.listingId || '')
    return { adId, url: resp.data.url || '' }
  } catch (err) {
    const msg = err.response?.data?.message || err.message
    console.error('Ubiflow error:', err.response?.data)
    throw new HttpsError('internal', `Ubiflow : ${msg}`)
  }
})

exports.deleteUbiflow = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { adId } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.ubiflow

  if (!creds?.apiKey || !creds?.accountId) {
    throw new HttpsError('failed-precondition', 'Identifiants Ubiflow non configurés')
  }

  try {
    await axios.delete(
      `https://api.ubiflow.net/v1/accounts/${creds.accountId}/listings/${adId}`,
      { headers: { 'X-API-Key': creds.apiKey }, timeout: 10000 }
    )
    return { success: true }
  } catch (err) {
    const msg = err.response?.data?.message || err.message
    throw new HttpsError('internal', `Ubiflow : ${msg}`)
  }
})

// ─── OLX GROUP (Otomoto / Standvirtual / Autovit) ────────────────────────────
// Docs: https://developer.olxgroup.com/products (Motors API)
// Couvre: Pologne (Otomoto), Portugal (Standvirtual), Roumanie (Autovit)

exports.publishOlxGroup = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const { vehicle, adText, country = 'pl' } = request.data
  const integrations = await getIntegrations(uid)
  const creds = integrations?.olx_group

  if (!creds?.clientId || !creds?.clientSecret) {
    throw new HttpsError('failed-precondition', 'Identifiants OLX Group non configurés → Paramètres > Intégrations')
  }

  let accessToken
  try {
    const tokenResp = await axios.post(
      'https://www.olx.pl/api/open/oauth/token',
      { grant_type: 'client_credentials', client_id: creds.clientId, client_secret: creds.clientSecret, scope: 'v2 read write' },
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    )
    accessToken = tokenResp.data.access_token
  } catch (err) {
    throw new HttpsError('unauthenticated', `OLX auth : ${err.message}`)
  }

  const countryBase = {
    pl: 'https://www.olx.pl/api/partner',
    pt: 'https://www.standvirtual.com/api/partner',
    ro: 'https://www.autovit.ro/api/partner',
  }

  const body = {
    title: `${vehicle.marque} ${vehicle.modele} ${vehicle.annee || ''}`.trim(),
    description: adText,
    price: { value: vehicle.prixVente, currency: 'EUR', negotiable: false },
    category_id: 2,
    attributes: [
      { code: 'brand', value: vehicle.marque },
      { code: 'model', value: vehicle.modele },
      ...(vehicle.annee ? [{ code: 'year', value: String(vehicle.annee) }] : []),
      ...(vehicle.kilometrage ? [{ code: 'mileage', value: String(vehicle.kilometrage) }] : []),
    ],
    photos: vehicle.photos?.slice(0, 8) || [],
  }

  try {
    const resp = await axios.post(
      `${countryBase[country] || countryBase.pl}/adverts`,
      body,
      { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, timeout: 15000 }
    )
    const adId = String(resp.data.id || '')
    return { adId, url: resp.data.url || '' }
  } catch (err) {
    const msg = err.response?.data?.message || err.message
    throw new HttpsError('internal', `OLX Group : ${msg}`)
  }
})

// ─── STATUT DES INTÉGRATIONS ──────────────────────────────────────────────────

exports.getIntegrationStatus = onCall({ region: 'europe-west1' }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentification requise')

  const uid = request.auth.uid
  const integrations = await getIntegrations(uid)

  return {
    mobile_de: {
      configured: !!(integrations.mobile_de?.username && integrations.mobile_de?.password && integrations.mobile_de?.sellerId),
      hint: integrations.mobile_de?.username || null,
    },
    facebook: {
      configured: !!(integrations.facebook?.accessToken && integrations.facebook?.catalogId),
      hint: integrations.facebook?.catalogId || null,
    },
    autotrader_uk: {
      configured: !!(integrations.autotrader_uk?.clientId && integrations.autotrader_uk?.clientSecret && integrations.autotrader_uk?.retailerId),
      hint: integrations.autotrader_uk?.retailerId || null,
    },
    ubiflow: {
      configured: !!(integrations.ubiflow?.apiKey && integrations.ubiflow?.accountId),
      hint: integrations.ubiflow?.accountId || null,
    },
    olx_group: {
      configured: !!(integrations.olx_group?.clientId && integrations.olx_group?.clientSecret),
      hint: integrations.olx_group?.clientId ? integrations.olx_group.clientId.slice(0, 8) + '...' : null,
    },
  }
})
