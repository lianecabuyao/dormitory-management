import { Link } from 'react-router-dom'
import { api } from '../../api'
import { JourneyTracker, journeySteps } from '../../components/Journey'
import { RoomCover } from '../../components/RoomPhotos'
import { ErrorBox, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { useConfirm } from '../../confirm'
import { date, dateTime, money } from '../../format'
import { useLoad } from '../../hooks'
import { useCurrentUser } from '../../session'
import { useAction } from '../../toast'
import type { Bill, Lease, Reservation } from '../../types'

interface Entry {
  reservation: Reservation
  lease: Lease | undefined
}

/** A reservation still in progress (or the one the tenant lives under now). */
function isCurrent({ reservation: r, lease }: Entry): boolean {
  if (lease) return lease.status === 'PENDING' || lease.status === 'ACTIVE'
  return r.status === 'PENDING' || r.status === 'APPROVED'
}

/** One sentence for the history list. */
function outcome({ reservation: r, lease }: Entry): string {
  if (r.remarks) return r.remarks
  if (lease?.status === 'EXPIRED') return `Lived here until ${date(lease.endDate)}`
  if (lease?.status === 'TERMINATED') return 'Lease was terminated'
  if (r.status === 'REJECTED') return 'Not approved by the admin'
  if (r.status === 'CANCELLED') return 'Cancelled'
  return ''
}

export function MyReservationsPage() {
  const user = useCurrentUser()
  const state = useLoad(async () => {
    const [reservations, leases, bills] = await Promise.all([
      api.reservations.byTenant(user.id),
      api.leases.byTenant(user.id),
      api.bills.byTenant(user.id),
    ])
    const entries: Entry[] = reservations
      .sort((a, b) => b.id - a.id)
      .map((reservation) => ({ reservation, lease: leases.find((l) => l.reservation?.id === reservation.id) }))
    return { entries, bills }
  }, [user.id])
  const { run, busy } = useAction()
  const ask = useConfirm()

  const cancel = async (r: Reservation) => {
    const ok = await ask({
      title: 'Cancel this reservation?',
      message: (
        <>
          Your reservation for <strong>Room {r.room.roomNumber}</strong> will be cancelled. You can reserve a room again
          afterwards.
        </>
      ),
      confirmText: 'Cancel reservation',
      cancelText: 'Keep reservation',
      danger: true,
    })
    if (!ok) return
    if (await run(() => api.reservations.cancel(r.id), 'Reservation cancelled.')) await state.reload()
  }

  const header = <PageHeader title="My reservations" subtitle="Follow your room request from reservation to move-in." />

  if (state.loading && !state.data) return (<>{header}<Loading /></>)
  if (state.error || !state.data) {
    return (
      <>
        {header}
        <ErrorBox message={state.error ?? 'Could not load your reservations'} onRetry={() => void state.reload()} />
      </>
    )
  }

  const { entries, bills } = state.data
  const current = entries.find(isCurrent)
  const history = entries.filter((e) => e !== current)

  return (
    <>
      {header}

      {current ? (
        <CurrentReservation entry={current} bills={bills} busy={busy} onCancel={() => void cancel(current.reservation)} />
      ) : (
        <section className="card empty-cta">
          <h2>No reservation in progress</h2>
          <p className="muted">Browse the available rooms and reserve one. An admin will review your request.</p>
          <Link to="/rooms/available" className="btn btn-primary">
            Find a room
          </Link>
        </section>
      )}

      {history.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>History</h2>
            <span className="muted small">{history.length} earlier {history.length === 1 ? 'request' : 'requests'}</span>
          </div>
          <ul className="history-list">
            {history.map((e) => (
              <li key={e.reservation.id}>
                <div>
                  <strong>Room {e.reservation.room.roomNumber}</strong>
                  <span className="muted small">
                    {' '}
                    · {e.reservation.room.type} · {money(e.reservation.room.monthlyRate)}/month
                  </span>
                  <div className="muted small">
                    Requested {dateTime(e.reservation.reservationDate)}
                    {outcome(e) ? ` · ${outcome(e)}` : ''}
                  </div>
                </div>
                <StatusBadge status={e.lease && e.lease.status !== 'PENDING' ? e.lease.status : e.reservation.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function CurrentReservation({
  entry,
  bills,
  busy,
  onCancel,
}: {
  entry: Entry
  bills: Bill[]
  busy: boolean
  onCancel: () => void
}) {
  const { reservation: r, lease } = entry
  const steps = journeySteps(r, lease, bills)
  const current = steps.find((s) => s.state === 'current')
  const first = lease ? bills.find((b) => b.lease.id === lease.id && b.monthNumber === 1) : undefined

  // The one thing to do next, with a button when there is something to click.
  let next: { text: string; action?: { to: string; label: string } }
  if (!lease && r.status === 'PENDING') {
    next = { text: 'An admin is reviewing your request. You will see the result here.' }
  } else if (!lease) {
    next = { text: 'Approved! The landlord is preparing your lease. Check back soon.' }
  } else if (lease.status === 'ACTIVE') {
    next = { text: 'You have moved in. Your lease and monthly bills are on My lease.', action: { to: '/my/leases', label: 'View my lease' } }
  } else if (first?.status === 'UNPAID') {
    next = {
      text: `Your lease is ready. Pay your first month (${money(first.amount)}) so the landlord can move you in.`,
      action: { to: '/my/leases', label: 'Pay first month' },
    }
  } else if (first?.status === 'PENDING') {
    next = { text: 'Your first payment is waiting for the landlord to confirm it.', action: { to: '/my/payments', label: 'View payment' } }
  } else {
    next = { text: 'Your first month is paid. The landlord will activate your lease on your move-in day.', action: { to: '/my/leases', label: 'View my lease' } }
  }

  return (
    <section className="card current-reservation">
      <div className="current-head">
        <RoomCover room={r.room} className="room-cover current-photo" />
        <div className="current-info">
          <span className="eyebrow">{lease?.status === 'ACTIVE' ? 'Your room' : 'Current reservation'}</span>
          <h2>
            Room {r.room.roomNumber} <span className="muted">· {r.room.type}</span>
          </h2>
          <div className="muted">
            {money(r.room.monthlyRate)} / month · requested {dateTime(r.reservationDate)}
          </div>
          {current && (
            <div className="current-step">
              Now: <strong>{current.label}</strong> <span className="muted">— {current.detail}</span>
            </div>
          )}
        </div>
      </div>

      <JourneyTracker steps={steps} />

      <div className="next-action">
        <p>{next.text}</p>
        <div className="row-actions">
          {!lease && (
            <button type="button" className="btn btn-danger-ghost" disabled={busy} onClick={onCancel}>
              Cancel reservation
            </button>
          )}
          {next.action && (
            <Link to={next.action.to} className="btn btn-primary">
              {next.action.label}
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
