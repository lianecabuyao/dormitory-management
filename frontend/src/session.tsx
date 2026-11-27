import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAuthToken, setOnUnauthorized } from './api'
import type { AuthResponse, User, UserRole } from './types'

// The signed-in user and their sign-in token (JWT), remembered in localStorage.
// The token is sent with every API request; the backend checks it and the user's role.

const STORAGE_KEY = 'dormisync.session'
const OLD_STORAGE_KEY = 'dormisync.user' // before tokens existed

interface StoredSession {
  user: User
  token: string
  expiresAt: string
}

interface Session {
  user: User | null
  signIn: (auth: AuthResponse) => void
  /** Replace the stored user details (e.g. after editing the profile). */
  updateUser: (user: User) => void
  signOut: () => void
}

const SessionContext = createContext<Session | null>(null)

function readStored(): StoredSession | null {
  try {
    localStorage.removeItem(OLD_STORAGE_KEY)
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as StoredSession
    if (!stored.token || new Date(stored.expiresAt).getTime() <= Date.now()) return null
    return stored
  } catch {
    return null
  }
}

function write(stored: StoredSession | null) {
  try {
    if (stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage unavailable: session lasts until reload */
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredSession | null>(() => {
    const s = readStored()
    setAuthToken(s?.token ?? null) // before the first render, so the first requests are signed
    return s
  })

  const signIn = useCallback((auth: AuthResponse) => {
    const next = { user: auth.user, token: auth.token, expiresAt: auth.expiresAt }
    setAuthToken(next.token)
    write(next)
    setStored(next)
  }, [])

  const updateUser = useCallback((user: User) => {
    setStored((s) => {
      if (!s) return s
      const next = { ...s, user }
      write(next)
      return next
    })
  }, [])

  const signOut = useCallback(() => {
    setAuthToken(null)
    write(null)
    setStored(null)
  }, [])

  // The backend answered 401 (token expired or account removed): sign out, and the
  // route guard sends the user back to the sign-in page.
  useEffect(() => {
    setOnUnauthorized(signOut)
    return () => setOnUnauthorized(null)
  }, [signOut])

  // Sign out on time when the token expires while the app is open.
  useEffect(() => {
    if (!stored) return
    const ms = new Date(stored.expiresAt).getTime() - Date.now()
    const timer = window.setTimeout(signOut, Math.max(0, Math.min(ms, 2_147_000_000)))
    return () => window.clearTimeout(timer)
  }, [stored, signOut])

  const value = useMemo(
    () => ({ user: stored?.user ?? null, signIn, updateUser, signOut }),
    [stored, signIn, updateUser, signOut],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession must be used inside <SessionProvider>')
  return session
}

/** For pages behind the route guard, where a user is always present. */
export function useCurrentUser(): User {
  const { user } = useSession()
  if (!user) throw new Error('No user is signed in')
  return user
}

export function homeFor(role: UserRole): string {
  return role === 'TENANT' ? '/rooms/available' : '/dashboard'
}

export function loginPathFor(role: UserRole): string {
  return role === 'TENANT' ? '/login' : '/admin'
}
