import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteFoodExplorerItem,
  saveFoodExplorerItem,
  subscribeToFoodExplorerItems,
  updateFoodExplorerItem,
} from '../userData.js'
import '../User Page/UserPage.css'
import './FoodExplorerPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const pageSize = 10

function FoodExplorerPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [foodItems, setFoodItems] = useState([])
  const [foodNameSearch, setFoodNameSearch] = useState('')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [tried, setTried] = useState(false)
  const [editingFoodId, setEditingFoodId] = useState(null)
  const [viewingFood, setViewingFood] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingFoodId, setUpdatingFoodId] = useState(null)
  const [deletingFoodId, setDeletingFoodId] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let unsubscribeFoodItems = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeFoodItems()
      setUser(authenticatedUser)
      setFoodItems([])
      setError('')

      if (!authenticatedUser) {
        setLoading(false)
        window.location.replace('/')
        return
      }

      setLoading(true)
      unsubscribeFoodItems = subscribeToFoodExplorerItems(
        authenticatedUser.uid,
        (items) => {
          setFoodItems(items)
          setLoading(false)
        },
        (foodError) => {
          setError(`Unable to load your food list (Firebase error: ${foodError.code || 'unknown'}).`)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeFoodItems()
    }
  }, [])

  useEffect(() => {
    function syncSidebarToViewport() {
      setSidebarOpen(!window.matchMedia(mobileMenuQuery).matches)
    }

    function closeSidebarOnEscape(event) {
      if (event.key === 'Escape') {
        if (viewingFood) setViewingFood(null)
        else setSidebarOpen(false)
      }
    }

    window.addEventListener('resize', syncSidebarToViewport)
    window.addEventListener('keydown', closeSidebarOnEscape)

    return () => {
      window.removeEventListener('resize', syncSidebarToViewport)
      window.removeEventListener('keydown', closeSidebarOnEscape)
    }
  }, [viewingFood])

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function resetForm() {
    setName('')
    setCategory('')
    setDescription('')
    setLocation('')
    setTried(false)
    setEditingFoodId(null)
    setFormOpen(false)
    setError('')
    setStatus('')
  }

  function handleEditFood(item) {
    setName(item.name)
    setCategory(item.category || '')
    setDescription(item.description || '')
    setLocation(item.location)
    setTried(Boolean(item.tried))
    setEditingFoodId(item.id)
    setFormOpen(true)
    setError('')
    setStatus('')
  }

  function handleAddFoodClick() {
    if (formOpen) {
      resetForm()
      return
    }

    setName('')
    setCategory('')
    setDescription('')
    setLocation('')
    setTried(false)
    setEditingFoodId(null)
    setFormOpen(true)
    setError('')
    setStatus('')
  }

  async function handleSaveFood(event) {
    event.preventDefault()
    setError('')
    setStatus('')

    const foodName = name.trim()
    const foodCategory = category.trim()
    const foodDescription = description.trim()
    const foodLocation = location.trim()

    if (!foodName || !foodCategory || !foodLocation) {
      setError('Please enter a food name, category, and location.')
      return
    }

    if (foodName.length > 120 || foodCategory.length > 80 || foodLocation.length > 120 || foodDescription.length > 500) {
      setError('Name and location must be 120 characters or fewer, category 80 or fewer, and description 500 or fewer.')
      return
    }

    if (!user) {
      setError('Please sign in again to save food entries.')
      return
    }

    setSaving(true)
    try {
      const foodData = {
        name: foodName,
        category: foodCategory,
        description: foodDescription,
        location: foodLocation,
        tried,
      }
      const wasEditing = Boolean(editingFoodId)
      if (wasEditing) {
        await updateFoodExplorerItem(user.uid, editingFoodId, foodData)
      } else {
        await saveFoodExplorerItem(user.uid, foodData)
      }
      resetForm()
      setCurrentPage(1)
      setFoodNameSearch('')
      setStatus(wasEditing ? 'Food updated.' : 'Food added to your explorer.')
    } catch (saveError) {
      setError(`Unable to save this food (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleTriedChange(item) {
    if (!user) {
      setError('Please sign in again to update food entries.')
      return
    }

    setError('')
    setStatus('')
    setUpdatingFoodId(item.id)
    try {
      await updateFoodExplorerItem(user.uid, item.id, { tried: !item.tried })
      setStatus(`${item.name} marked as ${item.tried ? 'not tried' : 'tried'}.`)
    } catch (updateError) {
      setError(`Unable to update this food (Firebase error: ${updateError.code || 'unknown'}).`)
    } finally {
      setUpdatingFoodId(null)
    }
  }

  async function handleDeleteFood(item) {
    if (!user) {
      setError('Please sign in again to remove food entries.')
      return
    }

    setError('')
    setStatus('')
    setDeletingFoodId(item.id)
    try {
      await deleteFoodExplorerItem(user.uid, item.id)
      setStatus('Food removed from your explorer.')
    } catch (deleteError) {
      setError(`Unable to delete this food (Firebase error: ${deleteError.code || 'unknown'}).`)
    } finally {
      setDeletingFoodId(null)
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

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Food Explorer'
  const normalizedFoodNameSearch = foodNameSearch.trim().toLowerCase()
  const filteredFoodItems = normalizedFoodNameSearch
    ? foodItems.filter((item) => (
      typeof item.name === 'string'
      && item.name.toLowerCase().includes(normalizedFoodNameSearch)
    ))
    : foodItems
  const pageCount = Math.ceil(filteredFoodItems.length / pageSize)
  const safeCurrentPage = Math.min(currentPage, Math.max(pageCount, 1))
  const visibleFoodItems = filteredFoodItems.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize,
  )
  const firstFood = filteredFoodItems.length ? (safeCurrentPage - 1) * pageSize + 1 : 0
  const lastFood = Math.min(safeCurrentPage * pageSize, filteredFoodItems.length)

  return (
    <div className={`dashboard food-explorer-dashboard${sidebarOpen ? ' menu-open' : ''}`}>
      {sidebarOpen && (
        <button className="dashboard-overlay" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />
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
          <a className="dashboard-nav-item" href="/wishlist" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🎁</span> Wishlist / Things to buy
          </a>
          <a className="dashboard-nav-item selected" href="/food-explorer" aria-current="page" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🍜</span> Food Explorer
          </a>
          <a className="dashboard-nav-item" href="/Travel" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">✈️</span> Travel Planner
          </a>
          <a className="dashboard-nav-item" href="/regions" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">📍</span> Regions
          </a>
          <a className="dashboard-nav-item" href="/activity" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🎯</span> Activity
          </a>
        </nav>
        <button className="dashboard-logout profile-logout" type="button" onClick={handleLogOut}>
          <span aria-hidden="true">↪</span> Log out
        </button>
      </aside>

      <main className={`dashboard-main${sidebarOpen ? '' : ' sidebar-closed'}`}>
        <header className="dashboard-header">
          <button className="dashboard-menu-button" type="button" aria-label={sidebarOpen ? 'Close menu' : 'Open menu'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}><span /><span /><span /></button>
          <div>
            <p className="dashboard-date">
              {new Intl.DateTimeFormat('en', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(new Date())}
            </p>
            <h1>Food Explorer</h1>
          </div>
        </header>

        <div className="dashboard-content food-explorer-content">
          <div className="food-explorer-intro">
            <div>
              <h2>Hello, {displayName}</h2>
              <p>Save the foods you want to try and keep track of the ones you have tried.</p>
            </div>
            <button className="transaction-submit food-add-button" type="button" onClick={handleAddFoodClick}>
              {formOpen ? 'Close form' : '+ Add food'}
            </button>
          </div>

          {formOpen && (
            <section className="transactions-card food-form-card" aria-labelledby="food-form-title">
              <div className="dashboard-section-heading">
                <div>
                  <h2 id="food-form-title">{editingFoodId ? 'Edit food' : 'Add a food'}</h2>
                  <p>Add the name, category, description, and where to find it.</p>
                </div>
              </div>
              <form className="food-form" onSubmit={handleSaveFood}>
                <div className="food-field">
                  <label htmlFor="food-name">Food name</label>
                  <input id="food-name" type="text" maxLength={120} placeholder="e.g. Hainanese chicken rice" value={name} onChange={(event) => setName(event.target.value)} required />
                </div>
                <div className="food-field">
                  <label htmlFor="food-category">Category</label>
                  <input id="food-category" type="text" maxLength={80} placeholder="e.g. Dessert, noodles, local food" value={category} onChange={(event) => setCategory(event.target.value)} required />
                </div>
                <div className="food-field">
                  <label htmlFor="food-location">Location</label>
                  <input id="food-location" type="text" maxLength={120} placeholder="Restaurant or area" value={location} onChange={(event) => setLocation(event.target.value)} required />
                </div>
                <div className="food-field food-description-field">
                  <label htmlFor="food-description">Description</label>
                  <textarea id="food-description" maxLength={500} placeholder="What makes you want to try it?" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
                </div>
                <label className="food-tried-field" htmlFor="food-tried">
                  <input id="food-tried" type="checkbox" checked={tried} onChange={(event) => setTried(event.target.checked)} />
                  I have tried this food
                </label>
                <div className="food-form-actions">
                  <button className="transaction-submit" type="submit" disabled={saving || !user}>{saving ? 'Saving...' : editingFoodId ? 'Save changes' : 'Add food'}</button>
                  <button className="transaction-cancel" type="button" onClick={resetForm} disabled={saving}>Cancel</button>
                </div>
              </form>
            </section>
          )}

          {(error || status) && (
            <p className={`food-message ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>
              {error || status}
            </p>
          )}

          <section className="transactions-card food-list-card" aria-labelledby="food-list-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="food-list-title">Foods to explore</h2>
                <p>
                  {foodNameSearch.trim()
                    ? `${filteredFoodItems.length} of ${foodItems.length} foods`
                    : `${foodItems.length} ${foodItems.length === 1 ? 'food' : 'foods'}`}
                </p>
              </div>
            </div>
            {loading ? (
              <p className="food-empty" role="status">Loading your food list...</p>
            ) : (
              <>
                <div className="food-search-toolbar">
                  <label className="food-name-search">
                    <span>Search by food name</span>
                    <input
                      type="search"
                      value={foodNameSearch}
                      onChange={(event) => {
                        setFoodNameSearch(event.target.value)
                        setCurrentPage(1)
                      }}
                      placeholder="Enter a food name"
                    />
                  </label>
                </div>
                <div className="food-table-wrapper" role="region" aria-label="Food explorer entries" tabIndex={0}>
                  <table className="food-table">
                    <thead>
                      <tr>
                        <th scope="col">Food</th>
                        <th scope="col">Category</th>
                        <th scope="col">Description</th>
                        <th scope="col">Location</th>
                        <th scope="col">Tried</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {foodItems.length === 0 ? (
                        <tr>
                          <td className="food-table-empty" colSpan="6">Nothing here yet. Select “Add food” to start your list.</td>
                        </tr>
                      ) : filteredFoodItems.length === 0 ? (
                        <tr>
                          <td className="food-table-empty" colSpan="6">No foods match “{foodNameSearch.trim()}”.</td>
                        </tr>
                      ) : visibleFoodItems.map((item) => (
                        <tr key={item.id}>
                          <td className="food-table-name">{item.name}</td>
                          <td>{item.category || '—'}</td>
                          <td>
                            <div
                              className="food-table-description"
                              title={item.description || 'No description provided.'}
                            >
                              {item.description || '—'}
                            </div>
                          </td>
                          <td>
                            <div className="food-table-truncated" title={item.location}>
                              {item.location}
                            </div>
                          </td>
                          <td>
                            <label className="food-table-tried" htmlFor={`food-tried-${item.id}`}>
                              <input
                                id={`food-tried-${item.id}`}
                                type="checkbox"
                                checked={Boolean(item.tried)}
                                onChange={() => handleTriedChange(item)}
                                disabled={updatingFoodId === item.id || deletingFoodId !== null}
                              />
                              <span>{item.tried ? 'Yes' : 'No'}</span>
                            </label>
                          </td>
                          <td className="food-table-actions">
                            <button type="button" onClick={() => setViewingFood(item)} aria-label={`View ${item.name}`}>View</button>
                            <button type="button" onClick={() => handleEditFood(item)} disabled={saving || updatingFoodId !== null || deletingFoodId !== null} aria-label={`Edit ${item.name}`}>Edit</button>
                            <button
                              type="button"
                              className="delete"
                              onClick={() => handleDeleteFood(item)}
                              disabled={deletingFoodId !== null || updatingFoodId !== null}
                              aria-label={`Delete ${item.name}`}
                            >
                              {deletingFoodId === item.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredFoodItems.length > 0 && (
                  <nav className="transaction-pagination" aria-label="Food explorer pages">
                    <span aria-live="polite">
                      Showing {firstFood}–{lastFood} of {filteredFoodItems.length}
                    </span>
                    {pageCount > 1 && (
                      <div className="pagination-controls">
                        <button
                          type="button"
                          aria-label="Previous food explorer page"
                          disabled={safeCurrentPage === 1}
                          onClick={() => setCurrentPage(safeCurrentPage - 1)}
                        >
                          Previous
                        </button>
                        {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                          <button
                            className={safeCurrentPage === page ? 'current' : ''}
                            type="button"
                            aria-label={`Go to food explorer page ${page}`}
                            aria-current={safeCurrentPage === page ? 'page' : undefined}
                            key={page}
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          type="button"
                          aria-label="Next food explorer page"
                          disabled={safeCurrentPage === pageCount}
                          onClick={() => setCurrentPage(safeCurrentPage + 1)}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </main>
      {viewingFood && (
        <div
          className="food-view-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setViewingFood(null)
          }}
        >
          <section className="food-view-dialog" role="dialog" aria-modal="true" aria-labelledby="food-view-title">
            <header className="food-view-heading">
              <h2 id="food-view-title">{viewingFood.name}</h2>
              <button type="button" className="food-view-close" onClick={() => setViewingFood(null)} autoFocus aria-label="Close food details">×</button>
            </header>
            <dl className="food-view-details">
              <div>
                <dt>Category</dt>
                <dd>{viewingFood.category || '—'}</dd>
              </div>
              <div>
                <dt>Description</dt>
                <dd>{viewingFood.description || 'No description provided.'}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{viewingFood.location}</dd>
              </div>
              <div>
                <dt>Have you tried it?</dt>
                <dd>{viewingFood.tried ? 'Yes' : 'Not yet'}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}

export default FoodExplorerPage
