import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteTransaction, saveTransaction } from '../userData.js'
import { createTransactionsWorkbook, getTransactionType } from '../transactionWorkbook.js'
import useDashboardData from '../useDashboardData.js'
import './UserPage.css'

const mobileMenuQuery = '(max-width: 720px)'
const transactionCategories = [
  'Food',
  'Transport',
  'Housing',
  'Utilities',
  'Shopping',
  'Health',
  'Entertainment',
  'Salary',
  'Freelance',
  'Investment',
  'Other',
]

const pageSize = 10

function getLocalDateValue() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'SGD',
  }).format(amount)
}

function formatTransactionDate(date) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function getDisplayName(email) {
  const name = email?.split('@')[0].replace(/[._-]+/g, ' ').trim()

  return name ? name.replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Friend'
}

function getYearlySummaries(transactions) {
  const summaries = new Map()

  transactions.forEach((transaction) => {
    const year = /^(\d{4})-\d{2}-\d{2}$/.exec(transaction.date)?.[1]
    const transactionAmount = Math.abs(Number(transaction.amount))

    if (!year || !Number.isFinite(transactionAmount)) return

    const summary = summaries.get(year) || { year, income: 0, expenses: 0 }

    if (getTransactionType(transaction) === 'Income') {
      summary.income += transactionAmount
    } else {
      summary.expenses += transactionAmount
    }

    summaries.set(year, summary)
  })

  return [...summaries.values()].sort((first, second) => second.year.localeCompare(first.year))
}

