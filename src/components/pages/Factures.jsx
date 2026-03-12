import { useState, useEffect } from 'react'
import useStore from '../../stores/useStore'
import { subscribe, create, remove, update, getNextNumero, db, auth, firestoreDoc } from '../../services/firebase'
import { getDoc } from 'firebase/firestore'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

const filtres = [
  { key: 'all', label: 'Toutes' },
  { key: 'impayee', label: 'Impayées', variant: 'error' },
  { key: 'payee', label: 'Payées', variant: 'success' },
  { key: 'en_retard', label: 'En retard', variant: 'warning' },
]

const statutBadge = {
  impayee: { label: 'Impayée', variant: 'error' },
  payee: { label: 'Payée', variant: 'success' },
  annulee: { label: 'Annulée', variant: 'warning' },
}

const emptyLigne = { description: '', quantite: 1, prixUnitaire: 0, tva: 20 }
const emptyForm = {
  clientId: '', clientNom: '', devisId: null,
  vehicule: { marque: '', modele: '', immatriculation: '' },
  lignes: [{ ...emptyLigne }],
  dateEcheance: '',
  notes: '',
}

export default function Factures() {
  const { factures, setFactures, devis, setDevis, clients, setClients } = useStore()
  const [search, setSearch] = useState('')
  const [filtre, setFiltre] = useState('all')
  const [page, setPage] = useState(0)
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    const unsub1 = subscribe('factures', setFactures)
    const unsub2 = subscribe('devis', setDevis)
    const unsub3 = subscribe('clients', setClients)
    return () => { unsub1(); unsub2(); unsub3() }
  }, [setFactures, setDevis, setClients])

  const now = Date.now() / 1000

  const filtered = factures
    .filter(f => {
      if (filtre === 'all') return true
      if (filtre === 'en_retard') return f.statut === 'impayee' && f.dateEcheance?.seconds && f.dateEcheance.seconds < now
      return f.statut === filtre
    })
    .filter(f => {
      if (!search) return true
      const s = search.toLowerCase()
      return (f.numero || '').toLowerCase().includes(s) || (f.clientNom || '').toLowerCase().includes(s)
    })
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))

  const totalPages = Math.ceil(filtered.length / 10)
  const paginated = filtered.slice(page * 10, (page + 1) * 10)

  const formatDate = (ts) => {
    if (!ts?.seconds) return '—'
    return new Date(ts.seconds * 1000).toLocaleDateString('fr-FR')
  }

  const isOverdue = (f) => f.statut === 'impayee' && f.dateEcheance?.seconds && f.dateEcheance.seconds < now

  const calcTotals = (lignes) => {
    const totalHT = lignes.reduce((sum, l) => sum + l.quantite * l.prixUnitaire, 0)
    const totalTTC = lignes.reduce((sum, l) => sum + l.quantite * l.prixUnitaire * (1 + l.tva / 100), 0)
    return { totalHT, totalTTC }
  }

  const updateLigne = (index, field, value) => {
    const lignes = [...form.lignes]
    lignes[index] = { ...lignes[index], [field]: field === 'description' ? value : Number(value) }
    setForm({ ...form, lignes })
  }

  const convertDevis = (devisItem) => {
    setForm({
      clientId: devisItem.clientId,
      clientNom: devisItem.clientNom,
      devisId: devisItem.id,
      vehicule: devisItem.vehicule || { marque: '', modele: '', immatriculation: '' },
      lignes: devisItem.lignes || [{ ...emptyLigne }],
      dateEcheance: '',
      notes: devisItem.notes || '',
    })
    setShowModal(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const uid = auth.currentUser?.uid
      if (!uid) throw new Error('Non authentifié')
      const garageDoc = await getDoc(firestoreDoc(db, 'garages', uid))
      const prefix = garageDoc.exists() ? (garageDoc.data()?.config?.prefixFacture || 'FAC') : 'FAC'
      const numero = await getNextNumero('factures', prefix)

      const { totalHT, totalTTC } = calcTotals(form.lignes)
      await create('factures', {
        numero,
        devisId: form.devisId,
        clientId: form.clientId,
        clientNom: form.clientNom,
        vehicule: form.vehicule,
        lignes: form.lignes,
        totalHT,
        totalTTC,
        statut: 'impayee',
        dateEcheance: form.dateEcheance ? { seconds: Math.floor(new Date(form.dateEcheance).getTime() / 1000) } : null,
        notes: form.notes,
      })
      setShowModal(false)
      setForm(emptyForm)
    } catch (err) {
      console.error('Erreur sauvegarde facture:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleChangeStatut = async (id, statut) => {
    await update('factures', id, { statut })
  }

  const devisAcceptes = devis.filter(d => d.statut === 'accepte')
  const { totalHT, totalTTC } = calcTotals(form.lignes)

  return (
    <div className="space-y-4">
      {devisAcceptes.length > 0 && (
        <Card>
          <h3 className="text-sm font-semibold text-[#F9FAFB] mb-3">Devis acceptés à convertir</h3>
          <div className="space-y-2">
            {devisAcceptes.map(d => (
              <div key={d.id} className="flex items-center justify-between py-2 border-b border-[#1F2937] last:border-0">
                <span className="text-sm text-[#9CA3AF]">{d.numero} — {d.clientNom} — {d.totalTTC?.toFixed(2)} €</span>
                <Button variant="secondary" className="text-xs" onClick={() => convertDevis(d)}>Convertir en facture</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {filtres.map((f) => (
            <button
              key={f.key}
              onClick={() => { setFiltre(f.key); setPage(0) }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filtre === f.key ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-3 w-full sm:w-auto">
          <input
            className="flex-1 sm:w-64 bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            placeholder="Rechercher..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
          />
          <Button onClick={() => setShowModal(true)}>Nouvelle facture</Button>
        </div>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[#9CA3AF] border-b border-[#1F2937]">
              <th className="text-left py-3 px-2">Numéro</th>
              <th className="text-left py-3 px-2">Client</th>
              <th className="text-right py-3 px-2">Montant TTC</th>
              <th className="text-center py-3 px-2">Statut</th>
              <th className="text-right py-3 px-2">Échéance</th>
              <th className="text-right py-3 px-2">Date</th>
              <th className="text-right py-3 px-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((f) => {
              const badge = statutBadge[f.statut] || { label: f.statut, variant: 'info' }
              const overdue = isOverdue(f)
              return (
                <tr key={f.id} className="border-b border-[#1F2937] hover:bg-[#1F2937]/30">
                  <td className="py-3 px-2 font-medium text-[#F9FAFB]">{f.numero}</td>
                  <td className="py-3 px-2 text-[#9CA3AF]">{f.clientNom}</td>
                  <td className="py-3 px-2 text-right text-[#F9FAFB]">{f.totalTTC?.toFixed(2)} €</td>
                  <td className="py-3 px-2 text-center">
                    <select
                      value={f.statut}
                      onChange={(e) => handleChangeStatut(f.id, e.target.value)}
                      className="bg-transparent border-0 text-xs cursor-pointer focus:outline-none text-[#9CA3AF] mb-1"
                    >
                      <option value="impayee">Impayée</option>
                      <option value="payee">Payée</option>
                      <option value="annulee">Annulée</option>
                    </select>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </td>
                  <td className={`py-3 px-2 text-right ${overdue ? 'text-[#EF4444] font-medium' : 'text-[#9CA3AF]'}`}>{formatDate(f.dateEcheance)}</td>
                  <td className="py-3 px-2 text-right text-[#9CA3AF]">{formatDate(f.createdAt)}</td>
                  <td className="py-3 px-2 text-right">
                    <button onClick={() => remove('factures', f.id)} className="text-[#9CA3AF] hover:text-[#EF4444] text-xs">Supprimer</button>
                  </td>
                </tr>
              )
            })}
            {paginated.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-[#9CA3AF]">Aucune facture trouvée.</td></tr>
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            {Array.from({ length: totalPages }, (_, i) => (
              <button key={i} onClick={() => setPage(i)} className={`w-8 h-8 rounded-lg text-sm ${page === i ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF]'}`}>{i + 1}</button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); setForm(emptyForm) }}
        title="Nouvelle facture"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setShowModal(false); setForm(emptyForm) }}>Annuler</Button>
            <Button onClick={handleSave} loading={saving}>Enregistrer</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#9CA3AF] mb-1">Client</label>
            <select
              className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              value={form.clientId}
              onChange={(e) => {
                const client = clients.find(c => c.id === e.target.value)
                setForm({ ...form, clientId: e.target.value, clientNom: client ? `${client.nom} ${client.prenom || ''}`.trim() : '' })
              }}
            >
              <option value="">Sélectionner un client</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.nom} {c.prenom || ''}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Marque" value={form.vehicule.marque} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, marque: e.target.value } })} />
            <Input label="Modèle" value={form.vehicule.modele} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, modele: e.target.value } })} />
            <Input label="Immatriculation" value={form.vehicule.immatriculation} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, immatriculation: e.target.value } })} />
          </div>
          <Input label="Date d'échéance" type="date" value={form.dateEcheance} onChange={(e) => setForm({ ...form, dateEcheance: e.target.value })} />
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#9CA3AF]">Lignes</label>
              <button onClick={() => setForm({ ...form, lignes: [...form.lignes, { ...emptyLigne }] })} className="text-xs text-[#2563EB] hover:underline">+ Ajouter une ligne</button>
            </div>
            <div className="space-y-2">
              {form.lignes.map((l, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5"><input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" placeholder="Description" value={l.description} onChange={(e) => updateLigne(i, 'description', e.target.value)} /></div>
                  <div className="col-span-2"><input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="Qté" value={l.quantite} onChange={(e) => updateLigne(i, 'quantite', e.target.value)} /></div>
                  <div className="col-span-2"><input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="Prix" value={l.prixUnitaire} onChange={(e) => updateLigne(i, 'prixUnitaire', e.target.value)} /></div>
                  <div className="col-span-2"><input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="TVA%" value={l.tva} onChange={(e) => updateLigne(i, 'tva', e.target.value)} /></div>
                  <div className="col-span-1">{form.lignes.length > 1 && <button onClick={() => setForm({ ...form, lignes: form.lignes.filter((_, j) => j !== i) })} className="text-[#EF4444] text-sm">✕</button>}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-6 text-sm border-t border-[#1F2937] pt-3">
            <span className="text-[#9CA3AF]">Total HT : <span className="text-[#F9FAFB] font-medium">{totalHT.toFixed(2)} €</span></span>
            <span className="text-[#9CA3AF]">Total TTC : <span className="text-[#F9FAFB] font-medium">{totalTTC.toFixed(2)} €</span></span>
          </div>
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Modal>
    </div>
  )
}
