import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import ts from 'typescript'

const source = await readFile(new URL('../src/utils/ranks.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } })
const { getRank } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'))

const chapter = (id, questions) => ({ id, quiz: Array(questions) })

test('knowledge rank matches every quiz mastery threshold', () => {
  const thresholds = [
    [0, 'Novice'], [10, 'Apprentice'], [25, 'Explorer'], [45, 'Practitioner'],
    [65, 'Specialist'], [85, 'Master'], [100, 'Grandmaster'],
  ]
  thresholds.forEach(([score, title], tierIndex) => {
    const rank = getRank({ best: { 1: score } }, [chapter(1, 100)])
    assert.equal(rank.title, title)
    assert.equal(rank.tierIndex, tierIndex)
    assert.equal(rank.mastery, score)
    assert.equal(rank.nextTitle, thresholds[tierIndex + 1]?.[1] ?? null)
    assert.equal(rank.nextMastery, thresholds[tierIndex + 1]?.[0] ?? null)
    assert.equal(rank.progressToNext, score === 100 ? 100 : 0)
    if (tierIndex > 0) {
      assert.equal(getRank({ best: { 1: score - 1 } }, [chapter(1, 100)]).title, thresholds[tierIndex - 1][1])
    }
  })
})

test('rank counts only curriculum questions and completed quizzes', () => {
  assert.deepEqual(getRank({ best: { 1: 55, 2: 0, 999: 200 } }, [chapter(1, 65), chapter(2, 10), chapter(3, 25)]), {
    title: 'Practitioner', tierIndex: 3, mastery: 55, correct: 55, totalQuestions: 100, completeChapters: 2,
    nextTitle: 'Specialist', nextMastery: 65, progressToNext: 50,
  })
  assert.equal(getRank({ best: { 1: 999 } }, [chapter(1, 1000)]).title, 'Master')
})

test('rank starts at Novice without previous progress or curriculum questions', () => {
  for (const chapters of [[], [chapter(1, 100)]]) {
    const rank = getRank({ best: {} }, chapters)
    assert.equal(rank.title, 'Novice')
    assert.equal(rank.mastery, 0)
    assert.equal(rank.completeChapters, 0)
    assert.equal(rank.progressToNext, 0)
  }
})
