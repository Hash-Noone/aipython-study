import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, Circle, Code2, Flame, RotateCcw, X } from 'lucide-react'
import { curriculum } from '../data'
import type { Chapter, QuizQuestion } from '../data'
import type { Progress } from '../utils/progress'
import type { KnowledgeRank } from '../utils/ranks'
import { CodeText } from './CodeText'

export const filters = ['All', 'AIPython PDF', 'Applied Data & AI'] as const
export type Filter = typeof filters[number]

export function filtered(filter: Filter) {
  return curriculum.filter((chapter) => filter === 'All' || chapter.track === (filter === 'AIPython PDF' ? 'pdf' : 'applied'))
}

export function QuizRoadmap({ chapter, filter, progress, rank, loginStreak, drawerOpen, onFilter, onChapter }: {
  chapter: Chapter; filter: Filter; progress: Progress; rank: KnowledgeRank; loginStreak?: number; drawerOpen: boolean
  onFilter(filter: Filter): void; onChapter(chapter: Chapter): void
}) {
  const list = filtered(filter)
  const Heading = drawerOpen ? 'h1' : 'header'
  return <aside className="sidebar">
    <Heading className="sidebar-heading">COURSE ROADMAP</Heading>
    <div className="roadmap-overview">
      <div className="row-between"><strong>Overall progress</strong><span>{rank.completeChapters}/{curriculum.length}</span></div>
      <progress value={rank.completeChapters} max={curriculum.length} aria-label="Chapters completed" />
      <span className="rank-badge"><Award size={14} /> {rank.title} · {rank.mastery}% mastery</span>
      {loginStreak !== undefined && <span className="streak"><Flame size={14} /> {loginStreak}d logon streak</span>}
      <span className="streak"><Flame size={14} /> {progress.streak} correct streak</span>
    </div>
    <div className="filters" aria-label="Filter chapters">
      {filters.map((value) => <button key={value} aria-pressed={filter === value} onClick={() => onFilter(value)}>{value}</button>)}
    </div>
    <div className="sidebar-scroll">
      {list.map((item) => {
        const best = progress.best[item.id]
        const attempted = Object.keys(progress.answers[item.id] ?? {}).length
        return <button key={item.id} className={'roadmap-item ' + (item.id === chapter.id ? 'selected' : '')}
          aria-current={item.id === chapter.id ? 'step' : undefined} onClick={() => onChapter(item)}>
          {best !== undefined ? <Check className="good" size={15} aria-label="Complete" /> : <Circle size={13} aria-label={attempted ? 'In progress' : 'Not started'} />}
          <span><small>{String(item.id).padStart(2, '0')} · {item.track === 'applied' ? 'Applied' : 'PDF'}</small>{item.title}</span>
          <small>{best !== undefined ? Math.round(100 * best / item.quiz.length) + '%' : attempted ? attempted + '/' + item.quiz.length : '—'}</small>
        </button>
      })}
    </div>
  </aside>
}

export function reference(chapter: Chapter, number: string, page: number) {
  return chapter.track === 'applied' ? 'Applied lab · §' + number : '§' + number + ' · p. ' + page
}

function QuizCode({ code }: { code?: string }) {
  return code ? <pre className="quiz-code"><code><CodeText code={code} /></code></pre> : null
}

