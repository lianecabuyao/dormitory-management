import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { BillBadge, ListState, PageHeader, Tabs } from '../../components/ui'
import { date, fullName, isoDate, money } from '../../format'
import { useLoad } from '../../hooks'
import type { Bill } from '../../types'

type Filter = 'OVERDUE' | 'UNPAID' | 'PENDING' | 'PAID' | 'CANCELLED' | 'ALL'
const BASE_FILTERS: Filter[] = ['OVERDUE', 'UNPAID', 'PENDING', 'PAID', 'CANCELLED', 'ALL']

const EMPTY: Record<Filter, string> = {
  OVERDUE: 'No overdue rent. Everyone is up to date.',
  UNPAID: 'No unpaid bills.',
  PENDING: 'No payments waiting for confirmation.',
  PAID: 'No paid bills yet.',
  CANCELLED: 'No cancelled bills.',
  ALL: 'Nothing here.',
}

function matches(b: Bill, filter: Filter): boolean {
  if (filter === 'ALL') return true
  if (filter === 'OVERDUE') return b.overdue
  return b.status === filter
}

/** Whole days from today to `iso` (negative when it's in the past). */
function daysFromToday(iso: string, today: string): number {
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000)
}

/** Every monthly rent bill, so staff can see who owes what. */
export function BillingPage() {
  const bills = useLoad(() => api.bills.list())
  const [filter, setFilter] = useState<Filter>('OVERDUE')
  const [search, setSearch] = useState('')
  const [today] = useState(() => isoDate())

  const list = bills.data ?? []
  const counts: Partial<Record<Filter, number>> = {}
  for (const f of BASE_FILTERS) counts[f] = list.filter((b) => matches(b, f)).length
  // Bills are only cancelled when a lease ends early; hide the tab until that happens.
  const filters = BASE_FILTERS.filter((f) => f !== 'CANCELLED' || (counts.CANCELLED ?? 0) > 0)

  const overdue = list.filter((b) => b.overdue)
  const overdueTotal = overdue.reduce((s, b) => s + b.amount, 0)
  const subtitle =
    overdue.length > 0
      ? `${money(overdueTotal)} overdue across ${overdue.length} ${overdue.length === 1 ? 'bill' : 'bills'}. Bills are created automatically for each month of a lease.`
      : 'Bills are created automatically for each month of a lease.'

  const query = search.trim().toLowerCase()
  const searchMatches = (b: Bill) =>
    !query || fullName(b.lease.tenant).toLowerCase().includes(query) || b.lease.room.roomNumber.toLowerCase().includes(query)

  const dueNote = (b: Bill) => {
    if (b.status !== 'UNPAID') return null
    const days = daysFromToday(b.dueDate, today)
    if (days < 0) return <div className="small text-danger">{-days === 1 ? '1 day' : `${-days} days`} overdue</div>
    if (days === 0) return <div className="muted small">Due today</div>
    if (days <= 7) return <div className="muted small">In {days === 1 ? '1 day' : `${days} days`}</div>
    return null
  }

  return (
    <>
      <PageHeader title="Billing" subtitle={subtitle} />

      <div className="list-toolbar">
        <Tabs value={filter} options={filters} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search tenant or room…"
          aria-label="Search bills"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={bills} empty="No bills yet. They appear when you create a lease.">
        {(all) => {
          const shown = all
            .filter((b) => matches(b, filter) && searchMatches(b))
            .sort((a, b) => (filter === 'PAID' ? b.dueDate.localeCompare(a.dueDate) : a.dueDate.localeCompare(b.dueDate)))
          if (shown.length === 0) {
            return <p className="muted state">{query ? `No bills match "${search.trim()}".` : EMPTY[filter]}</p>
          }
          return (
            <div className="table-wrap">
              <table className="billing-table">
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>For</th>
                    <th>Due</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <strong>{fullName(b.lease.tenant)}</strong>
                        <div className="muted small">
                          Room {b.lease.room.roomNumber}
                          {b.lease.tenant.contactNumber && ` · ${b.lease.tenant.contactNumber}`}
                        </div>
                      </td>
                      <td>
                        Month {b.monthNumber}
                        <div className="muted small">
                          {date(b.periodStart)} – {date(b.periodEnd)}
                        </div>
                      </td>
                      <td>
                        {date(b.dueDate)}
                        {dueNote(b)}
                      </td>
                      <td className="num">
                        <strong>{money(b.amount)}</strong>
                      </td>
                      <td>
                        <BillBadge bill={b} />
                      </td>
                      <td className="actions">
                        {b.status === 'PENDING' && (
                          <Link to="/payments" className="btn btn-small">
                            Review payment
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }}
      </ListState>
    </>
  )
}
