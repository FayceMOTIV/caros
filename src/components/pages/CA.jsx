import { useEffect } from 'react'
import useStore from '../../stores/useStore'
import { subscribe } from '../../services/firebase'
import Card from '../ui/Card'
import Badge from '../ui/Badge'

export default function CA() {
  const { factures, setFactures, devis, setDevis } = useStore()

  useEffect(() => {
    const unsub1 = subscribe('factures', setFactures)
    const unsub2 = subscribe('devis', setDevis)
    return () => { unsub1(); unsub2() }
  }, [setFactures, setDevis])

  const now = Date.now() / 1000

  // ── Calculs globaux ──────────────────────────────────────────────
  const facturesPayees = factures.filter(f => f.statut === 'payee')
  const facturesImpayees = factures.filter(f => f.statut === 'impayee')
  const facturesEnRetard = facturesImpayees.filter(f => f.dateEcheance?.seconds && f.dateEcheance.seconds < now)
  const devisEnAttente = devis.filter(d => d.statut === 'en_attente')
  const devisAcceptes = devis.filter(d => d.statut === 'accepte')

  const caEncaisse = facturesPayees.reduce((s, f) => s + (f.totalTTC || 0), 0)
  const caEnAttente = facturesImpayees.reduce((s, f) => s + (f.totalTTC || 0), 0)
  const caDevis = devisEnAttente.reduce((s, d) => s + (d.totalTTC || 0), 0)
  const caTotal = caEncaisse + caEnAttente

  const tauxConversion = devis.length > 0
    ? Math.round((devisAcceptes.length + factures.filter(f => f.devisId).length) / devis.length * 100)
    : 0

  // ── CA par mois (6 derniers mois) ────────────────────────────────
  const moisLabels = []
  const moisData = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date()
    d.setMonth(d.getMonth() - i)
    const mois = d.getMonth()
    const annee = d.getFullYear()
    const label = d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
    moisLabels.push(label)
    const total = facturesPayees
      .filter(f => {
        if (!f.createdAt?.seconds) return false
        const fd = new Date(f.createdAt.seconds * 1000)
        return fd.getMonth() === mois && fd.getFullYear() === annee
      })
      .reduce((s, f) => s + (f.totalTTC || 0), 0)
    moisData.push(total)
  }
  const maxMois = Math.max(...moisData, 1)

  // ── CA par client (top 5) ─────────────────────────────────────────
  const caParClient = {}
  facturesPayees.forEach(f => {
    if (!f.clientNom) return
    caParClient[f.clientNom] = (caParClient[f.clientNom] || 0) + (f.totalTTC || 0)
  })
  const topClients = Object.entries(caParClient)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
  const maxClient = topClients[0]?.[1] || 1

  const fmt = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div className="space-y-6">

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-sm text-[#9CA3AF]">CA encaissé</p>
          <p className="text-2xl font-bold text-[#10B981] mt-1">{fmt(caEncaisse)} €</p>
          <p className="text-xs text-[#9CA3AF] mt-1">{facturesPayees.length} facture(s) payée(s)</p>
        </Card>
        <Card>
          <p className="text-sm text-[#9CA3AF]">CA en attente</p>
          <p className="text-2xl font-bold text-[#F59E0B] mt-1">{fmt(caEnAttente)} €</p>
          <p className="text-xs text-[#9CA3AF] mt-1">{facturesImpayees.length} facture(s) impayée(s)</p>
        </Card>
        <Card>
          <p className="text-sm text-[#9CA3AF]">Pipeline devis</p>
          <p className="text-2xl font-bold text-[#2563EB] mt-1">{fmt(caDevis)} €</p>
          <p className="text-xs text-[#9CA3AF] mt-1">{devisEnAttente.length} devis en attente</p>
        </Card>
        <Card>
          <p className="text-sm text-[#9CA3AF]">Taux conversion</p>
          <p className="text-2xl font-bold text-[#F9FAFB] mt-1">{tauxConversion} %</p>
          <p className="text-xs text-[#9CA3AF] mt-1">devis → facture</p>
        </Card>
      </div>

      {/* Alerte retards */}
      {facturesEnRetard.length > 0 && (
        <div className="bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#EF4444]">{facturesEnRetard.length} facture(s) en retard</p>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              {fmt(facturesEnRetard.reduce((s, f) => s + (f.totalTTC || 0), 0))} € non encaissés
            </p>
          </div>
          <Badge variant="error">Retard</Badge>
        </div>
      )}

      {/* CA mensuel */}
      <Card>
        <h3 className="text-base font-semibold text-[#F9FAFB] mb-5">CA encaissé — 6 derniers mois</h3>
        <div className="flex items-end gap-3 h-40">
          {moisData.map((val, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-[#9CA3AF]">{val > 0 ? `${(val / 1000).toFixed(0)}k` : ''}</span>
              <div className="w-full rounded-t-md bg-[#2563EB]/20 flex items-end" style={{ height: '100px' }}>
                <div
                  className="w-full rounded-t-md bg-[#2563EB] transition-all"
                  style={{ height: `${(val / maxMois) * 100}%`, minHeight: val > 0 ? '4px' : '0' }}
                />
              </div>
              <span className="text-xs text-[#9CA3AF]">{moisLabels[i]}</span>
            </div>
          ))}
        </div>
        {moisData.every(v => v === 0) && (
          <p className="text-center text-sm text-[#9CA3AF] mt-4">Aucune facture payée sur les 6 derniers mois.</p>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top clients */}
        <Card>
          <h3 className="text-base font-semibold text-[#F9FAFB] mb-4">Top clients (CA encaissé)</h3>
          {topClients.length === 0 ? (
            <p className="text-sm text-[#9CA3AF]">Aucune donnée disponible.</p>
          ) : (
            <div className="space-y-3">
              {topClients.map(([nom, montant], i) => (
                <div key={nom}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-[#F9FAFB] truncate">{i + 1}. {nom}</span>
                    <span className="text-[#10B981] font-medium ml-2 flex-shrink-0">{fmt(montant)} €</span>
                  </div>
                  <div className="h-1.5 bg-[#1F2937] rounded-full">
                    <div className="h-full bg-[#10B981] rounded-full" style={{ width: `${(montant / maxClient) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Répartition factures */}
        <Card>
          <h3 className="text-base font-semibold text-[#F9FAFB] mb-4">Répartition des factures</h3>
          <div className="space-y-3">
            {[
              { label: 'Payées', count: facturesPayees.length, montant: caEncaisse, color: '#10B981', variant: 'success' },
              { label: 'Impayées', count: facturesImpayees.length - facturesEnRetard.length, montant: caEnAttente - facturesEnRetard.reduce((s, f) => s + (f.totalTTC || 0), 0), color: '#F59E0B', variant: 'warning' },
              { label: 'En retard', count: facturesEnRetard.length, montant: facturesEnRetard.reduce((s, f) => s + (f.totalTTC || 0), 0), color: '#EF4444', variant: 'error' },
            ].map(row => (
              <div key={row.label} className="flex items-center justify-between py-2 border-b border-[#1F2937] last:border-0">
                <div className="flex items-center gap-3">
                  <Badge variant={row.variant}>{row.label}</Badge>
                  <span className="text-sm text-[#9CA3AF]">{row.count} facture(s)</span>
                </div>
                <span className="text-sm font-medium" style={{ color: row.color }}>{fmt(row.montant)} €</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2">
              <span className="text-sm font-semibold text-[#F9FAFB]">Total facturé</span>
              <span className="text-sm font-bold text-[#F9FAFB]">{fmt(caTotal)} €</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
