import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteActivityItem,
  saveActivityItem,
  subscribeToActivityItems,
} from '../userData.js'
import '../User Page/UserPage.css'
import './ActivityPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const sections = ['Activity', 'Indoor/Outdoor']
const pageSize = 10
const selectedOptions = ['Yes', 'No', 'Nil']
const dayOptions = ['Nil', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function formatDate(date) {
  if (!date) return '—'
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB').format(new Date(year, month - 1, day))
}

function ActivityPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [activities, setActivities] = useState([])
  const [sectionPages, setSectionPages] = useState({})
  const [sectionSearches, setSectionSearches] = useState({})
  const [activeSection, setActiveSection] = useState(null)
  const [activityName, setActivityName] = useState('')
  const [selected, setSelected] = useState('Nil')
  const [day, setDay] = useState('Nil')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [editingActivityId, setEditingActivityId] = useState(null)
  const [deletingActivityId, setDeletingActivityId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let unsubscribeActivities = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeActivities()
      setUser(authenticatedUser)
      setActivities([])
      setError('')

      if (!authenticatedUser) {
        setLoading(false)
        window.location.replace('/')
        return
      }

      setLoading(true)
      unsubscribeActivities = subscribeToActivityItems(
        authenticatedUser.uid,
        (userActivities) => {
          setActivities(userActivities)
          setLoading(false)
        },
        (activitiesError) => {
          setError(`Unable to load your activities (Firebase error: ${activitiesError.code || 'unknown'}).`)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeActivities()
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

  const activitiesBySection = useMemo(() => {
    const grouped = new Map(sections.map((section) => [section, []]))
    activities.forEach((activity) => {
      if (grouped.has(activity.section)) grouped.get(activity.section).push(activity)
    })
    return grouped
  }, [activities])

  const selectedCount = activities.filter((activity) => activity.selected === 'Yes').length
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'your activities'

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function resetForm() {
    setActivityName('')
    setSelected('Nil')
    setDay('Nil')
    setDate('')
    setTime('')
    setEditingActivityId(null)
    setActiveSection(null)
    setError('')
  }

  function openForm(section) {
    resetForm()
    setStatus('')
    setActiveSection(section)
  }

  function handleEditActivity(activity) {
    setActiveSection(activity.section)
    setActivityName(activity.activity)
    setSelected(activity.selected || 'Nil')
    setDay(activity.day || 'Nil')
    setDate(activity.date || '')
    setTime(activity.time || '')
    setEditingActivityId(activity.id)
    setError('')
    setStatus('')
  }

  async function handleSaveActivity(event, section) {
    event.preventDefault()
    setError('')
    setStatus('')

    const trimmedActivity = activityName.trim()
    if (!trimmedActivity) {
      setError('Please enter an activity name.')
      return
    }
    if (trimmedActivity.length > 120) {
      setError('Activity names must be 120 characters or fewer.')
      return
    }
    if (!user) {
      setError('Please sign in again to save activities.')
      return
    }

    setSaving(true)
    try {
      const wasEditing = Boolean(editingActivityId)
      await saveActivityItem(user.uid, editingActivityId, {
        section,
        activity: trimmedActivity,
        selected,
        day,
        date,
        time,
      })
      resetForm()
      setStatus(wasEditing ? 'Activity updated.' : 'Activity added.')
    } catch (saveError) {
      setError(saveError.code === 'permission-denied'
        ? 'Unable to save: Firestore is denying access to activities. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to save this activity (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteActivity(activity) {
    if (!user) {
      setError('Please sign in again to remove activities.')
      return
    }

    setError('')
    setStatus('')
    setDeletingActivityId(activity.id)
    try {
      await deleteActivityItem(user.uid, activity.id)
      if (editingActivityId === activity.id) resetForm()
      setStatus('Activity removed.')
    } catch (deleteError) {
      setError(deleteError.code === 'permission-denied'
        ? 'Unable to remove: Firestore is denying access to activities. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to remove this activity (Firebase error: ${deleteError.code || 'unknown'}).`)
    } finally {
      setDeletingActivityId(null)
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
    <div className={`dashboard activity-dashboard${sidebarOpen ? ' menu-open' : ''}`}>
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
          <a className="dashboard-nav-item" href="/regions" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">📍</span> Regions
          </a>
          <a className="dashboard-nav-item selected" href="/activity" aria-current="page" onClick={closeMenuAfterNavigation}>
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
            <h1>Activity</h1>
          </div>
        </header>

        <div className="dashboard-content activity-content">
          <section className="activity-hero">
            <div>
              <span className="activity-eyebrow">PLAN THINGS TO DO</span>
              <h2>Make time for what you enjoy, {displayName}.</h2>
              <p>Keep activities organized by activity type, with the day, date, and time in one place.</p>
            </div>
            <div className="activity-summary" aria-label="Activity summary">
              <div><strong>{activities.length}</strong><span>Activities</span></div>
              <div><strong>{selectedCount}</strong><span>Selected</span></div>
            </div>
          </section>

          {error && <p className="activity-message error" role="alert">{error}</p>}
          {status && <p className="activity-message success" role="status">{status}</p>}

          {loading ? (
            <p className="activity-loading" aria-live="polite">Loading your activities…</p>
          ) : (
            <div className="activity-grid">
              {sections.map((section) => {
                const sectionActivities = activitiesBySection.get(section) || []
                const searchQuery = (sectionSearches[section] || '').trim().toLowerCase()
                const filteredActivities = searchQuery
                  ? sectionActivities.filter((activity) => (
                    typeof activity.activity === 'string'
                    && activity.activity.toLowerCase().includes(searchQuery)
                  ))
                  : sectionActivities
                const pageCount = Math.ceil(filteredActivities.length / pageSize)
                const currentPage = Math.min(sectionPages[section] || 1, Math.max(pageCount, 1))
                const visibleActivities = filteredActivities.slice(
                  (currentPage - 1) * pageSize,
                  currentPage * pageSize,
                )
                const firstActivity = filteredActivities.length ? (currentPage - 1) * pageSize + 1 : 0
                const lastActivity = Math.min(currentPage * pageSize, filteredActivities.length)
                const formOpen = activeSection === section
                const sectionId = section === 'Activity' ? 'activity' : 'indoor-outdoor'

                return (
                  <section className={`transactions-card activity-card activity-${sectionId}`} key={section} aria-labelledby={`${sectionId}-title`}>
                    <header className="activity-card-heading">
                      <div>
                        <span className="activity-card-kicker">CATEGORY</span>
                        <h2 id={`${sectionId}-title`}>{section}</h2>
                      </div>
                      <span className="activity-count">{sectionActivities.length} {sectionActivities.length === 1 ? 'activity' : 'activities'}</span>
                    </header>

                    <div className="activity-table-toolbar">
                      <label className="activity-search">
                        <span className="sr-only">Search {section} activities</span>
                        <input
                          type="search"
                          value={sectionSearches[section] || ''}
                          onChange={(event) => {
                            setSectionSearches((searches) => ({
                              ...searches,
                              [section]: event.target.value,
                            }))
                            setSectionPages((pages) => ({ ...pages, [section]: 1 }))
                          }}
                          placeholder="Search activities"
                        />
                      </label>
                      {!formOpen && (
                        <button className="activity-add-button" type="button" onClick={() => openForm(section)}>
                          <span aria-hidden="true">＋</span> Add activity
                        </button>
                      )}
                    </div>

                    {formOpen && (
                      <form className="activity-form" onSubmit={(event) => handleSaveActivity(event, section)}>
                        <div className="activity-form-grid">
                          <label className="activity-field activity-name-field">
                            <span>Activity</span>
                            <input
                              type="text"
                              value={activityName}
                              onChange={(event) => setActivityName(event.target.value)}
                              maxLength={120}
                              placeholder="Enter an activity"
                              required
                            />
                          </label>
                          <label className="activity-field">
                            <span>Selected</span>
                            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
                              {selectedOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>
                          </label>
                          <label className="activity-field">
                            <span>Day</span>
                            <select value={day} onChange={(event) => setDay(event.target.value)}>
                              {dayOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                            </select>
                          </label>
                          <label className="activity-field">
                            <span>Date</span>
                            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                          </label>
                          <label className="activity-field">
                            <span>Time</span>
                            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
                          </label>
                        </div>
                        <div className="activity-form-actions">
                          <button className="activity-cancel-button" type="button" onClick={resetForm}>Cancel</button>
                          <button className="transaction-submit" type="submit" disabled={saving}>
                            {saving ? 'Saving…' : editingActivityId ? 'Save changes' : 'Save activity'}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="activity-table-wrapper" role="region" aria-label={`${section} activities`} tabIndex={0}>
                      <table className="activity-table">
                        <thead>
                          <tr>
                            <th scope="col">Activity</th>
                            <th scope="col">Selected</th>
                            <th scope="col">Day</th>
                            <th scope="col">Date</th>
                            <th scope="col">Time</th>
                            <th scope="col">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredActivities.length === 0 ? (
                            <tr>
                              <td className="activity-empty" colSpan="6">
                                {sectionActivities.length === 0
                                  ? 'No activities yet. Add one to get started.'
                                  : 'No activities match your search.'}
                              </td>
                            </tr>
                          ) : visibleActivities.map((activity) => (
                            <tr key={activity.id}>
                              <td className="activity-name">{activity.activity}</td>
                              <td><span className={`activity-pill activity-pill-${(activity.selected || 'Nil').toLowerCase()}`}>{activity.selected || 'Nil'}</span></td>
                              <td>{activity.day || 'Nil'}</td>
                              <td>{formatDate(activity.date)}</td>
                              <td>{activity.time || '—'}</td>
                              <td className="activity-row-actions">
                                <button type="button" onClick={() => handleEditActivity(activity)} aria-label={`Edit ${activity.activity}`}>Edit</button>
                                <button
                                  type="button"
                                  className="delete"
                                  onClick={() => handleDeleteActivity(activity)}
                                  disabled={deletingActivityId === activity.id}
                                  aria-label={`Delete ${activity.activity}`}
                                >
                                  {deletingActivityId === activity.id ? '…' : 'Delete'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {filteredActivities.length > 0 && (
                      <nav className="transaction-pagination" aria-label={`${section} activity pages`}>
                        <span aria-live="polite">
                          Showing {firstActivity}–{lastActivity} of {filteredActivities.length}
                        </span>
                        {pageCount > 1 && (
                          <div className="pagination-controls">
                            <button
                              type="button"
                              aria-label={`Previous ${section} activities page`}
                              disabled={currentPage === 1}
                              onClick={() => setSectionPages((pages) => ({ ...pages, [section]: currentPage - 1 }))}
                            >
                              Previous
                            </button>
                            {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                              <button
                                className={currentPage === page ? 'current' : ''}
                                type="button"
                                aria-label={`Go to ${section} activities page ${page}`}
                                aria-current={currentPage === page ? 'page' : undefined}
                                key={page}
                                onClick={() => setSectionPages((pages) => ({ ...pages, [section]: page }))}
                              >
                                {page}
                              </button>
                            ))}
                            <button
                              type="button"
                              aria-label={`Next ${section} activities page`}
                              disabled={currentPage === pageCount}
                              onClick={() => setSectionPages((pages) => ({ ...pages, [section]: currentPage + 1 }))}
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

export default ActivityPage
