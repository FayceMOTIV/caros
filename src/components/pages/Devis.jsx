import { useState, useEffect } from 'react'
import useStore from '../../stores/useStore'
import { subscribe, create, remove, update, getNextNumero, auth, db, firestoreDoc } from '../../services/firebase'
import { getDoc } from 'firebase/firestore'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

const statuts = [
  { key: 'all', label: 'Tous' },
  { key: 'en_attente', label: 'En attente', variant: 'warning' },
  { key: 'accepte', label: 'Accepté', variant: 'success' },
  { key: 'refuse', label: 'Refusé', variant: 'error' },
  { key: 'facture', label: 'Facturé', variant: 'info' },
]

const statutBadge = {
  en_attente: { label: 'En attente', variant: 'warning' },
  accepte: { label: 'Accepté', variant: 'success' },
  refuse: { label: 'Refusé', variant: 'error' },
  facture: { label: 'Facturé', variant: 'info' },
}

const emptyLigne = { description: '', quantite: 1, prixUnitaire: 0, tva: 20 }
const emptyForm = {
  clientId: '', clientNom: '',
  vehicule: { marque: '', modele: '', immatriculation: '', annee: '' },
  lignes: [{ ...emptyLigne }],
  notes: '',
}

export default function Devis() {
  const { devis, setDevis, clients, setClients } = useStore()
  const [search, setSearch] = useState('')
  const [filtre, setFiltre] = useState('all')
  const [page, setPage] = useState(0)
  const [showModal, setShowModal] = useState(false)
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    const unsub1 = subscribe('devis', setDevis)
    const unsub2 = subscribe('clients', setClients)
    return () => { unsub1(); unsub2() }
  }, [setDevis, setClients])

  const filtered = devis
    .filter(d => filtre === 'all' || d.statut === filtre)
    .filter(d => {
      if (!search) return true
      const s = search.toLowerCase()
      return (d.numero || '').toLowerCase().includes(s) ||
        (d.clientNom || '').toLowerCase().includes(s) ||
        (d.vehicule?.immatriculation || '').toLowerCase().includes(s)
    })
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))

  const totalPages = Math.ceil(filtered.length / 10)
  const paginated = filtered.slice(page * 10, (page + 1) * 10)

  const formatDate = (ts) => {
    if (!ts?.seconds) return '—'
    return new Date(ts.seconds * 1000).toLocaleDateString('fr-FR')
  }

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

  const openEdit = (devisItem) => {
    setEditId(devisItem.id)
    setForm({
      clientId: devisItem.clientId || '',
      clientNom: devisItem.clientNom || '',
      vehicule: devisItem.vehicule || { marque: '', modele: '', immatriculation: '', annee: '' },
      lignes: devisItem.lignes || [{ ...emptyLigne }],
      notes: devisItem.notes || '',
      statut: devisItem.statut,
    })
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditId(null)
    setForm(emptyForm)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const { totalHT, totalTTC } = calcTotals(form.lignes)
      if (editId) {
        await update('devis', editId, {
          clientId: form.clientId,
          clientNom: form.clientNom,
          vehicule: form.vehicule,
          lignes: form.lignes,
          totalHT,
          totalTTC,
          notes: form.notes,
          statut: form.statut,
        })
      } else {
        const uid = auth.currentUser?.uid
        if (!uid) throw new Error('Non authentifié')
        const garageDoc = await getDoc(firestoreDoc(db, 'garages', uid))
        const prefix = garageDoc.exists() ? (garageDoc.data()?.config?.prefixDevis || 'DEV') : 'DEV'
        const numero = await getNextNumero('devis', prefix)

        await create('devis', {
          numero,
          clientId: form.clientId,
          clientNom: form.clientNom,
          vehicule: form.vehicule,
          lignes: form.lignes,
          totalHT,
          totalTTC,
          statut: 'en_attente',
          notes: form.notes,
        })
      }
      closeModal()
    } catch (err) {
      console.error('Erreur sauvegarde devis:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (window.confirm('Supprimer ce devis ?')) {
      await remove('devis', id)
    }
  }

  const handleDuplicate = async (devisItem) => {
    const uid = auth.currentUser?.uid
    if (!uid) return
    const garageDoc = await getDoc(firestoreDoc(db, 'garages', uid))
    const prefix = garageDoc.exists() ? (garageDoc.data()?.config?.prefixDevis || 'DEV') : 'DEV'
    const numero = await getNextNumero('devis', prefix)
    const { id, createdAt, updatedAt, ...rest } = devisItem
    await create('devis', { ...rest, numero, statut: 'en_attente' })
  }

  const handleChangeStatut = async (id, statut) => {
    await update('devis', id, { statut })
  }

  const { totalHT, totalTTC } = calcTotals(form.lignes)

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {statuts.map((s) => (
            <button
              key={s.key}
              onClick={() => { setFiltre(s.key); setPage(0) }}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filtre === s.key ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'
              }`}
            >
              {s.label}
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
          <Button onClick={() => setShowModal(true)}>Nouveau devis</Button>
        </div>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[#9CA3AF] border-b border-[#1F2937]">
              <th className="text-left py-3 px-2">Numéro</th>
              <th className="text-left py-3 px-2">Client</th>
              <th className="text-left py-3 px-2">Véhicule</th>
              <th className="text-right py-3 px-2">Montant TTC</th>
              <th className="text-center py-3 px-2">Statut</th>
              <th className="text-right py-3 px-2">Date</th>
              <th className="text-right py-3 px-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((d) => {
              const badge = statutBadge[d.statut] || { label: d.statut, variant: 'info' }
              return (
                <tr key={d.id} className="border-b border-[#1F2937] hover:bg-[#1F2937]/30">
                  <td className="py-3 px-2 font-medium text-[#F9FAFB]">{d.numero}</td>
                  <td className="py-3 px-2 text-[#9CA3AF]">{d.clientNom}</td>
                  <td className="py-3 px-2 text-[#9CA3AF]">{d.vehicule?.marque} {d.vehicule?.modele} {d.vehicule?.immatriculation}</td>
                  <td className="py-3 px-2 text-right text-[#F9FAFB]">{d.totalTTC?.toFixed(2)} €</td>
                  <td className="py-3 px-2 text-center">
                    <select
                      value={d.statut}
                      onChange={(e) => handleChangeStatut(d.id, e.target.value)}
                      className="bg-transparent border-0 text-xs cursor-pointer focus:outline-none"
                    >
                      <option value="en_attente">En attente</option>
                      <option value="accepte">Accepté</option>
                      <option value="refuse">Refusé</option>
                      <option value="facture">Facturé</option>
                    </select>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </td>
                  <td className="py-3 px-2 text-right text-[#9CA3AF]">{formatDate(d.createdAt)}</td>
                  <td className="py-3 px-2 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(d)} className="text-[#9CA3AF] hover:text-[#2563EB] text-xs">Modifier</button>
                      <button onClick={() => handleDuplicate(d)} className="text-[#9CA3AF] hover:text-[#F59E0B] text-xs">Dupliquer</button>
                      <button onClick={() => handleDelete(d.id)} className="text-[#9CA3AF] hover:text-[#EF4444] text-xs">Supprimer</button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {paginated.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-[#9CA3AF]">Aucun devis trouvé.</td></tr>
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                onClick={() => setPage(i)}
                className={`w-8 h-8 rounded-lg text-sm ${page === i ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF]'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={showModal}
        onClose={closeModal}
        title={editId ? 'Modifier le devis' : 'Nouveau devis'}
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>Annuler</Button>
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
          <div className="grid grid-cols-2 gap-3">
            <Input label="Marque" value={form.vehicule.marque} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, marque: e.target.value } })} />
            <Input label="Modèle" value={form.vehicule.modele} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, modele: e.target.value } })} />
            <Input label="Immatriculation" value={form.vehicule.immatriculation} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, immatriculation: e.target.value } })} />
            <Input label="Année" type="number" value={form.vehicule.annee} onChange={(e) => setForm({ ...form, vehicule: { ...form.vehicule, annee: e.target.value } })} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#9CA3AF]">Lignes</label>
              <button onClick={() => setForm({ ...form, lignes: [...form.lignes, { ...emptyLigne }] })} className="text-xs text-[#2563EB] hover:underline">+ Ajouter une ligne</button>
            </div>
            <div className="space-y-2">
              {form.lignes.map((l, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    <input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" placeholder="Description" value={l.description} onChange={(e) => updateLigne(i, 'description', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="Qté" value={l.quantite} onChange={(e) => updateLigne(i, 'quantite', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="Prix" value={l.prixUnitaire} onChange={(e) => updateLigne(i, 'prixUnitaire', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <input className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-2 py-1.5 text-sm text-[#F9FAFB]" type="number" placeholder="TVA%" value={l.tva} onChange={(e) => updateLigne(i, 'tva', e.target.value)} />
                  </div>
                  <div className="col-span-1">
                    {form.lignes.length > 1 && (
                      <button onClick={() => setForm({ ...form, lignes: form.lignes.filter((_, j) => j !== i) })} className="text-[#EF4444] hover:text-[#DC2626] text-sm">✕</button>
                    )}
                  </div>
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
