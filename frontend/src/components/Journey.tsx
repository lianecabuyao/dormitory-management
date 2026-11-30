import { date, money } from '../format'
import type { Bill, Lease, Reservation } from '../types'

export type StepState = 'done' | 'current' | 'upcoming'

export interface JourneyStep {
  label: string
  detail: string
  state: StepState
}

/**
 * A tenant's path from reservation to move-in:
 * Reserved -> Approved -> Lease prepared -> First month paid -> Moved in.
 */
export function journeySteps(reservation: Reservation, lease: Lease | undefined, bills: Bill[]): JourneyStep[] {
  const approved = reservation.status === 'APPROVED' || Boolean(lease)
  const first = lease ? bills.find((b) => b.lease.id === lease.id && b.monthNumber === 1) : undefined
  const firstPaid = first?.status === 'PAID' || (lease !== undefined && lease.status !== 'PENDING')
  const movedIn = lease !== undefined && lease.status !== 'PENDING'

  const steps: JourneyStep[] = [
    { label: 'Reserved', detail: date(reservation.reservationDate), state: 'done' },
    {
      label: 'Approved',
      detail: approved ? 'By the admin' : 'Waiting for admin review',
      state: approved ? 'done' : 'current',
    },
    {
      label: 'Lease prepared',
      detail: lease ? `${date(lease.startDate)} – ${date(lease.endDate)}` : approved ? 'Landlord is preparing it' : 'After approval',
      state: lease ? 'done' : approved ? 'current' : 'upcoming',
    },
    {
      label: 'First month paid',
      detail: firstPaid
        ? 'Confirmed'
        : first?.status === 'PENDING'
          ? 'Waiting for confirmation'
          : first
            ? `${money(first.amount)} due ${date(first.dueDate)}`
            : 'After the lease is ready',
      state: firstPaid ? 'done' : lease ? 'current' : 'upcoming',
    },
    {
      label: 'Moved in',
      detail: movedIn ? date(lease?.startDate) : firstPaid ? 'Landlord activates it on move-in day' : 'Last step',
      state: movedIn ? 'done' : firstPaid ? 'current' : 'upcoming',
    },
  ]
  return steps
}

/** Horizontal step tracker (stacks vertically on narrow screens). */
export function JourneyTracker({ steps }: { steps: JourneyStep[] }) {
  const currentIndex = steps.findIndex((s) => s.state === 'current')
  return (
    <ol className="journey" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.label} className={`journey-step ${s.state}`} aria-current={i === currentIndex ? 'step' : undefined}>
          <span className="journey-dot" aria-hidden="true">
            {s.state === 'done' ? '✓' : i + 1}
          </span>
          <span className="journey-text">
            <strong>{s.label}</strong>
            <span className="small">{s.detail}</span>
          </span>
          <span className="sr-only">
            {s.state === 'done' ? '(done)' : s.state === 'current' ? '(current step)' : '(not yet)'}
          </span>
        </li>
      ))}
    </ol>
  )
}
