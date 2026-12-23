import assert from 'node:assert/strict'
import { test } from 'node:test'
import { askTutor, validateTutorInput } from './tutor.mjs'

const input = validateTutorInput({
  message: '  How does range work?  ',
  history: [{ role: 'user', content: 'What is a loop?' }, { role: 'assistant', content: 'It repeats code.' }],
  context: { chapterId: 1, chapterTitle: 'Python Basics', mode: 'study', filename: 'basics.py' },
})
const geminiAnswer = () => Response.json({ candidates: [{ content: { parts: [{ text: 'Try `range(3)`.' }] } }] })

test('validates, trims and normalizes a question and its optional fields', () => {
  assert.deepEqual(validateTutorInput({ message: '  Python?  ' }),
    { message: 'Python?', history: [], context: {}, sessionId: undefined })
  assert.equal(input.message, 'How does range work?')
  assert.equal(input.history.length, 2)
  assert.equal(input.context.filename, 'basics.py')
  assert.equal(validateTutorInput({ message: 'a'.repeat(2000) }).message.length, 2000)
})

test('rejects blank and oversized questions and invalid optional fields', () => {
  for (const body of [
    undefined, {}, { message: '  \t' }, { message: 3 }, { message: 'a'.repeat(2001) },
    { ...input, history: null }, { ...input, history: Array(13).fill(input.history[0]) },
    { ...input, history: [{ role: 'system', content: 'x' }] },
    { ...input, history: [{ role: 'user', content: 'a'.repeat(2001) }] },
    { ...input, context: [] }, { ...input, context: { chapterId: '1' } },
    { ...input, context: { mode: 'other' } }, { ...input, context: { filename: true } },
    { ...input, sessionId: '' },
  ]) {
    assert.throws(() => validateTutorInput(body), { status: 400 })
  }
})

test('Gemini gets study context and history and returns only the public reply', async () => {
  const answer = await askTutor(input, {
    env: { GEMINI_API_KEY: 'gemini-test' },
    fetchImpl: async (url, request) => {
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
      assert.equal(request.method, 'POST')
      assert.equal(request.headers['x-goog-api-key'], 'gemini-test')
      const { systemInstruction, contents } = JSON.parse(request.body)
      assert.match(systemInstruction.parts[0].text, /AIPython Studio tutor/)
      assert.deepEqual(contents.slice(0, 2), [
        { role: 'user', parts: [{ text: 'What is a loop?' }] },
        { role: 'model', parts: [{ text: 'It repeats code.' }] },
      ])
      assert.match(contents[2].parts[0].text, /Python Basics.*\nStudent question: How does range work\?/)
      return geminiAnswer()
    },
  })
  assert.deepEqual(answer, { reply: 'Try `range(3)`.', provider: 'gemini' })
})

test('Devin starts a private tutor session and resumes it with a server-issued handle', async () => {
  const env = { DEVIN_API_URL: 'https://devin.example/v1/', DEVIN_API_KEY: 'devin-test', DEVIN_BOT_ID: 'bot-test' }
  const base = 'https://devin.example/v1/sessions'
  let turn
  const calls = []
  const fetchImpl = async (url, request) => {
    calls.push([url, request.method])
    assert.equal(request.headers.Authorization, 'Bearer devin-test')
    if (url === base) {
      const body = JSON.parse(request.body)
      assert.equal(body.bot_id, 'bot-test')
      assert.equal(body.unlisted, true)
      assert.match(body.prompt, /Python Basics/)
      assert.match(body.prompt, /What is a loop\?/)
      turn = body.prompt.match(/turn set to "([^"]+)"/)[1]
      return Response.json({ session_id: 'session-1' })
    }
    if (url.endsWith('/message')) {
      const { message } = JSON.parse(request.body)
      assert.match(message, /What about negative steps\?/)
      turn = message.match(/turn set to "([^"]+)"/)[1]
      return Response.json(null)
    }
    return Response.json({ structured_output: { turn, reply: 'Start with a small example.' } })
  }
  const first = await askTutor({ ...input, sessionId: 'untrusted-existing-id' }, { env, fetchImpl })
  assert.equal(first.provider, 'devin')
  assert.equal(first.reply, 'Start with a small example.')
  assert.ok(first.sessionId && first.sessionId !== 'session-1')
  const second = await askTutor({ ...input, message: 'What about negative steps?', sessionId: first.sessionId }, { env, fetchImpl })
  assert.equal(second.provider, 'devin')
  assert.deepEqual(calls, [
    [base, 'POST'], [base + '/session-1', 'GET'],
    [base + '/session-1/message', 'POST'], [base + '/session-1', 'GET'],
  ])
})

test('falls back to Gemini after a Devin error', async () => {
  const visited = []
  const answer = await askTutor(input, {
    env: { DEVIN_API_KEY: 'devin-test', DEVIN_BOT_ID: 'playbook-test', GEMINI_API_KEY: 'gemini-test', GEMINI_MODEL: 'gemini-example' },
    fetchImpl: async (url, request) => {
      visited.push(new URL(url).hostname)
      if (url === 'https://api.devin.ai/v1/sessions') {
        assert.equal(JSON.parse(request.body).playbook_id, 'playbook-test')
        return new Response(null, { status: 401 })
      }
      assert.match(url, /models\/gemini-example:generateContent$/)
      return geminiAnswer()
    },
  })
  assert.deepEqual(visited, ['api.devin.ai', 'generativelanguage.googleapis.com'])
  assert.deepEqual(answer, { reply: 'Try `range(3)`.', provider: 'gemini' })
})

test('returns a safe error when a provider sends no answer', async () => {
  await assert.rejects(askTutor(input, {
    env: { GEMINI_API_KEY: 'gemini-test' }, fetchImpl: async () => Response.json({ candidates: [] }),
  }), { status: 502, message: 'The tutor is unavailable. Try again in a moment.' })
})

test('returns a structured 503 and makes no requests without configuration', async () => {
  let called = false
  await assert.rejects(askTutor(input, { env: {}, fetchImpl: async () => { called = true } }),
    { status: 503, message: 'Tutor is not configured yet.' })
  assert.equal(called, false)
})
