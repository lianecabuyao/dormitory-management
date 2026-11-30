import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { JourneyTracker, journeySteps } from '../../components/Journey'
import { PhotoGallery, RoomCover } from '../../components/RoomPhotos'
import { BillBadge, ErrorBox, Field, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { billLabel, date, money } from '../../format'
import { useLoad } from '../../hooks'
import { useCurrentUser } from '../../session'
import { useAction } from '../../toast'
import type { Bill, Lease } from '../../types'

const PAYMENT_METHODS = ['GCash', 'Maya', 'Bank transfer', 'Card', 'Cash']
const MAX_PROOF_MB = 5

/** Friendly wording for the lease status, as the tenant sees it. */
const LEASE_STATE: Record<Lease['status'], string> = {
  PENDING: 'Waiting for move-in',
  ACTIVE: 'You live here',
  EXPIRED: 'Ended',
  TERMINATED: 'Terminated',
}

export function MyLeasesPage() {
  const user = useCurrentUser()
  const state = useLoad(async () => {
    const [leases, bills] = await Promise.all([api.leases.byTenant(user.id), api.bills.byTenant(user.id)])
    return leases
      .sort((a, b) => b.id - a.id)
      .map((lease) => ({
        lease,
        bills: bills.filter((b) => b.lease.id === lease.id).sort((a, b) => a.monthNumber - b.monthNumber),
      }))
  }, [user.id])

  const header = <PageHeader title="My lease" subtitle="Your room, lease period and monthly rent." />

  if (state.loading && !state.data) return (<>{header}<Loading /></>)
  if (state.error || !state.data) {
    return (
      <>
        {header}
        <ErrorBox message={state.error ?? 'Could not load your lease'} onRetry={() => void state.reload()} />
      </>
    )
  }

  const current = state.data.find((x) => x.lease.status === 'PENDING' || x.lease.status === 'ACTIVE')
  const past = state.data.filter((x) => x !== current)

  return (
    <>
      {header}

      {current ? (
        <CurrentLease lease={current.lease} bills={current.bills} onChange={() => void state.reload()} />
      ) : (
        <section className="card empty-cta">
          <h2>You don't have a lease yet</h2>
          <p className="muted">
            Once an admin approves your reservation, the landlord prepares your lease and it appears here.
          </p>
          <Link to="/my/reservations" className="btn btn-primary">
            Check my reservation
          </Link>
        </section>
      )}

      {past.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>Past leases</h2>
          </div>
          <ul className="history-list">
            {past.map(({ lease, bills }) => {
              const unpaid = bills.filter((b) => b.status === 'UNPAID')
              return (
                <li key={lease.id}>
                  <div>
                    <strong>Room {lease.room.roomNumber}</strong>
                    <span className="muted small"> · {lease.room.type}</span>
                    <div className="muted small">
                      {date(lease.startDate)} – {date(lease.endDate)} · {money(lease.monthlyRent)}/month
                      {unpaid.length > 0 && (
                        <span className="text-danger"> · {unpaid.length} unpaid {unpaid.length === 1 ? 'month' : 'months'}</span>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={lease.status} />
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function CurrentLease({ lease, bills, onChange }: { lease: Lease; bills: Bill[]; onChange: () => void }) {
  const [paying, setPaying] = useState<Bill | null>(null)
  const [viewing, setViewing] = useState(false)

  const billed = bills.filter((b) => b.status !== 'CANCELLED')
  const paid = billed.filter((b) => b.status === 'PAID').length
  const overdue = billed.filter((b) => b.overdue)
  // Months are paid in order: only the earliest unpaid month can be paid.
  const nextToPay = billed.find((b) => b.status === 'UNPAID')
  const awaiting = billed.find((b) => b.status === 'PENDING')
  const pct = billed.length > 0 ? Math.round((paid / billed.length) * 100) : 0

  return (
    <>
      <section className="card lease-hero">
        <div className="lease-hero-photo">
          <RoomCover room={lease.room} className="room-cover" onOpen={() => setViewing(true)} />
        </div>
        <div className="lease-hero-info">
          <div className="lease-hero-title">
            <div>
              <span className="eyebrow">{LEASE_STATE[lease.status]}</span>
              <h2>
                Room {lease.room.roomNumber} <span className="muted">· {lease.room.type}</span>
              </h2>
            </div>
            <StatusBadge status={lease.status} />
          </div>

          <dl className="facts lease-facts">
            <div>
              <dt>Monthly rent</dt>
              <dd>{money(lease.monthlyRent)}</dd>
            </div>
            <div>
              <dt>Move-in</dt>
              <dd>{date(lease.startDate)}</dd>
            </div>
            <div>
              <dt>Lease ends</dt>
              <dd>{date(lease.endDate)}</dd>
            </div>
          </dl>

          {billed.length > 0 && (
            <div className="rent-progress">
              <div className="rent-progress-label">
                <span>
                  <strong>{paid}</strong> of {billed.length} months paid
                </span>
                <span className="muted small">{pct}%</span>
              </div>
              <span className="bed-meter" role="img" aria-label={`${paid} of ${billed.length} months paid`}>
                {paid > 0 && <span className="bed-meter-occupied" style={{ width: `${pct}%` }} />}
              </span>
            </div>
          )}
        </div>
      </section>

      {viewing && <PhotoGallery room={lease.room} onClose={() => setViewing(false)} />}

      {lease.status === 'PENDING' && lease.reservation && (
        <section className="card">
          <div className="card-head">
            <h2>Getting ready to move in</h2>
          </div>
          <JourneyTracker steps={journeySteps(lease.reservation, lease, bills)} />
        </section>
      )}

      <NextPayment
        lease={lease}
        next={nextToPay}
        awaiting={awaiting}
        overdue={overdue}
        onPay={(b) => setPaying(b)}
      />

      {billed.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>Payment schedule</h2>
            <Link to="/my/payments" className="small">
              Payment history
            </Link>
          </div>
          <div className="table-wrap flat">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Due</th>
                  <th className="num">Amount</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {bills.map((b) => (
                  <tr key={b.id} className={b.id === nextToPay?.id ? 'row-next' : undefined}>
                    <td>{billLabel(b)}</td>
                    <td>{date(b.dueDate)}</td>
                    <td className="num">{money(b.amount)}</td>
                    <td>
                      <BillBadge bill={b} />
                    </td>
                    <td className="actions">
                      {b.id === nextToPay?.id && (
                        <button type="button" className="btn btn-small btn-primary" onClick={() => setPaying(b)}>
                          Pay
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {paying && (
        <PaymentDialog
          bill={paying}
          isFirst={lease.status === 'PENDING' && paying.monthNumber === 1}
          onClose={() => setPaying(null)}
          onDone={() => {
            setPaying(null)
            onChange()
          }}
        />
      )}
    </>
  )
}

/** The one payment the tenant should make next (or why there's nothing to pay). */
function NextPayment({
  lease,
  next,
  awaiting,
  overdue,
  onPay,
}: {
  lease: Lease
  next: Bill | undefined
  awaiting: Bill | undefined
  overdue: Bill[]
  onPay: (b: Bill) => void
}) {
  if (!next) {
    return (
      <section className="next-payment tone-green-soft">
        <div>
          <span className="eyebrow">Rent</span>
          <strong className="next-payment-title">
            {awaiting ? 'Your latest payment is waiting for confirmation' : 'All months are paid. Thank you!'}
          </strong>
          {awaiting && <span className="muted small">{billLabel(awaiting)} · the landlord will confirm it soon.</span>}
        </div>
      </section>
    )
  }

  const isFirst = lease.status === 'PENDING' && next.monthNumber === 1
  const late = overdue.length > 0
  return (
    <section className={late ? 'next-payment tone-red-soft' : 'next-payment'}>
      <div>
        <span className="eyebrow">{late ? 'Overdue' : isFirst ? 'Pay to move in' : 'Next payment'}</span>
        <strong className="next-payment-title">
          {money(next.amount)} <span className="muted">due {date(next.dueDate)}</span>
        </strong>
        <span className="small">
          {billLabel(next)}
          {late && overdue.length > 1 ? ` · ${overdue.length} months overdue in total` : ''}
          {awaiting ? ` · ${billLabel(awaiting).split(' · ')[0]} is waiting for confirmation` : ''}
        </span>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onPay(next)}>
        Pay now
      </button>
    </section>
  )
}

/** Paying one month: method, reference and receipt, in a dialog. */
function PaymentDialog({
  bill,
  isFirst,
  onClose,
  onDone,
}: {
  bill: Bill
  isFirst: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { run, busy } = useAction()
  const [method, setMethod] = useState(PAYMENT_METHODS[0])
  const [reference, setReference] = useState('')
  const [proof, setProof] = useState<File | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const cash = method === 'Cash'
  const firstButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    firstButton.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [busy, onClose])

  const pickProof = (file: File | undefined) => {
    setProofError(null)
    if (file && file.size > MAX_PROOF_MB * 1024 * 1024) {
      setProof(null)
      setProofError(`"${file.name}" is larger than ${MAX_PROOF_MB} MB.`)
      return
    }
    setProof(file ?? null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(
      () =>
        api.payments.create({
          billId: bill.id,
          paymentMethod: method,
          referenceNumber: reference.trim() || undefined,
          proof: proof ?? undefined,
        }),
      'Payment submitted. It shows as awaiting confirmation until the landlord confirms it.',
    )
    if (ok) onDone()
  }

  return (
    <div className="modal-backdrop" onMouseDown={() => !busy && onClose()}>
      <form
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-title"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => void submit(e)}
      >
        <h2 id="pay-title">Pay {money(bill.amount)}</h2>
        <p className="modal-message">
          {billLabel(bill)} · due {date(bill.dueDate)}
          {isFirst && <> · paying this month lets the landlord move you in</>}
        </p>

        <div className="field">
          <span className="field-label" id="pay-method-label">
            Payment method
          </span>
          <div className="chip-group" role="radiogroup" aria-labelledby="pay-method-label">
            {PAYMENT_METHODS.map((m, i) => (
              <button
                key={m}
                ref={i === 0 ? firstButton : undefined}
                type="button"
                role="radio"
                aria-checked={method === m}
                className={method === m ? 'chip active' : 'chip'}
                onClick={() => setMethod(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <Field label={cash ? 'Receipt number (optional)' : 'Reference number'} hint={cash ? undefined : 'From your app or bank receipt'}>
          <input value={reference} onChange={(e) => setReference(e.target.value)} required={!cash} placeholder={cash ? '' : 'e.g. 1234 567 890'} />
        </Field>

        <div className="field">
          <span className="field-label">{cash ? 'Photo of the receipt (optional)' : 'Proof of payment'}</span>
          <label className={proof ? 'dropzone has-file' : 'dropzone'}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              required={!cash}
              aria-invalid={Boolean(proofError)}
              onChange={(e) => pickProof(e.target.files?.[0])}
            />
            {proof ? (
              <>
                <strong>{proof.name}</strong>
                <span className="small muted">{(proof.size / 1024 / 1024).toFixed(2)} MB · click to choose another</span>
              </>
            ) : (
              <>
                <strong>Choose a screenshot or photo</strong>
                <span className="small muted">JPG, PNG, WebP or PDF, up to {MAX_PROOF_MB} MB</span>
              </>
            )}
          </label>
          {proofError && <span className="field-hint text-danger">{proofError}</span>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || Boolean(proofError)}>
            {busy ? 'Submitting…' : `Submit ${money(bill.amount)}`}
          </button>
        </div>
      </form>
    </div>
  )
}
