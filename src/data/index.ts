import { appliedTracks } from './appliedTracks'
import { chapters1to6 } from './chapters1to6'
import { chapters7to12 } from './chapters7to12'
import { chapters13to18 } from './chapters13to18'
import type { Chapter } from './types'

export type { Chapter, CodeFile, QuizQuestion, Resource, Section } from './types'

export const chapters: Chapter[] = [...chapters1to6, ...chapters7to12, ...chapters13to18]
export { appliedTracks }
export const curriculum: Chapter[] = [...chapters, ...appliedTracks]
