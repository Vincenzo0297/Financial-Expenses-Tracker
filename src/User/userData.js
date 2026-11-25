import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../firebase'

export function subscribeToUserProfile(userId, onChange, onError) {
  return onSnapshot(
    doc(db, 'users', userId),
    (profileSnapshot) => {
      onChange(profileSnapshot.exists() ? profileSnapshot.data() : null)
    },
    onError,
  )
}

export function subscribeToTransactions(userId, onChange, onError) {
  const transactionsQuery = query(
    collection(db, 'users', userId, 'transactions'),
    orderBy('date', 'desc'),
  )

  return onSnapshot(
    transactionsQuery,
    (snapshot) => {
      const transactions = snapshot.docs.map((transactionDocument) => ({
        id: transactionDocument.id,
        ...transactionDocument.data(),
      }))
      onChange(transactions)
    },
    onError,
  )
}

export function saveTransaction(userId, transactionId, transactionData) {
  if (transactionId) {
    return updateDoc(
      doc(db, 'users', userId, 'transactions', transactionId),
      transactionData,
    )
  }

  return addDoc(collection(db, 'users', userId, 'transactions'), {
    ...transactionData,
    createdAt: serverTimestamp(),
  })
}

export function deleteTransaction(userId, transactionId) {
  return deleteDoc(doc(db, 'users', userId, 'transactions', transactionId))
}

export function createUserProfile(userId, profile) {
  return setDoc(doc(db, 'users', userId), {
    ...profile,
    createdAt: serverTimestamp(),
  })
}

export function updateUserProfile(userId, changes) {
  return updateDoc(doc(db, 'users', userId), changes)
}
