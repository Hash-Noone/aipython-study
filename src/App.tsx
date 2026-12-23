import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { AtSign, Award, Bookmark, ChartNoAxesColumnIncreasing, CircleHelp, Code2, Files, Flame, GitBranch, MailCheck, MessageSquare, Moon, PanelLeft, Search, Sun, Trophy } from 'lucide-react'
import { curriculum } from './data'
import type { Chapter } from './data'
import type { Panel } from './components/Explorer'
import { AuthModal } from './components/AuthModal'
import type { AuthOptions } from './components/AuthModal'
import { Leaderboard } from './components/Leaderboard'
import { filtered, filters, Quiz, QuizRoadmap } from './components/Quiz'
import type { Filter } from './components/Quiz'
import { TutorChat } from './components/TutorChat'
import { Workbench } from './components/Workbench'
import { defaultLocation, guide, locationHash, parseLocation } from './utils/location'
import type { Location, Target } from './utils/location'
import { ApiError, getProfile, readToken, saveStudyState, storeToken, themeKey } from './utils/api'
import type { Profile, StudyState, Theme, User } from './utils/api'
import { mergeGuestProgress, readLastLocation, readProgress, rememberLocation, useProgress } from './utils/progress'
import type { PythonStatus } from './utils/pyodide'
import { getRank } from './utils/ranks'

const selectionKey = 'aipython-studio-quiz-selection-v1'
type SyncStatus = 'idle' | 'saving' | 'saved' | 'error'

interface Session {
  token: string
  user: User
  saved: string | null
  pending: Promise<void> | undefined
}

function readTheme(): Theme {
  try { return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

function readSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(selectionKey) ?? 'null')
    const filter = filters.find((value) => value === saved?.filter) ?? 'All'
    const list = filtered(filter)
    return { filter, chapter: list.find((item) => item.id === saved?.chapterId) ?? list[0] }
  } catch {
    return { filter: filters[0], chapter: curriculum[0] }
  }
}
const mobileLayout = window.matchMedia('(max-width: 760px)')

