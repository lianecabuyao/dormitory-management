import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../../api'
import { Field, ListState, PageHeader, StatusBadge, Tabs } from '../../components/ui'
import { fullName, label } from '../../format'
import { useLoad } from '../../hooks'
import { useCurrentUser } from '../../session'
import { useConfirm } from '../../confirm'
import { useAction } from '../../toast'
import { USER_ROLES, type User, type UserRole } from '../../types'

type Filter = 'ALL' | UserRole
const FILTERS: Filter[] = ['ALL', ...USER_ROLES]

const ROLE_HELP: Record<UserRole, string> = {
  TENANT: 'Can browse rooms, reserve, pay rent and report issues.',
  LANDLORD: 'Manages rooms, reservations, leases, payments and maintenance.',
  ADMIN: 'Everything a landlord can do, plus managing user accounts.',
}

export function UsersPage() {
  const me = useCurrentUser()
  const users = useLoad(() => api.users.list())
  const { run, busy } = useAction()
  const ask = useConfirm()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)

  const all = users.data ?? []
  const counts: Partial<Record<Filter, number>> = { ALL: all.length }
  for (const u of all) counts[u.role] = (counts[u.role] ?? 0) + 1

  const staff = (counts.ADMIN ?? 0) + (counts.LANDLORD ?? 0)
  const subtitle =
    all.length > 0
      ? `${counts.TENANT ?? 0} ${counts.TENANT === 1 ? 'tenant' : 'tenants'} and ${staff} staff ${staff === 1 ? 'account' : 'accounts'}.`
      : 'Tenants, landlords and administrators.'

  const remove = async (u: User) => {
    const ok = await ask({
      title: `Delete ${fullName(u)}?`,
      message: "Their account will be removed and they can no longer sign in. Users with reservations, leases or payments can't be deleted.",
      confirmText: 'Delete user',
      cancelText: 'Keep user',
      danger: true,
    })
    if (!ok) return
    if (await run(() => api.users.remove(u.id), `${fullName(u)} deleted.`)) await users.reload()
  }

  const query = search.trim().toLowerCase()
  const matches = (u: User) =>
    !query ||
    fullName(u).toLowerCase().includes(query) ||
    u.email.toLowerCase().includes(query) ||
    (u.contactNumber ?? '').includes(query)

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={subtitle}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Add user
          </button>
        }
      />

      <div className="list-toolbar">
        <Tabs value={filter} options={FILTERS} onChange={setFilter} counts={counts} />
        <input
          type="search"
          className="search-input"
          placeholder="Search name, email or number…"
          aria-label="Search users"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <ListState state={users} empty="No users yet.">
        {(list) => {
          const shown = list
            .filter((u) => (filter === 'ALL' || u.role === filter) && matches(u))
            .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
          if (shown.length === 0) {
            return (
              <p className="muted state">
                {query ? `No users match "${search.trim()}".` : `No ${label(filter).toLowerCase()} accounts yet.`}
              </p>
            )
          }
          return (
            <div className="table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Contact number</th>
                    <th>Role</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="user-cell">
                          <span className="avatar" aria-hidden="true">
                            {u.firstName.charAt(0)}
                            {u.lastName.charAt(0)}
                          </span>
                          <span>
                            <strong>{fullName(u)}</strong>
                            {u.id === me.id && <span className="muted small"> (you)</span>}
                          </span>
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td>{u.contactNumber || <span className="muted">—</span>}</td>
                      <td>
                        <StatusBadge status={u.role} />
                      </td>
                      <td className="actions">
                        {u.id !== me.id && (
                          <>
                            <button type="button" className="btn btn-small" disabled={busy} onClick={() => setEditing(u)}>
                              Edit
                            </button>
                            <button type="button" className="btn btn-small btn-danger-ghost" disabled={busy} onClick={() => void remove(u)}>
                              Delete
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

      {adding && (
        <UserDialog
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            void users.reload()
          }}
        />
      )}

      {editing && (
        <UserDialog
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            void users.reload()
          }}
        />
      )}
    </>
  )
}

const STAFF_ROLES: UserRole[] = ['ADMIN', 'LANDLORD']

/** Adds a new user, or edits `user` when one is given. */
function UserDialog({ user, onClose, onSaved }: { user?: User; onClose: () => void; onSaved: () => void }) {
  const editing = user !== undefined
  const { run, busy } = useAction()
  const firstInput = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    password: '',
    contactNumber: user?.contactNumber ?? '',
    role: user?.role ?? ('TENANT' as UserRole),
  })

  // A tenant stays a tenant; staff can switch between Admin and Landlord.
  const roleChoices: readonly UserRole[] = !editing ? USER_ROLES : user.role === 'TENANT' ? [] : STAFF_ROLES

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    firstInput.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [busy, onClose])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const data = { ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() }
    const name = `${data.firstName} ${data.lastName}`
    const ok = editing
      ? await run(() => api.users.update(user.id, data), `${name} updated.`)
      : await run(() => api.users.create(data), `${name} added.`)
    if (ok) onSaved()
  }

  return (
    <div className="modal-backdrop" onMouseDown={() => !busy && onClose()}>
      <form
        className="modal modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-title"
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => void submit(e)}
      >
        <h2 id="user-title">{editing ? `Edit ${user.firstName} ${user.lastName}` : 'Add user'}</h2>
        <p className="modal-message">
          {editing
            ? 'Update their details. Leave the password empty to keep their current one.'
            : 'Share the temporary password with them. They can change it from My account after signing in.'}
        </p>

        {roleChoices.length === 0 ? (
          <div className="field">
            <span className="field-label">Role</span>
            <span>
              <StatusBadge status={form.role} />
            </span>
            <span className="field-hint">Tenant accounts can't be changed into staff accounts.</span>
          </div>
        ) : (
        <div className="field">
          <span className="field-label" id="role-label">
            Role
          </span>
          <div className="chip-group" role="radiogroup" aria-labelledby="role-label">
            {roleChoices.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={form.role === r}
                className={form.role === r ? 'chip active' : 'chip'}
                onClick={() => setForm({ ...form, role: r })}
              >
                {label(r)}
              </button>
            ))}
          </div>
          <span className="field-hint">{ROLE_HELP[form.role]}</span>
        </div>
        )}

        <div className="form-grid two">
          <Field label="First name">
            <input ref={firstInput} required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label="Last name">
            <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
        </div>
        <Field label="Email">
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <div className="form-grid two">
          <Field label="Contact number (optional)">
            <input
              value={form.contactNumber}
              placeholder="e.g. 0917 123 4567"
              onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
            />
          </Field>
          <Field
            label={editing ? 'New password (optional)' : 'Temporary password'}
            hint={editing ? 'Leave empty to keep the current password' : 'At least 6 characters'}
          >
            <input
              required={!editing}
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </Field>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {editing ? (busy ? 'Saving…' : 'Save changes') : busy ? 'Adding…' : 'Add user'}
          </button>
        </div>
      </form>
    </div>
  )
}
