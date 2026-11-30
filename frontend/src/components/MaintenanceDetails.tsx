import { useEffect, useRef, type ReactNode } from 'react'
import { dateTime, fullName } from '../format'
import type { MaintenanceRequest } from '../types'
import { StatusBadge } from './ui'

/**
 * Full view of one maintenance request, so long descriptions don't have to fit in a table row.
 * `actions` are extra buttons (Start work, Mark resolved, Cancel…) shown next to Close.
 */
export function MaintenanceDetails({
  request: m,
  onClose,
  actions,
  showTenant = true,
}: {
  request: MaintenanceRequest
  onClose: () => void
  actions?: ReactNode
  showTenant?: boolean
}) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal modal-wide issue-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="issue-modal-head">
          <h2 id="issue-title">{m.title}</h2>
          <StatusBadge status={m.status} />
        </div>

        <dl className="issue-facts">
          <div>
            <dt>Room</dt>
            <dd>Room {m.room.roomNumber}</dd>
          </div>
          {showTenant && (
            <div>
              <dt>Reported by</dt>
              <dd>
                {fullName(m.tenant)}
                {m.tenant.contactNumber && <div className="muted small">{m.tenant.contactNumber}</div>}
              </dd>
            </div>
          )}
          <div>
            <dt>Reported</dt>
            <dd>{dateTime(m.createdAt)}</dd>
          </div>
          {m.resolvedAt && (
            <div>
              <dt>Fixed</dt>
              <dd>{dateTime(m.resolvedAt)}</dd>
            </div>
          )}
        </dl>

        <div>
          <div className="field-label">Details</div>
          <p className="issue-description">{m.description}</p>
        </div>

        <div className="modal-actions">
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>
            Close
          </button>
          {actions}
        </div>
      </div>
    </div>
  )
}
