import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, ChevronUp, Code2, FileText, Terminal, X } from 'lucide-react'
import { curriculum } from '../data'
import type { Chapter } from '../data'
import type { User } from '../utils/api'
import { createPythonRunner } from '../utils/pyodide'
import type { PythonResult, PythonStatus } from '../utils/pyodide'
import type { Progress } from '../utils/progress'
import type { KnowledgeRank } from '../utils/ranks'
import { guide } from '../utils/location'
import type { Target } from '../utils/location'
import { Explorer, StudyGuide, tabKey } from './Explorer'
import type { Panel } from './Explorer'
import { PythonEditor } from './PythonEditor'

const terminalTabs = ['OUTPUT', 'PROBLEMS', 'PDF CHECKLIST'] as const
type TerminalTab = typeof terminalTabs[number]
type RunAction = 'run' | 'check'
interface FileRun { action: RunAction; code: string; result?: PythonResult }
const initialTarget = { chapter: curriculum[0], filename: guide }
const draftsKey = 'aipython-study-drafts-v1'

function readDrafts(): Record<string, string> {
  try {
    const saved = JSON.parse(localStorage.getItem(draftsKey) ?? '{}')
    return Object.fromEntries(curriculum.flatMap((chapter) => chapter.files.flatMap((file) => {
      const key = tabKey({ chapter, filename: file.filename })
      const draft = saved?.[key]
      return typeof draft === 'string' && draft !== file.code ? [[key, draft]] : []
    })))
  } catch {
    return {}
  }
}