function YearlySummaryChart({ summaries, emptyMessage }) {
  const chartSummaries = summaries.slice().reverse()
  const chartHeight = 300
  const margins = { top: 20, right: 20, bottom: 45, left: 82 }
  const groupWidth = 132
  const chartWidth = Math.max(
    640,
    margins.left + margins.right + summaries.length * groupWidth,
  )
  const plotWidth = chartWidth - margins.left - margins.right
  const plotHeight = chartHeight - margins.top - margins.bottom
  const netSavings = summaries.map(({ income, expenses }) => income - expenses)
  const minimum = Math.min(0, ...netSavings)
  const maximum = Math.max(
    0,
    ...summaries.flatMap(({ income, expenses }) => [income, expenses]),
  )
  const domainMinimum = minimum < 0 ? minimum * 1.1 : 0
  const domainMaximum = maximum > 0 ? maximum * 1.1 : 1
  const valueToY = (value) => margins.top
    + ((domainMaximum - value) / (domainMaximum - domainMinimum)) * plotHeight
  const baseline = valueToY(0)
  const tickValues = Array.from({ length: 5 }, (_, index) => (
    domainMinimum + ((domainMaximum - domainMinimum) * index) / 4
  ))
  const series = [
    { key: 'income', label: 'Income', color: '#559677', labelDx: 8, labelDy: -10, labelAnchor: 'start' },
    { key: 'expenses', label: 'Expenses', color: '#cc8488', labelDx: 8, labelDy: 16, labelAnchor: 'start' },
    { key: 'netSavings', label: 'Net savings', color: '#8f7aa8', labelDx: -8, labelDy: -10, labelAnchor: 'end' },
  ]
  const formatChartCurrency = (amount) => new Intl.NumberFormat('en', {
    style: 'currency',
    currency: 'SGD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount)

  return (
    <section className="transactions-card yearly-chart-card" aria-labelledby="yearly-chart-title">
      <div className="dashboard-section-heading">
        <div>
          <h2 id="yearly-chart-title">Yearly Income &amp; Expenses</h2>
          <p>Compare income, expenses, and net savings across years</p>
        </div>
      </div>
      {summaries.length === 0 ? (
        <p className="yearly-chart-empty">{emptyMessage}</p>
      ) : (
        <>
          <div className="yearly-chart-legend" aria-hidden="true">
            {series.map(({ key, label, color }) => (
              <span key={key}>
                <i style={{ backgroundColor: color }} />
                {label}
              </span>
            ))}
          </div>
          <div className="yearly-chart-scroll" role="region" aria-label="Scrollable yearly financial chart" tabIndex={0}>
            <svg className="yearly-chart-svg" width={chartWidth} height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-labelledby="yearly-chart-svg-title yearly-chart-svg-description">
              <title id="yearly-chart-svg-title">Yearly income, expenses, and net savings</title>
              <desc id="yearly-chart-svg-description">Lines compare total income, total expenses, and net savings from oldest to newest year.</desc>
              {tickValues.map((tick, index) => {
                const y = valueToY(tick)

                return (
                  <g key={index}>
                    <line
                      x1={margins.left}
                      x2={chartWidth - margins.right}
                      y1={y}
                      y2={y}
                      stroke="#f0ebf0"
                    />
                    <text x={margins.left - 10} y={y + 4} textAnchor="end">
                      {formatChartCurrency(tick)}
                    </text>
                  </g>
                )
              })}
              <line
                x1={margins.left}
                x2={chartWidth - margins.right}
                y1={baseline}
                y2={baseline}
                stroke="#cfc6d1"
              />
              {series.map(({ key, label, color, labelDx, labelDy, labelAnchor }) => {
                const points = chartSummaries.map((summary, index) => {
                  const x = margins.left + ((index + 0.5) * plotWidth) / chartSummaries.length
                  const value = key === 'income'
                    ? summary.income
                    : key === 'expenses'
                      ? summary.expenses
                      : summary.income - summary.expenses

                  return { summary, x, y: valueToY(value), value }
                })

                return (
                  <g key={key}>
                    <polyline
                      points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
                      stroke={color}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                    {points.map(({ summary, x, y, value }) => (
                      <g key={summary.year}>
                        <circle cx={x} cy={y} r="5" fill={color}>
                          <title>{`${summary.year} ${label}: ${formatCurrency(value)}`}</title>
                        </circle>
                        <text className="yearly-chart-point-label" x={x + labelDx} y={y + labelDy} textAnchor={labelAnchor} fill={color}>
                          {formatChartCurrency(value)}
                        </text>
                      </g>
                    ))}
                  </g>
                )
              })}
              {chartSummaries.map((summary, index) => {
                const x = margins.left + ((index + 0.5) * plotWidth) / chartSummaries.length

                return (
                  <text key={summary.year} x={x} y={chartHeight - 14} textAnchor="middle" className="yearly-chart-year">
                    {summary.year}
                  </text>
                )
              })}
            </svg>
          </div>
        </>
      )}
    </section>
  )
}

function isValidAmount(amount) {
  const numericAmount = Number(amount)

  return amount.trim() !== '' && Number.isFinite(numericAmount) && numericAmount > 0
}

function TransactionRow({
  transaction,
  onEdit,
  onDelete,
  actionsDisabled,
  isDeleting,
}) {
  return (
    <tr>
      <td>{formatTransactionDate(transaction.date)}</td>
      <td>
        <strong className="transaction-title">{transaction.transaction}</strong>
      </td>
      <td>{transaction.category}</td>
      <td className={`transaction-amount ${transaction.amount > 0 ? 'income' : 'expense'}`}>
        {formatCurrency(transaction.amount)}
      </td>
      <td className="transaction-actions">
        <span className="transaction-action-buttons">
          <button className="transaction-action edit" type="button" onClick={() => onEdit(transaction)} disabled={actionsDisabled}>Edit</button>
          <button className="transaction-action delete" type="button" onClick={() => onDelete(transaction)} disabled={actionsDisabled}>{isDeleting ? 'Deleting...' : 'Delete'}</button>
        </span>
      </td>
    </tr>
  )
}

function UserPage() {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !window.matchMedia(mobileMenuQuery).matches,
  )
  const {
    user,
    profileName,
    profileError,
    transactions,
    transactionsLoading,
    transactionsError,
  } = useDashboardData()
  const [currentPage, setCurrentPage] = useState(1)
  const [yearFilter, setYearFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [date, setDate] = useState(getLocalDateValue)
  const [transactionType, setTransactionType] = useState('')
  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [formError, setFormError] = useState('')
  const [formStatus, setFormStatus] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [editingTransactionId, setEditingTransactionId] = useState(null)
  const [deletingTransactionId, setDeletingTransactionId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionStatus, setActionStatus] = useState('')
  const displayName = profileName || user?.displayName || getDisplayName(user?.email)
  const availableYears = [...new Set(
    transactions
      .map((transaction) => /^(\d{4})-\d{2}-\d{2}$/.exec(transaction.date)?.[1])
      .filter(Boolean),
  )].sort((first, second) => second.localeCompare(first))
  const availableCategories = [...new Set(
    transactions
      .map((transaction) => transaction.category)
      .filter((transactionCategory) => typeof transactionCategory === 'string' && transactionCategory.trim()),
  )].sort((first, second) => first.localeCompare(second))
  const filteredTransactions = transactions.filter((transaction) => (
    (yearFilter === 'all' || transaction.date?.startsWith(`${yearFilter}-`))
    && (categoryFilter === 'all' || transaction.category === categoryFilter)
  ))
  const pageCount = Math.ceil(filteredTransactions.length / pageSize)
  const safeCurrentPage = Math.min(currentPage, Math.max(pageCount, 1))
  const visibleTransactions = filteredTransactions.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize,
  )
  const firstTransaction = filteredTransactions.length ? (safeCurrentPage - 1) * pageSize + 1 : 0
  const lastTransaction = Math.min(safeCurrentPage * pageSize, filteredTransactions.length)
  const showTransactions = !transactionsLoading && !transactionsError && filteredTransactions.length > 0
  const transactionEmptyMessage = transactionsLoading
    ? 'Loading transactions...'
    : transactionsError || (transactions.length > 0
      ? 'No transactions match these filters.'
      : 'No transactions yet. Add one above to get started.')
  const transactionActionsDisabled = isSaving || deletingTransactionId !== null
  const totalBalance = transactions.reduce(
    (total, transaction) => total + (transaction.amount > 0 ? transaction.amount : 0)
      - (transaction.amount < 0 ? Math.abs(transaction.amount) : 0), 0,
  )
  const yearlySummaries = getYearlySummaries(transactions)
  const yearlySummaryMessage = transactionsLoading
    ? 'Loading yearly summaries...'
    : transactionsError || 'No yearly totals yet. Add a transaction to get started.'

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

  function handleExportTransactions() {
    const workbook = createTransactionsWorkbook(transactions)
    const blob = new Blob([workbook], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const downloadUrl = URL.createObjectURL(blob)
    const downloadLink = document.createElement('a')

    downloadLink.href = downloadUrl
    downloadLink.download = `transactions-${getLocalDateValue()}.xlsx`
    downloadLink.hidden = true
    document.body.appendChild(downloadLink)
    downloadLink.click()
    downloadLink.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0)
  }

  function resetTransactionForm() {
    setEditingTransactionId(null)
    setDate(getLocalDateValue())
    setTransactionType('')
    setCategory('')
    setAmount('')
    setFormError('')
    setFormStatus('')
  }

  function handleEditTransaction(transaction) {
    setEditingTransactionId(transaction.id)
    setDate(transaction.date)
    setTransactionType(getTransactionType(transaction))
    setCategory(transaction.category)
    setAmount(String(Math.abs(transaction.amount)))
    setFormError('')
    setFormStatus('')
    setActionError('')
    setActionStatus('')
    document.getElementById('add-transaction')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function handleAddTransaction(event) {
    event.preventDefault()
    setFormError('')
    setFormStatus('')

    if (!user) {
      setFormError('Please sign in before adding a transaction.')
      return
    }

    if (!transactionType || !category || !date || !isValidAmount(amount)) {
      setFormError('Choose a date, transaction, and category, then enter an amount greater than zero.')
      return
    }

    const numericAmount = Number(amount)
    const isEditing = Boolean(editingTransactionId)
    setIsSaving(true)
    try {
      const transactionData = {
        date,
        transaction: transactionType,
        category,
        amount: transactionType === 'Expense' ? -numericAmount : numericAmount,
      }

      await saveTransaction(user.uid, editingTransactionId, transactionData)

      resetTransactionForm()
      setCurrentPage(1)
      setFormStatus(isEditing ? 'Transaction updated.' : 'Transaction added.')
    } catch (error) {
      const action = isEditing ? 'update' : 'save'
      setFormError(`Unable to ${action} transaction (Firebase error: ${error.code || 'unknown'}). Check that Firestore rules are deployed.`)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteTransaction(transaction) {
    if (!user) return
    if (!window.confirm('Delete this transaction? This cannot be undone.')) return

    setActionError('')
    setActionStatus('')
    setDeletingTransactionId(transaction.id)

    try {
      await deleteTransaction(user.uid, transaction.id)
      if (editingTransactionId === transaction.id) resetTransactionForm()
      setActionStatus('Transaction deleted.')
    } catch (error) {
      setActionError(`Unable to delete transaction (Firebase error: ${error.code || 'unknown'}). Check that Firestore rules are deployed.`)
    } finally {
      setDeletingTransactionId(null)
    }
  }

  return (
    <div className={`dashboard${sidebarOpen ? ' menu-open' : ''}`}>
      {sidebarOpen && (
        <button className="dashboard-overlay" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`dashboard-sidebar${sidebarOpen ? ' open' : ''}`}>
        <a className="dashboard-logo" href="/user">
          financy<span>.</span>
        </a>
        <p className="dashboard-menu-heading">MENU</p>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <Link className="dashboard-nav-item" to="/profile" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">👤</span> Profile
          </Link>
          <a className="dashboard-nav-item" href="/calendar" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">📅</span> Calendar (Important Dates)
          </a>
          <a className="dashboard-nav-item" href="/wishlist" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">🎁</span> Wishlist / Things to buy
          </a>
          <a className="dashboard-nav-item" href="/Travel" onClick={closeMenuAfterNavigation}>
            <span aria-hidden="true">✈️</span> Travel Planner
          </a>
        </nav>
        <a className="dashboard-logout" href="/" onClick={closeMenuAfterNavigation}>
          <span aria-hidden="true">↪</span> Log out
        </a>
      </aside>

      <main className={`dashboard-main${sidebarOpen ? '' : ' sidebar-closed'}`} id="overview">
        <header className="dashboard-header">
          <button className="dashboard-menu-button" type="button" aria-label={sidebarOpen ? 'Close menu' : 'Open menu'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
            <span />
            <span />
            <span />
          </button>
          <div>
            <p className="dashboard-date">
              {new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}
            </p>
            <h1>Hi, {displayName}!</h1>
            {profileError && <p className="dashboard-profile-error" role="alert">{profileError}</p>}
          </div>
        </header>

        <div className="dashboard-content">
          <section aria-labelledby="summary-title">
            <div className="dashboard-section-heading">
              <h2 id="summary-title">Financial Summary</h2>
            </div>
            <div className="summary-grid">
              <article className="summary-card balance">
                <p>Total balance</p>
                <strong>{formatCurrency(totalBalance)}</strong>
              </article>
            </div>
          </section>

          <div className="dashboard-columns">
            <div className="dashboard-column dashboard-transaction-column">
              <section className="transactions-card add-transaction-card" id="add-transaction" aria-labelledby="add-transaction-title">
                <div className="dashboard-section-heading">
                  <div>
                    <h2 id="add-transaction-title">
                      {editingTransactionId ? 'Edit Transaction' : 'Add Transaction'}
                    </h2>
                    <p>
                      Select the transaction type and category. Enter a positive amount;
                      expenses are saved as negative values.
                    </p>
                  </div>
                </div>
                <form className="transaction-form" onSubmit={handleAddTransaction}>
                  <div className="transaction-field">
                    <label htmlFor="transaction-date">Date</label>
                    <input id="transaction-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
                  </div>
                  <div className="transaction-field">
                    <label htmlFor="transaction-type">Transaction</label>
                    <select id="transaction-type" value={transactionType} onChange={(event) => setTransactionType(event.target.value)} required>
                      <option value="">Select type</option>
                      <option value="Income">Income</option>
                      <option value="Expense">Expense</option>
                    </select>
                  </div>
                  <div className="transaction-field">
                    <label htmlFor="transaction-category">Category</label>
                    <select id="transaction-category" value={category} onChange={(event) => setCategory(event.target.value)} required >
                      <option value="">Select category</option>
                      {category && !transactionCategories.includes(category) && (
                        <option value={category}>{category}</option>
                      )}
                      {transactionCategories.map((transactionCategory) => (
                        <option key={transactionCategory} value={transactionCategory}>
                          {transactionCategory}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="transaction-field">
                    <label htmlFor="transaction-amount">Amount (SGD)</label>
                    <input id="transaction-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="e.g. 25.00" required />
                  </div>
                  <button className="transaction-submit" type="submit" disabled={isSaving || !user}>{isSaving ? 'Saving...' : editingTransactionId ? 'Save changes' : 'Add'}</button>
                  {editingTransactionId && (
                    <button className="transaction-cancel" type="button" onClick={resetTransactionForm} disabled={isSaving}>Cancel</button>
                  )}
                </form>
                {!user && (
                  <p className="transaction-message error" role="alert">
                    Sign in to add and view your transactions.
                  </p>
                )}
                {formError && (
                  <p className="transaction-message error" role="alert">{formError}</p>
                )}
                {formStatus && (
                  <p className="transaction-message success" role="status">{formStatus}</p>
                )}
              </section>

              <section className="transactions-card" id="transactions" aria-labelledby="transactions-title">
                <div className="dashboard-section-heading">
                  <div>
                    <h2 id="transactions-title">Transactions</h2>
                    <p>Your recent income and expenses</p>
                  </div>
                </div>
                <div className="transaction-toolbar">
                  <div className="transaction-filters">
                    <div className="transaction-filter">
                      <label htmlFor="transaction-year-filter">Filter by year</label>
                      <select
                        id="transaction-year-filter"
                        value={yearFilter}
                        onChange={(event) => {
                          setYearFilter(event.target.value)
                          setCurrentPage(1)
                        }}
                      >
                        <option value="all">All years</option>
                        {availableYears.map((year) => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    <div className="transaction-filter">
                      <label htmlFor="transaction-category-filter">Filter by category</label>
                      <select
                        id="transaction-category-filter"
                        value={categoryFilter}
                        onChange={(event) => {
                          setCategoryFilter(event.target.value)
                          setCurrentPage(1)
                        }}
                      >
                        <option value="all">All categories</option>
                        {availableCategories.map((transactionCategory) => (
                          <option key={transactionCategory} value={transactionCategory}>
                            {transactionCategory}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(yearFilter !== 'all' || categoryFilter !== 'all') && (
                      <button
                        className="transaction-filter-reset"
                        type="button"
                        onClick={() => {
                          setYearFilter('all')
                          setCategoryFilter('all')
                          setCurrentPage(1)
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                  <button
                    className="transaction-export"
                    type="button"
                    onClick={handleExportTransactions}
                    disabled={transactionsLoading || Boolean(transactionsError) || transactions.length === 0}
                  >
                    Export Excel (.xlsx)
                  </button>
                </div>
                <div className="transaction-table-wrapper" role="region" aria-label="Transactions table" tabIndex={0}>
                  <table className="transaction-table">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Transaction</th>
                        <th scope="col">Category</th>
                        <th className="amount-column" scope="col">Amount</th>
                        <th className="actions-column" scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!showTransactions && (
                        <tr>
                          <td className="transaction-empty" colSpan="5" role={transactionsError ? 'alert' : 'status'}>
                            {transactionEmptyMessage}
                          </td>
                        </tr>
                      )}
                      {showTransactions && visibleTransactions.map((transaction) => (
                        <TransactionRow
                          key={transaction.id}
                          transaction={transaction}
                          onEdit={handleEditTransaction}
                          onDelete={handleDeleteTransaction}
                          actionsDisabled={transactionActionsDisabled}
                          isDeleting={deletingTransactionId === transaction.id}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                {actionError && (
                  <p className="transaction-message error" role="alert">{actionError}</p>
                )}
                {actionStatus && (
                  <p className="transaction-message success" role="status">{actionStatus}</p>
                )}
                {showTransactions && (
                  <nav className="transaction-pagination" aria-label="Transaction pages">
                    <span aria-live="polite">
                      Showing {firstTransaction}–{lastTransaction} of {filteredTransactions.length}
                    </span>
                    {pageCount > 1 && (
                      <div className="pagination-controls">
                        <button type="button" aria-label="Previous page" disabled={safeCurrentPage === 1} onClick={() => setCurrentPage(safeCurrentPage - 1)}>Previous</button>
                        {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                          <button className={safeCurrentPage === page ? 'current' : ''} type="button" aria-label={`Go to page ${page}`} aria-current={safeCurrentPage === page ? 'page' : undefined} key={page} onClick={() => setCurrentPage(page)}>
                            {page}
                          </button>
                        ))}
                        <button type="button" aria-label="Next page" disabled={safeCurrentPage === pageCount} onClick={() => setCurrentPage(safeCurrentPage + 1)}>Next</button>
                      </div>
                    )}
                  </nav>
                )}
              </section>
            </div>

            <aside className="dashboard-column dashboard-yearly-column" aria-label="Yearly financial overview">
              <section className="transactions-card yearly-summary-card" aria-labelledby="yearly-summary-title">
                <div className="dashboard-section-heading">
                  <div>
                    <h2 id="yearly-summary-title">Yearly Summary</h2>
                    <p>Income, expenses, and net savings grouped by transaction date</p>
                  </div>
                </div>
                <div className="transaction-table-wrapper" role="region" aria-label="Yearly summary table" tabIndex={0}>
                  <table className="yearly-summary-table">
                    <thead>
                      <tr>
                        <th scope="col">Year</th>
                        <th scope="col">Total Income</th>
                        <th scope="col">Total Expense</th>
                        <th scope="col">Net Saving</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearlySummaries.length === 0 ? (
                        <tr>
                          <td className="transaction-empty" colSpan="4" role={transactionsError ? 'alert' : 'status'}>
                            {yearlySummaryMessage}
                          </td>
                        </tr>
                      ) : yearlySummaries.map(({ year, income: yearlyIncome, expenses: yearlyExpenses }) => (
                        <tr key={year}>
                          <td><strong>{year}</strong></td>
                          <td className="yearly-income">{formatCurrency(yearlyIncome)}</td>
                          <td className="yearly-expense">{formatCurrency(yearlyExpenses)}</td>
                          <td className="yearly-net">{formatCurrency(yearlyIncome - yearlyExpenses)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <YearlySummaryChart
                summaries={yearlySummaries}
                emptyMessage={yearlySummaryMessage}
              />
            </aside>
          </div>
        </div>
      </main>
    </div>
  )
}

export default UserPage
