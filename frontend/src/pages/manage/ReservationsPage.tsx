import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { ListState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { dateTime, fullName, money } from '../../format'
import { useLoad } from '../../hooks'
import { useConfirm } from '../../confirm'
import { useAction } from '../../toast'
import type { Reservation, ReservationStatus } from '../../types'

type Filter = 'ALL' | ReservationStatus
const FILTERS: Filter[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'ALL']

export function ReservationsPage() {
  const reservations = useLoad(() => api.reservations.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('PENDING')
  const [search, setSearch] = useState('')

  const counts: Partial<Record<Filter, number>> = { ALL: reservations.data?.length ?? 0 }
  for (const r of reservations.data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1

  const waiting = counts.PENDING ?? 0
  const subtitle =
    waiting > 0
      ? `${waiting} ${waiting === 1 ? 'request' : 'requests'} waiting for your decision. After approving, create the lease on the Leases page.`
      : 'Review room requests from tenants. After approving, create the lease on the Leases page.'

  const query = search.trim().toLowerCase()
  const matches = (r: Reservation) =>
    !query ||
    fullName(r.tenant).toLowerCase().includes(query) ||
    r.tenant.email.toLowerCase().includes(query) ||
    r.room.roomNumber.toLowerCase().includes(query)

  const act = async (r: Reservation, action: 'approve' | 'reject' | 'cancel') => {
    if (action !== 'approve') {
      const verb = action === 'reject' ? 'Reject' : 'Cancel'
      const ok = await ask({
        title: `${verb} this reservation?`,
        message: (
          <>
            <strong>{fullName(r.tenant)}</strong>'s reservation for <strong>Room {r.room.roomNumber}</strong> will be{' '}
            {action === 'reject' ? 'rejected' : 'cancelled'}.
          </>
        ),
        confirmText: `${verb} reservation`,
        cancelText: 'Go back',
        danger: true,
      })
      if (!ok) return
    }
    const done = { approve: 'approved', reject: 'rejected', cancel: 'cancelled' }[action]
    if (await run(() => api.reservations[action](r.id), `Reservation ${done}.`)) await reservations.reload()
  }

  return (
    <>
      <PageHeader
        title="Reservations"
        subtitle={subtitle}
        actions={
          <Link to="/leases" className="btn">
            Go to leases
          </Link>
        }
      />

      <div className="list-toolbar">
        <Tabs value={filter} options={FILTERS} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search tenant or room…"
          aria-label="Search reservations"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={reservations} empty="No reservations yet.">
        {(list) => {
          const shown = list
            .filter((r) => (filter === 'ALL' || r.status === filter) && matches(r))
            // Pending: oldest first (first come, first served). Others: newest first.
            .sort((a, b) => (filter === 'PENDING' ? a.id - b.id : b.id - a.id))
          if (shown.length === 0) {
            return (
              <p className="muted state">
                {query ? `No reservations match "${search.trim()}".` : filter === 'PENDING' ? 'No requests waiting for a decision.' : 'Nothing here.'}
              </p>
            )
          }
          return (
            <div className="table-wrap">
              <table className="reservations-table">
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>Room</th>
                    <th>Requested</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{fullName(r.tenant)}</strong>
                        <div className="muted small">{r.tenant.email}</div>
                      </td>
                      <td>
                        Room {r.room.roomNumber}
                        <div className="muted small">
                          {r.room.type} · {money(r.room.monthlyRate)} · {r.room.currentOccupants}/{r.room.capacity} occupied
                        </div>
                      </td>
                      <td>{dateTime(r.reservationDate)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="actions">
                        {r.status === 'PENDING' && (
                          <>
                            <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => void act(r, 'approve')}>
                              Approve
                            </button>
                            <button type="button" className="btn btn-small" disabled={busy} onClick={() => void act(r, 'reject')}>
                              Reject
                            </button>
                          </>
                        )}
                        {r.status === 'APPROVED' && (
                          <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void act(r, 'cancel')}>
                            Cancel
                          </button>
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
