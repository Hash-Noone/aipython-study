import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MessageSquare, Send, Trash2, X } from 'lucide-react'
import { ApiError, askTutor } from '../utils/api'
import type { TutorContext, TutorMessage } from '../utils/api'

const starters = ['Explain the key idea', 'Show me a Python example', 'Give me a practice question']

function ReplyText({ content }: { content: string }) {
  return content.split(/```[^\n`]*\r?\n([\s\S]*?)```/).map((part, index) => index % 2
    ? <pre key={index} tabIndex={0}><code>{part.trimEnd()}</code></pre>
    : <span key={index}>{part.split(/`([^`\n]+)`/).map((text, inline) =>
      inline % 2 ? <code key={inline}>{text}</code> : text)}</span>)
}

export function TutorTranscript({ messages, pending, error }: { messages: TutorMessage[]; pending: string; error: string }) {
  return <>
    <div className="tutor-log" role="log" aria-label="Tutor conversation">
      {!messages.length && !pending && <p className="muted">Ask about this chapter, get a hint, or try a small Python example.</p>}
      {messages.map(({ role, content }, index) => <div key={index} className={'tutor-message tutor-' + role}>
        <strong>{role === 'user' ? 'You' : 'Tutor'}</strong>
        <div>{role === 'assistant' ? <ReplyText content={content} /> : content}</div>
      </div>)}
      {pending && <>
        <div className="tutor-message tutor-user"><strong>You</strong><div>{pending}</div></div>
        <p className="muted" role="status">Tutor is thinking…</p>
      </>}
    </div>
    {error && <p className="tutor-error" role="alert">{error}</p>}
  </>
}

export function TutorChat({ open, onClose, context }: { open: boolean; onClose: () => void; context: TutorContext }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const activeRequest = useRef<AbortController | null>(null)
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [sessionId, setSessionId] = useState<string>()

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    composer.current?.focus()
    return () => element.close()
  }, [open])

  useEffect(() => {
    if (open && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [open, messages, pending, error])

  useEffect(() => () => activeRequest.current?.abort(), [])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || activeRequest.current) return
    const controller = new AbortController()
    activeRequest.current = controller
    setPending(message)
    setError('')
    try {
      const history = messages.slice(-12).map(({ role, content }) => ({ role, content: content.slice(0, 2000) }))
      const result = await askTutor({ message, history, context, sessionId }, controller.signal)
      if (controller.signal.aborted) return
      setMessages([...messages, { role: 'user', content: message }, { role: 'assistant', content: result.reply }])
      setDraft('')
      setSessionId(result.sessionId)
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof ApiError ? cause.message : 'Could not reach the tutor. Try again.')
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setPending('')
      }
    }
  }

  function clear() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setMessages([])
    setPending('')
    setError('')
    setDraft('')
    setSessionId(undefined)
    composer.current?.focus()
  }

  return <dialog id="tutor-chat" ref={dialog} className="tutor-dialog" aria-labelledby="tutor-heading"
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="tutor-drawer">
      <header className="tutor-header">
        <div>
          <h2 id="tutor-heading"><MessageSquare size={18} /> AIPython Tutor</h2>
          {context.chapterTitle && <p className="muted">Chapter {context.chapterId} · {context.chapterTitle}</p>}
        </div>
        <button type="button" className="icon-button" aria-label="Close tutor" title="Close tutor" onClick={onClose}><X size={20} /></button>
      </header>
      <div ref={scroll} className="tutor-content">
        <TutorTranscript messages={messages} pending={pending} error={error} />
        {!messages.length && !pending && !error && <div className="tutor-starters" role="group" aria-label="Suggested questions">
          {starters.map((question) => <button key={question} className="btn" type="button" onClick={() => {
            setDraft(question)
            composer.current?.focus()
          }}>{question}</button>)}
        </div>}
      </div>
      <form className="tutor-form" onSubmit={send}>
        <label htmlFor="tutor-question">Your question</label>
        <textarea id="tutor-question" ref={composer} rows={3} maxLength={2000} value={draft} readOnly={Boolean(pending)}
          placeholder="What would you like to understand?" onChange={(event) => setDraft(event.target.value)} />
        <div className="tutor-actions">
          <button className="btn" type="button" disabled={!messages.length && !draft && !pending && !error} onClick={clear}>
            <Trash2 size={15} /> Clear chat
          </button>
          <button className="btn primary" type="submit" disabled={Boolean(pending) || !draft.trim()}><Send size={15} /> Send</button>
        </div>
      </form>
    </div>
  </dialog>
}
