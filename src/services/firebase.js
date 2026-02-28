/**
 * CarOS — Firebase service
 */

import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { FIREBASE_CONFIG } from '../constants/config.js';

// ── Init ──
const app = initializeApp(FIREBASE_CONFIG);
export const db = getFirestore(app);
export const auth = getAuth(app);

// ── Auth helpers ──
export async function login(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function logout() {
  return signOut(auth);
}

export function onAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

// ── Firestore helpers ──
export async function getAll(col) {
  const snap = await getDocs(collection(db, col));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getOne(col, id) {
  const snap = await getDoc(doc(db, col, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function create(col, data) {
  const ref = await addDoc(collection(db, col), {
    ...data,
    createdAt: new Date().toISOString(),
  });
  return ref.id;
}

export async function update(col, id, data) {
  return updateDoc(doc(db, col, id), {
    ...data,
    updatedAt: new Date().toISOString(),
  });
}

export async function remove(col, id) {
  return deleteDoc(doc(db, col, id));
}

export function subscribe(col, callback, constraints = []) {
  const q = query(collection(db, col), ...constraints);
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

// Re-export query builders
export { query, where, orderBy, collection, doc };
