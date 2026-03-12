import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import useStore from '../../stores/useStore'
import { subscribe } from '../../services/firebase'
import Card from '../ui/Card'
import Badge from '../ui/Badge'
import Button from '../ui/Button'

const statutBadge = {
  en_attente: { label: 'En attente', variant: 'warning' },
  accepte: { label: 'Accepté', variant: 'success' },
  refuse: { label: 'Refusé', variant: 'error' },
  facture: { label: 'Facturé', variant: 'info' },
}

export default function Dashboard() {
  const { clients, devis, factures, vehiculesVO, setClients, setDevis, setFactures, setVehiculesVO } = useStore()
  const navigate = useNavigate()

  useEffect(() => {
    const unsub1 = subscribe('clients', setClients)
    const unsub2 = subscribe('devis', setDevis)
    const unsub3 = subscribe('factures', setFactures)
    const unsub4 = subscribe('vehicules_vo', setVehiculesVO)
    return () => { unsub1(); unsub2(); unsub3(); unsub4() }
  }, [setClients, setDevis, setFactures, setVehiculesVO])

  const devisEnAttente = devis.filter(d => d.statut === 'en_attente').length
  const facturesImpayees = factures.filter(f => f.statut === 'impayee').length
  const voDisponibles = vehiculesVO.filter(v => v.statut === 'disponible').length

  const recentDevis = [...devis]
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
    .slice(0, 5)

  const formatDate = (ts) => {
    if (!ts?.seconds) return '—'
    return new Date(ts.seconds * 1000).toLocaleDateString('fr-FR')
  }

  const kpis = [
    { label: 'Clients actifs', value: clients.length, color: '#2563EB' },
    { label: 'Devis en attente', value: devisEnAttente, color: '#F59E0B' },
    { label: 'Factures impayées', value: facturesImpayees, color: '#EF4444' },
    { label: 'VO en stock', value: voDisponibles, color: '#10B981' },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <p className="text-sm text-[#9CA3AF]">{kpi.label}</p>
            <p className="text-3xl font-bold mt-1" style={{ color: kpi.color }}>{kpi.value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">Activité récente</h3>
        {recentDevis.length === 0 ? (
          <p className="text-[#9CA3AF] text-sm">Aucun devis pour le moment.</p>
        ) : (
          <div className="space-y-3">
            {recentDevis.map((d) => {
              const badge = statutBadge[d.statut] || { label: d.statut, variant: 'info' }
              return (
                <div key={d.id} className="flex items-center justify-between py-2 border-b border-[#1F2937] last:border-0">
                  <div>
                    <p className="text-sm font-medium text-[#F9FAFB]">{d.clientNom || 'Client inconnu'}</p>
                    <p className="text-xs text-[#9CA3AF]">{d.numero} — {formatDate(d.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-[#F9FAFB]">{d.totalTTC?.toFixed(2) || '0.00'} €</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <div>
        <h3 className="text-lg font-semibold text-[#F9FAFB] mb-4">Actions rapides</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Button onClick={() => navigate('/devis')}>Nouveau devis</Button>
          <Button variant="secondary" onClick={() => navigate('/parametres')}>Paramètres</Button>
          <Button variant="secondary" onClick={() => navigate('/sourcing-vo')}>Ajouter un VO</Button>
          <Button variant="secondary" onClick={() => navigate('/aria')}>Contacter ARIA</Button>
        </div>
      </div>
    </div>
  )
}
