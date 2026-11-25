import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase'
import {
  subscribeToTransactions,
  subscribeToUserProfile,
} from './userData.js'

function useDashboardData() {
  const [user, setUser] = useState(null)
  const [profileName, setProfileName] = useState('')
  const [profileError, setProfileError] = useState('')
  const [transactions, setTransactions] = useState([])
  const [transactionsLoading, setTransactionsLoading] = useState(true)
  const [transactionsError, setTransactionsError] = useState('')

  useEffect(() => {
    let unsubscribeProfile = () => {}
    let unsubscribeTransactions = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeTransactions()
      unsubscribeProfile()

      setUser(authenticatedUser)
      setProfileName('')
      setProfileError('')
      setTransactions([])
      setTransactionsError('')

      if (!authenticatedUser) {
        setTransactionsLoading(false)
        return
      }

      setTransactionsLoading(true)
      unsubscribeProfile = subscribeToUserProfile(
        authenticatedUser.uid,
        (profile) => {
          const name = profile?.name
          setProfileName(typeof name === 'string' ? name.trim() : '')
        },
        (error) => {
          setProfileError(
            `Unable to load your profile name (Firebase error: ${error.code || 'unknown'}).`,
          )
        },
      )

      unsubscribeTransactions = subscribeToTransactions(
        authenticatedUser.uid,
        (userTransactions) => {
          setTransactions(userTransactions)
          setTransactionsLoading(false)
        },
        (error) => {
          setTransactionsError(
            `Unable to load transactions (Firebase error: ${error.code || 'unknown'}).`,
          )
          setTransactionsLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeTransactions()
      unsubscribeProfile()
    }
  }, [])

  return {
    user,
    profileName,
    profileError,
    transactions,
    transactionsLoading,
    transactionsError,
  }
}

export default useDashboardData
