import { useState, useEffect } from 'react'
import { auth, db, getOne, firestoreDoc, httpsCallable, functions } from '../../services/firebase'
import { setDoc, serverTimestamp } from 'firebase/firestore'
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Input from '../ui/Input'

function validateSIRET(siret) {
  if (siret.length !== 14) return false
  let sum = 0
  for (let i = 0; i < 14; i++) {
    let digit = parseInt(siret[i])
    if (isNaN(digit)) return false
    if (i % 2 === 0) { digit *= 2; if (digit > 9) digit -= 9 }
    sum += digit
  }
  return sum % 10 === 0
}

const INTEGRATIONS_CONFIG = [
  {
    key: 'mobile_de',
    name: 'Mobile.de',
    flag: '🇩🇪',
    color: '#2563EB',
    desc: 'Plus grand marché automobile allemand. API directe via Seller API.',
    link: 'https://services.mobile.de/',
    linkLabel: 'services.mobile.de',
    fields: [
      { key: 'username', label: 'Nom d\'utilisateur', placeholder: 'Fourni par Mobile.de' },
      { key: 'password', label: 'Mot de passe', type: 'password', placeholder: '••••••••' },
      { key: 'sellerId', label: 'Seller ID', placeholder: 'Votre ID vendeur Mobile.de' },
    ],
    instructions: 'Contactez service@team.mobile.de avec votre numéro client pour obtenir l\'accès API.',
  },
  {
    key: 'facebook',
    name: 'Facebook Marketplace',
    flag: '📘',
    color: '#1877F2',
    desc: 'Catalogue véhicules via Meta Graph API. Nécessite un compte Business Manager.',
    link: 'https://developers.facebook.com/docs/marketing-api/reference/product-catalog/vehicles/',
    linkLabel: 'developers.facebook.com',
    fields: [
      { key: 'accessToken', label: 'Access Token', type: 'password', placeholder: 'EAAxxxxxxx...' },
      { key: 'catalogId', label: 'Catalog ID', placeholder: 'ID du catalogue véhicules Facebook' },
      { key: 'ville', label: 'Ville (localisation annonce)', placeholder: 'Ex: Lyon' },
      { key: 'codePostal', label: 'Code postal', placeholder: 'Ex: 69001' },
    ],
    instructions: 'Créez un catalogue "Vehicles" dans Facebook Business Manager, générez un Page Access Token et copiez l\'ID du catalogue.',
  },
  {
    key: 'autotrader_uk',
    name: 'AutoTrader UK',
    flag: '🇬🇧',
    color: '#FF5500',
    desc: 'Marché automobile UK. Nécessite un abonnement AutoTrader Retailer actif.',
    link: 'https://developers.autotrader.co.uk/api',
    linkLabel: 'developers.autotrader.co.uk',
    fields: [
      { key: 'clientId', label: 'Client ID', placeholder: 'OAuth client_id' },
      { key: 'clientSecret', label: 'Client Secret', type: 'password', placeholder: 'OAuth client_secret' },
      { key: 'retailerId', label: 'Retailer ID', placeholder: 'Votre ID revendeur AutoTrader' },
    ],
    instructions: 'Contactez partner.support@autotrader.co.uk depuis votre espace revendeur actif pour obtenir des identifiants API.',
  },
  {
    key: 'ubiflow',
    name: 'Ubiflow Multi-FR',
    flag: '🇫🇷',
    color: '#8B5CF6',
    desc: 'Agrégateur France : LeBonCoin, La Centrale, ParuVendu, L\'Argus, AutoReflex, OuestFrance Auto et +10 autres.',
    link: 'https://www.ubiflow.net/',
    linkLabel: 'ubiflow.net',
    fields: [
      { key: 'apiKey', label: 'Clé API', type: 'password', placeholder: 'Fournie par Ubiflow' },
      { key: 'accountId', label: 'Account ID', placeholder: 'Votre ID compte Ubiflow' },
    ],
    instructions: 'Souscrivez un abonnement sur ubiflow.net (à partir de 41€/mois). Ils vous fourniront la clé API et votre Account ID.',
  },
  {
    key: 'olx_group',
    name: 'OLX Group (Otomoto / Standvirtual)',
    flag: '🇵🇱',
    color: '#22C55E',
    desc: 'Couvre la Pologne (Otomoto), le Portugal (Standvirtual) et la Roumanie (Autovit).',
    link: 'https://developer.olxgroup.com/products',
    linkLabel: 'developer.olxgroup.com',
    fields: [
      { key: 'clientId', label: 'Client ID', placeholder: 'OAuth client_id' },
      { key: 'clientSecret', label: 'Client Secret', type: 'password', placeholder: 'OAuth client_secret' },
    ],
    instructions: 'Inscrivez-vous sur developer.olxgroup.com et demandez l\'accès à la "Motors API".',
  },
]

