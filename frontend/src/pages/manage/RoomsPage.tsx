import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../api'
import { BedMeter } from '../../components/BedMeter'
import { RoomCover, RoomPhotoEditor } from '../../components/RoomPhotos'
import { ListState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { useConfirm } from '../../confirm'
import { date, fullName, label, money } from '../../format'
import { useLoad } from '../../hooks'
import { useAction } from '../../toast'
import { ROOM_STATUSES, type Lease, type Room, type RoomInput, type RoomStatus } from '../../types'

type Filter = 'ALL' | RoomStatus
const FILTERS: Filter[] = ['ALL', ...ROOM_STATUSES]

/** Common room types and the number of beds they usually have. */
const ROOM_TYPES: { name: string; beds: number }[] = [
  { name: 'Single', beds: 1 },
  { name: 'Double', beds: 2 },
  { name: 'Triple', beds: 3 },
  { name: 'Quad', beds: 4 },
]

export function RoomsPage() {
  const rooms = useLoad(() => api.rooms.list())
  // Active leases tell us who lives in each room.
  const leases = useLoad(() => api.leases.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [search, setSearch] = useState('')
  // null = panel closed, 'new' = adding, Room = editing that room
  const [editing, setEditing] = useState<Room | 'new' | null>(null)

  const counts: Partial<Record<Filter, number>> = { ALL: rooms.data?.length ?? 0 }
  for (const r of rooms.data ?? []) counts[r.status] = (counts[r.status] ?? 0) + 1

  const tenantsIn = (room: Room): Lease[] =>
    (leases.data ?? []).filter((l) => l.status === 'ACTIVE' && l.room.id === room.id)

  const reloadAll = () => Promise.all([rooms.reload(), leases.reload()])

  const remove = async (room: Room): Promise<boolean> => {
    const ok = await ask({
      title: `Delete room ${room.roomNumber}?`,
      message: "The room and its photos will be removed. This can't be undone. Rooms with reservations or leases can't be deleted.",
      confirmText: 'Delete room',
      cancelText: 'Keep room',
      danger: true,
    })
    if (!ok) return false
    const done = await run(() => api.rooms.remove(room.id), `Room ${room.roomNumber} deleted.`)
    if (done) await reloadAll()
    return done
  }

  const query = search.trim().toLowerCase()

  return (
    <>
      <PageHeader
        title="Rooms"
        subtitle="Add rooms, set rates and keep track of who lives where."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            + Add room
          </button>
        }
      />

      <div className="list-toolbar">
        <Tabs value={filter} options={FILTERS} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search room or type…"
          aria-label="Search rooms"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={rooms} empty="No rooms yet. Add the first one.">
        {(list) => {
          const shown = list
            .filter((r) => filter === 'ALL' || r.status === filter)
            .filter((r) => !query || r.roomNumber.toLowerCase().includes(query) || r.type.toLowerCase().includes(query))
            .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }))
          if (shown.length === 0) {
            return <p className="muted state">{query ? `No rooms match "${search.trim()}".` : `No ${label(filter).toLowerCase()} rooms.`}</p>
          }
          return (
            <div className="table-wrap">
              <table className="rooms-table">
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Occupancy</th>
                    <th className="num">Monthly rate</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const tenants = tenantsIn(r)
                    return (
                      <tr key={r.id} className="clickable-row" onClick={() => setEditing(r)}>
                        <td>
                          <div className="room-cell">
                            <RoomCover room={r} className="room-thumb" />
                            <div>
                              <strong>Room {r.roomNumber}</strong>
                              <div className="muted small">
                                {r.type} · {r.capacity} {r.capacity === 1 ? 'bed' : 'beds'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="occupancy-cell">
                          {r.status === 'MAINTENANCE' ? (
                            <span className="muted small">Closed for maintenance</span>
                          ) : (
                            <>
                              <div className="occupancy-line">
                                <BedMeter occupied={r.currentOccupants} held={r.heldBeds} total={r.capacity} />
                                <span className="small occupancy-figure">
                                  {r.currentOccupants}/{r.capacity}
                                  {r.heldBeds > 0 && <span className="muted"> +{r.heldBeds} held</span>}
                                </span>
                              </div>
                              <div className="muted small occupancy-who">
                                {tenants.length > 0
                                  ? tenants.map((l) => fullName(l.tenant)).join(', ')
                                  : r.heldBeds > 0
                                    ? `Held for ${r.heldBeds === 1 ? 'an approved tenant' : `${r.heldBeds} approved tenants`}`
                                    : 'Nobody living here'}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="num">
                          <strong>{money(r.monthlyRate)}</strong>
                          <div className="muted small">per month</div>
                        </td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="actions" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="btn btn-small" onClick={() => setEditing(r)}>
                            Edit
                          </button>
                          <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void remove(r)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        }}
      </ListState>

      {editing !== null && (
        <RoomPanel
          key={editing === 'new' ? 'new' : editing.id}
          room={editing === 'new' ? null : editing}
          tenants={editing === 'new' ? [] : tenantsIn(editing)}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            // A new room stays open so photos can be added right away.
            setEditing(isNew ? saved : null)
            void reloadAll()
          }}
          onDelete={async (room) => {
            if (await remove(room)) setEditing(null)
          }}
          onPhotosChanged={() => void rooms.reload()}
        />
      )}
    </>
  )
}

// ------------------------------------------------------------------

interface RoomFormState {
  roomNumber: string
  type: string
  capacity: number
  monthlyRate: string
  status: RoomStatus
}

function initialForm(room: Room | null): RoomFormState {
  return {
    roomNumber: room?.roomNumber ?? '',
    type: room?.type ?? 'Single',
    capacity: room?.capacity ?? 1,
    monthlyRate: room ? String(room.monthlyRate) : '',
    // Staff only choose open / under maintenance; Reserved and Occupied follow the beds.
    status: room?.status === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE',
  }
}

/** Side panel for adding or editing a room, with its photos. */
function RoomPanel({
  room,
  tenants,
  onClose,
  onSaved,
  onDelete,
  onPhotosChanged,
}: {
  room: Room | null
  tenants: Lease[]
  onClose: () => void
  onSaved: (saved: Room, isNew: boolean) => void
  onDelete: (room: Room) => Promise<void>
  onPhotosChanged: () => void
}) {
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [form, setForm] = useState<RoomFormState>(() => initialForm(room))
  const [initial] = useState<RoomFormState>(() => initialForm(room))
  const firstInput = useRef<HTMLInputElement>(null)

  const bedsInUse = room ? room.currentOccupants + room.heldBeds : 0
  const minBeds = Math.max(1, bedsInUse)
  const dirty = JSON.stringify(form) !== JSON.stringify(initial)
  const isPreset = ROOM_TYPES.some((t) => t.name === form.type)

  const set = <K extends keyof RoomFormState>(key: K, value: RoomFormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const pickType = (name: string, beds: number) =>
    // Suggest the usual bed count for the type, but never below the beds already in use.
    setForm((f) => ({ ...f, type: name, capacity: Math.max(beds, minBeds) }))

  const requestClose = async () => {
    if (dirty) {
      const discard = await ask({
        title: 'Discard your changes?',
        message: "The changes to this room haven't been saved.",
        confirmText: 'Discard changes',
        cancelText: 'Keep editing',
        danger: true,
      })
      if (!discard) return
    }
    onClose()
  }

  // Focus the first field when the panel opens; give focus back when it closes.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    firstInput.current?.focus()
    return () => previous?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A confirmation or photo viewer on top handles its own Escape.
      if (e.key !== 'Escape' || document.querySelector('.modal-backdrop, .gallery')) return
      void requestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body: RoomInput = {
      roomNumber: form.roomNumber.trim(),
      type: form.type.trim(),
      capacity: form.capacity,
      monthlyRate: Number(form.monthlyRate),
      status: form.status,
      currentOccupants: room?.currentOccupants ?? 0,
    }
    let saved: Room | undefined
    const ok = await run(
      async () => {
        saved = room ? await api.rooms.update(room.id, body) : await api.rooms.create(body)
      },
      room ? `Room ${body.roomNumber} saved.` : `Room ${body.roomNumber} added. You can add photos now.`,
    )
    if (ok && saved) onSaved(saved, !room)
  }

  const title = room ? `Room ${room.roomNumber}` : 'Add a room'

  return (
    <div className="panel-backdrop" onMouseDown={() => void requestClose()}>
      <aside
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-panel-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="panel-head">
          <div>
            <h2 id="room-panel-title">{title}</h2>
            {room ? (
              <div className="panel-sub">
                <StatusBadge status={room.status} />
                <span className="muted small">
                  {room.currentOccupants} of {room.capacity} beds occupied
                  {room.heldBeds > 0 ? ` · ${room.heldBeds} held` : ''}
                </span>
              </div>
            ) : (
              <p className="muted small">Photos can be added after the room is saved.</p>
            )}
          </div>
          <button type="button" className="panel-close" aria-label="Close" onClick={() => void requestClose()}>
            ×
          </button>
        </header>

        <form id="room-form" className="panel-body" onSubmit={(e) => void submit(e)}>
          <section className="panel-section">
            <h3>Details</h3>
            <div className="form-grid two">
              <label className="field">
                <span className="field-label">Room number</span>
                <input
                  ref={firstInput}
                  required
                  value={form.roomNumber}
                  onChange={(e) => set('roomNumber', e.target.value)}
                  placeholder="e.g. 101"
                />
              </label>
              <label className="field">
                <span className="field-label">Monthly rate</span>
                <span className="input-prefix">
                  <span aria-hidden="true">₱</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={form.monthlyRate}
                    onChange={(e) => set('monthlyRate', e.target.value)}
                    placeholder="0.00"
                  />
                </span>
              </label>
            </div>

            <div className="field">
              <span className="field-label" id="room-type-label">
                Type
              </span>
              <div className="chip-group" role="group" aria-labelledby="room-type-label">
                {ROOM_TYPES.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    className={form.type === t.name ? 'chip active' : 'chip'}
                    aria-pressed={form.type === t.name}
                    onClick={() => pickType(t.name, t.beds)}
                  >
                    {t.name}
                  </button>
                ))}
                <button
                  type="button"
                  className={!isPreset ? 'chip active' : 'chip'}
                  aria-pressed={!isPreset}
                  onClick={() => {
                    if (isPreset) set('type', '')
                  }}
                >
                  Other
                </button>
              </div>
              {!isPreset && (
                <input
                  required
                  aria-label="Room type"
                  value={form.type}
                  onChange={(e) => set('type', e.target.value)}
                  placeholder="e.g. Studio, Family room"
                />
              )}
            </div>

            <div className="field">
              <span className="field-label" id="room-beds-label">
                Beds
              </span>
              <div className="stepper" role="group" aria-labelledby="room-beds-label">
                <button
                  type="button"
                  aria-label="One bed fewer"
                  disabled={form.capacity <= minBeds}
                  onClick={() => set('capacity', Math.max(minBeds, form.capacity - 1))}
                >
                  −
                </button>
                <input
                  type="number"
                  required
                  min={minBeds}
                  max={20}
                  aria-labelledby="room-beds-label"
                  value={form.capacity}
                  onChange={(e) => set('capacity', Math.max(0, Number(e.target.value) || 0))}
                />
                <button type="button" aria-label="One more bed" disabled={form.capacity >= 20} onClick={() => set('capacity', form.capacity + 1)}>
                  +
                </button>
              </div>
              {bedsInUse > 0 && (
                <span className="field-hint">
                  At least {bedsInUse}: {bedsInUse === 1 ? 'one bed is' : `${bedsInUse} beds are`} occupied or held.
                </span>
              )}
            </div>
          </section>

          <section className="panel-section">
            <h3>Availability</h3>
            <div className="segmented" role="radiogroup" aria-label="Availability">
              {(
                [
                  { value: 'AVAILABLE', title: 'Open', text: 'Tenants can see and reserve it' },
                  { value: 'MAINTENANCE', title: 'Under maintenance', text: 'Hidden from tenants' },
                ] as const
              ).map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={form.status === o.value}
                  className={form.status === o.value ? 'segment active' : 'segment'}
                  onClick={() => set('status', o.value)}
                >
                  <strong>{o.title}</strong>
                  <span className="small">{o.text}</span>
                </button>
              ))}
            </div>
            {room && room.status !== 'MAINTENANCE' && form.status === 'AVAILABLE' && (
              <p className="field-hint">
                Right now it shows as <strong>{label(room.status).toLowerCase()}</strong>. Reserved and Occupied update
                automatically from the beds.
              </p>
            )}
          </section>

          {room && (
            <section className="panel-section">
              <h3>Living here</h3>
              {tenants.length === 0 ? (
                <p className="muted small">Nobody has moved in yet.</p>
              ) : (
                <ul className="tenant-list">
                  {tenants.map((l) => (
                    <li key={l.id}>
                      <strong>{fullName(l.tenant)}</strong>
                      <span className="muted small">
                        {l.tenant.contactNumber ?? l.tenant.email} · lease until {date(l.endDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {room && (
            <section className="panel-section">
              <h3>Photos</h3>
              <RoomPhotoEditor room={room} onChanged={onPhotosChanged} />
            </section>
          )}
        </form>

        <footer className="panel-foot">
          {room ? (
            <button type="button" className="btn btn-danger-ghost" disabled={busy} onClick={() => void onDelete(room)}>
              Delete room
            </button>
          ) : (
            <span />
          )}
          <div className="row-actions">
            <button type="button" className="btn btn-ghost" onClick={() => void requestClose()}>
              {room && !dirty ? 'Close' : 'Cancel'}
            </button>
            <button type="submit" form="room-form" className="btn btn-primary" disabled={busy || (room !== null && !dirty)}>
              {busy ? 'Saving…' : room ? 'Save changes' : 'Add room'}
            </button>
          </div>
        </footer>
      </aside>
    </div>
  )
}
