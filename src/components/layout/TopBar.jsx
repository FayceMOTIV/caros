import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import useStore from '../../stores/useStore'
import { db } from '../../services/firebase'
import { doc, getDoc } from 'firebase/firestore'
import Badge from '../ui/Badge'

const pageTitles = {
  '/dashboard': 'Tableau de bord',
  '/aria': 'ARIA',
  '/clients': 'Clients',
  '/devis': 'Devis',
  '/factures': 'Factures',
  '/sourcing-vo': 'Sourcing VO',
  '/diffusion-vo': 'Diffusion VO',
  '/ca': "Chiffre d'affaires",
  '/parametres': 'Paramètres',
}

export default function TopBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const setSidebarOpen = useStore((s) => s.setSidebarOpen)
  const factures = useStore((s) => s.factures)
  const vehiculesVO = useStore((s) => s.vehiculesVO)
  const [firestoreOk, setFirestoreOk] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const bellRef = useRef(null)

  useEffect(() => {
    getDoc(doc(db, '__health__', 'ping'))
      .then(() => setFirestoreOk(true))
      .catch(() => setFirestoreOk(false))
  }, [])

  useEffect(() => {
    const handler = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const now = Date.now() / 1000
  const facturesEnRetard = factures.filter(f => f.statut === 'impayee' && f.dateEcheance?.seconds && f.dateEcheance.seconds < now)
  const voNonDiffuses = vehiculesVO.filter(v => v.statut === 'disponible' && (!v.canauxDiffusion || v.canauxDiffusion.length === 0))
  const totalAlertes = facturesEnRetard.length + voNonDiffuses.length

  const title = pageTitles[location.pathname] || 'CarOS'

  return (
    <header className="h-16 bg-[#141720] border-b border-[#1F2937] flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden text-[#9CA3AF] hover:text-[#F9FAFB]"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <h2 className="text-lg font-semibold text-[#F9FAFB]">{title}</h2>
      </div>

      <div className="flex items-center gap-3">
        {/* Cloche alertes */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => setBellOpen(o => !o)}
            className="relative p-2 text-[#9CA3AF] hover:text-[#F9FAFB] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {totalAlertes > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#EF4444] rounded-full text-white text-[10px] flex items-center justify-center font-bold">
                {totalAlertes > 9 ? '9+' : totalAlertes}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 top-10 w-80 bg-[#141720] border border-[#1F2937] rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1F2937]">
                <p className="text-sm font-semibold text-[#F9FAFB]">
                  {totalAlertes === 0 ? 'Aucune alerte' : `${totalAlertes} alerte(s)`}
                </p>
              </div>
              <div className="max-h-72 overflow-y-auto">
                {facturesEnRetard.length > 0 && (
                  <button
                    onClick={() => { navigate('/factures'); setBellOpen(false) }}
                    className="w-full flex items-start gap-3 px-4 py-3 hover:bg-[#1F2937] transition-colors text-left border-b border-[#1F2937]"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#EF4444] mt-1.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#F9FAFB]">{facturesEnRetard.length} facture(s) en retard</p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{facturesEnRetard.reduce((s, f) => s + (f.totalTTC || 0), 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} € non encaissés — cliquer pour voir</p>
                    </div>
                  </button>
                )}
                {voNonDiffuses.length > 0 && (
                  <button
                    onClick={() => { navigate('/diffusion-vo'); setBellOpen(false) }}
                    className="w-full flex items-start gap-3 px-4 py-3 hover:bg-[#1F2937] transition-colors text-left"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B] mt-1.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#F9FAFB]">{voNonDiffuses.length} VO non diffusé(s)</p>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{voNonDiffuses.map(v => `${v.marque} ${v.modele}`).slice(0, 3).join(', ')}{voNonDiffuses.length > 3 ? '...' : ''} — cliquer pour diffuser</p>
                    </div>
                  </button>
                )}
                {totalAlertes === 0 && (
                  <p className="px-4 py-6 text-sm text-[#9CA3AF] text-center">Tout est à jour ✓</p>
                )}
              </div>
            </div>
          )}
        </div>

        <Badge variant={firestoreOk ? 'success' : 'error'}>
          {firestoreOk ? 'Connecté' : 'Hors ligne'}
        </Badge>
      </div>
    </header>
  )
}
