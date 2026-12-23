import { useCallback, useEffect, useState } from 'react'
import { BookOpen, ChartNoAxesColumnIncreasing, CircleHelp, Code2, Files, GitBranch, PanelLeft, Search } from 'lucide-react'
import { curriculum } from './data'
import type { Chapter } from './data'
import type { Panel, Target } from './components/Explorer'
import { guide } from './components/Explorer'
import { filtered, filters, Quiz, QuizRoadmap } from './components/Quiz'
import type { Filter } from './components/Quiz'
import { Workbench } from './components/Workbench'
import { stats, useProgress } from './utils/progress'
import type { PythonStatus } from './utils/pyodide'

type Mode = 'quiz' | 'study'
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

export default function App() {
  const [mode, setMode] = useState<Mode>('quiz')
  const [initialSelection] = useState(readSelection)
  const [filter, setFilter] = useState(initialSelection.filter)
  const [quizChapter, setQuizChapter] = useState(initialSelection.chapter)
  const [studyChapter, setStudyChapter] = useState(curriculum[0])
  const [request, setRequest] = useState<Target>()
  const [panel, setPanel] = useState<Panel>('explorer')
  const [status, setStatus] = useState<PythonStatus>('Ready')
  const [drawer, setDrawer] = useState(false)
  const { progress, answer, retry, mark } = useProgress()
  const activeChapter = mode === 'quiz' ? quizChapter : studyChapter
  const overall = stats(progress, curriculum)
  const shown = filtered(filter)
  const next = shown[shown.findIndex((chapter) => chapter.id === quizChapter.id) + 1]

  useEffect(() => {
    try {
      localStorage.setItem(selectionKey, JSON.stringify({ filter, chapterId: quizChapter.id }))
    } catch { /* Storage unavailable. */ }
  }, [filter, quizChapter.id])

  function chooseQuiz(chapter: Chapter) {
    if (!filtered(filter).some((item) => item.id === chapter.id)) setFilter('All')
    setQuizChapter(chapter)
    setMode('quiz')
    setDrawer(false)
  }

  function chooseFilter(value: Filter) {
    setFilter(value)
    const list = filtered(value)
    if (!list.includes(quizChapter)) setQuizChapter(list[0])
  }

  function showStudy(chapter: Chapter, openPython = false) {
    setRequest({ chapter, filename: openPython ? chapter.files[0]?.filename ?? guide : guide })
    setPanel('explorer')
    setStudyChapter(chapter)
    setMode('study')
    setDrawer(false)
  }

  function showPanel(nextPanel: Panel) {
    const alreadyOpen = mode === 'study' && panel === nextPanel && drawer
    if (mode === 'quiz') setRequest({ chapter: quizChapter, filename: guide })
    setMode('study')
    setPanel(nextPanel)
    setDrawer(!alreadyOpen)
  }

  const onStudyChapter = useCallback((chapter: Chapter, dismissDrawer?: boolean) => {
    setStudyChapter(chapter)
    if (dismissDrawer) setDrawer(false)
  }, [])

  return <div className="studio">
    <header className="title-bar">
      <div className="brand"><span className="brand-icon"><Code2 size={19} /></span><strong>AIPython Studio</strong></div>
      <nav className="mode-switch" aria-label="Learning mode">
        <button aria-pressed={mode === 'quiz'} onClick={() => chooseQuiz(activeChapter)}><CircleHelp size={16} /> Quiz <span>Mode</span></button>
        <button aria-pressed={mode === 'study'} onClick={() => { if (mode !== 'study') showStudy(quizChapter) }}><Code2 size={16} /> Study <span>Mode</span></button>
      </nav>
      <div className="workspace-label">LEARNING WORKSPACE</div>
    </header>
    <div className={'workspace ' + (drawer ? 'drawer-open' : '')}>
      <nav className="activity-bar" aria-label="Activity bar">
        <button className="activity mobile-only" onClick={() => setDrawer(!drawer)} title="Toggle sidebar" aria-label="Toggle sidebar" aria-expanded={drawer}><PanelLeft size={21} /></button>
        <button className="activity" onClick={() => showPanel('explorer')} title="Explorer" aria-label="Explorer" aria-pressed={mode === 'study' && panel === 'explorer'}><Files size={22} /></button>
        <button className="activity" onClick={() => showPanel('search')} title="Search" aria-label="Search" aria-pressed={mode === 'study' && panel === 'search'}><Search size={22} /></button>
        <button className="activity" onClick={() => chooseQuiz(activeChapter)} title="Quiz Mode" aria-label="Switch to Quiz Mode" aria-pressed={mode === 'quiz'}><CircleHelp size={22} /></button>
        <button className="activity" onClick={() => showPanel('stats')} title="Progress / Stats" aria-label="Progress and stats" aria-pressed={mode === 'study' && panel === 'stats'}><ChartNoAxesColumnIncreasing size={22} /></button>
      </nav>
      {drawer && <button className="drawer-scrim mobile-only" aria-label="Close sidebar" onClick={() => setDrawer(false)} />}
      {mode === 'quiz' && <div className="quiz-workspace">
        <QuizRoadmap chapter={quizChapter} filter={filter} progress={progress} onFilter={chooseFilter} onChapter={chooseQuiz} />
        <Quiz key={quizChapter.id} chapter={quizChapter} next={next} progress={progress} drawer={drawer}
          answer={(q, option) => answer(quizChapter, q, option)} retry={() => retry(quizChapter.id)}
          onNext={chooseQuiz} openStudy={() => showStudy(quizChapter, true)} />
      </div>}
      <Workbench visible={mode === 'study'} request={request} panel={panel} progress={progress} mark={mark} quiz={chooseQuiz}
        status={status} setStatus={setStatus} onChapter={onStudyChapter} />
    </div>
    <footer className="status-bar">
      <span className="status-chapter"><GitBranch size={14} /> {String(activeChapter.id).padStart(2, '0')} · {activeChapter.title}</span>
      <span className="status-python"><Code2 size={14} /> Python: {status}</span>
      <span className="status-mastery"><BookOpen size={14} /> {overall.mastery}% quiz mastery</span>
      <a className="attribution" href="https://aipython.org" target="_blank" rel="noreferrer">AIPython v0.9.18 · Poole &amp; Mackworth · CC BY-NC-SA 4.0</a>
    </footer>
  </div>
}
