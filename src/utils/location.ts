import { curriculum } from '../data'
import type { Chapter } from '../data'

export interface Target { chapter: Chapter; filename: string; section?: string }
export type Location = { mode: 'quiz'; chapter: Chapter }
  | { mode: 'leaderboard'; chapter: Chapter }
  | ({ mode: 'study' } & Target)
  | { mode: 'study'; chapter: Chapter; filename: null }

export const guide = 'README.md'
export const defaultLocation: Location = { mode: 'quiz', chapter: curriculum[0] }

export function parseLocation(hash: string): Location | undefined {
  if (hash.startsWith('#section-')) {
    const section = hash.slice('#section-'.length)
    const chapter = curriculum.find((item) => item.sections.some(({ number }) => number === section))
    if (chapter) return { mode: 'study', chapter, filename: guide, section }
  }

  const match = /^#chapter-(\d+)\/(quiz|study|leaderboard)(?:\/(closed|file\/(.+)))?$/.exec(hash)
  if (!match) return
  const [, id, mode, tab, encodedFile] = match
  const chapter = curriculum.find((item) => item.id === Number(id))
  if (!chapter) return
  if (mode === 'quiz' || mode === 'leaderboard') return tab === undefined ? { mode, chapter } : undefined
  if (mode !== 'study') return
  if (tab === 'closed') return { mode, chapter, filename: null }
  if (encodedFile === undefined) return { mode, chapter, filename: guide }
  try {
    const filename = decodeURIComponent(encodedFile)
    if (chapter.files.some((file) => file.filename === filename)) return { mode, chapter, filename }
  } catch { /* Malformed URL encoding. */ }
}

export function locationHash(location: Location) {
  const hash = '#chapter-' + location.chapter.id + '/' + location.mode
  if (location.mode !== 'study') return hash
  if (location.filename === null) return hash + '/closed'
  if (location.filename !== guide) return hash + '/file/' + encodeURIComponent(location.filename)
  return location.section ? '#section-' + location.section : hash
}
