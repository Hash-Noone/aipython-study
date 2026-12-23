import type { Chapter } from '../data'
import type { Progress } from './progress'

const tiers = [
  { title: 'Novice', mastery: 0 },
  { title: 'Apprentice', mastery: 10 },
  { title: 'Explorer', mastery: 25 },
  { title: 'Practitioner', mastery: 45 },
  { title: 'Specialist', mastery: 65 },
  { title: 'Master', mastery: 85 },
  { title: 'Grandmaster', mastery: 100 },
] as const

export function getRank(progress: Pick<Progress, 'best'>, chapters: readonly Pick<Chapter, 'id' | 'quiz'>[]) {
  let correct = 0
  let totalQuestions = 0
  let completeChapters = 0
  for (const chapter of chapters) {
    totalQuestions += chapter.quiz.length
    const score = progress.best[chapter.id]
    if (score === undefined) continue
    correct += score
    completeChapters++
  }
  const mastery = totalQuestions ? Math.floor(100 * correct / totalQuestions) : 0
  const nextTier = tiers.findIndex((tier) => mastery < tier.mastery)
  const tierIndex = (nextTier === -1 ? tiers.length : nextTier) - 1
  const current = tiers[tierIndex]
  const next = tiers[tierIndex + 1]
  return {
    title: current.title, tierIndex, mastery, correct, totalQuestions, completeChapters,
    nextTitle: next?.title ?? null,
    nextMastery: next?.mastery ?? null,
    progressToNext: next ? 100 * (mastery - current.mastery) / (next.mastery - current.mastery) : 100,
  }
}

export type KnowledgeRank = ReturnType<typeof getRank>
