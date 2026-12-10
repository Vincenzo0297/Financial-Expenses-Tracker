import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteWishlistItem,
  saveWishlistItem,
  subscribeToWishlistItems,
} from '../userData.js'
import '../User Page/UserPage.css'
import './WishlistPage.css'

const mobileMenuQuery = '(max-width: 720px)'

function formatPrice(price) {
  return new Intl.NumberFormat('en-SG', {
    style: 'currency',
    currency: 'SGD',
  }).format(price)
}

function WishlistPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [items, setItems] = useState([])
  const [name, setName] = useState('')
  const [estimatedPrice, setEstimatedPrice] = useState('')
  const [comment, setComment] = useState('')
  const [editingItemId, setEditingItemId] = useState(null)
  const [deletingItemId, setDeletingItemId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let unsubscribeItems = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeItems()
      setUser(authenticatedUser)
      setItems([])
      setError('')

      if (!authenticatedUser) {
        setLoading(false)
        window.location.replace('/')
        return
      }

      setLoading(true)
      unsubscribeItems = subscribeToWishlistItems(
        authenticatedUser.uid,
        (wishlistItems) => {
          setItems(wishlistItems)
          setLoading(false)
        },
        (wishlistError) => {
          setError(`Unable to load your wishlist (Firebase error: ${wishlistError.code || 'unknown'}).`)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeItems()
    }
  }, [])

  useEffect(() => {
    function syncSidebarToViewport() {
      setSidebarOpen(!window.matchMedia(mobileMenuQuery).matches)
    }

    function closeSidebarOnEscape(event) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }

    window.addEventListener('resize', syncSidebarToViewport)
    window.addEventListener('keydown', closeSidebarOnEscape)

    return () => {
      window.removeEventListener('resize', syncSidebarToViewport)
      window.removeEventListener('keydown', closeSidebarOnEscape)
    }
  }, [])

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function resetForm() {
    setName('')
    setEstimatedPrice('')
    setComment('')
    setEditingItemId(null)
    setError('')
    setStatus('')
  }

  function handleEditItem(item) {
    setName(item.name)
    setEstimatedPrice(item.estimatedPrice == null ? '' : String(item.estimatedPrice))
    setComment(item.comment || '')
    setEditingItemId(item.id)
    setError('')
    setStatus('')
  }

  async function handleSaveItem(event) {
    event.preventDefault()
    setError('')
    setStatus('')

    const trimmedName = name.trim()
    const parsedPrice = estimatedPrice.trim() === '' ? null : Number(estimatedPrice)
    const trimmedComment = comment.trim()

    if (!trimmedName) {
      setError('Please enter an item name.')
      return
    }

    if (trimmedName.length > 120) {
      setError('Item names must be 120 characters or fewer.')
      return
    }

    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setError('Enter a valid estimated price, or leave it blank.')
      return
    }

    if (trimmedComment.length > 500) {
      setError('Comments must be 500 characters or fewer.')
      return
    }

    if (!user) {
      setError('Please sign in again to save wishlist items.')
      return
    }

    setSaving(true)
    try {
      await saveWishlistItem(user.uid, editingItemId, {
        name: trimmedName,
        estimatedPrice: parsedPrice,
        comment: trimmedComment,
      })
      setName('')
      setEstimatedPrice('')
      setComment('')
      setEditingItemId(null)
      setStatus(editingItemId ? 'Wishlist item updated.' : 'Wishlist item added.')
    } catch (saveError) {
      setError(`Unable to save this wishlist item (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteItem(item) {
    if (!user) {
      setError('Please sign in again to remove wishlist items.')
      return
    }

    setError('')
    setStatus('')
    setDeletingItemId(item.id)
    try {
      await deleteWishlistItem(user.uid, item.id)
      if (editingItemId === item.id) {
        setName('')
        setEstimatedPrice('')
        setComment('')
        setEditingItemId(null)
      }
      setStatus('Wishlist item deleted.')
    } catch (deleteError) {
      setError(`Unable to delete this wishlist item (Firebase error: ${deleteError.code || 'unknown'}).`)
    } finally {
      setDeletingItemId(null)
    }
  }

  async function handleLogOut() {
    try {
      await signOut(auth)
      window.location.assign('/')
    } catch (logoutError) {
      setError(`Unable to sign out (Firebase error: ${logoutError.code || 'unknown'}).`)
    }
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Your wishlist'

  return (
    <div className={`dashboard${sidebarOpen ? ' menu-open' : ''}`}>
      {sidebarOpen && (
        <button
          className="dashboard-overlay"
          type="button"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`dashboard-sidebar${sidebarOpen ? ' open' : ''}`}>
        <a className="dashboard-logo" href="/user">financy<span>.</span></a>
        <p className="dashboard-menu-heading">MENU</p>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <a className="dashboard-nav-item" href="/user" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">⌂</span> Overview
          </a>
          <a className="dashboard-nav-item" href="/calendar" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">📅</span> Calendar (Important Dates)
          </a>
          <a className="dashboard-nav-item selected" href="/wishlist" aria-current="page" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🎁</span> Wishlist / Things to buy
          </a>
          <a className="dashboard-nav-item" href="/Travel" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">✈️</span> Travel Planner
          </a>
        </nav>
        <button className="dashboard-logout profile-logout" type="button" onClick={handleLogOut}>
          <span aria-hidden="true">↪</span> Log out
        </button>
      </aside>

      <main className={`dashboard-main${sidebarOpen ? '' : ' sidebar-closed'}`}>
        <header className="dashboard-header">
          <button
            className="dashboard-menu-button"
            type="button"
            aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <div>
            <p className="dashboard-date">
              {new Intl.DateTimeFormat('en', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(new Date())}
            </p>
            <h1>Wishlist</h1>
          </div>
        </header>

        <div className="dashboard-content wishlist-content">
          <div className="wishlist-intro">
            <h2>Hello, {displayName}</h2>
            <p>Keep a list of the things you would like to buy and what they might cost.</p>
          </div>

          <section className="transactions-card wishlist-form-card" aria-labelledby="wishlist-form-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="wishlist-form-title">{editingItemId ? 'Edit wishlist item' : 'Add something to your wishlist'}</h2>
                <p>Estimated price and comment are optional.</p>
              </div>
            </div>

            <form className="wishlist-form" onSubmit={handleSaveItem}>
              <div className="wishlist-field">
                <label htmlFor="wishlist-item-name">Item name</label>
                <input
                  id="wishlist-item-name"
                  type="text"
                  maxLength={120}
                  placeholder="e.g. New headphones"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>
              <div className="wishlist-field">
                <label htmlFor="wishlist-item-price">Estimated price (SGD)</label>
                <input
                  id="wishlist-item-price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={estimatedPrice}
                  onChange={(event) => setEstimatedPrice(event.target.value)}
                />
              </div>
              <div className="wishlist-field wishlist-comment-field">
                <label htmlFor="wishlist-item-comment">Comment (optional)</label>
                <textarea
                  id="wishlist-item-comment"
                  maxLength={500}
                  placeholder="Add a note about this item"
                  rows={3}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </div>
              <div className="wishlist-form-actions">
                <button className="transaction-submit" type="submit" disabled={saving || !user}>
                  {saving ? 'Saving...' : editingItemId ? 'Save changes' : 'Add to wishlist'}
                </button>
                {editingItemId && (
                  <button
                    className="transaction-cancel"
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {error && <p className="wishlist-message error" role="alert">{error}</p>}
            {status && <p className="wishlist-message success" role="status">{status}</p>}
          </section>

          <section className="transactions-card wishlist-list-card" aria-labelledby="wishlist-list-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="wishlist-list-title">Your wishlist</h2>
                <p>{items.length} {items.length === 1 ? 'item' : 'items'}</p>
              </div>
            </div>

            {loading ? (
              <p className="wishlist-empty" role="status">Loading your wishlist...</p>
            ) : error && items.length === 0 ? (
              <p className="wishlist-empty">{error}</p>
            ) : items.length === 0 ? (
              <p className="wishlist-empty">Your wishlist is empty. Add something you would like to buy.</p>
            ) : (
              <ul className="wishlist-list">
                {items.map((item) => (
                  <li className="wishlist-item" key={item.id}>
                    <div className="wishlist-item-details">
                      <strong>{item.name}</strong>
                      <span>{item.estimatedPrice == null ? 'Price not set' : formatPrice(item.estimatedPrice)}</span>
                      {item.comment?.trim() && (
                        <p className="wishlist-item-comment">{item.comment}</p>
                      )}
                    </div>
                    <div className="wishlist-item-actions">
                      <button
                        className="transaction-action edit"
                        type="button"
                        onClick={() => handleEditItem(item)}
                        disabled={saving || deletingItemId !== null}
                      >
                        Edit
                      </button>
                      <button
                        className="transaction-action delete"
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        disabled={saving || deletingItemId !== null}
                      >
                        {deletingItemId === item.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

export default WishlistPage
