import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteRegionLocation,
  saveRegionLocation,
  subscribeToRegionLocations,
} from '../userData.js'
import '../User Page/UserPage.css'
import './RegionPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const regions = ['East', 'North', 'South', 'West']
const regionTitles = {
  North: 'North & North-East',
  West: 'Central',
}
const pageSize = 10
const selectedOptions = ['Yes', 'No', 'Nil']
const dayOptions = ['Nil', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function formatDate(date) {
  if (!date) return '—'
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB').format(new Date(year, month - 1, day))
}

function RegionPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [locations, setLocations] = useState([])
  const [regionPages, setRegionPages] = useState({})
  const [regionSearches, setRegionSearches] = useState({})
  const [activeRegion, setActiveRegion] = useState(null)
  const [locationName, setLocationName] = useState('')
  const [selected, setSelected] = useState('Nil')
  const [day, setDay] = useState('Nil')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [editingLocationId, setEditingLocationId] = useState(null)
  const [deletingLocationId, setDeletingLocationId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let unsubscribeLocations = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeLocations()
      setUser(authenticatedUser)
      setLocations([])
      setError('')

      if (!authenticatedUser) {
        setLoading(false)
        window.location.replace('/')
        return
      }

      setLoading(true)
      unsubscribeLocations = subscribeToRegionLocations(
        authenticatedUser.uid,
        (userLocations) => {
          setLocations(userLocations)
          setLoading(false)
        },
        (locationsError) => {
          setError(`Unable to load your regions (Firebase error: ${locationsError.code || 'unknown'}).`)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeLocations()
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

  const locationsByRegion = useMemo(() => {
    const grouped = new Map(regions.map((region) => [region, []]))
    locations.forEach((location) => {
      if (grouped.has(location.region)) grouped.get(location.region).push(location)
    })
    return grouped
  }, [locations])

  const selectedCount = locations.filter((location) => location.selected === 'Yes').length
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'your regions'

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function resetForm() {
    setLocationName('')
    setSelected('Nil')
    setDay('Nil')
    setDate('')
    setTime('')
    setEditingLocationId(null)
    setActiveRegion(null)
    setError('')
  }

  function openForm(region) {
    resetForm()
    setStatus('')
    setActiveRegion(region)
  }

  function handleEditLocation(location) {
    setActiveRegion(location.region)
    setLocationName(location.location)
    setSelected(location.selected || 'Nil')
    setDay(location.day || 'Nil')
    setDate(location.date || '')
    setTime(location.time || '')
    setEditingLocationId(location.id)
    setError('')
    setStatus('')
  }

  async function handleSaveLocation(event, region) {
    event.preventDefault()
    setError('')
    setStatus('')

    const trimmedLocation = locationName.trim()
    if (!trimmedLocation) {
      setError('Please enter a location name.')
      return
    }
    if (trimmedLocation.length > 120) {
      setError('Location names must be 120 characters or fewer.')
      return
    }
    if (!user) {
      setError('Please sign in again to save locations.')
      return
    }

    setSaving(true)
    try {
      const wasEditing = Boolean(editingLocationId)
      await saveRegionLocation(user.uid, editingLocationId, {
        region,
        location: trimmedLocation,
        selected,
        day,
        date,
        time,
      })
      resetForm()
      setStatus(wasEditing ? 'Location updated.' : 'Location added.')
    } catch (saveError) {
      setError(saveError.code === 'permission-denied'
        ? 'Unable to save: Firestore is denying access to region locations. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to save this location (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteLocation(location) {
    if (!user) {
      setError('Please sign in again to remove locations.')
      return
    }

    setError('')
    setStatus('')
    setDeletingLocationId(location.id)
    try {
      await deleteRegionLocation(user.uid, location.id)
      if (editingLocationId === location.id) resetForm()
      setStatus('Location removed.')
    } catch (deleteError) {
      setError(deleteError.code === 'permission-denied'
        ? 'Unable to remove: Firestore is denying access to region locations. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to remove this location (Firebase error: ${deleteError.code || 'unknown'}).`)
    } finally {
      setDeletingLocationId(null)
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

  return (
    <div className={`dashboard region-dashboard${sidebarOpen ? ' menu-open' : ''}`}>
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
          <a className="dashboard-nav-item" href="/food-explorer" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🍜</span> Food Explorer
          </a>
          <a className="dashboard-nav-item" href="/Travel" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">✈️</span> Travel Planner
          </a>
          <a className="dashboard-nav-item selected" href="/regions" aria-current="page" onClick={closeMenuAfterNavigation}>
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
          <button className="dashboard-menu-button" type="button" aria-label={sidebarOpen ? 'Close menu' : 'Open menu'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
            <span /><span /><span />
          </button>
          <div>
            <p className="dashboard-date">
              {new Intl.DateTimeFormat('en', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(new Date())}
            </p>
            <h1>Regions</h1>
          </div>
        </header>

        <div className="dashboard-content region-content">
          <section className="region-hero">
            <div>
              <span className="region-eyebrow">YOUR PLACES, ORGANIZED</span>
              <h2>Plan your next stops, {displayName}.</h2>
              <p>Keep locations and their selection, day, date, and time together by region.</p>
            </div>
            <div className="region-summary" aria-label="Location summary">
              <div><strong>{locations.length}</strong><span>Locations</span></div>
              <div><strong>{selectedCount}</strong><span>Selected</span></div>
            </div>
          </section>

          {error && <p className="region-message error" role="alert">{error}</p>}
          {status && <p className="region-message success" role="status">{status}</p>}

          {loading ? (
            <p className="region-loading" aria-live="polite">Loading your regions…</p>
          ) : (
            <div className="region-grid">
              {regions.map((region) => {
                const regionTitle = regionTitles[region] || region
                const regionLocations = locationsByRegion.get(region) || []
                const searchQuery = (regionSearches[region] || '').trim().toLowerCase()
                const filteredLocations = searchQuery
                  ? regionLocations.filter((location) => (
                    typeof location.location === 'string'
                    && location.location.toLowerCase().includes(searchQuery)
                  ))
                  : regionLocations
                const pageCount = Math.ceil(filteredLocations.length / pageSize)
                const currentPage = Math.min(regionPages[region] || 1, Math.max(pageCount, 1))
                const paginatedLocations = filteredLocations.slice(
                  (currentPage - 1) * pageSize,
                  currentPage * pageSize,
                )
                const firstLocation = filteredLocations.length ? (currentPage - 1) * pageSize + 1 : 0
                const lastLocation = Math.min(currentPage * pageSize, filteredLocations.length)
                const formOpen = activeRegion === region

                return (
                  <section className={`transactions-card region-card region-${region.toLowerCase()}`} key={region} aria-labelledby={`region-${region.toLowerCase()}-title`}>
                    <header className="region-card-heading">
                      <div>
                        <span className="region-card-kicker">AREA</span>
                        <h2 id={`region-${region.toLowerCase()}-title`}>{regionTitle}</h2>
                      </div>
                      <span className="region-location-count">{regionLocations.length} {regionLocations.length === 1 ? 'location' : 'locations'}</span>
                    </header>

                    <div className="region-table-toolbar">
                      <label className="region-search">
                        <span className="sr-only">Search {regionTitle} locations</span>
                        <input
                          type="search"
                          value={regionSearches[region] || ''}
                          onChange={(event) => {
                            setRegionSearches((searches) => ({
                              ...searches,
                              [region]: event.target.value,
                            }))
                            setRegionPages((pages) => ({ ...pages, [region]: 1 }))
                          }}
                          placeholder="Search locations"
                        />
                      </label>

                      {!formOpen && (
                        <button className="region-add-button" type="button" onClick={() => openForm(region)}>
                          <span aria-hidden="true">＋</span> Add location
                        </button>
                      )}
                    </div>

                    {formOpen && (
                      <form className="region-form" onSubmit={(event) => handleSaveLocation(event, region)}>
                        <div className="region-form-grid">
                          <label className="region-field region-location-field">
                            <span>Location</span>
                            <input
                              type="text"
                              value={locationName}
                              onChange={(event) => setLocationName(event.target.value)}
                              maxLength={120}
                              placeholder="Enter a location"
                              required
                            />
                          </label>
                          <label className="region-field">
                            <span>Selected</span>
                            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
                              {selectedOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>
                          </label>
                          <label className="region-field">
                            <span>Day</span>
                            <select value={day} onChange={(event) => setDay(event.target.value)}>
                              {dayOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>
                          </label>
                          <label className="region-field">
                            <span>Date</span>
                            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                          </label>
                          <label className="region-field">
                            <span>Time</span>
                            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                          </label>
                        </div>
                        <div className="region-form-actions">
                          <button className="region-cancel-button" type="button" onClick={resetForm}>Cancel</button>
                          <button className="transaction-submit" type="submit" disabled={saving}>
                            {saving ? 'Saving…' : editingLocationId ? 'Save changes' : 'Save location'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="region-table-wrapper" role="region" aria-label={`${regionTitle} locations`} tabIndex={0}>
                      <table className="region-table">
                        <thead>
                          <tr>
                            <th scope="col">Location</th>
                            <th scope="col">Selected</th>
                            <th scope="col">Day</th>
                            <th scope="col">Date</th>
                            <th scope="col">Time</th>
                            <th scope="col">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredLocations.length === 0 ? (
                            <tr>
                              <td className="region-empty" colSpan="6">
                                {regionLocations.length === 0
                                  ? 'No locations yet. Add one to get started.'
                                  : 'No locations match your search.'}
                              </td>
                            </tr>
                          ) : paginatedLocations.map((location) => (
                            <tr key={location.id}>
                              <td className="region-location-name">{location.location}</td>
                              <td><span className={`region-pill region-pill-${(location.selected || 'Nil').toLowerCase()}`}>{location.selected || 'Nil'}</span></td>
                              <td>{location.day || 'Nil'}</td>
                              <td>{formatDate(location.date)}</td>
                              <td>{location.time || '—'}</td>
                              <td className="region-row-actions">
                                <button type="button" onClick={() => handleEditLocation(location)} aria-label={`Edit ${location.location}`}>Edit</button>
                                <button
                                  type="button"
                                  className="delete"
                                  onClick={() => handleDeleteLocation(location)}
                                  disabled={deletingLocationId === location.id}
                                  aria-label={`Delete ${location.location}`}
                                >
                                  {deletingLocationId === location.id ? '…' : 'Delete'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {filteredLocations.length > 0 && (
                      <nav className="transaction-pagination" aria-label={`${regionTitle} location pages`}>
                        <span aria-live="polite">
                          Showing {firstLocation}–{lastLocation} of {filteredLocations.length}
                        </span>
                        {pageCount > 1 && (
                          <div className="pagination-controls">
                            <button
                              type="button"
                              aria-label={`Previous ${regionTitle} locations page`}
                              disabled={currentPage === 1}
                              onClick={() => setRegionPages((pages) => ({ ...pages, [region]: currentPage - 1 }))}
                            >
                              Previous
                            </button>
                            {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                              <button
                                className={currentPage === page ? 'current' : ''}
                                type="button"
                                aria-label={`Go to ${regionTitle} locations page ${page}`}
                                aria-current={currentPage === page ? 'page' : undefined}
                                key={page}
                                onClick={() => setRegionPages((pages) => ({ ...pages, [region]: page }))}
                              >
                                {page}
                              </button>
                            ))}
                            <button
                              type="button"
                              aria-label={`Next ${regionTitle} locations page`}
                              disabled={currentPage === pageCount}
                              onClick={() => setRegionPages((pages) => ({ ...pages, [region]: currentPage + 1 }))}
                            >
                              Next
                            </button>
                          </div>
                        )}
                      </nav>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default RegionPage