export default function App() {
  const [initialSelection] = useState(readSelection)
  const [initialHash] = useState(() => parseLocation(window.location.hash))
  const [oauthReturn] = useState(() => {
    const hash = window.location.hash
    const token = /^#auth-token=([\w-]+\.[\w-]+\.[\w-]+)$/.exec(hash)?.[1]
    const error = /^#auth-error=(google|apple)$/.exec(hash)?.[1]
    return { token, error }
  })
  const [location, setLocation] = useState<Location>(() => initialHash ?? readLastLocation()
    ?? { mode: 'quiz', chapter: initialSelection.chapter })
  const [filter, setFilter] = useState(initialSelection.filter)
  const [panel, setPanel] = useState<Panel>('explorer')
  const [status, setStatus] = useState<PythonStatus>('Ready')
  const [drawer, setDrawer] = useState(false)
  const [mobile, setMobile] = useState(mobileLayout.matches)
  const [theme, setTheme] = useState(readTheme)
  const [session, setSession] = useState<Session | null>(null)
  const [updatedUser, setUpdatedUser] = useState<{ user: User; token: string }>()
  const [restoring, setRestoring] = useState(() => Boolean(oauthReturn.token || readToken()))
  const [auth, setAuth] = useState<AuthOptions | null>(() => oauthReturn.error ? {
    initialError: `${oauthReturn.error === 'google' ? 'Google' : 'Apple'} sign-in did not finish. Try again or choose another sign-in method.`,
  } : null)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const restoreLocation = useRef(!initialHash)
  const flushStudyState = useRef<(() => void) | null>(null)
  const workspace = useRef<HTMLElement>(null)
  const drawerToggle = useRef<HTMLButtonElement>(null)
  const drawerWasOpen = useRef(false)
  const drawerOpen = mobile && drawer
  const { progress, replaceProgress, restoreGuestProgress, answer, retry, mark, toggleBookmark } = useProgress()
  const { mode, chapter: activeChapter } = location
  const active = location.mode === 'study' && location.filename !== null ? location : undefined
  const rank = getRank(progress, curriculum)
  const activeFilter = filtered(filter).includes(activeChapter) ? filter : 'All'
  const shown = filtered(activeFilter)
  const next = shown[shown.indexOf(activeChapter) + 1]
  const user = session && updatedUser && updatedUser.token === session.token ? updatedUser.user : session?.user
  const snapshot = JSON.stringify({ progress, lastLocation: locationHash(location), quizFilter: activeFilter, theme } satisfies StudyState)

  function applyProfile({ user, state }: Profile, token: string, resume: boolean, keepGuest = false) {
    setUpdatedUser(undefined)
    const saved = state && (Object.keys(state.progress).length > 0 || state.lastLocation) ? state : null
    if (saved) {
      const savedProgress = readProgress(JSON.stringify(saved.progress))
      replaceProgress(keepGuest ? mergeGuestProgress(savedProgress, progress) : savedProgress, user.id)
      if (saved.theme) setTheme(saved.theme)
      setFilter(filters.find((item) => item === saved.quizFilter) ?? 'All')
      const last = parseLocation(saved.lastLocation ?? '')
      if (last && resume) {
        history.replaceState(history.state, '', locationHash(last))
        setLocation(last)
        setDrawer(false)
      }
      setSession({ token, user, saved: JSON.stringify({
        progress: savedProgress, lastLocation: saved.lastLocation, quizFilter: saved.quizFilter, theme: saved.theme,
      }), pending: undefined })
    } else {
      replaceProgress(progress, user.id)
      setSession({ token, user, saved: null, pending: undefined })
    }
  }

  const restoreProfile = useEffectEvent((profile: Profile, token: string, keepGuest: boolean) =>
    applyProfile(profile, token, restoreLocation.current, keepGuest))
  useEffect(() => {
    if (oauthReturn.token || oauthReturn.error) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search)
    }
    if (oauthReturn.token) storeToken(oauthReturn.token)
    const token = oauthReturn.token ?? readToken()
    if (!token) return
    const request = new AbortController()
    void getProfile(token, request.signal).then((profile) => {
      if (!request.signal.aborted && readToken() === token) restoreProfile(profile, token, Boolean(oauthReturn.token))
    }).catch((error) => {
      if (!request.signal.aborted && readToken() === token && error instanceof ApiError && error.status === 401) storeToken(null)
    }).finally(() => {
      if (!request.signal.aborted) setRestoring(false)
    })
    return () => request.abort()
  }, [oauthReturn])

  function signOut() {
    flushStudyState.current?.()
    leaveAccount()
  }

  function leaveAccount() {
    storeToken(null)
    restoreGuestProgress()
    const guestSelection = readSelection()
    const guestLocation = readLastLocation() ?? { mode: 'quiz' as const, chapter: guestSelection.chapter }
    history.replaceState(history.state, '', locationHash(guestLocation))
    setLocation(guestLocation)
    setFilter(guestSelection.filter)
    setDrawer(false)
    setSession(null)
    setUpdatedUser(undefined)
    setSyncStatus('idle')
  }

  const expireSession = useEffectEvent(leaveAccount)
  useEffect(() => {
    const activeSession = session
    if (!activeSession) return
    if (!activeSession.pending && activeSession.saved === snapshot) {
      setSyncStatus('saved')
      return
    }
    let active = true
    let queued = false
    setSyncStatus('saving')
    const flush = () => {
      if (queued) return
      queued = true
      async function update(target: Session) {
        if (target.saved === snapshot) return
        await saveStudyState(target.token, snapshot)
        target.saved = snapshot
      }
      const request = activeSession.pending
        ? activeSession.pending.catch(() => {}).then(() => update(activeSession))
        : update(activeSession)
      activeSession.pending = request
      void request.then(() => {
        if (active) setSyncStatus('saved')
      }, (error) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) expireSession()
        else setSyncStatus('error')
      }).finally(() => {
        if (activeSession.pending === request) activeSession.pending = undefined
      })
    }
    function saveWhenHidden() {
      if (document.visibilityState === 'hidden') flush()
    }
    const timer = window.setTimeout(flush, activeSession.saved === null && !activeSession.pending ? 0 : 500)
    flushStudyState.current = flush
    document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      active = false
      window.clearTimeout(timer)
      flushStudyState.current = null
      document.removeEventListener('visibilitychange', saveWhenHidden)
    }
  }, [session, snapshot])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f8f9fb' : '#1e1e1e')
    try { localStorage.setItem(themeKey, theme) } catch { /* Storage unavailable. */ }
  }, [theme])

  useEffect(() => {
    function syncLocation() {
      restoreLocation.current = false
      const nextLocation = parseLocation(window.location.hash) ?? defaultLocation
      setLocation((current) => locationHash(current) === locationHash(nextLocation) ? current : nextLocation)
      setDrawer(false)
    }
    window.addEventListener('hashchange', syncLocation)
    window.addEventListener('popstate', syncLocation)
    return () => {
      window.removeEventListener('hashchange', syncLocation)
      window.removeEventListener('popstate', syncLocation)
    }
  }, [])

  useEffect(() => {
    if (!window.location.hash) history.replaceState(history.state, '', locationHash(location))
    if (!user) rememberLocation(location)
  }, [location, user])

  function navigate(nextLocation: Location) {
    restoreLocation.current = false
    const hash = locationHash(nextLocation)
    if (hash !== window.location.hash) {
      if (!parseLocation(window.location.hash)) history.replaceState(null, '', locationHash(location))
      if (hash !== window.location.hash) history.pushState(null, '', hash)
    }
    setLocation(nextLocation)
  }

  useEffect(() => {
    if (user || mode !== 'quiz') return
    try {
      localStorage.setItem(selectionKey, JSON.stringify({ filter: activeFilter, chapterId: activeChapter.id }))
    } catch { /* Storage unavailable. */ }
  }, [user, mode, activeFilter, activeChapter.id])

  useEffect(() => {
    function updateLayout() {
      setMobile(mobileLayout.matches)
      if (!mobileLayout.matches) setDrawer(false)
    }
    mobileLayout.addEventListener('change', updateLayout)
    return () => mobileLayout.removeEventListener('change', updateLayout)
  }, [])

  useEffect(() => {
    if (drawerOpen) {
      const selector = mode === 'quiz' ? '.quiz-workspace .sidebar' : '.study-sidebar'
      const sidebar = workspace.current?.querySelector(selector)
      sidebar?.querySelector<HTMLElement>('input, button')?.focus()
    } else if (mobile && drawerWasOpen.current) {
      drawerToggle.current?.focus()
    }
    drawerWasOpen.current = drawerOpen
  }, [drawerOpen, mobile, mode, panel])

  useEffect(() => {
    if (!drawerOpen || tutorOpen) return
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setDrawer(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [drawerOpen, tutorOpen])

  function chooseQuiz(chapter: Chapter) {
    if (!filtered(filter).some((item) => item.id === chapter.id)) setFilter('All')
    navigate({ mode: 'quiz', chapter })
    setDrawer(false)
  }

  function chooseFilter(value: Filter) {
    setFilter(value)
    const list = filtered(value)
    if (!list.includes(activeChapter)) navigate({ mode: 'quiz', chapter: list[0] })
  }

  function showStudy(chapter: Chapter, openPython = false) {
    navigate({ mode: 'study', chapter, filename: openPython ? chapter.files[0]?.filename ?? guide : guide })
    setPanel('explorer')
    setDrawer(false)
  }

  function showPanel(nextPanel: Panel) {
    const alreadyOpen = mode === 'study' && panel === nextPanel && drawerOpen
    if (mode !== 'study') navigate({ mode: 'study', chapter: activeChapter, filename: guide })
    setPanel(nextPanel)
    setDrawer(mobile && !alreadyOpen)
  }

  function showLeaderboard() {
    navigate({ mode: 'leaderboard', chapter: activeChapter })
    setDrawer(false)
  }

  function verifyEmail() {
    if (session && user) setAuth({ initialMode: 'otp', initialEmail: user.email, verificationToken: session.token,
      reason: 'We’ll email you a one-time code to confirm that this address belongs to you.' })
  }

  function openTarget(target: Target | undefined) {
    navigate(target ? { ...target, mode: 'study' } : { mode: 'study', chapter: activeChapter, filename: null })
    setDrawer(false)
  }

  return <div className="studio">
    <header className="title-bar">
      <div className="brand"><span className="brand-icon"><Code2 size={19} /></span><strong>AIPython Studio</strong></div>
      <nav className="mode-switch" aria-label="Learning mode">
        <button aria-pressed={mode === 'quiz'} onClick={() => chooseQuiz(activeChapter)}><CircleHelp size={16} /> Quiz <span>Mode</span></button>
        <button aria-pressed={mode === 'study'} onClick={() => { if (mode !== 'study') showStudy(activeChapter) }}><Code2 size={16} /> Study <span>Mode</span></button>
        <button className="leaderboard-mode" aria-label="Leaderboard" aria-pressed={mode === 'leaderboard'} onClick={showLeaderboard}><Trophy size={16} /> <span>Leaderboard</span></button>
      </nav>
      <div className="workspace-controls">
        <button className="btn tutor-toggle" aria-label="Ask Tutor" title="Ask Tutor" aria-haspopup="dialog"
          aria-controls="tutor-chat" aria-expanded={tutorOpen} onClick={() => setTutorOpen(!tutorOpen)}>
          <MessageSquare size={16} /><span>Ask Tutor</span>
        </button>
        <button className="btn theme-toggle" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        {user ? <>
          <span className="account-name" title={user.email}>{user.username ? '@' + user.username : user.name || user.email}</span>
          {!user.username && <button className="btn account-action" title="Set username" aria-label="Set username" onClick={showLeaderboard}>
            <AtSign size={15} /><span>Set username</span></button>}
          {user.username && !user.emailVerified && <button className="btn account-action" title="Verify email" aria-label="Verify email" onClick={verifyEmail}>
            <MailCheck size={15} /><span>Verify email</span></button>}
          <button className="btn" onClick={signOut}>Sign out</button>
        </> : <button className="btn" disabled={restoring} onClick={() => setAuth({})}>Sign in</button>}
      </div>
    </header>
    <main ref={workspace} className={'workspace ' + (drawerOpen ? 'drawer-open' : '')}>
      <nav className="activity-bar" aria-label="Activity bar">
        {mode !== 'leaderboard' && <button ref={drawerToggle} className="activity mobile-only" onClick={() => setDrawer(!drawerOpen)} title="Toggle sidebar" aria-label="Toggle sidebar" aria-expanded={drawerOpen}><PanelLeft size={21} /></button>}
        <button className="activity" onClick={() => showPanel('explorer')} title="Explorer" aria-label="Explorer" aria-pressed={mode === 'study' && panel === 'explorer'}><Files size={22} /></button>
        <button className="activity" onClick={() => showPanel('search')} title="Search" aria-label="Search" aria-pressed={mode === 'study' && panel === 'search'}><Search size={22} /></button>
        <button className="activity" onClick={() => showPanel('bookmarks')} title="Bookmarks" aria-label="Bookmarks" aria-pressed={mode === 'study' && panel === 'bookmarks'}><Bookmark size={21} /></button>
        <button className="activity" onClick={() => chooseQuiz(activeChapter)} title="Quiz Mode" aria-label="Switch to Quiz Mode" aria-pressed={mode === 'quiz'}><CircleHelp size={22} /></button>
        <button className="activity" onClick={showLeaderboard} title="Leaderboard" aria-label="Leaderboard" aria-pressed={mode === 'leaderboard'}><Trophy size={21} /></button>
        <button className="activity" onClick={() => showPanel('stats')} title="Progress / Stats" aria-label="Progress and stats" aria-pressed={mode === 'study' && panel === 'stats'}><ChartNoAxesColumnIncreasing size={22} /></button>
        <button className="activity" title="Ask Tutor" aria-label="Ask Tutor" aria-haspopup="dialog" aria-controls="tutor-chat"
          aria-expanded={tutorOpen} onClick={() => setTutorOpen(!tutorOpen)}><MessageSquare size={22} /></button>
      </nav>
      {drawerOpen && <button className="drawer-scrim mobile-only" aria-label="Close sidebar" onClick={() => setDrawer(false)} />}
      {mode === 'quiz' && <div className="quiz-workspace">
        <QuizRoadmap chapter={activeChapter} filter={activeFilter} progress={progress} rank={rank} loginStreak={user?.loginStreak}
          drawerOpen={drawerOpen} onFilter={chooseFilter} onChapter={chooseQuiz} />
        <Quiz key={(user?.id ?? 'guest') + ':' + activeChapter.id} chapter={activeChapter} next={next} progress={progress} covered={drawerOpen || Boolean(auth) || tutorOpen}
          isSignedIn={Boolean(user)} restoring={restoring} onOpenAuth={() => setAuth({ reason: 'Sign in to keep your quiz results and choose a username for the leaderboard.' })}
          answer={(q, option) => answer(activeChapter, q, option)} retry={() => retry(activeChapter.id)}
          onNext={chooseQuiz} openStudy={() => showStudy(activeChapter, true)} />
      </div>}
      {mode === 'leaderboard' && <Leaderboard user={user} token={session?.token} syncing={syncStatus === 'saving'} restoring={restoring}
        onUser={(user, token) => setUpdatedUser({ user, token })}
        onSignIn={() => setAuth({ reason: 'Sign in and choose a username to join the leaderboard.' })} onVerify={verifyEmail} />}
      <Workbench visible={mode === 'study'} mobile={mobile} covered={drawerOpen || Boolean(auth) || tutorOpen} active={active} panel={panel} progress={progress} mark={mark} toggleBookmark={toggleBookmark} quiz={chooseQuiz}
        rank={rank} user={user} status={status} setStatus={setStatus} open={openTarget} />
    </main>
    <footer className="status-bar">
      <span className="status-chapter"><GitBranch size={14} /> {String(activeChapter.id).padStart(2, '0')} · {activeChapter.title}</span>
      <span className="status-python"><Code2 size={14} /><span className="status-prefix">Python:</span> {status}</span>
      <span className="status-rank" title={rank.mastery + '% quiz mastery'}><Award size={14} /> {rank.title}</span>
      {user && <span className="status-logon"><Flame size={14} /> {user.loginStreak}d<span className="status-prefix">logon streak</span></span>}
      {user && <span role="status">{syncStatus === 'saved' ? 'Synced' : syncStatus === 'error' ? 'Sync failed' : 'Saving…'}</span>}
      <a className="attribution" href="https://aipython.org" target="_blank" rel="noreferrer"
        aria-label={mobile ? 'AIPython · CC BY-NC-SA 4.0 · Poole & Mackworth' : undefined}>
        <span className="attribution-full">AIPython v0.9.18 · Poole &amp; Mackworth · CC BY-NC-SA 4.0</span>
        <span className="attribution-short">AIPython · CC BY-NC-SA</span>
      </a>
    </footer>
    <TutorChat key={user?.id ?? 'guest'} open={tutorOpen} onClose={() => setTutorOpen(false)}
      context={{ chapterId: activeChapter.id, chapterTitle: activeChapter.title, mode: mode === 'leaderboard' ? undefined : mode, filename: active?.filename }} />
    {auth && <AuthModal {...auth} onClose={() => setAuth(null)} onSignIn={(profile) => {
      if (auth.verificationToken) setUpdatedUser({ user: profile.user, token: auth.verificationToken })
      else {
        storeToken(profile.token)
        applyProfile(profile, profile.token, !auth.reason, true)
      }
      setAuth(null)
    }} />}
  </div>
}
