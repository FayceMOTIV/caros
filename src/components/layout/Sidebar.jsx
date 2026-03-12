import { useNavigate, useLocation } from 'react-router-dom'
import useStore from '../../stores/useStore'
import useAuth from '../../hooks/useAuth'

const navItems = [
  { path: '/dashboard', label: 'Tableau de bord', icon: '🏠' },
  { path: '/aria', label: 'ARIA', icon: '🤖' },
  { path: '/clients', label: 'Clients', icon: '👥' },
  { path: '/devis', label: 'Devis', icon: '📋' },
  { path: '/factures', label: 'Factures', icon: '🧾' },
  { path: '/sourcing-vo', label: 'Sourcing VO', icon: '🔍' },
  { path: '/diffusion-vo', label: 'Diffusion VO', icon: '📡' },
  { path: '/ca', label: 'Chiffre d\'affaires', icon: '📊' },
  { path: '/parametres', label: 'Paramètres', icon: '⚙️' },
]

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const sidebarOpen = useStore((s) => s.sidebarOpen)
  const setSidebarOpen = useStore((s) => s.setSidebarOpen)
  const user = useStore((s) => s.user)
  const { logout } = useAuth()

  const handleNav = (path) => {
    navigate(path)
    setSidebarOpen(false)
  }

  return (
    <>
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
      <aside className={`fixed top-0 left-0 h-full w-60 bg-[#141720] border-r border-[#1F2937] z-30 flex flex-col transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          <h1 className="text-2xl font-bold text-[#2563EB]">CarOS</h1>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => handleNav(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === item.path
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:bg-[#1F2937]'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-[#1F2937]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-white text-sm font-medium">
              {user?.email?.[0]?.toUpperCase() || 'U'}
            </div>
            <span className="text-sm text-[#9CA3AF] truncate">{user?.email}</span>
          </div>
          <button
            onClick={logout}
            className="w-full text-left text-sm text-[#9CA3AF] hover:text-[#EF4444] transition-colors px-3 py-2 rounded-lg hover:bg-[#1F2937]"
          >
            Déconnexion
          </button>
        </div>
      </aside>
    </>
  )
}
