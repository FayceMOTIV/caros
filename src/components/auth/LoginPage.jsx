import { useState } from 'react'
import useAuth from '../../hooks/useAuth'
import Button from '../ui/Button'
import Input from '../ui/Input'

const firebaseErrors = {
  'auth/invalid-email': 'Adresse email invalide.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/user-not-found': 'Aucun compte trouvé avec cet email.',
  'auth/wrong-password': 'Mot de passe incorrect.',
  'auth/invalid-credential': 'Identifiants invalides.',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez plus tard.',
  'auth/email-already-in-use': 'Un compte existe déjà avec cet email.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
}

export default function LoginPage() {
  const { signIn, register, resetPassword } = useAuth()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'reset'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const reset = () => { setError(''); setSuccess(''); setPassword(''); setConfirm('') }

  const switchMode = (m) => { setMode(m); reset() }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (mode === 'register' && password !== confirm) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else if (mode === 'register') {
        await register(email, password)
      } else if (mode === 'reset') {
        await resetPassword(email)
        setSuccess('Email de réinitialisation envoyé. Vérifiez votre boîte mail.')
        setEmail('')
      }
    } catch (err) {
      setError(firebaseErrors[err.code] || 'Une erreur est survenue. Veuillez réessayer.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#090A0F] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-[#2563EB] mb-2">CarOS</h1>
          <p className="text-[#9CA3AF]">L'assistant IA pour garagistes</p>
        </div>

        <div className="bg-[#141720] border border-[#1F2937] rounded-xl p-8">
          <h2 className="text-lg font-semibold text-[#F9FAFB] mb-6">
            {mode === 'login' && 'Connexion'}
            {mode === 'register' && 'Créer un compte'}
            {mode === 'reset' && 'Mot de passe oublié'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="votre@email.fr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            {mode !== 'reset' && (
              <Input
                label="Mot de passe"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            )}

            {mode === 'register' && (
              <Input
                label="Confirmer le mot de passe"
                type="password"
                placeholder="••••••••"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            )}

            {error && (
              <p className="text-sm text-[#EF4444] bg-[#EF4444]/10 rounded-lg px-3 py-2">{error}</p>
            )}
            {success && (
              <p className="text-sm text-[#10B981] bg-[#10B981]/10 rounded-lg px-3 py-2">{success}</p>
            )}

            <Button type="submit" loading={loading} className="w-full">
              {mode === 'login' && 'Se connecter'}
              {mode === 'register' && 'Créer le compte'}
              {mode === 'reset' && 'Envoyer le lien'}
            </Button>
          </form>

          <div className="mt-5 space-y-2 text-center text-sm">
            {mode === 'login' && (
              <>
                <button onClick={() => switchMode('reset')} className="block w-full text-[#9CA3AF] hover:text-[#F9FAFB] transition-colors">
                  Mot de passe oublié ?
                </button>
                <button onClick={() => switchMode('register')} className="block w-full text-[#2563EB] hover:text-[#3B82F6] transition-colors font-medium">
                  Pas encore de compte ? Créer un compte
                </button>
              </>
            )}
            {(mode === 'register' || mode === 'reset') && (
              <button onClick={() => switchMode('login')} className="text-[#9CA3AF] hover:text-[#F9FAFB] transition-colors">
                ← Retour à la connexion
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
