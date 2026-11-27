import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { Card, Field, PageHeader } from '../components/ui'
import { label } from '../format'
import { useCurrentUser, useSession } from '../session'
import { useAction } from '../toast'
import type { User } from '../types'

/** Every signed-in user: edit name/contact number and change password. */
export function AccountPage() {
  const user = useCurrentUser()

  return (
    <>
      <PageHeader title="My account" subtitle="Your details and password." />
      <div className="two-col">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
    </>
  )
}

function ProfileForm({ user }: { user: User }) {
  const { updateUser } = useSession()
  const { run, busy } = useAction()
  const [form, setForm] = useState({
    firstName: user.firstName,
    lastName: user.lastName,
    contactNumber: user.contactNumber ?? '',
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let saved: User | undefined
    const ok = await run(async () => {
      saved = await api.auth.updateProfile(form)
    }, 'Your details were saved.')
    if (ok && saved) updateUser(saved)
  }

  return (
    <Card title="Profile">
      <form onSubmit={(e) => void submit(e)}>
        <div className="form-grid">
          <Field label="First name">
            <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} autoComplete="given-name" />
          </Field>
          <Field label="Last name">
            <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} autoComplete="family-name" />
          </Field>
        </div>
        <Field label="Contact number">
          <input
            value={form.contactNumber}
            onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
            autoComplete="tel"
            placeholder="09XX XXX XXXX"
          />
        </Field>
        <Field label="Email" hint="Ask an administrator if your email needs to change.">
          <input value={user.email} readOnly disabled />
        </Field>
        <Field label="Role">
          <input value={label(user.role)} readOnly disabled />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save details'}
        </button>
      </form>
    </Card>
  )
}

function PasswordForm() {
  const { run, busy } = useAction()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const mismatch = confirm.length > 0 && next !== confirm

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mismatch) return
    const ok = await run(() => api.auth.changePassword(current, next), 'Password changed. Use the new one next time you sign in.')
    if (ok) {
      setCurrent('')
      setNext('')
      setConfirm('')
    }
  }

  return (
    <Card title="Change password">
      <form onSubmit={(e) => void submit(e)}>
        <Field label="Current password">
          <input required type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field label="New password" hint="At least 6 characters.">
          <input required type="password" minLength={6} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" hint={mismatch ? 'The passwords do not match.' : undefined}>
          <input
            required
            type="password"
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            aria-invalid={mismatch}
          />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy || mismatch}>
          {busy ? 'Changing…' : 'Change password'}
        </button>
      </form>
    </Card>
  )
}
