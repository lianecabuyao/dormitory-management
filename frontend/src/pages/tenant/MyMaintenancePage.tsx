import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import { MaintenanceDetails } from '../../components/MaintenanceDetails'
import { Card, Empty, Field, ListState, PageHeader, StatusBadge } from '../../components/ui'
import { date, dateTime } from '../../format'
import { useLoad } from '../../hooks'
import { useCurrentUser } from '../../session'
import { useConfirm } from '../../confirm'
import { useAction } from '../../toast'
import type { MaintenanceRequest, Room } from '../../types'

const DETAILS_MAX = 2000

export function MyMaintenancePage() {
  const user = useCurrentUser()
  const requests = useLoad(() => api.maintenance.byTenant(user.id), [user.id])
  const leases = useLoad(() => api.leases.byTenant(user.id), [user.id])
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [viewingId, setViewingId] = useState<number | null>(null)
  const viewing = (requests.data ?? []).find((m) => m.id === viewingId) ?? null

  // Tenants can report issues for rooms they currently lease.
  const myRooms: Room[] = []
  for (const l of leases.data ?? []) {
    if ((l.status === 'ACTIVE' || l.status === 'PENDING') && !myRooms.some((r) => r.id === l.room.id)) myRooms.push(l.room)
  }

  const open = (requests.data ?? []).filter((m) => m.status === 'PENDING' || m.status === 'IN_PROGRESS').length
  const subtitle =
    open > 0
      ? `Report a problem in your room and follow its progress. You have ${open} open ${open === 1 ? 'request' : 'requests'}.`
      : 'Report a problem in your room and follow its progress.'

  const cancel = async (m: MaintenanceRequest) => {
    const ok = await ask({
      title: 'Cancel this request?',
      message: (
        <>
          <strong>{m.title}</strong> will no longer show as an open issue for the office. You can report it again later if
          needed.
        </>
      ),
      confirmText: 'Cancel request',
      cancelText: 'Keep request',
      danger: true,
    })
    if (!ok) return
    if (await run(() => api.maintenance.cancel(m.id), 'Request cancelled.')) await requests.reload()
  }

  return (
    <>
      <PageHeader title="Maintenance" subtitle={subtitle} />

      <Card title="Report an issue">
        {leases.loading && !leases.data ? (
          <p className="muted">Loading…</p>
        ) : myRooms.length === 0 ? (
          <Empty>You can report issues once you have a lease for a room.</Empty>
        ) : (
          <ReportForm rooms={myRooms} tenantId={user.id} onCreated={() => void requests.reload()} />
        )}
      </Card>

      <h2 className="section-title">My requests</h2>
      <ListState state={requests} empty="You haven't reported any issues yet.">
        {(list) => (
          <div className="table-wrap">
            <table className="maintenance-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Room</th>
                  <th>Reported</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortRequests(list).map((m) => (
                  <tr key={m.id}>
                    <td>
                      <button type="button" className="link-title" onClick={() => setViewingId(m.id)}>
                        {m.title}
                      </button>
                      <div className="muted small clamp">{m.description}</div>
                    </td>
                    <td>Room {m.room.roomNumber}</td>
                    <td>{dateTime(m.createdAt)}</td>
                    <td>
                      <StatusBadge status={m.status} />
                      <div className="muted small">{statusNote(m)}</div>
                    </td>
                    <td className="actions">
                      <button type="button" className="btn btn-small" onClick={() => setViewingId(m.id)}>
                        View
                      </button>
                      {m.status === 'PENDING' && (
                        <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void cancel(m)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ListState>

      {viewing && (
        <MaintenanceDetails
          request={viewing}
          showTenant={false}
          onClose={() => setViewingId(null)}
          actions={
            viewing.status === 'PENDING' && (
              <button
                type="button"
                className="btn btn-small btn-danger-ghost"
                disabled={busy}
                onClick={() => {
                  setViewingId(null)
                  void cancel(viewing)
                }}
              >
                Cancel request
              </button>
            )
          }
        />
      )}
    </>
  )
}

/** Open requests first (newest on top), then closed ones (newest on top). */
function sortRequests(list: MaintenanceRequest[]) {
  const isOpen = (m: MaintenanceRequest) => m.status === 'PENDING' || m.status === 'IN_PROGRESS'
  return [...list].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.id - a.id)
}

function statusNote(m: MaintenanceRequest) {
  switch (m.status) {
    case 'PENDING':
      return 'Waiting for the office'
    case 'IN_PROGRESS':
      return 'Being worked on'
    case 'RESOLVED':
      return m.resolvedAt ? `Fixed on ${date(m.resolvedAt)}` : 'Fixed'
    default:
      return 'Closed without a fix'
  }
}

function ReportForm({ rooms, tenantId, onCreated }: { rooms: Room[]; tenantId: number; onCreated: () => void }) {
  const { run, busy } = useAction()
  const [roomId, setRoomId] = useState(rooms[0].id)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(
      () => api.maintenance.create({ tenantId, roomId, title: title.trim(), description: description.trim() }),
      'Issue reported. You can track its progress below.',
    )
    if (ok) {
      setTitle('')
      setDescription('')
      onCreated()
    }
  }

  return (
    <form className="report-form" onSubmit={(e) => void submit(e)}>
      <div className="form-grid report-form-top">
        <Field label="Room">
          {rooms.length === 1 ? (
            <div className="static-field">Room {rooms[0].roomNumber}</div>
          ) : (
            <select value={roomId} onChange={(e) => setRoomId(Number(e.target.value))}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.roomNumber}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="What's the problem?">
          <input required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Leaking faucet" />
        </Field>
      </div>
      <Field label="Details" hint={`${description.length} / ${DETAILS_MAX}`}>
        <textarea
          required
          rows={3}
          maxLength={DETAILS_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Where exactly is it, when did it start, and how bad is it?"
        />
      </Field>
      <div className="report-form-foot">
        <span className="muted small">The office will be notified and the status will update here.</span>
        <button type="submit" className="btn btn-primary" disabled={busy || !title.trim() || !description.trim()}>
          {busy ? 'Submitting…' : 'Submit request'}
        </button>
      </div>
    </form>
  )
}
