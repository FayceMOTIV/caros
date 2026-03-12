import { useState, useEffect } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut as firebaseSignOut } from 'firebase/auth'
import { auth } from '../services/firebase'
import useStore from '../stores/useStore'

export default function useAuth() {
  const [loading, setLoading] = useState(true)
  const user = useStore((s) => s.user)
  const setUser = useStore((s) => s.setUser)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [setUser])

  const signIn = async (email, password) => {
    return signInWithEmailAndPassword(auth, email, password)
  }

  const register = async (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password)
  }

  const resetPassword = async (email) => {
    return sendPasswordResetEmail(auth, email)
  }

  const logout = async () => {
    await firebaseSignOut(auth)
    setUser(null)
  }

  return { user, loading, signIn, register, resetPassword, logout }
}
