import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { fullName, label } from '../format'
import { DATA_CHANGED_EVENT } from '../hooks'
import { loginPathFor, useCurrentUser, useSession } from '../session'
import type { User, UserRole } from '../types'

interface NavItem {
  to: string
  text: string
  /** Which count (from /api/counts) to show as a badge, and what it means. */
  badge?: { key: string; title: string; tone?: 'red' }
}

const NAV: Record<UserRole, NavItem[]> = {
  TENANT: [
    { to: '/rooms/available', text: 'Find a room' },
    { to: '/my/reservations', text: 'My reservations' },
    { to: '/my/leases', text: 'My lease', badge: { key: 'billsDue', title: 'months of rent to pay' } },
    { to: '/my/payments', text: 'My payments' },
    { to: '/my/maintenance', text: 'Maintenance' },
  ],
  ADMIN: [
    { to: '/dashboard', text: 'Dashboard' },
    { to: '/reservations', text: 'Reservations', badge: { key: 'pendingReservations', title: 'reservations to review' } },
    { to: '/leases', text: 'Leases', badge: { key: 'leasesReadyForMoveIn', title: 'paid leases ready for move-in' } },
    { to: '/rooms', text: 'Rooms' },
    { to: '/users', text: 'Users' },
    { to: '/payments', text: 'Payments', badge: { key: 'paymentsToConfirm', title: 'payments to confirm' } },
    { to: '/billing', text: 'Billing', badge: { key: 'overdueBills', title: 'overdue bills', tone: 'red' } },
    { to: '/maintenance', text: 'Maintenance', badge: { key: 'newMaintenance', title: 'new maintenance requests' } },
  ],
  LANDLORD: [
    { to: '/dashboard', text: 'Dashboard' },
    { to: '/rooms', text: 'Rooms' },
    { to: '/leases', text: 'Leases', badge: { key: 'leasesReadyForMoveIn', title: 'paid leases ready for move-in' } },
    { to: '/payments', text: 'Payments', badge: { key: 'paymentsToConfirm', title: 'payments to confirm' } },
    { to: '/billing', text: 'Billing', badge: { key: 'overdueBills', title: 'overdue bills', tone: 'red' } },
    { to: '/maintenance', text: 'Maintenance', badge: { key: 'newMaintenance', title: 'new maintenance requests' } },
  ],
}

const REFRESH_MS = 30_000

/**
 * Badge numbers for the sidebar. Refreshed when the page changes, after any
 * successful action, when the browser tab regains focus, and every 30 seconds.
 */
function useNavCounts(user: User): Record<string, number> {
  const location = useLocation()
  const [counts, setCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    let alive = true
    const load = () => {
      const request = user.role === 'TENANT' ? api.counts.tenant(user.id) : api.counts.staff()
      request
        .then((c) => alive && setCounts({ ...c }))
        .catch(() => {
          // Badges are a convenience; keep the last numbers if the request fails.
        })
    }

    load()
    const timer = window.setInterval(load, REFRESH_MS)
    window.addEventListener(DATA_CHANGED_EVENT, load)
    window.addEventListener('focus', load)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener(DATA_CHANGED_EVENT, load)
      window.removeEventListener('focus', load)
    }
  }, [user.id, user.role, location.pathname])

  return counts
}

export function Layout() {
  const user = useCurrentUser()
  const { signOut } = useSession()
  const navigate = useNavigate()
  const counts = useNavCounts(user)

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            D
          </span>
          <span className="brand-name">DormiSync</span>
        </div>

        <nav className="nav" aria-label="Main">
          {NAV[user.role].map((item) => {
            const count = item.badge ? (counts[item.badge.key] ?? 0) : 0
            return (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span>{item.text}</span>
                {item.badge && count > 0 && (
                  <span
                    className={item.badge.tone === 'red' ? 'nav-badge nav-badge-red' : 'nav-badge'}
                    title={`${count} ${item.badge.title}`}
                  >
                    {count > 99 ? '99+' : count}
                    <span className="sr-only"> {item.badge.title}</span>
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="who">
          <div className="who-name">{fullName(user)}</div>
          <div className="who-role">{label(user.role)}</div>
          <NavLink to="/account" className="btn btn-ghost btn-small">
            My account
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              const loginPath = loginPathFor(user.role)
              signOut()
              navigate(loginPath)
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
