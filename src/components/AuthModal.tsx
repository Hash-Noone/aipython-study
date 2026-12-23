import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import { ApiError, getAuthProviders, requestOtp, signIn, usernameHint, usernamePattern, verifyOtp } from '../utils/api'
import type { AuthProviders, Profile } from '../utils/api'

export interface AuthOptions {
  initialMode?: 'otp' | 'login' | 'register'
  initialEmail?: string
  reason?: string
  verificationToken?: string
  autoSendCode?: boolean
}

interface AuthProps extends AuthOptions {
  onClose: () => void
  onSignIn: (profile: Profile & { token: string }, createdWithPassword: boolean) => void
}

export function AuthModal({ initialMode = 'otp', initialEmail = '', reason, verificationToken, autoSendCode = false, onClose, onSignIn }: AuthProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const usernameInput = useRef<HTMLInputElement>(null)
  const initialRequest = useRef<ReturnType<typeof requestOtp> | null>(null)
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState(initialEmail)
  const [codeSent, setCodeSent] = useState(false)
  const [needsUsername, setNeedsUsername] = useState(false)
  const [error, setError] = useState('')
  const [availability, setAvailability] = useState<AuthProviders>()
  const [busy, setBusy] = useState(autoSendCode)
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

  useEffect(() => {
    if (!autoSendCode || !verificationToken) return
    initialRequest.current ??= requestOtp(initialEmail, 'verify', verificationToken)
    let active = true
    void initialRequest.current.then(() => {
      if (active) setCodeSent(true)
    }, (failure) => {
      if (active) setError(failure instanceof ApiError ? failure.message : 'Could not reach the study server. Try again later.')
    }).finally(() => {
      if (active) setBusy(false)
    })
    return () => { active = false }
  }, [autoSendCode, initialEmail, verificationToken])

  useEffect(() => {
    if (needsUsername) usernameInput.current?.focus()
    else if (codeSent) codeInput.current?.focus()
  }, [codeSent, needsUsername])

  function changeMode(next: NonNullable<AuthOptions['initialMode']>) {
    setMode(next)
    setCodeSent(false)
    setNeedsUsername(false)
    setError('')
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
      const username = data.get('username')?.toString().trim()
      const result = isOtp ? await verifyOtp(email, String(data.get('code')).trim(), purpose, verificationToken, username) : await signIn(mode, {
        email,
        password: String(data.get('password')),
        name: registered ? String(data.get('name')) : undefined,
        username,
      })
      if (dialog.current?.open) onSignIn(result, registered)
    } catch (failure) {
      if (isOtp && codeSent && failure instanceof ApiError && failure.code === 'USERNAME_REQUIRED') setNeedsUsername(true)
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
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} readOnly={codeSent || Boolean(verificationToken)} autoFocus /></label>
        {isOtp ? <>
          {codeSent && <label key="code">Six-digit code<input className="otp-code" name="code" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} required ref={codeInput} /></label>}
          {codeSent ? <p className="muted" role="status">Code sent. Check your email or spam folder.</p> :
            availability?.emailOtp === false && <p className="muted">Email delivery needs RESEND_API_KEY and a verified EMAIL_FROM sender on the API server.</p>}
        </> : <label>Password<input name="password" type="password" autoComplete={registered ? 'new-password' : 'current-password'}
          required minLength={registered ? 6 : undefined} maxLength={256} /></label>}
        {(registered || needsUsername) && <label>Username
          <input name="username" autoComplete="username" pattern={usernamePattern} maxLength={24} required
            title={usernameHint} aria-describedby="auth-username-hint" ref={usernameInput} />
          <small className="muted" id="auth-username-hint">{usernameHint} This is the name shown on the leaderboard.</small>
        </label>}
        {error && <p className="bad" role="alert">{error}</p>}
        <div className="auth-actions">
          <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : isOtp ? codeSent ? 'Verify code' : 'Send code' : registered ? 'Create account' : 'Sign in'}</button>
          {isOtp && codeSent && <button type="button" className="btn" disabled={busy}
            onClick={() => { setCodeSent(false); setNeedsUsername(false); setError('') }}>Use another code</button>}
        </div>
      </form>
    </div>
  </dialog>
}
