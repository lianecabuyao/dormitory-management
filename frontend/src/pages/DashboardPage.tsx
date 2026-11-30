import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { BedMeter } from '../components/BedMeter'
import { ErrorBox, Loading, PageHeader, StatusBadge } from '../components/ui'
import { billLabel, date, dateTime, fullName, label, money } from '../format'
import { useLoad } from '../hooks'
import { SAMPLE_ACCOUNTS, seedSampleData } from '../seed'
import { useCurrentUser } from '../session'
import { useAction } from '../toast'
import type { Room } from '../types'

/** Lets an admin fill an empty dormitory with sample rooms and accounts for testing. */
function SampleDataCard({ onLoaded }: { onLoaded: () => void }) {
  const { run, busy } = useAction()
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    if (await run(seedSampleData, 'Sample data loaded.')) {
      setLoaded(true)
      onLoaded()
    }
  }

  if (loaded) {
    return (
      <section className="card">
        <div className="card-head">
          <h2>Sample accounts</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Email</th>
                <th>Password</th>
                <th>Signs in at</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_ACCOUNTS.map((a) => (
                <tr key={a.email}>
                  <td>{a.name}</td>
                  <td>{label(a.role)}</td>
                  <td className="mono">{a.email}</td>
                  <td className="mono">{a.password}</td>
                  <td className="mono">{a.signInAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )
  }

  return (
    <section className="card setup-card">
      <h2>No rooms yet</h2>
      <p className="muted">
        Add rooms on the Rooms page, or load sample data (5 rooms, 1 landlord, 2 tenants) to try the app.
      </p>
      <div className="row-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void load()}>
          {busy ? 'Loading…' : 'Load sample data'}
        </button>
        <Link to="/rooms" className="btn">
          Add rooms
        </Link>
      </div>
    </section>
  )
}

function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const DAY_MS = 24 * 60 * 60 * 1000

export function DashboardPage() {
  const user = useCurrentUser()
  const [sampleLoaded, setSampleLoaded] = useState(false)
  // Captured once when the page opens (for the greeting, "this month" and "ending soon").
  const [now] = useState(() => new Date())
  const state = useLoad(async () => {
    const [rooms, reservations, leases, payments, maintenance, bills] = await Promise.all([
      api.rooms.list(),
      api.reservations.list(),
      api.leases.list(),
      api.payments.list(),
      api.maintenance.list(),
      api.bills.list(),
    ])
    return { rooms, reservations, leases, payments, maintenance, bills }
  })

  if (state.loading && !state.data) return <Loading />
  if (state.error || !state.data) return <ErrorBox message={state.error ?? 'No data'} onRetry={() => void state.reload()} />

  const { rooms, reservations, leases, payments, maintenance, bills } = state.data
  const isAdmin = user.role === 'ADMIN'
  // Keep the card visible after loading so the sample logins stay on screen.
  const showSample = isAdmin && (rooms.length === 0 || sampleLoaded)

  // ---- Beds and rooms ----
  const beds = rooms.reduce((s, r) => s + r.capacity, 0)
  const occupied = rooms.reduce((s, r) => s + r.currentOccupants, 0)
  const held = rooms.reduce((s, r) => s + r.heldBeds, 0)
  const occupancyPct = beds > 0 ? Math.round((occupied / beds) * 100) : 0
  const roomsBy = (status: Room['status']) => rooms.filter((r) => r.status === status).length

  // ---- Leases ----
  const activeLeases = leases.filter((l) => l.status === 'ACTIVE')
  const endingSoon = activeLeases.filter((l) => {
    if (!l.endDate) return false
    const days = (new Date(`${l.endDate}T00:00:00`).getTime() - now.getTime()) / DAY_MS
    return days >= 0 && days <= 30
  })

  // ---- Money ----
  const paid = payments.filter((p) => p.status === 'PAID')
  const collectedAllTime = paid.reduce((s, p) => s + p.amount, 0)
  const collectedThisMonth = paid
    .filter((p) => {
      if (!p.paymentDate) return false
      const d = new Date(p.paymentDate)
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    })
    .reduce((s, p) => s + p.amount, 0)
  const overdueBills = bills.filter((b) => b.overdue)
  const overdueAmount = overdueBills.reduce((s, b) => s + b.amount, 0)

  // ---- To-do ----
  const pendingReservations = reservations.filter((r) => r.status === 'PENDING')
  const approvedWithoutLease = reservations.filter(
    (r) => r.status === 'APPROVED' && !leases.some((l) => l.reservation?.id === r.id),
  )
  const pendingPayments = payments.filter((p) => p.status === 'PENDING')
  const openMaintenance = maintenance.filter((m) => m.status === 'PENDING' || m.status === 'IN_PROGRESS')
  // Pending leases whose first month is paid: the tenant can move in.
  const readyToActivate = leases.filter(
    (l) => l.status === 'PENDING' && bills.some((b) => b.lease.id === l.id && b.monthNumber === 1 && b.status === 'PAID'),
  )

  const todo: TodoItem[] = [
    ...(isAdmin ? [{ count: pendingReservations.length, text: 'reservations waiting for approval', to: '/reservations' }] : []),
    { count: approvedWithoutLease.length, text: 'approved reservations need a lease', to: '/leases' },
    { count: readyToActivate.length, text: 'paid leases ready for move-in', to: '/leases' },
    { count: pendingPayments.length, text: 'payments to confirm', to: '/payments' },
    { count: overdueBills.length, text: 'overdue rent bills', to: '/billing', urgent: true },
    { count: openMaintenance.length, text: 'open maintenance requests', to: '/maintenance' },
    { count: endingSoon.length, text: 'leases ending within 30 days', to: '/leases' },
  ]

  const roomDetail = [
    roomsBy('OCCUPIED') && `${roomsBy('OCCUPIED')} full`,
    roomsBy('RESERVED') && `${roomsBy('RESERVED')} reserved`,
    roomsBy('MAINTENANCE') && `${roomsBy('MAINTENANCE')} under maintenance`,
  ].filter(Boolean)

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${user.firstName}`}
        subtitle={now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
      />

      {showSample && (
        <SampleDataCard
          onLoaded={() => {
            setSampleLoaded(true)
            void state.reload()
          }}
        />
      )}

      <div className="tiles">
        <StatTile
          to="/rooms"
          label="Bed occupancy"
          value={`${occupancyPct}%`}
          detail={`${occupied} of ${beds} beds occupied${held > 0 ? ` · ${held} held` : ''}`}
        >
          <BedMeter occupied={occupied} held={held} total={beds} />
        </StatTile>
        <StatTile
          to="/rooms"
          label="Rooms open"
          value={
            <>
              {roomsBy('AVAILABLE')} <span className="tile-of">of {rooms.length}</span>
            </>
          }
          detail={roomDetail.length > 0 ? roomDetail.join(' · ') : 'Every room has free beds'}
        />
        <StatTile
          to="/leases"
          label="Active leases"
          value={activeLeases.length}
          detail={
            endingSoon.length > 0
              ? `${endingSoon.length} ending within 30 days`
              : readyToActivate.length > 0
                ? `${readyToActivate.length} ready for move-in`
                : 'No move-outs in the next 30 days'
          }
        />
        <StatTile
          to={overdueBills.length > 0 ? '/billing' : '/payments'}
          label="Collected this month"
          value={money(collectedThisMonth)}
          detail={`${money(collectedAllTime)} collected in total`}
          alert={overdueBills.length > 0 ? `${money(overdueAmount)} overdue` : undefined}
        />
      </div>

      <div className="dash-grid">
        <NeedsAttention items={todo} />
        <RoomOccupancy rooms={rooms} />

        <section className="card">
          <div className="card-head">
            <h2>Recent payments</h2>
            <Link to="/payments" className="small">
              View all
            </Link>
          </div>
          {payments.length === 0 ? (
            <p className="muted">No payments yet.</p>
          ) : (
            <ul className="mini-list">
              {[...payments]
                .sort((a, b) => b.id - a.id)
                .slice(0, 5)
                .map((p) => (
                  <li key={p.id}>
                    <div>
                      <strong>
                        {fullName(p.tenant)} · {money(p.amount)}
                      </strong>
                      <div className="muted small">
                        Room {p.lease.room.roomNumber}
                        {p.bill ? ` · ${billLabel(p.bill)}` : ''}
                        {p.paymentMethod ? ` · ${p.paymentMethod}` : ''}
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Open maintenance</h2>
            <Link to="/maintenance" className="small">
              View all
            </Link>
          </div>
          {openMaintenance.length === 0 ? (
            <p className="muted">No open requests.</p>
          ) : (
            <ul className="mini-list">
              {[...openMaintenance]
                .sort((a, b) => b.id - a.id)
                .slice(0, 5)
                .map((m) => (
                  <li key={m.id}>
                    <div>
                      <strong>{m.title}</strong>
                      <div className="muted small">
                        Room {m.room.roomNumber} · {fullName(m.tenant)} · {dateTime(m.createdAt)}
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      {endingSoon.length > 0 && (
        <p className="muted small dash-footnote">
          Ending soon:{' '}
          {endingSoon.map((l, i) => (
            <span key={l.id}>
              {i > 0 && ', '}
              {fullName(l.tenant)} (Room {l.room.roomNumber}, {date(l.endDate)})
            </span>
          ))}
        </p>
      )}
    </>
  )
}

// ------------------------------------------------------------------

function StatTile({
  to,
  label: text,
  value,
  detail,
  alert,
  children,
}: {
  to: string
  label: string
  value: ReactNode
  detail: string
  /** A problem worth flagging (e.g. overdue rent), shown with a warning icon. */
  alert?: string
  children?: ReactNode
}) {
  return (
    <Link to={to} className="tile">
      <span className="tile-label">{text}</span>
      <span className="tile-value">{value}</span>
      {children}
      <span className="tile-detail">{detail}</span>
      {alert && (
        <span className="tile-alert">
          <span aria-hidden="true">⚠</span> {alert}
        </span>
      )}
    </Link>
  )
}


interface TodoItem {
  count: number
  text: string
  to: string
  urgent?: boolean
}

function NeedsAttention({ items }: { items: TodoItem[] }) {
  const open = items.filter((t) => t.count > 0)
  const clear = items.filter((t) => t.count === 0)

  return (
    <section className="card">
      <div className="card-head">
        <h2>Needs attention</h2>
        {open.length > 0 && <span className="muted small">{open.reduce((s, t) => s + t.count, 0)} to do</span>}
      </div>

      {open.length === 0 ? (
        <div className="all-clear">
          <span className="all-clear-icon" aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>All caught up</strong>
            <div className="muted small">Nothing needs your attention right now.</div>
          </div>
        </div>
      ) : (
        <ul className="todo">
          {open.map((t) => (
            <li key={t.text}>
              <Link to={t.to}>
                <span className={t.urgent ? 'todo-count todo-count-urgent' : 'todo-count'}>{t.count}</span>
                <span className="todo-text">{t.text}</span>
                <span className="todo-arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {open.length > 0 && clear.length > 0 && (
        <p className="todo-clear muted small" title={`Nothing pending: ${clear.map((t) => t.text).join(', ')}`}>
          <span aria-hidden="true">✓</span> {clear.length} other {clear.length === 1 ? 'check is' : 'checks are'} clear
        </p>
      )}
    </section>
  )
}

/** One bar per room: occupied and held beds out of its capacity. */
function RoomOccupancy({ rooms }: { rooms: Room[] }) {
  const sorted = [...rooms].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }))

  return (
    <section className="card">
      <div className="card-head">
        <h2>Room occupancy</h2>
        <Link to="/rooms" className="small">
          Manage rooms
        </Link>
      </div>

      {sorted.length === 0 ? (
        <p className="muted">No rooms yet.</p>
      ) : (
        <>
          <div className="meter-legend" aria-hidden="true">
            <span>
              <i className="swatch swatch-occupied" /> Occupied
            </span>
            <span>
              <i className="swatch swatch-held" /> Held for approved tenant
            </span>
            <span>
              <i className="swatch swatch-free" /> Free
            </span>
          </div>
          <ul className="meter-list">
            {sorted.map((r) => {
              const free = Math.max(0, r.capacity - r.currentOccupants - r.heldBeds)
              const summary = `Room ${r.roomNumber}: ${r.currentOccupants} occupied, ${r.heldBeds} held, ${free} free of ${r.capacity}`
              return (
                <li key={r.id} title={summary}>
                  <span className="meter-name">
                    Room {r.roomNumber}
                    <span className="muted small"> · {r.type}</span>
                  </span>
                  {r.status === 'MAINTENANCE' ? (
                    <span className="meter-maintenance small">Under maintenance</span>
                  ) : (
                    <BedMeter occupied={r.currentOccupants} held={r.heldBeds} total={r.capacity} />
                  )}
                  <span className="meter-figure small">
                    {r.currentOccupants}/{r.capacity}
                    {r.heldBeds > 0 && <span className="muted"> +{r.heldBeds} held</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
