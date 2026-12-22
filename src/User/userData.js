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

export function subscribeToCalendarEvents(userId, onChange, onError) {
  const eventsQuery = query(
    collection(db, 'users', userId, 'calendarEvents'),
    orderBy('date', 'asc'),
  )

  return onSnapshot(
    eventsQuery,
    (snapshot) => {
      const events = snapshot.docs.map((eventDocument) => ({
        id: eventDocument.id,
        ...eventDocument.data(),
      }))
      onChange(events)
    },
    onError,
  )
}

export function saveCalendarEvent(userId, eventData) {
  return addDoc(collection(db, 'users', userId, 'calendarEvents'), {
    ...eventData,
    createdAt: serverTimestamp(),
  })
}

export function deleteCalendarEvent(userId, eventId) {
  return deleteDoc(doc(db, 'users', userId, 'calendarEvents', eventId))
}

export function subscribeToWishlistItems(userId, onChange, onError) {
  const wishlistQuery = query(
    collection(db, 'users', userId, 'wishlistItems'),
    orderBy('name', 'asc'),
  )

  return onSnapshot(
    wishlistQuery,
    (snapshot) => {
      const items = snapshot.docs.map((itemDocument) => ({
        id: itemDocument.id,
        ...itemDocument.data(),
      }))
      items.sort((firstItem, secondItem) => (
        (secondItem.createdAt?.toMillis?.() ?? 0) - (firstItem.createdAt?.toMillis?.() ?? 0)
        || firstItem.name.localeCompare(secondItem.name)
      ))
      onChange(items)
    },
    onError,
  )
}

export function saveWishlistItem(userId, itemId, itemData) {
  if (itemId) {
    return updateDoc(
      doc(db, 'users', userId, 'wishlistItems', itemId),
      itemData,
    )
  }

  return addDoc(collection(db, 'users', userId, 'wishlistItems'), {
    ...itemData,
    createdAt: serverTimestamp(),
  })
}

export function deleteWishlistItem(userId, itemId) {
  return deleteDoc(doc(db, 'users', userId, 'wishlistItems', itemId))
}

export function subscribeToTravelPlans(userId, onChange, onError) {
  const travelPlansQuery = query(
    collection(db, 'users', userId, 'travelPlans'),
    orderBy('date', 'asc'),
  )

  return onSnapshot(
    travelPlansQuery,
    (snapshot) => {
      const plans = snapshot.docs.map((planDocument) => ({
        id: planDocument.id,
        ...planDocument.data(),
      }))
      onChange(plans)
    },
    onError,
  )
}

export function saveTravelPlanItem(userId, itemId, itemData) {
  if (itemId) {
    return updateDoc(
      doc(db, 'users', userId, 'travelPlans', itemId),
      itemData,
    )
  }

  return addDoc(collection(db, 'users', userId, 'travelPlans'), {
    ...itemData,
    createdAt: serverTimestamp(),
  })
}

export function deleteTravelPlanItem(userId, itemId) {
  return deleteDoc(doc(db, 'users', userId, 'travelPlans', itemId))
}

export function subscribeToRegionLocations(userId, onChange, onError) {
  const locationsQuery = query(
    collection(db, 'users', userId, 'regionLocations'),
    orderBy('location', 'asc'),
  )

  return onSnapshot(
    locationsQuery,
    (snapshot) => {
      const locations = snapshot.docs.map((locationDocument) => ({
        id: locationDocument.id,
        ...locationDocument.data(),
      }))
      onChange(locations)
    },
    onError,
  )
}

export function saveRegionLocation(userId, locationId, locationData) {
  if (locationId) {
    return updateDoc(
      doc(db, 'users', userId, 'regionLocations', locationId),
      locationData,
    )
  }

  return addDoc(collection(db, 'users', userId, 'regionLocations'), {
    ...locationData,
    createdAt: serverTimestamp(),
  })
}

export function deleteRegionLocation(userId, locationId) {
  return deleteDoc(doc(db, 'users', userId, 'regionLocations', locationId))
}

export function subscribeToActivityItems(userId, onChange, onError) {
  const activitiesQuery = query(
    collection(db, 'users', userId, 'activityItems'),
    orderBy('activity', 'asc'),
  )

  return onSnapshot(
    activitiesQuery,
    (snapshot) => {
      const activities = snapshot.docs.map((activityDocument) => ({
        id: activityDocument.id,
        ...activityDocument.data(),
      }))
      onChange(activities)
    },
    onError,
  )
}

export function saveActivityItem(userId, activityId, activityData) {
  if (activityId) {
    return updateDoc(
      doc(db, 'users', userId, 'activityItems', activityId),
      activityData,
    )
  }

  return addDoc(collection(db, 'users', userId, 'activityItems'), {
    ...activityData,
    createdAt: serverTimestamp(),
  })
}

export function deleteActivityItem(userId, activityId) {
  return deleteDoc(doc(db, 'users', userId, 'activityItems', activityId))
}

export function subscribeToFoodExplorerItems(userId, onChange, onError) {
  const foodItemsQuery = query(
    collection(db, 'users', userId, 'foodExplorerItems'),
    orderBy('name', 'asc'),
  )

  return onSnapshot(
    foodItemsQuery,
    (snapshot) => {
      const foodItems = snapshot.docs.map((foodDocument) => ({
        id: foodDocument.id,
        ...foodDocument.data(),
      }))
      onChange(foodItems)
    },
    onError,
  )
}

export function saveFoodExplorerItem(userId, foodData) {
  return addDoc(collection(db, 'users', userId, 'foodExplorerItems'), {
    ...foodData,
    createdAt: serverTimestamp(),
  })
}

export function updateFoodExplorerItem(userId, foodId, changes) {
  return updateDoc(doc(db, 'users', userId, 'foodExplorerItems', foodId), changes)
}

export function deleteFoodExplorerItem(userId, foodId) {
  return deleteDoc(doc(db, 'users', userId, 'foodExplorerItems', foodId))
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
