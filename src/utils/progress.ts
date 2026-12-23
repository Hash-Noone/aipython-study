import { useCallback, useEffect, useRef, useState } from 'react'
import { curriculum } from '../data'
import type { Chapter, QuizQuestion } from '../data'

type Attempts = Record<string, number>
export interface Progress {
  answers: Record<number, Attempts>
  best: Record<number, number>
  studied: Record<string, true>
  streak: number
}

const blank: Progress = { answers: {}, best: {}, studied: {}, streak: 0 }
const key = 'aipython-studio-progress-v1'

export function readProgress(raw: string | null): Progress {
  try {
    const saved = JSON.parse(raw ?? 'null')
    if (!saved || typeof saved !== 'object') return blank
    const answers: Progress['answers'] = {}, best: Progress['best'] = {}, studied: Progress['studied'] = {}
    for (const chapter of curriculum) {
      const attempt: Attempts = {}
      for (const q of chapter.quiz) {
        const value = saved.answers?.[chapter.id]?.[q.id]
        if (Number.isInteger(value) && value >= 0 && value < q.options.length) attempt[q.id] = value
      }
      if (Object.keys(attempt).length) answers[chapter.id] = attempt
      const score = saved.best?.[chapter.id]
      if (Number.isInteger(score) && score >= 0 && score <= chapter.quiz.length) best[chapter.id] = score
      for (const section of chapter.sections) if (saved.studied?.[section.number] === true) studied[section.number] = true
    }
    return { answers, best, studied, streak: Number.isSafeInteger(saved.streak) && saved.streak >= 0 ? saved.streak : 0 }
  } catch {
    return blank
  }
}

export function grade(progress: Progress, chapter: Chapter, question: QuizQuestion, option: number): Progress {
  const attempt = progress.answers[chapter.id] ?? {}
  if (chapter.quiz.find((q) => attempt[q.id] === undefined)?.id !== question.id) return progress
  const answers = { ...attempt, [question.id]: option }
  const correct = chapter.quiz.reduce((count, q) => count + Number(answers[q.id] === q.correctIndex), 0)
  const best = chapter.quiz.every((q) => answers[q.id] !== undefined)
    ? { ...progress.best, [chapter.id]: Math.max(progress.best[chapter.id] ?? 0, correct) }
    : progress.best
  return { ...progress, answers: { ...progress.answers, [chapter.id]: answers }, best,
    streak: option === question.correctIndex ? progress.streak + 1 : 0 }
}

export function stats(progress: Progress, chapters: Chapter[]) {
  const questions = chapters.reduce((n, c) => n + c.quiz.length, 0)
  const complete = chapters.filter((c) => progress.best[c.id] !== undefined).length
  const correct = chapters.reduce((n, c) => n + (progress.best[c.id] ?? 0), 0)
  return { complete, mastery: questions ? Math.round(100 * correct / questions) : 0 }
}

function withProgressLock(commit: () => void) {
  if (navigator.locks) void navigator.locks.request(key, commit).catch(commit)
  else commit()
}

export function useProgress() {
  const [progress, setProgress] = useState(() => {
    try { return readProgress(localStorage.getItem(key)) } catch { return blank }
  })
  const latest = useRef(progress)
  const pending = useRef<Array<(current: Progress) => Progress>>([])
  const savedRaw = useRef<string | null | undefined>(undefined)

  const flush = useCallback((raw: string | null | undefined, transform?: (current: Progress) => Progress) => {
    if (transform) pending.current.push(transform)
    if (raw !== undefined) savedRaw.current = raw
    const saved = raw === undefined ? latest.current : readProgress(raw)
    const next = raw === undefined
      ? transform?.(saved) ?? saved
      : pending.current.reduce((current, mutation) => mutation(current), saved)
    if (pending.current.length) {
      try {
        if (raw === undefined || next !== saved) {
          const serialized = JSON.stringify(next)
          localStorage.setItem(key, serialized)
          savedRaw.current = serialized
        }
        pending.current = []
      } catch { /* Keep pending mutations for the next write. */ }
    }
    latest.current = next
    setProgress(next)
  }, [])

  function update(transform: (current: Progress) => Progress) {
    withProgressLock(() => {
      let raw: string | null | undefined
      try { raw = localStorage.getItem(key) } catch { /* Keep using in-memory progress. */ }
      flush(raw, transform)
    })
  }

  useEffect(() => {
    function sync(event?: StorageEvent) {
      if (event && event.key !== key && event.key !== null) return
      withProgressLock(() => {
        try {
          if (event && event.storageArea !== localStorage) return
          const raw = localStorage.getItem(key)
          if (raw !== savedRaw.current) flush(raw)
        } catch { /* Storage unavailable. */ }
      })
    }
    window.addEventListener('storage', sync)
    sync()
    return () => window.removeEventListener('storage', sync)
  }, [flush])
  return {
    progress,
    answer: (chapter: Chapter, question: QuizQuestion, option: number) =>
      update((current) => grade(current, chapter, question, option)),
    retry: (id: number) => {
      const target = JSON.stringify(latest.current.answers[id] ?? {})
      update((current) => {
        if (JSON.stringify(current.answers[id] ?? {}) !== target) return current
        return { ...current, answers: { ...current.answers, [id]: {} } }
      })
    },
    mark: (number: string) => {
      const checked = !latest.current.studied[number]
      update((current) => {
        if (Boolean(current.studied[number]) === checked) return current
        const studied = { ...current.studied }
        if (checked) studied[number] = true
        else delete studied[number]
        return { ...current, studied }
      })
    },
  }
}
