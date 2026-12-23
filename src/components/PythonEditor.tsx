import { useId, useRef, useState } from 'react'
import type { CodeFile } from '../data'
import { Beaker, Check, ChevronDown, ChevronRight, Lightbulb, Play, RotateCcw } from 'lucide-react'
import { CodeText } from './CodeText'

export function PythonEditor({ file, code, change, run, check, reset, busy }: {
  file: CodeFile; code: string; change(value: string): void; run(): void; check?(): void; reset(): void; busy: boolean
}) {
  const [exercise, setExercise] = useState(false)
  const [hint, setHint] = useState(false)
  const [solution, setSolution] = useState(false)
  const highlight = useRef<HTMLPreElement>(null)
  const lineNumbers = useRef<HTMLDivElement>(null)
  const tabMovesFocus = useRef(false)
  const keyboardHint = useId()
  const lines = code.split('\n')
  return <div className="python-editor">
    <div className="editor-toolbar">
      <div><h1 title={file.title}>{file.title}</h1><p>{file.description}</p></div>
      <div className="editor-actions">
        <button className="btn" onClick={reset} disabled={code === file.code} title="Reset to original example"><RotateCcw size={15} /> Reset</button>
        <button className="btn primary" onClick={run} disabled={busy} title="Run Python (Ctrl+Enter)"><Play size={15} /> Run Python</button>
        {check && <button className="btn" onClick={check} disabled={busy}><Check size={15} /> Check Solution</button>}
      </div>
    </div>
    {file.exercise && <section className="exercise">
      <button className="exercise-toggle" aria-expanded={exercise} onClick={() => setExercise(!exercise)}>
        {exercise ? <ChevronDown size={15} /> : <ChevronRight size={15} />} <Beaker size={16} /> {exercise ? 'Hide Exercise' : 'Show Exercise'}
      </button>
      {exercise && <div className="exercise-body">
        <p>{file.exercise.prompt}</p>
        <div className="editor-actions">
          <button className="btn" onClick={() => change(file.exercise!.starterCode)}>Load starter code</button>
          <button className="btn" onClick={() => setHint(!hint)} aria-expanded={hint}><Lightbulb size={14} /> {hint ? 'Hide Hint' : 'Hint'}</button>
          <button className="btn" onClick={() => setSolution(!solution)} aria-expanded={solution}>{solution ? 'Hide Solution' : 'Solution'}</button>
        </div>
        {hint && <p className="hint">{file.exercise.hint}</p>}
        {solution && <div className="solution"><pre><CodeText code={file.exercise.solution} /></pre><button className="btn" onClick={() => change(file.exercise!.solution)}>Load solution in editor</button></div>}
      </div>}
    </section>}
    <p className="editor-keyboard-hint" id={keyboardHint}>Press Esc, then Tab to leave the editor.</p>
    <div className="code-editor">
      <div className="line-numbers" ref={lineNumbers} aria-hidden="true">{lines.map((_, index) => <div key={index}>{index + 1}</div>)}</div>
      <div className="code-input">
        <pre ref={highlight} aria-hidden="true"><CodeText code={code + '\n'} /></pre>
        <textarea value={code} onChange={(event) => { tabMovesFocus.current = false; change(event.target.value) }}
          aria-label={'Python code: ' + file.filename} aria-describedby={keyboardHint} onBlur={() => { tabMovesFocus.current = false }}
          id={'python-editor-' + file.filename.replace(/[^a-zA-Z0-9_-]/g, '-')} name="python-code"
          autoCapitalize="none" spellCheck={false} autoComplete="off" autoCorrect="off" wrap="off"
          onScroll={(event) => {
            const { scrollTop, scrollLeft } = event.currentTarget
            if (highlight.current) { highlight.current.scrollTop = scrollTop; highlight.current.scrollLeft = scrollLeft }
            if (lineNumbers.current) lineNumbers.current.scrollTop = scrollTop
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') { tabMovesFocus.current = true; return }
            if (event.key !== 'Tab' || tabMovesFocus.current || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
            event.preventDefault()
            const input = event.currentTarget
            const { selectionStart, selectionEnd } = input
            change(code.slice(0, selectionStart) + '    ' + code.slice(selectionEnd))
            requestAnimationFrame(() => input.setSelectionRange(selectionStart + 4, selectionStart + 4))
          }} />
      </div>
    </div>
  </div>
}