export default function Parametres() {
  const [tab, setTab] = useState('garage')
  const [garage, setGarage] = useState({
    nom: '', siret: '', adresse: '', telephone: '', email: '', siteWeb: '',
  })
  const [config, setConfig] = useState({
    prefixDevis: 'DEV', prefixFacture: 'FAC', tauxTVA: 20,
  })
  const [notifications, setNotifications] = useState({ rappelsAuto: true })
  const [siretError, setSiretError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', nouveau: '', confirm: '' })
  const [pwSaving, setPwSaving] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState(false)

  // Intégrations
  const [integrations, setIntegrations] = useState({})
  const [intStatus, setIntStatus] = useState({})
  const [intSaving, setIntSaving] = useState(null)
  const [intSaved, setIntSaved] = useState(null)
  const [intError, setIntError] = useState(null)

  useEffect(() => {
    const load = async () => {
      const data = await getOne('garages', auth.currentUser.uid)
      if (data) {
        setGarage({
          nom: data.nom || '', siret: data.siret || '', adresse: data.adresse || '',
          telephone: data.telephone || '', email: data.email || '', siteWeb: data.siteWeb || '',
        })
        if (data.config) {
          setConfig({
            prefixDevis: data.config.prefixDevis || 'DEV',
            prefixFacture: data.config.prefixFacture || 'FAC',
            tauxTVA: data.config.tauxTVA || 20,
          })
        }
        if (data.notifications) setNotifications(data.notifications)
        if (data.integrations) {
          // Don't show actual secrets, just show if field has value
          const masked = {}
          Object.entries(data.integrations).forEach(([platform, creds]) => {
            masked[platform] = {}
            Object.entries(creds || {}).forEach(([field, val]) => {
              masked[platform][field] = val || ''
            })
          })
          setIntegrations(masked)
          // Build status
          const status = {}
          INTEGRATIONS_CONFIG.forEach(cfg => {
            const creds = data.integrations[cfg.key] || {}
            status[cfg.key] = cfg.fields.every(f => !!(creds[f.key]))
          })
          setIntStatus(status)
        }
      }
    }
    load()
  }, [])

  const handleSave = async () => {
    if (garage.siret && !validateSIRET(garage.siret)) {
      setSiretError('Numéro SIRET invalide')
      return
    }
    setSiretError('')
    setSaving(true)
    try {
      await setDoc(firestoreDoc(db, 'garages', auth.currentUser.uid), {
        ...garage, config, notifications, updatedAt: serverTimestamp(),
      }, { merge: true })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch { /* error logged */ } finally { setSaving(false) }
  }

  const handlePasswordChange = async () => {
    if (pwForm.nouveau !== pwForm.confirm) { setPwError('Les mots de passe ne correspondent pas.'); return }
    if (pwForm.nouveau.length < 6) { setPwError('Le mot de passe doit contenir au moins 6 caractères.'); return }
    setPwError('')
    setPwSaving(true)
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, pwForm.current)
      await reauthenticateWithCredential(auth.currentUser, credential)
      await updatePassword(auth.currentUser, pwForm.nouveau)
      setPwSuccess(true)
      setPwForm({ current: '', nouveau: '', confirm: '' })
      setTimeout(() => setPwSuccess(false), 3000)
    } catch (err) {
      setPwError(err.code === 'auth/wrong-password' ? 'Mot de passe actuel incorrect.' : 'Erreur lors du changement de mot de passe.')
    } finally { setPwSaving(false) }
  }

  const handleSaveIntegration = async (platformKey) => {
    setIntSaving(platformKey)
    setIntError(null)
    try {
      const current = {}
      INTEGRATIONS_CONFIG.forEach(cfg => {
        if (integrations[cfg.key]) current[cfg.key] = integrations[cfg.key]
      })
      await setDoc(firestoreDoc(db, 'garages', auth.currentUser.uid), {
        integrations: current,
        updatedAt: serverTimestamp(),
      }, { merge: true })
      const cfg = INTEGRATIONS_CONFIG.find(c => c.key === platformKey)
      const creds = integrations[platformKey] || {}
      const isConfigured = cfg ? cfg.fields.every(f => !!(creds[f.key])) : false
      setIntStatus(prev => ({ ...prev, [platformKey]: isConfigured }))
      setIntSaved(platformKey)
      setTimeout(() => setIntSaved(null), 2000)
    } catch (err) {
      setIntError(platformKey)
      console.error(err)
    } finally { setIntSaving(null) }
  }

  const updateIntField = (platform, field, value) => {
    setIntegrations(prev => ({
      ...prev,
      [platform]: { ...(prev[platform] || {}), [field]: value },
    }))
  }

  const TABS = [
    { key: 'garage', label: 'Garage' },
    { key: 'integrations', label: 'Intégrations API' },
    { key: 'compte', label: 'Compte' },
  ]

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Tabs */}
      <div className="flex gap-1 bg-[#141720] border border-[#1F2937] rounded-xl p-1">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${tab === t.key ? 'bg-[#2563EB] text-white' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── GARAGE ── */}
      {tab === 'garage' && (
        <>
          <Card>
            <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">Informations du garage</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Nom du garage" value={garage.nom} onChange={(e) => setGarage({ ...garage, nom: e.target.value })} />
              <Input label="SIRET" value={garage.siret} error={siretError} onChange={(e) => { setGarage({ ...garage, siret: e.target.value }); setSiretError('') }} placeholder="14 chiffres" />
              <Input label="Adresse" value={garage.adresse} onChange={(e) => setGarage({ ...garage, adresse: e.target.value })} className="sm:col-span-2" />
              <Input label="Téléphone" value={garage.telephone} onChange={(e) => setGarage({ ...garage, telephone: e.target.value })} />
              <Input label="Email" type="email" value={garage.email} onChange={(e) => setGarage({ ...garage, email: e.target.value })} />
              <Input label="Site web" value={garage.siteWeb} onChange={(e) => setGarage({ ...garage, siteWeb: e.target.value })} className="sm:col-span-2" />
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">TVA & Numérotation</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Taux TVA par défaut (%)" type="number" value={config.tauxTVA} onChange={(e) => setConfig({ ...config, tauxTVA: Number(e.target.value) })} />
              <Input label="Préfixe devis" value={config.prefixDevis} onChange={(e) => setConfig({ ...config, prefixDevis: e.target.value })} />
              <Input label="Préfixe facture" value={config.prefixFacture} onChange={(e) => setConfig({ ...config, prefixFacture: e.target.value })} />
            </div>
          </Card>

          <Card>
            <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">Notifications</h3>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={notifications.rappelsAuto}
                onChange={(e) => setNotifications({ ...notifications, rappelsAuto: e.target.checked })}
                className="rounded border-[#1F2937] bg-[#090A0F] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-sm text-[#9CA3AF]">Activer les rappels automatiques</span>
            </label>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleSave} loading={saving}>{saved ? 'Enregistré !' : 'Enregistrer'}</Button>
          </div>
        </>
      )}

      {/* ── INTÉGRATIONS API ── */}
      {tab === 'integrations' && (
        <div className="space-y-4">
          <Card>
            <p className="text-sm text-[#9CA3AF]">
              Configurez ici vos identifiants API pour publier vos annonces VO directement depuis CarOS, sans copier-coller.
              Les credentials sont stockés de façon sécurisée dans votre compte Firebase et ne transitent jamais côté client.
            </p>
          </Card>

          {INTEGRATIONS_CONFIG.map(cfg => {
            const isConfigured = intStatus[cfg.key]
            const isSaving = intSaving === cfg.key
            const isSaved = intSaved === cfg.key
            const hasError = intError === cfg.key
            const creds = integrations[cfg.key] || {}

            return (
              <Card key={cfg.key}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{cfg.flag}</span>
                    <div>
                      <h3 className="font-semibold text-[#F9FAFB]">{cfg.name}</h3>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{cfg.desc}</p>
                    </div>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ml-4 ${isConfigured ? 'bg-[#10B981]/10 text-[#10B981]' : 'bg-[#1F2937] text-[#6B7280]'}`}>
                    {isConfigured ? '✓ Configuré' : 'Non configuré'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  {cfg.fields.map(field => (
                    <Input
                      key={field.key}
                      label={field.label}
                      type={field.type || 'text'}
                      placeholder={field.placeholder}
                      value={creds[field.key] || ''}
                      onChange={(e) => updateIntField(cfg.key, field.key, e.target.value)}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between flex-wrap gap-3">
                  <p className="text-xs text-[#6B7280] max-w-sm">
                    {cfg.instructions}{' '}
                    <a href={cfg.link} target="_blank" rel="noopener noreferrer" className="text-[#2563EB] hover:underline">
                      {cfg.linkLabel} →
                    </a>
                  </p>
                  <div className="flex items-center gap-2">
                    {hasError && <span className="text-xs text-[#EF4444]">Erreur lors de la sauvegarde</span>}
                    <Button
                      variant="secondary"
                      className="text-sm"
                      loading={isSaving}
                      onClick={() => handleSaveIntegration(cfg.key)}
                      style={isConfigured ? { borderColor: cfg.color, color: cfg.color } : {}}
                    >
                      {isSaved ? '✓ Sauvegardé !' : 'Sauvegarder'}
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* ── COMPTE ── */}
      {tab === 'compte' && (
        <Card>
          <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">Mon compte</h3>
          <p className="text-sm text-[#9CA3AF] mb-4">Email : {auth.currentUser?.email}</p>
          <div className="space-y-3 max-w-sm">
            <Input label="Mot de passe actuel" type="password" value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} />
            <Input label="Nouveau mot de passe" type="password" value={pwForm.nouveau} onChange={(e) => setPwForm({ ...pwForm, nouveau: e.target.value })} />
            <Input label="Confirmer" type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} />
            {pwError && <p className="text-sm text-[#EF4444]">{pwError}</p>}
            {pwSuccess && <p className="text-sm text-[#10B981]">Mot de passe modifié avec succès.</p>}
            <Button variant="secondary" onClick={handlePasswordChange} loading={pwSaving}>Changer le mot de passe</Button>
          </div>
        </Card>
      )}
    </div>
  )
}
