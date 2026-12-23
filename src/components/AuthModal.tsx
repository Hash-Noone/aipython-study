import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import { ApiError, getAuthProviders, oauthUrl, requestOtp, signIn, usernameHint, usernamePattern, verifyOtp } from '../utils/api'
import type { AuthProviders, OAuthProvider, Profile } from '../utils/api'

export interface AuthOptions {
  initialMode?: 'otp' | 'login' | 'register'
  initialEmail?: string
  reason?: string
  initialError?: string
  verificationToken?: string
}

interface AuthProps extends AuthOptions {
  onClose: () => void
  onSignIn: (profile: Profile & { token: string }) => void
}

const providers = [
  { id: 'google', name: 'Google', keys: 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET' },
  { id: 'apple', name: 'Apple', keys: 'APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, and APPLE_PRIVATE_KEY' },
] as const

export function AuthModal({ initialMode = 'otp', initialEmail = '', reason, initialError = '', verificationToken, onClose, onSignIn }: AuthProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState(initialEmail)
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState(initialError)
  const [availability, setAvailability] = useState<AuthProviders>()
  const [busy, setBusy] = useState(false)
  const registered = mode === 'register'
  const isOtp = mode === 'otp'
  const purpose = verificationToken ? 'verify' : 'login'

  useEffect(() => {
    const element = dialog.current
    const controller = new AbortController()
    element?.showModal()
    void getAuthProviders(controller.signal).then((result) => {
      if (!controller.signal.aborted) setAvailability(result)
    }).catch(() => {})
    return () => { controller.abort(); element?.close() }
  }, [])

  function changeMode(next: NonNullable<AuthOptions['initialMode']>) {
    setMode(next)
    setCodeSent(false)
    setError('')
  }

  function continueWith(provider: OAuthProvider, name: string, keys: string) {
    if (availability?.[provider]) window.location.assign(oauthUrl(provider))
    else if (availability) setError(name + ' sign-in is not configured. Set ' + keys + ' on the API server.')
    else setError('Could not check sign-in availability. Try reopening this window.')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (isOtp && !codeSent) {
        await requestOtp(email, purpose, verificationToken)
        setCodeSent(true)
        return
      }
      const result = isOtp ? await verifyOtp(email, String(data.get('code')).trim(), purpose, verificationToken) : await signIn(mode, {
        email,
        password: String(data.get('password')),
        name: registered ? String(data.get('name')) : undefined,
        username: registered ? String(data.get('username')).trim() || undefined : undefined,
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
        <h2 id="auth-heading">{verificationToken ? 'Verify your email' : registered ? 'Create an account' : 'Sign in to AIPython Studio'}</h2>
        <button className="icon-button" type="button" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <p className="muted">{reason ?? 'Save your place and pick up where you left off on any device.'}</p>
      {!verificationToken && <div className="mode-switch auth-switch" role="group" aria-label="Account action">
        <button type="button" aria-pressed={isOtp} disabled={busy} onClick={() => changeMode('otp')}>Email code</button>
        <button type="button" aria-pressed={mode === 'login'} disabled={busy} onClick={() => changeMode('login')}>Password sign-in</button>
        <button type="button" aria-pressed={registered} disabled={busy} onClick={() => changeMode('register')}>Create account</button>
      </div>}
      <form onSubmit={submit}>
        {registered && <label><span>Name <span className="muted">(optional)</span></span><input name="name" autoComplete="name" maxLength={100} /></label>}
        {registered && <label><span>Username <span className="muted">(optional)</span></span>
          <input name="username" autoComplete="username" pattern={usernamePattern} maxLength={24} title={usernameHint} /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} readOnly={codeSent || Boolean(verificationToken)} autoFocus /></label>
        {isOtp ? <>
          {codeSent && <label key="code">Six-digit code<input className="otp-code" name="code" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} required ref={(input) => input?.focus()} /></label>}
          {codeSent ? <p className="muted" role="status">Code sent. Check your email or spam folder.</p> :
            availability?.emailOtp === false && <p className="muted">Email delivery needs RESEND_API_KEY and a verified EMAIL_FROM sender on the API server.</p>}
        </> : <label>Password<input name="password" type="password" autoComplete={registered ? 'new-password' : 'current-password'}
          required minLength={registered ? 6 : undefined} maxLength={256} /></label>}
        {error && <p className="bad" role="alert">{error}</p>}
        <div className="auth-actions">
          <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : isOtp ? codeSent ? 'Verify code' : 'Send code' : registered ? 'Create account' : 'Sign in'}</button>
          {isOtp && codeSent && <button type="button" className="btn" disabled={busy}
            onClick={() => { setCodeSent(false); setError('') }}>Use another code</button>}
        </div>
      </form>
      {!verificationToken && <div className="oauth-buttons" aria-label="Single sign-on">
        {providers.map(({ id, name, keys }) => <button key={id} type="button" className="btn" disabled={busy}
          onClick={() => continueWith(id, name, keys)}>Continue with {name}</button>)}
      </div>}
    </div>
  </dialog>
}
