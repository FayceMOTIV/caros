import { create } from 'zustand'

const useStore = create((set) => ({
  // Auth
  user: null,
  setUser: (user) => set({ user }),

  // UI
  sidebarOpen: true,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  // Données métier
  clients: [],
  setClients: (clients) => set({ clients }),
  devis: [],
  setDevis: (devis) => set({ devis }),
  factures: [],
  setFactures: (factures) => set({ factures }),
  vehiculesVO: [],
  setVehiculesVO: (v) => set({ vehiculesVO: v }),

  // Notifications
  notifications: [],
  addNotification: (n) => set((state) => ({ notifications: [...state.notifications, n] })),
  removeNotification: (id) => set((state) => ({ notifications: state.notifications.filter(n => n.id !== id) })),
}))

export default useStore
