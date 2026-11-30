import { useState } from 'react'
import { api } from '../../api'
import { ProofButton } from '../../components/ProofButton'
import { ListState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { useConfirm } from '../../confirm'
import { date, dateTime, fullName, money } from '../../format'
import { useLoad } from '../../hooks'
import { useAction } from '../../toast'
import type { Payment, PaymentStatus } from '../../types'

type Filter = 'ALL' | PaymentStatus
const BASE_FILTERS: Filter[] = ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'ALL']

export function PaymentsPage() {
  const payments = useLoad(() => api.payments.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('PENDING')
  const [search, setSearch] = useState('')

  const all = payments.data ?? []
  const counts: Partial<Record<Filter, number>> = { ALL: all.length }
  for (const p of all) counts[p.status] = (counts[p.status] ?? 0) + 1
  // Refunds aren't used yet; only show that tab if there is something in it.
  const filters = BASE_FILTERS.filter((f) => f !== 'REFUNDED' || (counts.REFUNDED ?? 0) > 0)

  const pending = all.filter((p) => p.status === 'PENDING')
  const subtitle =
    pending.length > 0
      ? `${pending.length} ${pending.length === 1 ? 'payment' : 'payments'} (${money(pending.reduce((s, p) => s + p.amount, 0))}) waiting for confirmation. Check each one against your GCash or bank records.`
      : 'Check submitted rent payments against your GCash or bank records, then confirm them.'

  const confirm = async (p: Payment) => {
    if (
      await run(
        () => api.payments.confirm(p.id),
        `${fullName(p.tenant)}'s payment of ${money(p.amount)} confirmed${p.bill ? ` for month ${p.bill.monthNumber}` : ''}.`,
      )
    )
      await payments.reload()
  }

  const fail = async (p: Payment) => {
    const ok = await ask({
      title: 'Mark this payment as failed?',
      message: (
        <>
          <strong>{fullName(p.tenant)}</strong>'s payment of <strong>{money(p.amount)}</strong> will be rejected and the
          month goes back to unpaid, so they can pay again.
        </>
      ),
      confirmText: 'Mark as failed',
      cancelText: 'Go back',
      danger: true,
    })
    if (!ok) return
    if (await run(() => api.payments.fail(p.id), 'Payment marked as failed.')) await payments.reload()
  }

  const query = search.trim().toLowerCase()
  const matches = (p: Payment) =>
    !query ||
    fullName(p.tenant).toLowerCase().includes(query) ||
    p.lease.room.roomNumber.toLowerCase().includes(query) ||
    (p.referenceNumber ?? '').toLowerCase().includes(query)

  return (
    <>
      <PageHeader title="Payments" subtitle={subtitle} />

      <div className="list-toolbar">
        <Tabs value={filter} options={filters} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search tenant, room or reference…"
          aria-label="Search payments"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={payments} empty="No payments yet. They appear here when tenants pay their monthly bills.">
        {(list) => {
          const shown = list
            .filter((p) => (filter === 'ALL' || p.status === filter) && matches(p))
            // Pending: oldest first (first come, first served). Others: newest first.
            .sort((a, b) => (filter === 'PENDING' ? a.id - b.id : b.id - a.id))

          if (shown.length === 0) {
            return (
              <p className="muted state">
                {query
                  ? `No payments match "${search.trim()}".`
                  : filter === 'PENDING'
                    ? 'No payments waiting for confirmation.'
                    : 'Nothing here.'}
              </p>
            )
          }

          return (
            <div className="table-wrap">
              <table className="payments-table">
                <thead>
                  <tr>
                    <th>Tenant</th>
                    <th>For</th>
                    <th className="num">Amount</th>
                    <th>Method</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{fullName(p.tenant)}</strong>
                        <div className="muted small">Room {p.lease.room.roomNumber}</div>
                      </td>
                      <td>
                        {p.bill ? (
                          <>
                            Month {p.bill.monthNumber}
                            <div className="muted small">
                              {date(p.bill.periodStart)} – {date(p.bill.periodEnd)}
                            </div>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num">
                        <strong>{money(p.amount)}</strong>
                      </td>
                      <td>
                        {p.paymentMethod ?? '—'}
                        {p.referenceNumber && <div className="muted small mono">Ref {p.referenceNumber}</div>}
                      </td>
                      <td>
                        {p.status === 'PAID' && p.paymentDate ? (
                          <>
                            {date(p.paymentDate)}
                            <div className="muted small">Confirmed</div>
                          </>
                        ) : p.submittedAt ? (
                          <>
                            {dateTime(p.submittedAt)}
                            <div className="muted small">Submitted</div>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="actions">
                        <ProofButton payment={p} />
                        {p.status === 'PENDING' && (
                          <>
                            <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => void confirm(p)}>
                              Confirm
                            </button>
                            <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void fail(p)}>
                              Mark failed
                            </button>
                          </>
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
