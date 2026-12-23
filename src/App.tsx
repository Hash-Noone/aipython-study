import { useEffect, useRef, useState } from 'react'
import { Bookmark, BookOpen, ChartNoAxesColumnIncreasing, CircleHelp, Code2, Files, GitBranch, PanelLeft, Search } from 'lucide-react'
import { curriculum } from './data'
import type { Chapter } from './data'
import type { Panel } from './components/Explorer'
import { filtered, filters, Quiz, QuizRoadmap } from './components/Quiz'
import type { Filter } from './components/Quiz'
import { Workbench } from './components/Workbench'
import { defaultLocation, guide, locationHash, parseLocation } from './utils/location'
import type { Location, Target } from './utils/location'
import { readLastLocation, rememberLocation, stats, useProgress } from './utils/progress'
import type { PythonStatus } from './utils/pyodide'

const selectionKey = 'aipython-studio-quiz-selection-v1'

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
  const [location, setLocation] = useState<Location>(() => parseLocation(window.location.hash) ?? readLastLocation()
    ?? { mode: 'quiz', chapter: initialSelection.chapter })
  const [filter, setFilter] = useState(initialSelection.filter)
  const [panel, setPanel] = useState<Panel>('explorer')
  const [status, setStatus] = useState<PythonStatus>('Ready')
  const [drawer, setDrawer] = useState(false)
  const [mobile, setMobile] = useState(mobileLayout.matches)
  const workspace = useRef<HTMLElement>(null)
  const drawerToggle = useRef<HTMLButtonElement>(null)
  const drawerWasOpen = useRef(false)
  const drawerOpen = mobile && drawer
  const { progress, answer, retry, mark, toggleBookmark } = useProgress()
  const { mode, chapter: activeChapter } = location
  const active = location.mode === 'study' && location.filename !== null ? location : undefined
  const overall = stats(progress, curriculum)
  const activeFilter = filtered(filter).includes(activeChapter) ? filter : 'All'
  const shown = filtered(activeFilter)
  const next = shown[shown.indexOf(activeChapter) + 1]

  useEffect(() => {
    function syncLocation() {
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
    rememberLocation(location)
  }, [location])

  function navigate(nextLocation: Location) {
    const hash = locationHash(nextLocation)
    if (hash !== window.location.hash) {
      if (!parseLocation(window.location.hash)) history.replaceState(null, '', locationHash(location))
      if (hash !== window.location.hash) history.pushState(null, '', hash)
    }
    setLocation(nextLocation)
  }

  useEffect(() => {
    if (mode !== 'quiz') return
    try {
      localStorage.setItem(selectionKey, JSON.stringify({ filter: activeFilter, chapterId: activeChapter.id }))
    } catch { /* Storage unavailable. */ }
  }, [mode, activeFilter, activeChapter.id])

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
    if (!drawerOpen) return
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setDrawer(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [drawerOpen])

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
    if (mode === 'quiz') navigate({ mode: 'study', chapter: activeChapter, filename: guide })
    setPanel(nextPanel)
    setDrawer(mobile && !alreadyOpen)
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
      </nav>
      <div className="workspace-label">LEARNING WORKSPACE</div>
    </header>
    <main ref={workspace} className={'workspace ' + (drawerOpen ? 'drawer-open' : '')}>
      <nav className="activity-bar" aria-label="Activity bar">
        <button ref={drawerToggle} className="activity mobile-only" onClick={() => setDrawer(!drawerOpen)} title="Toggle sidebar" aria-label="Toggle sidebar" aria-expanded={drawerOpen}><PanelLeft size={21} /></button>
        <button className="activity" onClick={() => showPanel('explorer')} title="Explorer" aria-label="Explorer" aria-pressed={mode === 'study' && panel === 'explorer'}><Files size={22} /></button>
        <button className="activity" onClick={() => showPanel('search')} title="Search" aria-label="Search" aria-pressed={mode === 'study' && panel === 'search'}><Search size={22} /></button>
        <button className="activity" onClick={() => showPanel('bookmarks')} title="Bookmarks" aria-label="Bookmarks" aria-pressed={mode === 'study' && panel === 'bookmarks'}><Bookmark size={21} /></button>
        <button className="activity" onClick={() => chooseQuiz(activeChapter)} title="Quiz Mode" aria-label="Switch to Quiz Mode" aria-pressed={mode === 'quiz'}><CircleHelp size={22} /></button>
        <button className="activity" onClick={() => showPanel('stats')} title="Progress / Stats" aria-label="Progress and stats" aria-pressed={mode === 'study' && panel === 'stats'}><ChartNoAxesColumnIncreasing size={22} /></button>
      </nav>
      {drawerOpen && <button className="drawer-scrim mobile-only" aria-label="Close sidebar" onClick={() => setDrawer(false)} />}
      {mode === 'quiz' && <div className="quiz-workspace">
        <QuizRoadmap chapter={activeChapter} filter={activeFilter} progress={progress} drawerOpen={drawerOpen} onFilter={chooseFilter} onChapter={chooseQuiz} />
        <Quiz key={activeChapter.id} chapter={activeChapter} next={next} progress={progress} covered={drawerOpen}
          answer={(q, option) => answer(activeChapter, q, option)} retry={() => retry(activeChapter.id)}
          onNext={chooseQuiz} openStudy={() => showStudy(activeChapter, true)} />
      </div>}
      <Workbench visible={mode === 'study'} mobile={mobile} covered={drawerOpen} active={active} panel={panel} progress={progress} mark={mark} toggleBookmark={toggleBookmark} quiz={chooseQuiz}
        status={status} setStatus={setStatus} open={openTarget} />
    </main>
    <footer className="status-bar">
      <span className="status-chapter"><GitBranch size={14} /> {String(activeChapter.id).padStart(2, '0')} · {activeChapter.title}</span>
      <span className="status-python"><Code2 size={14} /> Python: {status}</span>
      <span className="status-mastery"><BookOpen size={14} /> {overall.mastery}% quiz mastery</span>
      <a className="attribution" href="https://aipython.org" target="_blank" rel="noreferrer"
        aria-label={mobile ? 'AIPython · CC BY-NC-SA 4.0 · Poole & Mackworth' : undefined}>
        <span className="attribution-full">AIPython v0.9.18 · Poole &amp; Mackworth · CC BY-NC-SA 4.0</span>
        <span className="attribution-short">AIPython · CC BY-NC-SA</span>
      </a>
    </footer>
  </div>
}
