import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteCalendarEvent,
  saveCalendarEvent,
  subscribeToCalendarEvents,
} from '../userData.js'
import '../User Page/UserPage.css'
import './CalendarPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const selectedDateStorageKey = 'calendar-selected-date'

function getLocalDateValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getInitialSelectedDate() {
  const savedDate = window.sessionStorage.getItem(selectedDateStorageKey)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(savedDate || '')) return getLocalDateValue()

  const parsedDate = new Date(`${savedDate}T00:00:00`)
  return Number.isNaN(parsedDate.getTime()) || getLocalDateValue(parsedDate) !== savedDate
    ? getLocalDateValue()
    : savedDate
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function CalendarPage() {
  const today = getLocalDateValue()
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [events, setEvents] = useState([])
  const [selectedDate, setSelectedDate] = useState(getInitialSelectedDate)
  const [viewMonth, setViewMonth] = useState(() => {
    const [year, month] = getInitialSelectedDate().split('-').map(Number)
    return new Date(year, month - 1, 1)
  })
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingEventId, setDeletingEventId] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let unsubscribeEvents = () => {}

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      unsubscribeEvents()
      setUser(authenticatedUser)
      setEvents([])
      setError('')

      if (!authenticatedUser) {
        setLoading(false)
        window.location.replace('/')
        return
      }

      setLoading(true)
      unsubscribeEvents = subscribeToCalendarEvents(
        authenticatedUser.uid,
        (userEvents) => {
          setEvents(userEvents)
          setLoading(false)
        },
        (calendarError) => {
          setError(`Unable to load your calendar (Firebase error: ${calendarError.code || 'unknown'}).`)
          setLoading(false)
        },
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeEvents()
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

  const eventsByDate = useMemo(() => {
    const groupedEvents = new Map()
    events.forEach((event) => {
      const dateEvents = groupedEvents.get(event.date) || []
      dateEvents.push(event)
      groupedEvents.set(event.date, dateEvents)
    })
    return groupedEvents
  }, [events])

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1)
    const startOffset = (firstDay.getDay() + 6) % 7
    const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - startOffset)

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index)
      return {
        date: getLocalDateValue(date),
        day: date.getDate(),
        inMonth: date.getMonth() === viewMonth.getMonth(),
      }
    })
  }, [viewMonth])

  const selectedEvents = eventsByDate.get(selectedDate) || []
  const monthLabel = new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth)
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Your calendar'

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function changeMonth(offset) {
    setViewMonth((month) => new Date(month.getFullYear(), month.getMonth() + offset, 1))
  }

  function selectDate(date) {
    window.sessionStorage.setItem(selectedDateStorageKey, date)
    setSelectedDate(date)
    setStatus('')
    const [year, month] = date.split('-').map(Number)
    setViewMonth(new Date(year, month - 1, 1))
  }

  async function handleAddEvent(event) {
    event.preventDefault()
    setError('')
    setStatus('')

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Please enter a title for this important date.')
      return
    }

    if (!user) {
      setError('Please sign in again to save an important date.')
      return
    }

    setSaving(true)
    try {
      await saveCalendarEvent(user.uid, { date: selectedDate, title: trimmedTitle })
      setTitle('')
      setStatus('Important date saved.')
    } catch (saveError) {
      setError(`Unable to save this date (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteEvent(eventId) {
    if (!user) {
      setError('Please sign in again to remove an important date.')
      return
    }

    setError('')
    setStatus('')
    setDeletingEventId(eventId)
    try {
      await deleteCalendarEvent(user.uid, eventId)
      setStatus('Important date removed.')
    } catch (deleteError) {
      setError(`Unable to remove this date (Firebase error: ${deleteError.code || 'unknown'}).`)
    } finally {
      setDeletingEventId(null)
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
    <div className={`dashboard calendar-dashboard${sidebarOpen ? ' menu-open' : ''}`}>
      {sidebarOpen && (
        <button className="dashboard-overlay" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)}/>
      )}

      <aside className={`dashboard-sidebar${sidebarOpen ? ' open' : ''}`}>
        <a className="dashboard-logo" href="/user">financy<span>.</span></a>
        <p className="dashboard-menu-heading">MENU</p>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <a className="dashboard-nav-item" href="/user" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">⌂</span> Overview
          </a>
          <a className="dashboard-nav-item selected" href="/calendar" aria-current="page" onClick={closeMenuAfterNavigation}>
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
            <span />
            <span />
            <span />
          </button>
          <div>
            <p className="dashboard-date">{formatDate(today)}</p>
            <h1>Important dates</h1>
          </div>
        </header>

        <div className="dashboard-content calendar-content">
          <div className="calendar-intro">
            <div>
              <h2>Hello, {displayName}</h2>
              <p>Keep track of birthdays, bills, appointments, and other dates that matter.</p>
            </div>
            <button className="calendar-today-button" type="button" onClick={() => selectDate(today)}>Go to today </button>
          </div>

          <section className="transactions-card calendar-card" aria-label="Calendar">
            <div className="calendar-month-heading">
              <h2>{monthLabel}</h2>
              <div className="calendar-month-controls">
                <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button>
                <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>›</button>
              </div>
            </div>
            <div className="calendar-grid" role="grid" aria-label={monthLabel}>
              {weekdays.map((weekday) => (
                <div className="calendar-weekday" role="columnheader" key={weekday}>{weekday}</div>
              ))}
              {calendarDays.map(({ date, day, inMonth }) => {
                const dayEvents = eventsByDate.get(date) || []
                const isSelected = selectedDate === date
                const isToday = today === date
                const classes = [
                  'calendar-day',
                  inMonth ? '' : 'outside-month',
                  isSelected ? 'selected' : '',
                  isToday ? 'today' : '',
                  dayEvents.length ? 'has-events' : '',
                ].filter(Boolean).join(' ')

                return (
                  <button
                    className={classes}
                    type="button"
                    role="gridcell"
                    key={date}
                    aria-label={`${formatDate(date)}${dayEvents.length ? `, ${dayEvents.length} important ${dayEvents.length === 1 ? 'date' : 'dates'}` : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => selectDate(date)}
                  >
                    <span className="calendar-day-number">{day}</span>
                    {dayEvents.length > 0 && (
                      <span className="calendar-event-indicator" aria-hidden="true">
                        {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {loading && <p className="calendar-message" role="status">Loading your important dates...</p>}
          </section>

          <section className="transactions-card calendar-events-card" aria-labelledby="selected-date-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="selected-date-title">{formatDate(selectedDate)}</h2>
                <p>Add important dates and they will be marked on your calendar.</p>
              </div>
            </div>

            <form className="calendar-event-form" onSubmit={handleAddEvent}>
              <div className="calendar-event-field">
                <label htmlFor="calendar-event-title">What is the occasion?</label>
                <input id="calendar-event-title" type="text" maxLength={120} placeholder="e.g. Mum's birthday" value={title} onChange={(event) => setTitle(event.target.value)} required />
              </div>
              <button className="transaction-submit" type="submit" disabled={saving || !user}>{saving ? 'Saving...' : 'Add date'}</button>
            </form>

            {error && <p className="calendar-message error" role="alert">{error}</p>}
            {status && <p className="calendar-message success" role="status">{status}</p>}

            <div className="calendar-event-list" aria-live="polite">
              {selectedEvents.length > 0 ? selectedEvents.map((calendarEvent) => (
                <div className="calendar-event-item" key={calendarEvent.id}>
                  <span className="calendar-event-dot" aria-hidden="true" />
                  <strong>{calendarEvent.title}</strong>
                  <button className="transaction-action delete" type="button" disabled={deletingEventId !== null} onClick={() => handleDeleteEvent(calendarEvent.id)}>{deletingEventId === calendarEvent.id ? 'Removing...' : 'Remove'}</button>
                </div>
              )) : (
                !loading && <p className="calendar-empty">No important dates saved for this day yet.</p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

export default CalendarPage
