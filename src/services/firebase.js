import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import {
  getFirestore,
  collection as firestoreCollection,
  doc as firestoreDoc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  query,
  where,
} from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app, 'europe-west1')
export const storage = getStorage(app)

// ─── CRUD ────────────────────────────────────────────────────────────────────

export async function getAll(col) {
  try {
    const uid = auth.currentUser?.uid
    if (!uid) return []
    const q = query(firestoreCollection(db, col), where('garageId', '==', uid))
    const snapshot = await getDocs(q)
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
  } catch (err) {
    console.error(`getAll(${col}):`, err)
    return []
  }
}

export async function getOne(col, id) {
  try {
    const snap = await getDoc(firestoreDoc(db, col, id))
    return snap.exists() ? { id: snap.id, ...snap.data() } : null
  } catch (err) {
    console.error(`getOne(${col}, ${id}):`, err)
    return null
  }
}

export async function create(col, data) {
  try {
    const uid = auth.currentUser?.uid
    const ref = await addDoc(firestoreCollection(db, col), {
      ...data,
      garageId: uid,
      createdAt: serverTimestamp(),
    })
    return ref.id
  } catch (err) {
    console.error(`create(${col}):`, err)
    throw err
  }
}

export async function update(col, id, data) {
  try {
    await updateDoc(firestoreDoc(db, col, id), { ...data, updatedAt: serverTimestamp() })
  } catch (err) {
    console.error(`update(${col}, ${id}):`, err)
    throw err
  }
}

export async function remove(col, id) {
  try {
    await deleteDoc(firestoreDoc(db, col, id))
  } catch (err) {
    console.error(`remove(${col}, ${id}):`, err)
    throw err
  }
}

// ─── REALTIME ────────────────────────────────────────────────────────────────

export function subscribe(col, callback) {
  const uid = auth.currentUser?.uid
  if (!uid) return () => {}
  const q = query(firestoreCollection(db, col), where('garageId', '==', uid))
  return onSnapshot(q, snapshot => {
    callback(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))
  })
}

export function subscribeQuery(q, callback) {
  return onSnapshot(q, snapshot => {
    callback(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))
  })
}

// ─── NUMÉROTATION ATOMIQUE ───────────────────────────────────────────────────

export async function getNextNumero(type, prefix) {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Non authentifié')

  const counterRef = firestoreDoc(db, 'counters', `${uid}_${type}`)
  let nextNum = 1

  await runTransaction(db, async (transaction) => {
    const counterDoc = await transaction.get(counterRef)
    nextNum = counterDoc.exists() ? (counterDoc.data().count + 1) : 1
    transaction.set(counterRef, { count: nextNum, garageId: uid })
  })

  const year = new Date().getFullYear()
  return `${prefix}-${year}-${String(nextNum).padStart(3, '0')}`
}

// ─── STORAGE ─────────────────────────────────────────────────────────────────

export async function uploadPhoto(path, file) {
  const ref = storageRef(storage, path)
  await uploadBytes(ref, file)
  return getDownloadURL(ref)
}

// ─── RE-EXPORTS ──────────────────────────────────────────────────────────────

export { firestoreCollection, firestoreDoc, setDoc, getDocs, serverTimestamp, onSnapshot, query, where }

export { httpsCallable }
