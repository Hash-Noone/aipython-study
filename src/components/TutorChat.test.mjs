import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false } })
after(() => vite.close())
const { TutorChat, TutorTranscript } = await vite.ssrLoadModule('/src/components/TutorChat.tsx')

function transcript(props) {
  return renderToStaticMarkup(createElement(TutorTranscript, { messages: [], pending: '', error: '', ...props }))
}

test('shows the chapter, three starter questions and a labeled composer in an empty chat', () => {
  const html = renderToStaticMarkup(createElement(TutorChat, {
    open: false, onClose() {}, context: { chapterId: 2, chapterTitle: 'Python Basics' },
  }))
  assert.match(html, /Chapter 2 · Python Basics/)
  assert.match(html, /aria-label="Suggested questions"/)
  for (const question of ['Explain the key idea', 'Show me a Python example', 'Give me a practice question']) {
    assert.ok(html.includes(question))
  }
  assert.match(html, /<label for="tutor-question">Your question<\/label>/)
  assert.match(html, /<button[^>]+type="submit" disabled/)
  assert.match(html, /Ask about this chapter/)
})

test('formats tutor code without interpreting raw HTML and shows a pending question', () => {
  const html = transcript({
    messages: [
      { role: 'user', content: 'Can I see an example?' },
      { role: 'assistant', content: 'Try `print()`:\n```python\nprint("<img>")\n```' },
    ],
    pending: 'How does that work?',
  })
  assert.match(html, /tutor-user/)
  assert.match(html, /tutor-assistant/)
  assert.match(html, /<code>print\(\)<\/code>/)
  assert.match(html, /<pre tabindex="0"><code>print\(&quot;&lt;img&gt;&quot;\)<\/code><\/pre>/)
  assert.match(html, /How does that work\?/)
  assert.match(html, /role="status">Tutor is thinking/)
})

test('announces tutor errors without rendering a fake reply', () => {
  const html = transcript({ error: 'Tutor is not configured yet.' })
  assert.match(html, /role="alert">Tutor is not configured yet\./)
  assert.doesNotMatch(html, /tutor-assistant|role="status"/)
})
