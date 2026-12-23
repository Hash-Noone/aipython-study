import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronRight, Code2, FileText, Terminal, X } from 'lucide-react'
import { curriculum } from '../data'
import type { Chapter } from '../data'
import { createPythonRunner } from '../utils/pyodide'
import type { PythonResult, PythonStatus } from '../utils/pyodide'
import type { Progress } from '../utils/progress'
import { Explorer, guide, StudyGuide, tabKey } from './Explorer'
import type { Panel, Target } from './Explorer'
import { PythonEditor } from './PythonEditor'

const terminalTabs = ['OUTPUT', 'PROBLEMS', 'PDF CHECKLIST'] as const
type TerminalTab = typeof terminalTabs[number]
type RunAction = 'run' | 'check'
interface FileRun { action: RunAction; code: string; result?: PythonResult }
const initialTarget = { chapter: curriculum[0], filename: guide }

export function Workbench({ visible, request, panel, progress, mark, quiz, status, setStatus, onChapter }: {
  visible: boolean; request: Target | undefined; panel: Panel; progress: Progress; mark(section: string): void
  quiz(chapter: Chapter): void; status: PythonStatus; setStatus(status: PythonStatus): void; onChapter(chapter: Chapter, dismissDrawer?: boolean): void
}) {
  const [tabs, setTabs] = useState([initialTarget] as Target[])
  const [active, setActive] = useState<Target | undefined>(initialTarget)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [terminal, setTerminal] = useState<TerminalTab>('OUTPUT')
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
  const busy = status !== 'Ready'

  const open = useCallback((target: Target, dismissDrawer = true) => {
    setTabs((current) => current.some((tab) => tabKey(tab) === tabKey(target)) ? current : [...current, target])
    setActive(target)
    onChapter(target.chapter, dismissDrawer)
  }, [onChapter])

  useEffect(() => { if (request) open(request, false) }, [request, open])
  useEffect(() => () => runner.dispose(), [runner])
  useEffect(() => {
    if (visible) activeTab.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [visible, selected])
  useEffect(() => {
    if (!visible || !active) return
    if (active.section) document.getElementById('section-' + active.section)?.scrollIntoView({ block: 'start' })
    else if (editorBody.current) editorBody.current.scrollTop = 0
  }, [visible, active])

  function close(index: number) {
    const next = tabs.filter((_, i) => i !== index)
    setTabs(next)
    if (tabKey(tabs[index]) === selected) {
      const neighbor = next[index] ?? next[index - 1]
      setActive(neighbor)
      if (neighbor) onChapter(neighbor.chapter)
    }
  }

  const run = useCallback(async (action: RunAction = 'run') => {
    if (!file || !selected || busy) return
    const checkCode = file.exercise?.checkCode
    if (action === 'check' && !checkCode) return
    setTerminal('OUTPUT')
    setRuns((current) => ({ ...current, [selected]: { action, code } }))
    let result: PythonResult
    try {
      const source = action === 'check' ? code + '\n\n' + checkCode : code
      result = await runner.run(source, setStatus)
    } catch (error) {
      result = { output: [], errors: [error instanceof Error ? error.message : String(error)], failed: true, elapsed: 0 }
    }
    setRuns((current) => ({ ...current, [selected]: { action, code, result } }))
  }, [file, selected, busy, code, runner, setStatus])

  useEffect(() => {
    if (!visible) return
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && file) {
        event.preventDefault()
        if (!event.repeat) void run()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [visible, file, run])

  const chapter = active?.chapter
  const pdfChapters = curriculum.filter((c) => c.track === 'pdf')
  return <div className="workbench" hidden={!visible}>
    <Explorer panel={panel} active={active} open={open} progress={progress} />
    <section className="editor-shell" aria-label="VS Code study editor">
      <div className="tab-strip" aria-label="Open editor tabs">
        {tabs.map((target, index) => <div key={tabKey(target)} ref={tabKey(target) === selected ? activeTab : undefined}
          className={'editor-tab ' + (tabKey(target) === selected ? 'current' : '')}>
          <button className="tab-select" aria-pressed={tabKey(target) === selected} title={target.chapter.title + ' / ' + target.filename}
            onClick={() => open({ ...target, section: undefined })}>
            {target.filename === guide ? <FileText size={15} className="readme-icon" /> : <Code2 size={15} className="python-icon" />}
            <span>{target.filename}<small>{target.chapter.folderName.slice(0, 2)}</small></span>
          </button>
          <button className="icon-button tab-close" onClick={() => close(index)} aria-label={'Close ' + target.filename + ' from chapter ' + target.chapter.id}><X size={14} /></button>
        </div>)}
      </div>
      {active && <nav className="breadcrumbs" aria-label="Editor path">
        {active.chapter.track === 'applied' && <>applied_tracks <ChevronRight size={13} /></>}
        {active.chapter.folderName} <ChevronRight size={13} /> {active.filename}
        {active.section && <><ChevronRight size={13} /> §{active.section}</>}
      </nav>}
      <div className="editor-body" ref={editorBody}>
        {active && file && selected ? <PythonEditor key={selected} file={file} code={code}
          change={(value) => setDrafts((current) => ({ ...current, [selected]: value }))}
          reset={() => setDrafts((current) => ({ ...current, [selected]: file.code }))}
          run={() => void run()} check={file.exercise?.checkCode ? () => void run('check') : undefined} busy={busy} />
          : active ? <StudyGuide target={active} progress={progress} mark={mark} open={open} quiz={quiz} />
            : <div className="empty-editor"><Code2 size={40} /><h2>No file open</h2><p>Open a study guide or a Python file from the Explorer.</p></div>}
      </div>
      <section className="terminal" aria-label="Integrated terminal">
        <div className="terminal-bar">
          {terminalTabs.map((tab) => <button key={tab} aria-pressed={tab === terminal} onClick={() => setTerminal(tab)}>
            {tab}{tab === 'PROBLEMS' && !!result?.errors.length && <span>{result.errors.length}</span>}
          </button>)}
        </div>
        <div className="terminal-body" aria-live={terminal === 'PDF CHECKLIST' ? 'off' : 'polite'}>
          {terminal === 'OUTPUT' && <>
            {!lastRun ? <p className="terminal-empty"><Terminal size={15} /> Run a Python file to see output here. <kbd>Ctrl+Enter</kbd></p>
              : <><p className="terminal-command">{lastRun.action === 'check' ? 'Check ' : '$ python '}{file?.filename} · {result ? result.elapsed.toFixed(1) + ' ms' : status}</p>
                {lastRun.action === 'check' && result && <div className={'feedback ' + (result.failed ? 'error' : 'success')}>
                  <strong>{result.failed ? 'Check failed' : 'Check passed'}</strong>
                  {result.failed && <p>{result.errors.at(-1)?.trim().split('\n').at(-1)}</p>}
                </div>}
                {result?.output.length ? <pre>{result.output.join('\n')}</pre> : result && !result.errors.length && lastRun.action === 'run' ? <p className="muted">(No output)</p> : null}
                {result?.errors.length && (lastRun.action === 'run' || !result.failed) ? <pre className="bad">{result.errors.join('\n')}</pre> : null}
              </>}
          </>}
          {terminal === 'PROBLEMS' && (result?.errors.length ? <pre className="bad">{result.errors.join('\n')}</pre> : <p className="terminal-empty">No problems reported.</p>)}
          {terminal === 'PDF CHECKLIST' && <div className="terminal-checklist">
            {(chapter?.track === 'pdf' ? [chapter] : pdfChapters).map((item) => <div key={item.id}>
              <strong>{item.id}. {item.title}</strong>
              {item.sections.map((section) => <label key={section.number}>
                <input type="checkbox" checked={Boolean(progress.studied[section.number])} onChange={() => mark(section.number)} />
                §{section.number} · p. {section.page} — {section.title}
              </label>)}
            </div>)}
          </div>}
        </div>
      </section>
    </section>
  </div>
}
