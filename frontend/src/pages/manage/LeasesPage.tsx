import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Card, ErrorBox, Field, ListState, Loading, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { addMonths, date, fullName, isoDate, money, monthsBetween } from '../../format'
import { useLoad } from '../../hooks'
import { useConfirm } from '../../confirm'
import { useAction } from '../../toast'
import type { Bill, Lease, LeaseStatus, Reservation } from '../../types'

type Filter = 'ALL' | LeaseStatus
const FILTERS: Filter[] = ['ALL', 'PENDING', 'ACTIVE', 'EXPIRED', 'TERMINATED']

export function LeasesPage() {
  const leases = useLoad(() => api.leases.list())
  const reservations = useLoad(() => api.reservations.list())
  const bills = useLoad(() => api.bills.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [renewing, setRenewing] = useState<Lease | null>(null)

  const counts: Partial<Record<Filter, number>> = { ALL: leases.data?.length ?? 0 }
  for (const l of leases.data ?? []) counts[l.status] = (counts[l.status] ?? 0) + 1

  // Approved reservations that don't have a lease yet.
  const awaiting = (reservations.data ?? []).filter(
    (r) => r.status === 'APPROVED' && !(leases.data ?? []).some((l) => l.reservation?.id === r.id),
  )

  const reloadAll = () => Promise.all([leases.reload(), reservations.reload(), bills.reload()])

  const billsOf = (l: Lease): Bill[] =>
    (bills.data ?? []).filter((b) => b.lease.id === l.id).sort((a, b) => a.monthNumber - b.monthNumber)

  const activate = async (l: Lease) => {
    if (await run(() => api.leases.activate(l.id), `Lease activated. ${fullName(l.tenant)} is now an occupant of room ${l.room.roomNumber}.`))
      await reloadAll()
  }

  const terminate = async (l: Lease) => {
    const ok = await ask({
      title: 'Terminate this lease?',
      message: (
        <>
          <strong>{fullName(l.tenant)}</strong>'s lease for <strong>Room {l.room.roomNumber}</strong> will end now. Months
          that haven't started are cancelled; months already due are still owed.
        </>
      ),
      confirmText: 'Terminate lease',
      cancelText: 'Keep lease',
      danger: true,
    })
    if (!ok) return
    if (await run(() => api.leases.terminate(l.id), 'Lease terminated.')) await reloadAll()
  }

  return (
    <>
      <PageHeader title="Leases" subtitle="Turn approved reservations into leases. Once the tenant pays the first month, activate the lease on move-in." />

      <Card title="Approved reservations waiting for a lease">
        {reservations.loading && !reservations.data ? (
          <Loading />
        ) : reservations.error ? (
          <ErrorBox message={reservations.error} onRetry={() => void reservations.reload()} />
        ) : awaiting.length === 0 ? (
          <p className="muted">None right now.</p>
        ) : (
          <div className="stack">
            {awaiting.map((r) => (
              <CreateLeaseRow key={r.id} reservation={r} onCreated={() => void reloadAll()} />
            ))}
          </div>
        )}
      </Card>

      {renewing && (
        <RenewLeaseCard
          key={renewing.id}
          lease={renewing}
          onClose={() => setRenewing(null)}
          onRenewed={() => {
            setRenewing(null)
            void reloadAll()
          }}
        />
      )}

      <Tabs value={filter} options={FILTERS} onChange={setFilter} counts={counts} />

      <ListState state={leases} empty="No leases yet.">
        {(list) => {
          const shown = list.filter((l) => filter === 'ALL' || l.status === filter).sort((a, b) => b.id - a.id)
          if (shown.length === 0) return <p className="muted state">Nothing here.</p>
          return (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>Room</th>
                    <th>Period</th>
                    <th className="num">Monthly rent</th>
                    <th>Rent paid</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <strong>{fullName(l.tenant)}</strong>
                        <div className="muted small">{l.tenant.email}</div>
                      </td>
                      <td>Room {l.room.roomNumber}</td>
                      <td>
                        {date(l.startDate)} – {date(l.endDate)}
                      </td>
                      <td className="num">{money(l.monthlyRent)}</td>
                      <td>
                        <RentProgress bills={billsOf(l)} />
                      </td>
                      <td>
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="actions">
                        {l.status === 'PENDING' &&
                          (billsOf(l)[0]?.status === 'PAID' ? (
                            <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => void activate(l)}>
                              Activate (move in)
                            </button>
                          ) : (
                            <span className="muted small">Waiting for first month's payment</span>
                          ))}
                        {l.status === 'ACTIVE' && (
                          <button type="button" className="btn btn-small" disabled={busy} onClick={() => setRenewing(l)}>
                            Renew
                          </button>
                        )}
                        {(l.status === 'ACTIVE' || l.status === 'PENDING') && (
                          <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void terminate(l)}>
                            Terminate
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

/** "2 of 6 paid", plus how many months are overdue or waiting for confirmation. */
function RentProgress({ bills }: { bills: Bill[] }) {
  const billed = bills.filter((b) => b.status !== 'CANCELLED')
  if (billed.length === 0) return <span className="muted">—</span>
  const paid = billed.filter((b) => b.status === 'PAID').length
  const overdue = billed.filter((b) => b.overdue).length
  const pending = billed.filter((b) => b.status === 'PENDING').length
  return (
    <>
      {paid} of {billed.length} paid
      {overdue > 0 && (
        <div className="small">
          <Link to="/billing" className="text-danger">
            {overdue} overdue →
          </Link>
        </div>
      )}
      {pending > 0 && (
        <div className="small">
          <Link to="/payments">{pending} to confirm →</Link>
        </div>
      )}
    </>
  )
}

const DEFAULT_LEASE_MONTHS = 6
const LENGTH_PRESETS = [
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
  { months: 12, label: '1 year' },
]

function initials(u: { firstName: string; lastName: string }): string {
  return `${u.firstName.charAt(0)}${u.lastName.charAt(0)}`.toUpperCase()
}

/** "3 months / 6 months / 1 year" shortcuts; the active one is highlighted. */
function LengthPresets({
  from,
  end,
  onPick,
  prefix = '',
}: {
  from: string
  end: string
  onPick: (months: number) => void
  prefix?: string
}) {
  return (
    <div className="chip-group" role="group" aria-label="Lease length">
      {LENGTH_PRESETS.map((p) => {
        const active = Boolean(from) && end === addMonths(from, p.months)
        return (
          <button
            key={p.months}
            type="button"
            className={active ? 'chip active' : 'chip'}
            aria-pressed={active}
            onClick={() => onPick(p.months)}
          >
            {prefix}
            {p.label}
          </button>
        )
      })}
    </div>
  )
}

/** Turns an approved reservation into a lease: pick the dates, review the bills, create. */
function CreateLeaseRow({ reservation, onCreated }: { reservation: Reservation; onCreated: () => void }) {
  const { run, busy } = useAction()
  const [start, setStart] = useState(isoDate())
  const [end, setEnd] = useState(addMonths(isoDate(), DEFAULT_LEASE_MONTHS))
  const months = monthsBetween(start, end)
  const rate = reservation.room.monthlyRate

  const changeStart = (value: string) => {
    // Keep the lease length the same when the start date moves.
    const length = monthsBetween(start, end) || DEFAULT_LEASE_MONTHS
    setStart(value)
    if (value) setEnd(addMonths(value, length))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(
      () => api.leases.create({ reservationId: reservation.id, startDate: start, endDate: end }),
      `Lease created for ${fullName(reservation.tenant)} with ${months} monthly ${months === 1 ? 'bill' : 'bills'}.`,
    )
    if (ok) onCreated()
  }

  return (
    <form className="lease-draft" onSubmit={(e) => void submit(e)}>
      <div className="lease-draft-head">
        <div className="lease-draft-who">
          <span className="avatar" aria-hidden="true">
            {initials(reservation.tenant)}
          </span>
          <div>
            <strong>{fullName(reservation.tenant)}</strong>
            <div className="muted small">
              {reservation.tenant.email} · reserved {date(reservation.reservationDate)}
            </div>
          </div>
        </div>
        <div className="lease-draft-room">
          <strong>
            Room {reservation.room.roomNumber} <span className="muted">· {reservation.room.type}</span>
          </strong>
          <div className="muted small">{money(rate)} / month</div>
        </div>
      </div>

      <div className="lease-draft-body">
        <div className="lease-draft-length">
          <span className="field-label">Lease length</span>
          <LengthPresets from={start} end={end} onPick={(n) => setEnd(addMonths(start, n))} />
        </div>
        <div className="lease-draft-dates">
          <Field label="Start date (move-in)">
            <input required type="date" value={start} onChange={(e) => changeStart(e.target.value)} />
          </Field>
          <Field label="End date">
            <input required type="date" min={addMonths(start, 1)} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="lease-draft-foot">
        <p className="lease-draft-summary">
          {months > 0 ? (
            <>
              <strong>
                {months} monthly {months === 1 ? 'bill' : 'bills'}
              </strong>{' '}
              of {money(rate)} · {money(rate * months)} total
              <span className="muted"> · first payment due {date(start)}, needed before move-in</span>
            </>
          ) : (
            <span className="muted">Choose an end date after the start date.</span>
          )}
        </p>
        <button type="submit" className="btn btn-primary" disabled={busy || months === 0}>
          {busy ? 'Creating…' : 'Create lease'}
        </button>
      </div>
    </form>
  )
}

/** Extends an active lease. The extra months get monthly bills at the lease's current rent. */
function RenewLeaseCard({ lease, onClose, onRenewed }: { lease: Lease; onClose: () => void; onRenewed: () => void }) {
  const { run, busy } = useAction()
  const currentEnd = lease.endDate ?? isoDate()
  const [end, setEnd] = useState(addMonths(currentEnd, DEFAULT_LEASE_MONTHS))

  // Same month counting as the backend: whole lease from the start date.
  const extraMonths = Math.max(0, monthsBetween(lease.startDate, end) - monthsBetween(lease.startDate, currentEnd))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(
      () => api.leases.renew(lease.id, end),
      `Lease renewed until ${date(end)}. ${extraMonths} monthly ${extraMonths === 1 ? 'bill was' : 'bills were'} added.`,
    )
    if (ok) onRenewed()
  }

  return (
    <form className="lease-draft lease-draft-renew" onSubmit={(e) => void submit(e)}>
      <div className="lease-draft-head">
        <div className="lease-draft-who">
          <span className="avatar" aria-hidden="true">
            {initials(lease.tenant)}
          </span>
          <div>
            <strong>Renew lease · {fullName(lease.tenant)}</strong>
            <div className="muted small">
              Room {lease.room.roomNumber} · currently {date(lease.startDate)} – {date(lease.endDate)}
            </div>
          </div>
        </div>
        <div className="lease-draft-room">
          <strong>{money(lease.monthlyRent)} / month</strong>
          <div className="muted small">Rent stays the same</div>
        </div>
      </div>

      <div className="lease-draft-body">
        <div className="lease-draft-length">
          <span className="field-label">Extend by</span>
          <LengthPresets from={currentEnd} end={end} onPick={(n) => setEnd(addMonths(currentEnd, n))} prefix="+" />
        </div>
        <div className="lease-draft-dates">
          <Field label="Current end date">
            <input type="date" value={currentEnd} readOnly disabled />
          </Field>
          <Field label="New end date">
            <input required type="date" min={addMonths(currentEnd, 1)} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="lease-draft-foot">
        <p className="lease-draft-summary">
          {extraMonths > 0 ? (
            <>
              <strong>
                Adds {extraMonths} monthly {extraMonths === 1 ? 'bill' : 'bills'}
              </strong>{' '}
              of {money(lease.monthlyRent)} · {money(lease.monthlyRent * extraMonths)} more
              <span className="muted">
                {' '}
                · new period {date(lease.startDate)} – {date(end)}
              </span>
            </>
          ) : (
            <span className="muted">Choose a new end date after the current one.</span>
          )}
        </p>
        <div className="row-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || extraMonths === 0}>
            {busy ? 'Renewing…' : 'Renew lease'}
          </button>
        </div>
      </div>
    </form>
  )
}
