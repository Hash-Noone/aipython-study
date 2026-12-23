import { useEffect, useState } from 'react'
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
  if (attempt[question.id] !== undefined) return progress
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

function loadProgress() {
  return readProgress(localStorage.getItem(key))
}

export function useProgress() {
  const [progress, setProgress] = useState(() => {
    try { return loadProgress() } catch { return blank }
  })
  useEffect(() => {
    function syncProgress(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return
      try {
        if (event.storageArea === localStorage) setProgress(loadProgress())
      } catch { /* Storage unavailable. */ }
    }
    window.addEventListener('storage', syncProgress)
    return () => window.removeEventListener('storage', syncProgress)
  }, [])

  function update(change: (current: Progress) => Progress) {
    try {
      const next = change(loadProgress())
      localStorage.setItem(key, JSON.stringify(next))
      setProgress(next)
    } catch {
      setProgress(change)
    }
  }

  return {
    progress,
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
