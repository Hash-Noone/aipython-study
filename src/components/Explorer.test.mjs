import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false } })
after(() => vite.close())
const { curriculum } = await vite.ssrLoadModule('/src/data/index.ts')
const { chapter } = await vite.ssrLoadModule('/src/data/defineChapter.ts')
const { resourcesBySlug } = await vite.ssrLoadModule('/src/data/resources.ts')
const { StudyGuide } = await vite.ssrLoadModule('/src/components/Explorer.tsx')
const { guide } = await vite.ssrLoadModule('/src/utils/location.ts')

function renderGuide(unit) {
  return renderToStaticMarkup(createElement(StudyGuide, {
    target: { chapter: unit, filename: guide },
    progress: { studied: {}, bookmarks: [] },
  }))
}

test('every chapter and applied lab has written resources and YouTube videos', () => {
  assert.deepEqual(Object.keys(resourcesBySlug).sort(), curriculum.map(({ slug }) => slug).sort())
  for (const unit of curriculum) {
    assert.ok(unit.resources.filter(({ kind }) => kind !== 'video').length >= 2, unit.slug)
    const videos = unit.resources.filter(({ kind }) => kind === 'video')
    assert.ok(videos.length >= 1 && videos.length <= 2, unit.slug)
    for (const { url } of videos) assert.match(url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
    assert.equal(new Set(unit.resources.map(({ url }) => url)).size, unit.resources.length, unit.slug)
  }
})

test('Study Guide renders resource titles, source and safe new-tab links', () => {
  const unit = curriculum.find(({ slug }) => slug === 'numpy')
  const html = renderGuide(unit)
  assert.match(html, /External Resources &amp; Videos/)
  assert.match(html, /NumPy: The Absolute Basics for Beginners/)
  assert.match(html, /Keith Galli/)
  assert.match(html, /\bVideo<\/span>/)
  assert.match(html, /\bDocs<\/span>/)
  for (const { url } of unit.resources) assert.ok(html.includes(`href="${url}" target="_blank" rel="noopener noreferrer"`))
})

test('Study Guide omits the resources section when no links are configured', () => {
  const unit = chapter(0, 'unlisted', 'An unlisted chapter', 0, 0, '', [], [], [])
  assert.deepEqual(unit.resources, [])
  assert.doesNotMatch(renderGuide(unit), /External Resources &amp; Videos/)
})

test('every guide renders inline documentation links in its study text', () => {
  for (const unit of curriculum) {
    const html = renderGuide(unit)
    assert.match(html, /<a class="study-doc-link" href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer">/, unit.slug)
  }

  const pythonGuide = renderGuide(curriculum[0])
  assert.match(pythonGuide, /<p><a class="study-doc-link" href="https:\/\/www\.python\.org\/downloads\/" target="_blank" rel="noopener noreferrer">Install Python 3<\/a> and verify/)
  assert.match(pythonGuide, /<p>Use the <a class="study-doc-link" href="https:\/\/docs\.python\.org\/3\/tutorial\/interpreter\.html#interactive-mode" target="_blank" rel="noopener noreferrer">REPL<\/a> for experiments or <a/)
  assert.match(pythonGuide, /<li>The <a class="study-doc-link"[^>]*>timeit module<\/a> repeats code/)
})

test('study text leaves blank, plain and unsupported link syntax as text', () => {
  const unit = chapter(0, 'unlisted', 'An unlisted chapter', 0, 0, '', [
    { number: '0.1', title: 'Plain text', page: 0, summary: '', keyPoints: ['A & B', '[invalid](javascript:alert)'] },
  ], [], [])
  const html = renderGuide(unit)
  assert.match(html, /<p><\/p><ul><li>A &amp; B<\/li><li>\[invalid\]\(javascript:alert\)<\/li><\/ul>/)
  assert.doesNotMatch(html, /class="study-doc-link"/)
})
