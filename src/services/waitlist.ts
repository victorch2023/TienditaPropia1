import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore'
import { FirebaseError } from 'firebase/app'
import { db } from './firebase'
import { demoError, isDemoMode } from '../config/demo'

const COL = 'stockWaitlist'

export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export interface WaitlistEntry {
  id: string
  storeId: string
  email: string
  productId?: string
  createdAt: number
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  const e = normalizeEmail(email)
  return e.length <= 254 && EMAIL_PATTERN.test(e)
}

/**
 * Registra un email en la lista de espera. Id determinístico por tienda+email:
 * un segundo registro del mismo email es un update (denegado por reglas) y se
 * trata como "ya registrado".
 */
export async function joinWaitlist(
  storeId: string,
  rawEmail: string,
  productId?: string
): Promise<void> {
  const email = normalizeEmail(rawEmail)
  if (!isValidEmail(email)) throw new Error('Email inválido')
  if (isDemoMode()) return

  const id = `${storeId}_${encodeURIComponent(email)}`
  try {
    await setDoc(doc(db, COL, id), {
      storeId,
      email,
      ...(productId ? { productId } : {}),
      createdAt: serverTimestamp(),
    })
  } catch (err) {
    if (err instanceof FirebaseError && err.code === 'permission-denied') return
    throw err
  }
}

export async function getWaitlist(storeId: string): Promise<WaitlistEntry[]> {
  if (isDemoMode()) return []
  const snap = await getDocs(
    query(collection(db, COL), where('storeId', '==', storeId))
  )
  return snap.docs
    .map((d) => {
      const data = d.data()
      const createdAt =
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0
      return {
        id: d.id,
        storeId: data.storeId,
        email: data.email,
        productId: data.productId,
        createdAt,
      } as WaitlistEntry
    })
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function deleteWaitlistEntry(id: string): Promise<void> {
  if (isDemoMode()) throw demoError('Eliminar emails de la lista de espera')
  await deleteDoc(doc(db, COL, id))
}
