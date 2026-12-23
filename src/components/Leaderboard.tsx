import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Trophy } from 'lucide-react'
import { ApiError, getLeaderboard, updateUsername, usernameHint, usernamePattern } from '../utils/api'
import type { LeaderboardEntry, User } from '../utils/api'

interface Props {
  user?: User
  token?: string
  syncing: boolean
  restoring: boolean
  onUser: (user: User, token: string) => void
  onSignIn: () => void
  onVerify: () => void
}

export function Leaderboard({ user, token, syncing, restoring, onUser, onSignIn, onVerify }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const username = user?.username
  useEffect(() => {
    if (syncing) return
    const controller = new AbortController()
    void getLeaderboard(controller.signal).then(({ leaderboard }) => {
      if (controller.signal.aborted) return
      setEntries(leaderboard)
      setError('')
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load the leaderboard. Please try again.')
    })
    return () => controller.abort()
  }, [refresh, syncing, username])

  return <section className="quiz-main leaderboard" aria-labelledby="leaderboard-title">
    <div className="quiz-content">
      <div className="eyebrow"><Trophy size={16} /> QUIZ STANDINGS</div>
      <h1 id="leaderboard-title">Leaderboard</h1>
      <p className="lead">See how learners rank by their best scores across completed chapters.</p>
      <div className="leaderboard-account">
        {user && token ? <>
          <UsernamePicker key={user.id + ':' + user.username} user={user} token={token} onUser={onUser} />
          {!user.emailVerified && <button className="btn" onClick={onVerify}>Verify your email</button>}
        </> : <>
          <p>Sign in and choose a unique username to join the leaderboard.</p>
          <button className="btn primary" disabled={restoring} onClick={onSignIn}>Sign in to join</button>
        </>}
      </div>
      {error ? <div className="leaderboard-account"><p role="alert">{error}</p>
        <button className="btn" onClick={() => setRefresh(refresh + 1)}>Try again</button>
      </div> : entries === undefined ? <p role="status">Loading standings…</p> :
        !entries.length ? <p role="status">No learners are ranked yet. Choose a username to be the first.</p> :
        <div className="leaderboard-table" role="region" tabIndex={0} aria-label="Quiz leaderboard standings">
          <table>
            <thead><tr><th scope="col">Rank</th><th scope="col">Username</th><th scope="col">Score</th>
              <th scope="col">Chapters</th><th scope="col">Streak</th></tr></thead>
            <tbody>{entries.map((entry) => <tr key={entry.username} className={entry.username === username ? 'own-rank' : undefined}>
              <td>{entry.rank}</td><th scope="row">@{entry.username}</th><td>{entry.score.toLocaleString()}</td>
              <td>{entry.completedChapters}</td><td title={`Longest streak: ${entry.longestLoginStreak} days`}>{entry.loginStreak}d</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </div>
  </section>
}

function UsernamePicker({ user, token, onUser }: { user: User; token: string; onUser: Props['onUser'] }) {
  const form = useRef<HTMLFormElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const username = String(new FormData(event.currentTarget).get('username')).trim()
    if (username === user.username) return
    setBusy(true)
    setError('')
    try {
      const result = await updateUsername(token, username)
      if (form.current) onUser(result.user, token)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Could not save your username. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <form ref={form} className="username-picker" onSubmit={submit}>
    <label htmlFor="leaderboard-username">{user.username ? 'Your leaderboard username' : 'Choose your unique username'}</label>
    <div className="auth-actions">
      <input id="leaderboard-username" name="username" autoComplete="username" defaultValue={user.username ?? ''}
        required maxLength={24} pattern={usernamePattern} title={usernameHint} aria-describedby="username-hint" />
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save username'}</button>
    </div>
    <small id="username-hint" className="muted">{usernameHint} Your email is not shown.</small>
    {error && <p role="alert" className="bad">{error}</p>}
  </form>
}
