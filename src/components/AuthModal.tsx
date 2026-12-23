import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import { ApiError, signIn } from '../utils/api'
import type { Profile } from '../utils/api'

export function AuthModal({ onClose, onSignIn }: { onClose: () => void; onSignIn: (profile: Profile & { token: string }) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const registered = mode === 'register'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await signIn(mode, {
        email: String(data.get('email')),
        password: String(data.get('password')),
        name: registered ? String(data.get('name')) : undefined,
      })
      if (dialog.current?.open) onSignIn(result)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Could not reach the study server. Try again later.')
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="auth-dialog" aria-labelledby="auth-heading"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="auth-content">
      <div className="row-between">
        <h2 id="auth-heading">{registered ? 'Create an account' : 'Sign in to AIPython Studio'}</h2>
        <button className="icon-button" type="button" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <p className="muted">Save your place and pick up where you left off on any device.</p>
      <div className="mode-switch auth-switch" role="group" aria-label="Account action">
        <button type="button" aria-pressed={!registered} disabled={busy} onClick={() => { setMode('login'); setError('') }}>Sign in</button>
        <button type="button" aria-pressed={registered} disabled={busy} onClick={() => { setMode('register'); setError('') }}>Create account</button>
      </div>
      <form onSubmit={submit}>
        {registered && <label><span>Name <span className="muted">(optional)</span></span><input name="name" autoComplete="name" maxLength={100} /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} autoFocus /></label>
        <label>Password<input name="password" type="password" autoComplete={registered ? 'new-password' : 'current-password'}
          required minLength={registered ? 6 : undefined} maxLength={256} /></label>
        {error && <p className="bad" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : registered ? 'Create account' : 'Sign in'}</button>
      </form>
    </div>
  </dialog>
}
