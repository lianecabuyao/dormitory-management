import { Link } from 'react-router-dom'
import { api } from '../../api'
import { ProofButton } from '../../components/ProofButton'
import { ListState, Notice, PageHeader, StatusBadge } from '../../components/ui'
import { date, dateTime, money } from '../../format'
import { useLoad } from '../../hooks'
import { useCurrentUser } from '../../session'
import type { Payment } from '../../types'

export function MyPaymentsPage() {
  const user = useCurrentUser()
  const payments = useLoad(() => api.payments.byTenant(user.id), [user.id])

  const all = payments.data ?? []
  const paid = all.filter((p) => p.status === 'PAID')
  const pending = all.filter((p) => p.status === 'PENDING')
  const totalPaid = paid.reduce((sum, p) => sum + p.amount, 0)

  const subtitle =
    all.length === 0
      ? 'Your rent payment history.'
      : `${money(totalPaid)} confirmed across ${paid.length} ${paid.length === 1 ? 'payment' : 'payments'}` +
        (pending.length > 0 ? ` · ${pending.length} waiting for confirmation` : '') +
        '.'

  // A failed payment only matters if the tenant hasn't paid that month again since.
  const failedUnresolved = all.filter(
    (p) =>
      p.status === 'FAILED' &&
      !all.some((q) => q.id > p.id && q.bill?.id === p.bill?.id && (q.status === 'PAID' || q.status === 'PENDING')),
  )

  return (
    <>
      <PageHeader
        title="My payments"
        subtitle={subtitle}
        actions={
          <Link to="/my/leases" className="btn btn-primary">
            Pay rent
          </Link>
        }
      />

      {failedUnresolved.length > 0 && (
        <Notice tone="red">
          {failedUnresolved.length === 1 ? 'One payment was' : `${failedUnresolved.length} payments were`} marked as failed
          by the office. Check the details and <Link to="/my/leases">pay that month again</Link>.
        </Notice>
      )}

      <ListState state={payments} empty="No payments yet. Pay your rent from My lease and it will show up here.">
        {(list) => (
          <div className="table-wrap">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>For</th>
                  <th className="num">Amount</th>
                  <th>Method</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Receipt</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...list]
                  .sort((a, b) => b.id - a.id)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.bill ? `Month ${p.bill.monthNumber}` : 'Rent'}</strong>
                        <div className="muted small">
                          Room {p.lease.room.roomNumber}
                          {p.bill && ` · ${date(p.bill.periodStart)} – ${date(p.bill.periodEnd)}`}
                        </div>
                      </td>
                      <td className="num">
                        <strong>{money(p.amount)}</strong>
                      </td>
                      <td>
                        {p.paymentMethod ?? '—'}
                        {p.referenceNumber && <div className="muted small mono">Ref {p.referenceNumber}</div>}
                      </td>
                      <td>
                        <PaymentDate payment={p} />
                      </td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="actions">
                        <ProofButton payment={p} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </ListState>
    </>
  )
}

function PaymentDate({ payment: p }: { payment: Payment }) {
  if (p.status === 'PAID' && p.paymentDate) {
    return (
      <>
        {date(p.paymentDate)}
        <div className="muted small">Confirmed</div>
      </>
    )
  }
  if (p.submittedAt) {
    return (
      <>
        {dateTime(p.submittedAt)}
        <div className="muted small">Submitted</div>
      </>
    )
  }
  return <span className="muted">—</span>
}
