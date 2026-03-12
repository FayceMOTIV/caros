import { useState, useEffect, useRef } from 'react'
import useStore from '../../stores/useStore'
import { auth, db, onSnapshot } from '../../services/firebase'
import { collection, query, orderBy, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore'
import { sendARIAMessage } from '../../services/aria'
import Card from '../ui/Card'
import Button from '../ui/Button'

const quickChips = [
  'Quel est mon CA ce mois-ci ?',
  'Quelles factures sont en retard ?',
  'Quels véhicules VO sont disponibles ?',
  'Résume mon activité de la semaine',
]

export default function ARIA() {
  const { clients, devis, factures, vehiculesVO } = useStore()
  const [sessions, setSessions] = useState([])
  const [activeSession, setActiveSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const chatEndRef = useRef(null)
  const speechSupported = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

  const userId = auth.currentUser?.uid

  useEffect(() => {
    if (!userId) return
    const sessionsRef = collection(db, 'aria_conversations', userId, 'sessions')
    const q = query(sessionsRef, orderBy('createdAt', 'desc'))
    const unsubscribe = onSnapshot(q, (snap) => {
      setSessions(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    })
    return () => unsubscribe()
  }, [userId])

  useEffect(() => {
    if (activeSession) {
      setMessages(activeSession.messages || [])
    }
  }, [activeSession])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const createSession = async () => {
    if (!userId) return null
    const sessionsRef = collection(db, 'aria_conversations', userId, 'sessions')
    const ref = await addDoc(sessionsRef, {
      messages: [],
      title: 'Nouvelle conversation',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    const session = { id: ref.id, messages: [], title: 'Nouvelle conversation' }
    setActiveSession(session)
    setMessages([])
    return session
  }

  const sendMessage = async (text, sessionOverride) => {
    if (!text.trim() || thinking) return
    setError(null)

    let session = sessionOverride || activeSession
    if (!session) {
      session = await createSession()
      if (!session) return
    }

    const userMsg = { role: 'user', content: text, timestamp: Date.now() }
    const historyBeforeSend = [...messages]
    const updatedMessages = [...historyBeforeSend, userMsg]
    setMessages(updatedMessages)
    setInput('')
    setThinking(true)

    const context = {
      clients: clients.slice(0, 50),
      devis: devis.slice(0, 50),
      factures: factures.slice(0, 50),
      vehiculesVO: vehiculesVO.slice(0, 50),
    }

    try {
      const response = await sendARIAMessage(text, historyBeforeSend, context)
      const assistantMsg = { role: 'assistant', content: response.reply, timestamp: Date.now() }
      const finalMessages = [...updatedMessages, assistantMsg]
      setMessages(finalMessages)

      if (userId) {
        const sessionRef = doc(db, 'aria_conversations', userId, 'sessions', session.id)
        await updateDoc(sessionRef, {
          messages: finalMessages,
          updatedAt: serverTimestamp(),
          title: text.slice(0, 40),
        })
      }
    } catch (err) {
      console.error('ARIA error:', err)
      setError('Erreur de communication avec ARIA. Vérifiez votre connexion.')
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Désolé, une erreur est survenue. Réessayez dans un instant.',
        timestamp: Date.now(),
      }])
    } finally {
      setThinking(false)
    }
  }

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.lang = 'fr-FR'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript
      setInput(text)
      setListening(false)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)
    setListening(true)
    recognition.start()
  }

  const handleChipClick = async (chip) => {
    if (!activeSession) {
      const session = await createSession()
      sendMessage(chip, session)
    } else {
      sendMessage(chip)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-7rem)]">
      <Card className="w-72 flex-shrink-0 flex flex-col overflow-hidden hidden lg:flex">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#F9FAFB]">Conversations</h3>
          <Button variant="ghost" className="text-xs" onClick={createSession}>+ Nouveau</Button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1">
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSession(s)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm truncate transition-colors ${
                activeSession?.id === s.id ? 'bg-[#2563EB] text-white' : 'text-[#9CA3AF] hover:bg-[#1F2937]'
              }`}
            >
              {s.title || 'Sans titre'}
            </button>
          ))}
          {sessions.length === 0 && <p className="text-xs text-[#9CA3AF] px-3">Aucune conversation</p>}
        </div>
      </Card>

      <div className="flex-1 flex flex-col">
        <Card className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-4 mb-4">
            {messages.length === 0 && (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-[#2563EB]/20 flex items-center justify-center mx-auto mb-4">
                    <span className="text-2xl font-bold text-[#2563EB]">A</span>
                  </div>
                  <p className="text-[#F9FAFB] font-medium mb-1">ARIA est prête</p>
                  <p className="text-[#9CA3AF] text-sm">Posez-moi une question sur votre activité</p>
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-white text-sm font-bold mr-2 flex-shrink-0">A</div>
                )}
                <div className={`max-w-[70%] px-4 py-3 rounded-xl text-sm whitespace-pre-wrap ${
                  msg.role === 'user' ? 'bg-[#2563EB] text-white' : 'bg-[#141720] border border-[#1F2937] text-[#F9FAFB]'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex justify-start">
                <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-white text-sm font-bold mr-2">A</div>
                <div className="bg-[#141720] border border-[#1F2937] px-4 py-3 rounded-xl text-sm text-[#9CA3AF]">
                  <span className="inline-flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>.</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>.</span>
                  </span>
                  {' '}ARIA réfléchit...
                </div>
              </div>
            )}
            {error && (
              <p className="text-xs text-[#EF4444] text-center">{error}</p>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  onClick={() => handleChipClick(chip)}
                  disabled={thinking}
                  className="text-xs bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB] px-3 py-1.5 rounded-full transition-colors disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                className="flex-1 bg-[#090A0F] border border-[#1F2937] rounded-lg px-4 py-2.5 text-sm text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                placeholder="Demandez quelque chose à ARIA..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleVoice}
                  className={`px-3 rounded-lg border border-[#1F2937] transition-colors ${listening ? 'bg-[#EF4444] text-white' : 'text-[#9CA3AF] hover:text-[#F9FAFB]'}`}
                >
                  🎤
                </button>
              )}
              <Button type="submit" disabled={!input.trim() || thinking}>Envoyer</Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  )
}
