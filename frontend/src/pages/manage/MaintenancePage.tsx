import { useState } from 'react'
import { api } from '../../api'
import { MaintenanceDetails } from '../../components/MaintenanceDetails'
import { ListState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { date, dateTime, fullName } from '../../format'
import { useLoad } from '../../hooks'
import { useConfirm } from '../../confirm'
import { useAction } from '../../toast'
import type { MaintenanceRequest, MaintenanceStatus } from '../../types'

type Filter = 'OPEN' | 'ALL' | MaintenanceStatus
const BASE_FILTERS: Filter[] = ['OPEN', 'PENDING', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED', 'ALL']

const EMPTY: Record<Filter, string> = {
  OPEN: 'No open requests. Nothing needs fixing right now.',
  PENDING: 'No new requests.',
  IN_PROGRESS: 'Nothing is being worked on.',
  RESOLVED: 'No resolved requests yet.',
  CANCELLED: 'No cancelled requests.',
  ALL: 'Nothing here.',
}

function matches(m: MaintenanceRequest, f: Filter) {
  if (f === 'ALL') return true
  if (f === 'OPEN') return m.status === 'PENDING' || m.status === 'IN_PROGRESS'
  return m.status === f
}

/** "3 days ago", "Today" */
function age(iso: string, now: number): string {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

export function MaintenancePage() {
  const requests = useLoad(() => api.maintenance.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('OPEN')
  const [search, setSearch] = useState('')
  const [now] = useState(() => Date.now())
  const [viewingId, setViewingId] = useState<number | null>(null)

  const list = requests.data ?? []
  const counts = Object.fromEntries(BASE_FILTERS.map((f) => [f, list.filter((m) => matches(m, f)).length])) as Record<Filter, number>
  const filters = BASE_FILTERS.filter((f) => f !== 'CANCELLED' || counts.CANCELLED > 0)

  const subtitle =
    counts.OPEN > 0
      ? `${counts.PENDING} new and ${counts.IN_PROGRESS} in progress. Start work when someone is assigned, then mark it resolved once fixed.`
      : 'Issues reported by tenants show up here.'

  const act = async (m: MaintenanceRequest, action: 'start' | 'resolve' | 'cancel') => {
    if (action === 'cancel') {
      const ok = await ask({
        title: 'Close without fixing?',
        message: (
          <>
            <strong>{m.title}</strong> (Room {m.room.roomNumber}) will be cancelled and {fullName(m.tenant)} will see it as
            closed without a fix.
          </>
        ),
        confirmText: 'Cancel request',
        cancelText: 'Keep request',
        danger: true,
      })
      if (!ok) return
    }
    const done = { start: 'Work started.', resolve: 'Marked as resolved.', cancel: 'Request cancelled.' }[action]
    if (await run(() => api.maintenance[action](m.id), done)) await requests.reload()
  }

  const query = search.trim().toLowerCase()
  const searchMatches = (m: MaintenanceRequest) =>
    !query ||
    m.title.toLowerCase().includes(query) ||
    fullName(m.tenant).toLowerCase().includes(query) ||
    m.room.roomNumber.toLowerCase().includes(query)

  const isOpen = (m: MaintenanceRequest) => m.status === 'PENDING' || m.status === 'IN_PROGRESS'
  const viewing = list.find((m) => m.id === viewingId) ?? null

  const actionButtons = (m: MaintenanceRequest, fromDialog = false) => {
    // Close the details first so the confirmation isn't hidden behind it.
    const go = (action: 'start' | 'resolve' | 'cancel') => {
      if (fromDialog) setViewingId(null)
      void act(m, action)
    }
    return (
      <>
        {m.status === 'PENDING' && (
          <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => go('start')}>
            Start work
          </button>
        )}
        {m.status === 'IN_PROGRESS' && (
          <button type="button" className="btn btn-small btn-primary" disabled={busy} onClick={() => go('resolve')}>
            Mark resolved
          </button>
        )}
        {isOpen(m) && (
          <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => go('cancel')}>
            Cancel
          </button>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader title="Maintenance" subtitle={subtitle} />

      <div className="list-toolbar">
        <Tabs value={filter} options={filters} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search issue, tenant or room…"
          aria-label="Search maintenance requests"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={requests} empty="No maintenance requests yet.">
        {(all) => {
          const shown = all
            .filter((m) => matches(m, filter) && searchMatches(m))
            // Open work: oldest first, so nothing waits too long. Everything else: newest first.
            .sort((a, b) => (isOpen(a) && isOpen(b) ? a.id - b.id : Number(isOpen(b)) - Number(isOpen(a)) || b.id - a.id))
          if (shown.length === 0) {
            return <p className="muted state">{query ? `No requests match "${search.trim()}".` : EMPTY[filter]}</p>
          }
          return (
            <div className="table-wrap">
              <table className="maintenance-table">
                <thead>
                  <tr>
                    <th>Issue</th>
                    <th>Reported by</th>
                    <th>Reported</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((m) => (
                    <tr key={m.id}>
                      <td className="issue">
                        <button type="button" className="link-title" onClick={() => setViewingId(m.id)}>
                          {m.title}
                        </button>
                        <div className="muted small clamp">{m.description}</div>
                      </td>
                      <td>
                        {fullName(m.tenant)}
                        <div className="muted small">
                          Room {m.room.roomNumber}
                          {m.tenant.contactNumber && ` · ${m.tenant.contactNumber}`}
                        </div>
                      </td>
                      <td>
                        {dateTime(m.createdAt)}
                        {isOpen(m) && <div className="muted small">{age(m.createdAt, now)}</div>}
                      </td>
                      <td>
                        <StatusBadge status={m.status} />
                        {m.resolvedAt && <div className="muted small">Fixed {date(m.resolvedAt)}</div>}
                      </td>
                      <td className="actions">
                        <button type="button" className="btn btn-small" onClick={() => setViewingId(m.id)}>
                          View
                        </button>
                        {actionButtons(m)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }}
      </ListState>

      {viewing && (
        <MaintenanceDetails request={viewing} onClose={() => setViewingId(null)} actions={actionButtons(viewing, true)} />
      )}
    </>
  )
}
