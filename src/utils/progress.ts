import { useCallback, useEffect, useRef, useState } from 'react'
import { curriculum } from '../data'
import type { Chapter, QuizQuestion } from '../data'
import { locationHash, parseLocation } from './location'
import type { Location } from './location'

type Attempts = Record<string, number>
export interface Progress {
  answers: Record<number, Attempts>
  best: Record<number, number>
  studied: Record<string, true>
  bookmarks: string[]
  streak: number
}

const blank: Progress = { answers: {}, best: {}, studied: {}, bookmarks: [], streak: 0 }
const sectionNumbers = new Set(curriculum.flatMap((chapter) => chapter.sections.map(({ number }) => number)))
const key = 'aipython-studio-progress-v1'
const locationKey = 'aipython-studio-location-v1'

export function readLastLocation() {
  try { return parseLocation(localStorage.getItem(locationKey) ?? '') } catch { return undefined }
}

export function rememberLocation(location: Location) {
  try { localStorage.setItem(locationKey, locationHash(location)) } catch { /* Storage unavailable. */ }
}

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
    const savedBookmarks: unknown[] = Array.isArray(saved.bookmarks) ? saved.bookmarks : []
    const bookmarks = [...new Set(savedBookmarks.filter((number): number is string => typeof number === 'string' && sectionNumbers.has(number)))]
    return { answers, best, studied, bookmarks, streak: Number.isSafeInteger(saved.streak) && saved.streak >= 0 ? saved.streak : 0 }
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

export function mergeGuestProgress(saved: Progress, guest: Progress): Progress {
  const answers = { ...saved.answers }
  const best = { ...saved.best }
  for (const chapter of curriculum) {
    const id = chapter.id
    const guestAnswers = guest.answers[id]
    if (guestAnswers && ((guest.best[id] ?? -1) > (saved.best[id] ?? -1) ||
        Object.keys(guestAnswers).length > Object.keys(saved.answers[id] ?? {}).length)) {
      answers[id] = guestAnswers
    }
    if (guest.best[id] !== undefined) best[id] = Math.max(guest.best[id], saved.best[id] ?? 0)
  }
  return { answers, best, studied: { ...saved.studied, ...guest.studied },
    bookmarks: [...new Set([...saved.bookmarks, ...guest.bookmarks])], streak: Math.max(saved.streak, guest.streak) }
}

function loadProgress() {
  return readProgress(localStorage.getItem(key))
}

function withProgressLock(storageKey: string, commit: () => void) {
  if (navigator.locks) void navigator.locks.request(storageKey, commit).catch(commit)
  else commit()
}

export function useProgress() {
  const [progress, setProgress] = useState(() => {
    try { return loadProgress() } catch { return blank }
  })
  const latest = useRef(progress)
  const activeKey = useRef(key)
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
          localStorage.setItem(activeKey.current, serialized)
          savedRaw.current = serialized
        }
        pending.current = []
      } catch { /* Keep pending mutations for the next write. */ }
    }
    latest.current = next
    setProgress(next)
  }, [])

  function update(transform: (current: Progress) => Progress) {
    const storageKey = activeKey.current
    withProgressLock(storageKey, () => {
      if (storageKey !== activeKey.current) return
      let raw: string | null | undefined
      try { raw = localStorage.getItem(storageKey) } catch { /* Keep using in-memory progress. */ }
      flush(raw, transform)
    })
  }

  const replaceProgress = useCallback((next: Progress, userId?: number) => {
    const storageKey = userId === undefined ? key : key + ':' + userId
    activeKey.current = storageKey
    pending.current = []
    latest.current = next
    const raw = JSON.stringify(next)
    savedRaw.current = raw
    setProgress(next)
    withProgressLock(storageKey, () => {
      if (storageKey !== activeKey.current) return
      try { localStorage.setItem(storageKey, raw) } catch { /* Storage unavailable. */ }
    })
  }, [])

  const restoreGuestProgress = useCallback(() => {
    let guest = blank
    try { guest = loadProgress() } catch { /* Storage unavailable. */ }
    replaceProgress(guest)
  }, [replaceProgress])

  useEffect(() => {
    function sync(event?: StorageEvent) {
      const storageKey = activeKey.current
      if (event && event.key !== storageKey && event.key !== null) return
      withProgressLock(storageKey, () => {
        if (storageKey !== activeKey.current) return
        try {
          if (event && event.storageArea !== localStorage) return
          const raw = localStorage.getItem(storageKey)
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
    replaceProgress,
    restoreGuestProgress,
    answer: (chapter: Chapter, question: QuizQuestion, option: number) =>
      update((current) => grade(current, chapter, question, option)),
    retry: (id: number) => update((current) => ({ ...current, answers: { ...current.answers, [id]: {} } })),
    toggleBookmark: (number: string) => update((current) => ({
      ...current,
      bookmarks: current.bookmarks.includes(number)
        ? current.bookmarks.filter((item) => item !== number)
        : [...current.bookmarks, number],
    })),
    mark: (number: string) => update((current) => {
      const studied = { ...current.studied }
      if (studied[number]) delete studied[number]
      else studied[number] = true
      return { ...current, studied }
    }),
  }
}