export function Quiz({ chapter, next, progress, covered, isSignedIn, restoring, onOpenAuth, answer, retry, openStudy, onNext }: {
  chapter: Chapter; next?: Chapter; progress: Progress; covered: boolean; isSignedIn: boolean; restoring: boolean; onOpenAuth(): void
  answer(question: QuizQuestion, option: number): void; retry(): void; openStudy(): void; onNext(chapter: Chapter): void
}) {
  const attempt = progress.answers[chapter.id] ?? {}
  const unanswered = chapter.quiz.findIndex((q) => attempt[q.id] === undefined)
  const furthest = unanswered === -1 ? chapter.quiz.length : unanswered
  const [position, setStep] = useState(furthest)
  const step = Math.min(position, furthest)
  const [review, setReview] = useState(true)
  const main = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const question = chapter.quiz[step]
  const chosen = question ? attempt[question.id] : undefined
  const previous = useRef({ step, chosen })
  const correct = question ? chosen === question.correctIndex : false
  const mistakes = chapter.quiz.filter((q) => attempt[q.id] !== q.correctIndex)
  const score = chapter.quiz.length - mistakes.length

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = { step, chosen }
    if (position !== step) setStep(step)
    if (!main.current || covered) return
    if (last.step !== step) {
      main.current.scrollTop = 0
      heading.current?.focus({ preventScroll: true })
    } else if (last.chosen === undefined && chosen !== undefined && nextButton.current) {
      const button = nextButton.current
      button.focus({ preventScroll: true })
      if (button.getBoundingClientRect().bottom > main.current.getBoundingClientRect().bottom) {
        button.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [chosen, covered, position, step])

  useEffect(() => {
    if (covered) return
    const handle = (event: KeyboardEvent) => {
      const target = event.target
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
          target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (question && chosen === undefined && /^[1-4]$/.test(event.key)) {
        const option = Number(event.key) - 1
        if (option < question.options.length) { event.preventDefault(); answer(question, option) }
      } else if (question && chosen !== undefined && event.key === 'Enter' &&
        (target === nextButton.current || !(target instanceof HTMLElement && target.closest('button, a')))) {
        event.preventDefault()
        setStep(step + 1)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [answer, question, chosen, covered, step])

  return <section ref={main} className="quiz-main" aria-label="Quiz questions" inert={covered}>
    <div className="quiz-content">
      <div className="eyebrow"><BookOpen size={15} /> {chapter.track === 'applied' ? 'APPLIED DATA & AI' : 'AIPYTHON PDF'} <span>/</span> {chapter.track === 'applied' ? 'LAB' : 'CHAPTER'} {String(chapter.id).padStart(2, '0')}</div>
      <h1>{chapter.title}</h1>
      <p className="lead">{chapter.summary}</p>
      {!question ? <div className="question-card">
        <div className="eyebrow"><Check size={15} /> CHAPTER COMPLETE</div>
        <h2 ref={heading} tabIndex={-1}>{score} of {chapter.quiz.length} correct · {Math.round(100 * score / chapter.quiz.length)}%</h2>
        <p>{mistakes.length === 0 ? 'No mistakes to review.' : 'Review each missed answer before trying again or moving on.'}</p>
        {!isSignedIn && !restoring && <aside className="quiz-sign-in">
          <div><h3>Keep your quiz progress</h3><p>Sign in to save your results across devices and choose a username for the leaderboard.</p></div>
          <button className="btn primary" onClick={onOpenAuth}>Sign in to keep progress</button>
        </aside>}
        {mistakes.length > 0 && <button className="btn" onClick={() => setReview(!review)} aria-expanded={review}>{review ? 'Hide mistakes' : 'Review mistakes'}</button>}
        {review && mistakes.map((q) => <article className="mistake" key={q.id}>
          <span className="badge">{reference(chapter, q.sectionRef, q.page)}</span>
          <h3>{q.prompt}</h3><QuizCode code={q.codeSnippet} /><p>Your answer: {q.options[attempt[q.id]] ?? 'Not answered'}</p>
          <p className="good">Correct: {q.options[q.correctIndex]}</p><p>{q.explanation}</p>
        </article>)}
        <div className="card-actions">
          <button className="btn" onClick={openStudy}><Code2 size={15} /> Open in VS Code Study Mode</button>
          <button className="btn" onClick={() => { retry(); setStep(0); setReview(true) }}><RotateCcw size={15} /> Retry Chapter</button>
          {next && <button className="btn primary" onClick={() => onNext(next)}>Next Chapter <ArrowRight size={16} /></button>}
        </div>
      </div> : <div className="question-card">
        <div className="row-between question-meta">
          <span className="badge">{reference(chapter, question.sectionRef, question.page)}</span>
          <span className="step-indicator">Question {step + 1} of {chapter.quiz.length}<span className="dots" aria-hidden="true">
            {chapter.quiz.map((q, i) => <i key={q.id} className={i === step ? 'active' : attempt[q.id] !== undefined ? 'answered' : ''} />)}
          </span></span>
        </div>
        <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
        <QuizCode code={question.codeSnippet} />
        <div className="options">
          {question.options.map((option, index) => <button key={option} disabled={chosen !== undefined}
            className={'option ' + (chosen === undefined ? '' : index === question.correctIndex ? 'right' : chosen === index ? 'wrong' : '')}
            onClick={() => answer(question, index)}>
            <kbd>{String.fromCharCode(65 + index)}</kbd><span>{option}</span>
            {chosen !== undefined && index === question.correctIndex ? <Check size={18} /> : chosen === index ? <X size={18} /> : <small>{index + 1}</small>}
          </button>)}
        </div>
        {chosen !== undefined && <div className={'feedback ' + (correct ? 'success' : 'error')} role="status">
          <strong>{correct ? 'Correct' : 'Incorrect'}</strong><p>{question.explanation}</p>
          <small>{reference(chapter, question.sectionRef, question.page)}</small>
          <button className="btn" onClick={openStudy}><Code2 size={15} /> Open in VS Code Study Mode</button>
        </div>}
        <div className="card-actions quiz-actions">
          <button className="btn" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Previous</button>
          {chosen === undefined && <small>Press <kbd>1–4</kbd> to answer</small>}
          <button ref={nextButton} className="btn primary" disabled={chosen === undefined} onClick={() => setStep(step + 1)}>
            {step + 1 === chapter.quiz.length ? 'View results' : 'Next'} <ArrowRight size={16} />
          </button>
        </div>
      </div>}
    </div>
  </section>
}
