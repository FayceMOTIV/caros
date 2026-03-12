import { Routes, Route, Navigate } from 'react-router-dom'
import useAuth from './hooks/useAuth'
import Spinner from './components/ui/Spinner'
import LoginPage from './components/auth/LoginPage'
import Sidebar from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import Dashboard from './components/pages/Dashboard'
import ARIA from './components/pages/ARIA'
import Devis from './components/pages/Devis'
import Factures from './components/pages/Factures'
import SourcingVO from './components/pages/SourcingVO'
import DiffusionVO from './components/pages/DiffusionVO'
import Parametres from './components/pages/Parametres'
import CA from './components/pages/CA'
import Clients from './components/pages/Clients'

export default function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#090A0F]">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!user) return <LoginPage />

  return (
    <div className="min-h-screen bg-[#090A0F]">
      <Sidebar />
      <div className="lg:ml-60">
        <TopBar />
        <main className="p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/aria" element={<ARIA />} />
            <Route path="/devis" element={<Devis />} />
            <Route path="/factures" element={<Factures />} />
            <Route path="/sourcing-vo" element={<SourcingVO />} />
            <Route path="/diffusion-vo" element={<DiffusionVO />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/ca" element={<CA />} />
            <Route path="/parametres" element={<Parametres />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
