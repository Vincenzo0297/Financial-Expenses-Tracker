import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  deleteTravelPlanItem,
  saveTravelPlanItem,
  subscribeToTravelPlans,
} from '../userData.js'
import { createTravelPlanWorkbook } from '../transactionWorkbook.js'
import '../User Page/UserPage.css'
import './TravelPlannerPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const currencies = [
  ['AUD', 'Australian dollar'],
  ['CAD', 'Canadian dollar'],
  ['CHF', 'Swiss franc'],
  ['CNY', 'Chinese yuan'],
  ['EUR', 'Euro'],
  ['GBP', 'British pound'],
  ['HKD', 'Hong Kong dollar'],
  ['IDR', 'Indonesian rupiah'],
  ['INR', 'Indian rupee'],
  ['JPY', 'Japanese yen'],
  ['KRW', 'South Korean won'],
  ['MYR', 'Malaysian ringgit'],
  ['NZD', 'New Zealand dollar'],
  ['PHP', 'Philippine peso'],
  ['SGD', 'Singapore dollar'],
  ['THB', 'Thai baht'],
  ['TWD', 'Taiwan dollar'],
  ['USD', 'US dollar'],
  ['VND', 'Vietnamese dong'],
]

function getLocalDateValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatTripDate(date) {
  return new Intl.DateTimeFormat('en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function getUtcDayIndex(date) {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

function formatCost(cost) {
  return new Intl.NumberFormat('en-SG', {
    style: 'currency',
    currency: 'SGD',
  }).format(cost)
}

function TravelPlannerPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const [user, setUser] = useState(null)
  const [items, setItems] = useState([])
  const [date, setDate] = useState(getLocalDateValue)
  const [location, setLocation] = useState('')
  const [place, setPlace] = useState('')
  const [time, setTime] = useState('')
  const [estimatedCost, setEstimatedCost] = useState('')
  const [notes, setNotes] = useState('')
  const [currencyAmount, setCurrencyAmount] = useState('100')
  const [fromCurrency, setFromCurrency] = useState('SGD')
  const [toCurrency, setToCurrency] = useState('JPY')
  const [exchangeRates, setExchangeRates] = useState(null)
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState('')
  const [loadingRates, setLoadingRates] = useState(true)
  const [currencyError, setCurrencyError] = useState('')
  const [editingItemId, setEditingItemId] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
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
      unsubscribeItems = subscribeToTravelPlans(
        authenticatedUser.uid,
        (travelItems) => {
          setItems(travelItems)
          setLoading(false)
        },
        (travelError) => {
          setError(`Unable to load your travel plan (Firebase error: ${travelError.code || 'unknown'}).`)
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
      if (event.key === 'Escape') {
        if (viewingItem) setViewingItem(null)
        else setSidebarOpen(false)
      }
    }

    window.addEventListener('resize', syncSidebarToViewport)
    window.addEventListener('keydown', closeSidebarOnEscape)

    return () => {
      window.removeEventListener('resize', syncSidebarToViewport)
      window.removeEventListener('keydown', closeSidebarOnEscape)
    }
  }, [viewingItem])

  useEffect(() => {
    const controller = new AbortController()

    async function loadExchangeRates() {
      setLoadingRates(true)
      setCurrencyError('')

      try {
        const response = await fetch(`https://open.er-api.com/v6/latest/${fromCurrency}`, {
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Exchange rate service returned ${response.status}.`)
        }

        const result = await response.json()
        if (
          result.result !== 'success'
          || result.base_code !== fromCurrency
          || typeof result.rates !== 'object'
          || result.rates === null
        ) {
          throw new Error('The exchange rate service returned an invalid response.')
        }

        setExchangeRates(result.rates)
        setRatesUpdatedAt(result.time_last_update_utc || '')
      } catch (rateError) {
        if (rateError.name !== 'AbortError') {
          setCurrencyError('Exchange rates are unavailable right now. Please try again later.')
          setExchangeRates(null)
        }
      } finally {
        if (!controller.signal.aborted) setLoadingRates(false)
      }
    }

    loadExchangeRates()
    return () => controller.abort()
  }, [fromCurrency])

  const totalEstimatedCost = useMemo(
    () => items.reduce((total, item) => total + (item.estimatedCost ?? 0), 0),
    [items],
  )
  const dayNumberByItem = useMemo(() => {
    if (items.length === 0) return new Map()

    const firstTripDay = getUtcDayIndex(items[0].date)
    return new Map(items.map((item) => [
      item.id,
      getUtcDayIndex(item.date) - firstTripDay + 1,
    ]))
  }, [items])
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'your trip'
  const numericCurrencyAmount = currencyAmount.trim() === '' ? null : Number(currencyAmount)
  const targetRate = exchangeRates?.[toCurrency]
  const convertedAmount = numericCurrencyAmount !== null
    && Number.isFinite(numericCurrencyAmount)
    && numericCurrencyAmount >= 0
    && typeof targetRate === 'number'
    ? numericCurrencyAmount * targetRate
    : null
  const formattedConversion = convertedAmount === null
    ? '—'
    : new Intl.NumberFormat('en', {
      style: 'currency',
      currency: toCurrency,
      maximumFractionDigits: 2,
    }).format(convertedAmount)
  const formattedRate = typeof targetRate === 'number'
    ? new Intl.NumberFormat('en', {
      maximumSignificantDigits: 6,
    }).format(targetRate)
    : null

  function closeMenuAfterNavigation() {
    if (window.matchMedia(mobileMenuQuery).matches) setSidebarOpen(false)
  }

  function resetForm() {
    setDate(getLocalDateValue())
    setLocation('')
    setPlace('')
    setTime('')
    setEstimatedCost('')
    setNotes('')
    setEditingItemId(null)
    setError('')
    setStatus('')
  }

  function handleEditItem(item) {
    setDate(item.date)
    setLocation(item.location)
    setPlace(item.place)
    setTime(item.time || '')
    setEstimatedCost(item.estimatedCost == null ? '' : String(item.estimatedCost))
    setNotes(item.notes || '')
    setEditingItemId(item.id)
    setError('')
    setStatus('')
  }

  function handleExportItinerary() {
    const workbook = createTravelPlanWorkbook(items)
    const blob = new Blob([workbook], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const downloadUrl = URL.createObjectURL(blob)
    const downloadLink = document.createElement('a')

    downloadLink.href = downloadUrl
    downloadLink.download = `travel-itinerary-${getLocalDateValue()}.xlsx`
    downloadLink.hidden = true
    document.body.appendChild(downloadLink)
    downloadLink.click()
    downloadLink.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0)
  }

  function swapCurrencies() {
    setFromCurrency(toCurrency)
    setToCurrency(fromCurrency)
  }

  async function handleSaveItem(event) {
    event.preventDefault()
    setError('')
    setStatus('')

    const trimmedLocation = location.trim()
    const trimmedPlace = place.trim()
    const trimmedNotes = notes.trim()
    const parsedCost = estimatedCost.trim() === '' ? null : Number(estimatedCost)

    if (!trimmedLocation || !trimmedPlace) {
      setError('Please enter both a location and a place or activity.')
      return
    }

    if (trimmedLocation.length > 120 || trimmedPlace.length > 120) {
      setError('Location and place names must be 120 characters or fewer.')
      return
    }

    if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
      setError('Enter a valid estimated cost, or leave it blank.')
      return
    }

    if (trimmedNotes.length > 500) {
      setError('Notes must be 500 characters or fewer.')
      return
    }

    if (!user) {
      setError('Please sign in again to save travel plan items.')
      return
    }

    setSaving(true)
    try {
      await saveTravelPlanItem(user.uid, editingItemId, {
        date,
        location: trimmedLocation,
        place: trimmedPlace,
        time,
        estimatedCost: parsedCost,
        notes: trimmedNotes,
      })
      const wasEditing = Boolean(editingItemId)
      resetForm()
      setStatus(wasEditing ? 'Travel plan item updated.' : 'Travel plan item added.')
    } catch (saveError) {
      setError(saveError.code === 'permission-denied'
        ? 'Unable to save: Firestore is denying access to travel plans. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to save this travel plan item (Firebase error: ${saveError.code || 'unknown'}).`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteItem(item) {
    if (!user) {
      setError('Please sign in again to remove travel plan items.')
      return
    }

    setError('')
    setStatus('')
    setDeletingItemId(item.id)
    try {
      await deleteTravelPlanItem(user.uid, item.id)
      if (editingItemId === item.id) resetForm()
      setStatus('Travel plan item removed.')
    } catch (deleteError) {
      setError(deleteError.code === 'permission-denied'
        ? 'Unable to remove: Firestore is denying access to travel plans. Publish the latest firestore.rules to your Firebase project, then try again.'
        : `Unable to remove this travel plan item (Firebase error: ${deleteError.code || 'unknown'}).`)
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

  return (
    <div className={`dashboard travel-dashboard${sidebarOpen ? ' menu-open' : ''}`}>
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
          <a className="dashboard-nav-item selected" href="/Travel" aria-current="page" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">✈️</span> Travel Planner
          </a>
          <a className="dashboard-nav-item" href="/regions" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">📍</span> Regions
          </a>
          <a className="dashboard-nav-item" href="/activity" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🎯</span> Activity
          </a>
        </nav>
        <button className="dashboard-logout profile-logout" type="button" onClick={handleLogOut}><span aria-hidden="true">↪</span> Log out</button>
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
            <h1>Travel planner</h1>
          </div>
        </header>

        <div className="dashboard-content travel-content">
          <div className="travel-intro">
            <div className="travel-intro-copy">
              <span className="travel-eyebrow">YOUR JOURNEY, YOUR WAY</span>
              <h2>Your next adventure starts here, {displayName}.</h2>
              <p>Gather the little details in one place, from the first stop to the final checkout.</p>
            </div>
            <div className="travel-intro-art" aria-hidden="true">
              <span className="travel-intro-plane">✈</span>
              <span className="travel-intro-stamp">READY WHEN<br />YOU ARE</span>
            </div>
          </div>

          <div className="travel-summary" aria-label="Travel plan summary">
            <section className="travel-stat-card">
              <span className="travel-stat-icon" aria-hidden="true">⌖</span>
              <div>
                <p>STOPS ON YOUR ITINERARY</p>
                <strong>{items.length}</strong>
              </div>
            </section>
            <section className="travel-stat-card">
              <span className="travel-stat-icon cost" aria-hidden="true">$</span>
              <div>
                <p>ESTIMATED TRIP SPEND</p>
                <strong>{formatCost(totalEstimatedCost)}</strong>
              </div>
            </section>
          </div>

          <section className="transactions-card currency-card" aria-labelledby="currency-title">
            <div className="dashboard-section-heading">
              <div>
                <span className="travel-section-kicker">TRAVEL SMARTER</span>
                <h2 id="currency-title">Currency converter</h2>
                <p>Get a quick estimate for your travel budget.</p>
              </div>
              <span className="currency-card-icon" aria-hidden="true">↗</span>
            </div>

            <div className="currency-converter">
              <div className="currency-field currency-amount-field">
                <label htmlFor="currency-amount">Amount</label>
                <div className="currency-amount-input">
                  <span>{fromCurrency}</span>
                  <input id="currency-amount" type="number" min="0" step="any" value={currencyAmount} onChange={(event) => setCurrencyAmount(event.target.value)} />
                </div>
              </div>
              <div className="currency-field">
                <label htmlFor="currency-from">From</label>
                <select id="currency-from" value={fromCurrency} onChange={(event) => setFromCurrency(event.target.value)}>
                  {currencies.map(([code, name]) => (
                    <option value={code} key={code}>{code} — {name}</option>
                  ))}
                </select>
              </div>
              <button className="currency-swap" type="button" aria-label="Swap currencies" onClick={swapCurrencies}>⇄</button>
              <div className="currency-field">
                <label htmlFor="currency-to">To</label>
                <select id="currency-to" value={toCurrency} onChange={(event) => setToCurrency(event.target.value)}>
                  {currencies.map(([code, name]) => (
                    <option value={code} key={code}>{code} — {name}</option>
                  ))}
                </select>
              </div>
              <div className="currency-result" aria-live="polite">
                <span className="currency-result-label">YOU'LL GET</span>
                <strong>{loadingRates ? 'Loading…' : formattedConversion}</strong>
                {formattedRate && !loadingRates && (
                  <span className="currency-rate">1 {fromCurrency} = {formattedRate} {toCurrency}</span>
                )}
              </div>
            </div>
            {currencyError && <p className="travel-message error" role="alert">{currencyError}</p>}
            {!currencyError && ratesUpdatedAt && (
              <p className="currency-attribution">
                Indicative rates updated {new Intl.DateTimeFormat('en', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(ratesUpdatedAt))}.{' '}
                <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
                  ExchangeRate-API
                </a>
              </p>
            )}
          </section>

          <section className="transactions-card travel-form-card" aria-labelledby="travel-form-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="travel-form-title">{editingItemId ? 'Edit itinerary item' : 'Add to your itinerary'}</h2>
                <p>Enter one place or activity per row. Time, cost, and notes are optional.</p>
              </div>
            </div>

            <form className="travel-form" onSubmit={handleSaveItem}>
              <div className="travel-field travel-date-field">
                <label htmlFor="travel-date">
                  <span>Date</span>
                  <span className="travel-field-hint required">Required</span>
                </label>
                <input id="travel-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
              </div>
              <div className="travel-field travel-location-field">
                <label htmlFor="travel-location">
                  <span>Location</span>
                  <span className="travel-field-hint required">Required</span>
                </label>
                <input id="travel-location" type="text" maxLength={120} placeholder="e.g. Kyoto, Japan" value={location} onChange={(event) => setLocation(event.target.value)} required />
              </div>
              <div className="travel-field travel-place-field">
                <label htmlFor="travel-place">
                  <span>Place or activity</span>
                  <span className="travel-field-hint required">Required</span>
                </label>
                <input id="travel-place" type="text" maxLength={120} placeholder="e.g. Fushimi Inari Shrine" value={place} onChange={(event) => setPlace(event.target.value)} required />
              </div>
              <div className="travel-field travel-time-field">
                <label htmlFor="travel-time">
                  <span>Time</span>
                  <span className="travel-field-hint">Optional</span>
                </label>
                <input id="travel-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
              </div>
              <div className="travel-field travel-cost-field">
                <label htmlFor="travel-cost">
                  <span>Estimated cost (SGD)</span>
                  <span className="travel-field-hint">Optional</span>
                </label>
                <input id="travel-cost" type="number" min="0" step="0.01" placeholder="Optional" value={estimatedCost} onChange={(event) => setEstimatedCost(event.target.value)} />
              </div>
              <div className="travel-field travel-notes-field">
                <label htmlFor="travel-notes">
                  <span>Notes</span>
                  <span className="travel-field-hint">Optional</span>
                </label>
                <textarea id="travel-notes" maxLength={500} placeholder="Bookings, reminders, or other details" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
              </div>
              <div className="travel-form-actions">
                <button className="transaction-submit" type="submit" disabled={saving || !user}>{saving ? 'Saving...' : editingItemId ? 'Save changes' : 'Add to itinerary'}</button>
                {editingItemId && (
                  <button className="transaction-cancel" type="button" onClick={resetForm} disabled={saving}>Cancel</button>
                )}
              </div>
            </form>

            {error && <p className="travel-message error" role="alert">{error}</p>}
            {status && <p className="travel-message success" role="status">{status}</p>}
          </section>

          <section className="transactions-card travel-itinerary-card" aria-labelledby="travel-itinerary-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="travel-itinerary-title">Your itinerary</h2>
                <p>{items.length} {items.length === 1 ? 'place' : 'places'} planned · day numbers start from your earliest date</p>
              </div>
              <button
                className="transaction-export travel-export-button"
                type="button"
                onClick={handleExportItinerary}
                disabled={loading || Boolean(error) || items.length === 0}
              >
                Export Excel (.xlsx)
              </button>
            </div>

            {loading ? (
              <p className="travel-empty" role="status">Loading your itinerary...</p>
            ) : error && items.length === 0 ? (
              <p className="travel-empty">{error}</p>
            ) : items.length === 0 ? (
              <p className="travel-empty">Your itinerary is empty. Add your first destination or activity above.</p>
            ) : (
              <div className="travel-table-wrapper" tabIndex="0" aria-label="Scrollable travel itinerary">
                <table className="travel-table">
                  <thead>
                    <tr>
                      <th scope="col">Trip day</th>
                      <th scope="col">Location</th>
                      <th scope="col">Place / activity</th>
                      <th scope="col">Time</th>
                      <th scope="col" className="travel-cost-column">Est. cost</th>
                      <th scope="col">Notes</th>
                      <th scope="col" className="travel-actions-column">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td className="travel-day-cell">
                          <strong>Day {dayNumberByItem.get(item.id)}</strong>
                          <span>{formatTripDate(item.date)}</span>
                        </td>
                        <td className="travel-cell-emphasis">
                          <div className="travel-truncated-cell" title={item.location}>{item.location}</div>
                        </td>
                        <td className="travel-cell-emphasis">
                          <div className="travel-truncated-cell" title={item.place}>{item.place}</div>
                        </td>
                        <td>{item.time || '—'}</td>
                        <td className="travel-cost-cell">
                          {item.estimatedCost == null ? '—' : formatCost(item.estimatedCost)}
                        </td>
                        <td className="travel-notes-cell">
                          <div className="travel-truncated-cell" title={item.notes?.trim() || 'No notes provided.'}>
                            {item.notes?.trim() || '—'}
                          </div>
                        </td>
                        <td className="travel-actions-cell">
                          <div className="travel-item-actions">
                            <button className="transaction-action edit" type="button" onClick={() => setViewingItem(item)} aria-label={`View ${item.place}`}>View</button>
                            <button className="transaction-action edit" type="button" onClick={() => handleEditItem(item)} disabled={saving || deletingItemId !== null}>Edit</button>
                            <button className="transaction-action delete" type="button" onClick={() => handleDeleteItem(item)} disabled={saving || deletingItemId !== null}>{deletingItemId === item.id ? 'Removing...' : 'Remove'}</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
      {viewingItem && (
        <div
          className="travel-view-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setViewingItem(null)
          }}
        >
          <section className="travel-view-dialog" role="dialog" aria-modal="true" aria-labelledby="travel-view-title">
            <header className="travel-view-heading">
              <h2 id="travel-view-title">{viewingItem.place}</h2>
              <button type="button" className="travel-view-close" onClick={() => setViewingItem(null)} autoFocus aria-label="Close itinerary details">×</button>
            </header>
            <dl className="travel-view-details">
              <div>
                <dt>Date</dt>
                <dd>{formatTripDate(viewingItem.date)}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{viewingItem.location}</dd>
              </div>
              <div>
                <dt>Place or activity</dt>
                <dd>{viewingItem.place}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{viewingItem.time || 'Not set'}</dd>
              </div>
              <div>
                <dt>Estimated cost</dt>
                <dd>{viewingItem.estimatedCost == null ? 'Not set' : formatCost(viewingItem.estimatedCost)}</dd>
              </div>
              <div>
                <dt>Notes</dt>
                <dd>{viewingItem.notes?.trim() || 'No notes provided.'}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}

export default TravelPlannerPage