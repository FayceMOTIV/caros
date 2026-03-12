import { useState, useEffect } from 'react'
import useStore from '../../stores/useStore'
import { subscribe, create, remove, update } from '../../services/firebase'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

const emptyForm = {
  nom: '', prenom: '', email: '', telephone: '', adresse: '', notes: '',
}

export default function Clients() {
  const { clients, setClients } = useStore()
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    const unsub = subscribe('clients', setClients)
    return () => unsub()
  }, [setClients])

  const filtered = clients.filter(c => {
    if (!search) return true
    const s = search.toLowerCase()
    return (c.nom || '').toLowerCase().includes(s) ||
      (c.prenom || '').toLowerCase().includes(s) ||
      (c.email || '').toLowerCase().includes(s) ||
      (c.telephone || '').toLowerCase().includes(s)
  })

  const openEdit = (c) => {
    setEditId(c.id)
    setForm({ nom: c.nom || '', prenom: c.prenom || '', email: c.email || '', telephone: c.telephone || '', adresse: c.adresse || '', notes: c.notes || '' })
    setShowModal(true)
  }

  const closeModal = () => { setShowModal(false); setEditId(null); setForm(emptyForm) }

  const handleSave = async () => {
    if (!form.nom.trim()) return
    setSaving(true)
    try {
      if (editId) {
        await update('clients', editId, form)
      } else {
        await create('clients', form)
      }
      closeModal()
    } catch (err) {
      console.error('Erreur client:', err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <input
          className="flex-1 sm:w-64 bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          placeholder="Rechercher un client..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <Button onClick={() => setShowModal(true)}>Nouveau client</Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[#9CA3AF] border-b border-[#1F2937]">
              <th className="text-left py-3 px-2">Nom</th>
              <th className="text-left py-3 px-2">Email</th>
              <th className="text-left py-3 px-2">Téléphone</th>
              <th className="text-left py-3 px-2">Adresse</th>
              <th className="text-right py-3 px-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(c => (
              <tr key={c.id} className="border-b border-[#1F2937] hover:bg-[#1F2937]/30">
                <td className="py-3 px-2 font-medium text-[#F9FAFB]">{c.nom} {c.prenom || ''}</td>
                <td className="py-3 px-2 text-[#9CA3AF]">{c.email || '—'}</td>
                <td className="py-3 px-2 text-[#9CA3AF]">{c.telephone || '—'}</td>
                <td className="py-3 px-2 text-[#9CA3AF]">{c.adresse || '—'}</td>
                <td className="py-3 px-2 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => openEdit(c)} className="text-[#9CA3AF] hover:text-[#2563EB] text-xs">Modifier</button>
                    <button onClick={() => window.confirm('Supprimer ce client ?') && remove('clients', c.id)} className="text-[#9CA3AF] hover:text-[#EF4444] text-xs">Supprimer</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="py-8 text-center text-[#9CA3AF]">Aucun client. Créez-en un pour commencer.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      <Modal
        open={showModal}
        onClose={closeModal}
        title={editId ? 'Modifier le client' : 'Nouveau client'}
        footer={<><Button variant="secondary" onClick={closeModal}>Annuler</Button><Button onClick={handleSave} loading={saving}>Enregistrer</Button></>}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nom *" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} />
            <Input label="Prénom" value={form.prenom} onChange={e => setForm({ ...form, prenom: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            <Input label="Téléphone" value={form.telephone} onChange={e => setForm({ ...form, telephone: e.target.value })} />
          </div>
          <Input label="Adresse" value={form.adresse} onChange={e => setForm({ ...form, adresse: e.target.value })} />
          <Input label="Notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Modal>
    </div>
  )
}