export function Workbench({ visible, mobile, covered, active, panel, progress, rank, user, mark, toggleBookmark, quiz, status, setStatus, open }: {
  visible: boolean; mobile: boolean; covered: boolean; active: Target | undefined; panel: Panel; progress: Progress; mark(section: string): void; toggleBookmark(section: string): void
  rank: KnowledgeRank; user?: User; quiz(chapter: Chapter): void; status: PythonStatus; setStatus(status: PythonStatus): void; open(target: Target | undefined): void
}) {
  const [tabs, setTabs] = useState<Target[]>(() => visible ? [] : [initialTarget])
  const [drafts, setDrafts] = useState(readDrafts)
  const [terminal, setTerminal] = useState<TerminalTab>('OUTPUT')
  const [terminalExpanded, setTerminalExpanded] = useState<boolean>()
  const [runs, setRuns] = useState<Record<string, FileRun>>({})
  const [runner] = useState(createPythonRunner)
  const editorBody = useRef<HTMLDivElement>(null)
  const activeTab = useRef<HTMLDivElement>(null)
  const selected = active && tabKey(active)
  const file = active?.chapter.files.find(({ filename }) => filename === active.filename)
  const code = selected && file ? drafts[selected] ?? file.code : ''
  const fileRun = selected ? runs[selected] : undefined
  const lastRun = fileRun?.action === 'check' && fileRun.code !== code ? undefined : fileRun
  const result = lastRun?.result
  const entries = result?.entries ?? []
  const busy = status !== 'Ready'
  const expanded = terminalExpanded ?? !mobile

  useEffect(() => {
    if (!active) return
    setTabs((current) => current.some((tab) => tabKey(tab) === selected) ? current : [...current, active])
  }, [active, selected])
  useEffect(() => () => runner.dispose(), [runner])
  useLayoutEffect(() => {
    if (visible) activeTab.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [visible, selected, tabs])
  useEffect(() => {
    try { localStorage.setItem(draftsKey, JSON.stringify(drafts)) } catch { /* Storage unavailable. */ }
  }, [drafts])
  useEffect(() => {
    if (!visible || !active) return
    if (active.section) document.getElementById('section-' + active.section)?.scrollIntoView({ block: 'start' })
    else if (editorBody.current) editorBody.current.scrollTop = 0
  }, [visible, active])

  function changeCode(value: string) {
    if (!selected || !file) return
    setDrafts((current) => {
      if (value !== file.code) return { ...current, [selected]: value }
      if (!(selected in current)) return current
      const next = { ...current }
      delete next[selected]
      return next
    })
  }

  function clearOutput() {
    if (!selected) return
    setRuns((current) => {
      const next = { ...current }
      delete next[selected]
      return next
    })
  }

  function close(index: number) {
    const next = tabs.filter((_, i) => i !== index)
    setTabs(next)
    if (tabKey(tabs[index]) === selected) {
      const neighbor = next[index] ?? next[index - 1]
      open(neighbor)
    }
  }

  const run = useCallback(async (action: RunAction = 'run') => {
    if (!file || !selected || busy) return
    const checkCode = file.exercise?.checkCode
    if (action === 'check' && !checkCode) return
    setTerminal('OUTPUT')
    setTerminalExpanded(true)
    const pendingRun = { action, code }
    setRuns((current) => ({ ...current, [selected]: pendingRun }))
    let result: PythonResult
    try {
      const source = action === 'check' ? code + '\n\n' + checkCode : code
      result = await runner.run(source, setStatus)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      result = { output: [], errors: [message], entries: [{ stream: 'stderr', text: message }], failed: true, elapsed: 0 }
    }
    setRuns((current) => current[selected] === pendingRun
      ? { ...current, [selected]: { ...pendingRun, result } }
      : current)
  }, [file, selected, busy, code, runner, setStatus])

  useEffect(() => {
    if (!visible || covered) return
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && file) {
        event.preventDefault()
        if (!event.repeat) void run()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [visible, covered, file, run])

  const chapter = active?.chapter
  const pdfChapters = curriculum.filter((c) => c.track === 'pdf')
  return <div className="workbench" hidden={!visible}>
    <Explorer panel={panel} active={active} open={open} progress={progress} rank={rank} user={user} drawerOpen={covered} />
    <section className={'editor-shell' + (expanded ? '' : ' terminal-collapsed')} aria-label="VS Code study editor" inert={covered}>
      <div className="tab-strip" role="group" aria-label="Open editor tabs">
        {tabs.map((target, index) => <div key={tabKey(target)} ref={tabKey(target) === selected ? activeTab : undefined}
          className={'editor-tab ' + (tabKey(target) === selected ? 'current' : '')}>
          <button className="tab-select" aria-pressed={tabKey(target) === selected} title={target.chapter.title + ' / ' + target.filename}
            onClick={() => open({ ...target, section: undefined })}>
            {target.filename === guide ? <FileText size={15} className="readme-icon" /> : <Code2 size={15} className="python-icon" />}
            <span>{target.filename}<small>{target.chapter.folderName.slice(0, 2)}</small></span>
            {tabKey(target) in drafts && <span className="tab-dirty" role="img" aria-label="Modified" />}
          </button>
          <button className="icon-button tab-close" onClick={() => close(index)} aria-label={'Close ' + target.filename + ' from chapter ' + target.chapter.id}><X size={14} /></button>
        </div>)}
      </div>
      {active && <nav className="breadcrumbs" aria-label="Editor path">
        {active.chapter.track === 'applied' && <><span>applied_tracks</span><ChevronRight size={13} /></>}
        <span title={active.chapter.folderName}>{active.chapter.folderName}</span><ChevronRight size={13} />
        <span className="breadcrumb-file" title={active.filename}>{active.filename}</span>
        {active.section && <><ChevronRight size={13} /><span>§{active.section}</span></>}
      </nav>}
      <div className="editor-body" ref={editorBody}>
        {active && file && selected ? <PythonEditor key={selected} file={file} code={code}
          change={changeCode} reset={() => changeCode(file.code)}
          run={() => void run()} check={file.exercise?.checkCode ? () => void run('check') : undefined} busy={busy} />
          : active ? <StudyGuide target={active} progress={progress} mark={mark} toggleBookmark={toggleBookmark} open={open} quiz={quiz} />
            : <div className="empty-editor"><Code2 size={40} /><h1>No file open</h1><p>Open a study guide or a Python file from the Explorer.</p></div>}
      </div>
      <section className="terminal" aria-label="Integrated terminal">
        <div className="terminal-bar">
          {terminalTabs.map((tab) => <button key={tab} aria-pressed={tab === terminal}
            onClick={() => { setTerminal(tab); setTerminalExpanded(true) }}>
            {tab}{tab === 'PROBLEMS' && !!result?.errors.length && <span>{result.errors.length}</span>}
          </button>)}
          {terminal === 'OUTPUT' && expanded && fileRun && <button className="terminal-clear" onClick={clearOutput}>Clear</button>}
          <button className="icon-button terminal-toggle" type="button" aria-expanded={expanded} aria-controls="terminal-content"
            aria-label={expanded ? 'Collapse terminal' : 'Expand terminal'} onClick={() => setTerminalExpanded(!expanded)}>
            {expanded ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
          </button>
        </div>
        <div id="terminal-content" className="terminal-body" role="region" aria-label="Terminal content" tabIndex={0}
          hidden={!expanded} aria-live={terminal === 'PDF CHECKLIST' ? 'off' : 'polite'}>
          {terminal === 'OUTPUT' && <>
            {!lastRun ? <p className="terminal-empty"><Terminal size={15} /> Run a Python file to see output here. <kbd>Ctrl+Enter</kbd></p>
              : <><p className="terminal-command">{lastRun.action === 'check' ? 'Check ' : '$ python '}{file?.filename} · {result ? result.elapsed.toFixed(1) + ' ms' : status}</p>
                {lastRun.action === 'check' && result && <div className={'feedback ' + (result.failed ? 'error' : 'success')}>
                  <strong>{result.failed ? 'Check failed' : 'Check passed'}</strong>
                  {result.failed && <p>{result.errors.at(-1)?.trim().split('\n').at(-1)}</p>}
                </div>}
                {entries.length ? <pre>{entries.map((entry, index) =>
                  <span key={index} className={entry.stream === 'stderr' ? 'bad' : undefined}>{entry.text}</span>
                )}</pre> : result && !result.failed && lastRun.action === 'run' ? <p className="muted">(No output)</p> : null}
              </>}
          </>}
          {terminal === 'PROBLEMS' && (result?.errors.length ? <pre className="bad">{result.errors.join('\n')}</pre> : <p className="terminal-empty">No problems reported.</p>)}
          {terminal === 'PDF CHECKLIST' && <div className="terminal-checklist">
            {(chapter?.track === 'pdf' ? [chapter] : pdfChapters).map((item) => <div key={item.id}>
              <strong>{item.id}. {item.title}</strong>
              {item.sections.map((section) => <div className="checklist-row" key={section.number}>
                <input type="checkbox" aria-label={'Mark §' + section.number + ' studied'}
                  checked={Boolean(progress.studied[section.number])} onChange={() => mark(section.number)} />
                <button aria-current={active?.section === section.number ? 'location' : undefined}
                  onClick={() => open({ chapter: item, filename: guide, section: section.number })}>
                  §{section.number} · p. {section.page} — {section.title}
                </button>
              </div>)}
            </div>)}
          </div>}
        </div>
      </section>
    </section>
  </div>
}
