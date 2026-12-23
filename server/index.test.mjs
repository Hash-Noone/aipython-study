import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { test } from 'node:test'
import pg from 'pg'

const database = process.env.TEST_DATABASE_URL

test('account API persists study state in PostgreSQL across server restarts', { skip: !database && 'Set TEST_DATABASE_URL to a local PostgreSQL test database' }, async (t) => {
  const schema = 'studio_test_' + randomUUID().replaceAll('-', '')
  const pool = new pg.Pool({ connectionString: database })
  await pool.query('CREATE SCHEMA ' + schema)
  t.after(async () => {
    try { await pool.query('DROP SCHEMA ' + schema + ' CASCADE') } finally { await pool.end() }
  })
  const url = new URL(database)
  url.searchParams.set('options', '-c search_path=' + schema)
  const listener = createServer().listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const { port } = listener.address()
  listener.close()
  await once(listener, 'close')

  let child
  async function stop() {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
  }
  async function start() {
    child = spawn(process.execPath, ['server/index.mjs'], {
      env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_URL: url.toString(),
        JWT_SECRET: randomSecret },
    })
    const server = child
    let output = ''
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('API startup timed out: ' + output)), 5000)
      server.on('exit', (code) => { clearTimeout(timeout); reject(new Error('API exited (' + code + '): ' + output)) })
      server.stderr.on('data', (chunk) => { output += chunk })
      server.stdout.on('data', (chunk) => {
        output += chunk
        if (output.includes('server is ready')) {
          clearTimeout(timeout)
          resolve()
        }
      })
    })
  }
  const randomSecret = randomUUID() + randomUUID()
  t.after(async () => { if (child) await stop() })
  await start()

  async function call(path, { method = 'GET', body, token, status = 200 } = {}) {
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = 'Bearer ' + token
    const response = await fetch('http://127.0.0.1:' + port + '/api' + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    })
    const result = await response.json()
    assert.equal(response.status, status, JSON.stringify(result))
    return result
  }
  const password = randomUUID()
  const account = { email: '  Learner@example.com ', name: ' Learner ', password }
  const register = (body, status = 201) => call('/auth/register', { method: 'POST', body, status })
  const login = (body, status = 200) => call('/auth/login', { method: 'POST', body, status })

  assert.deepEqual(await call('/health'), { ok: true })
  assert.deepEqual(await call('/unknown', { status: 404 }), { error: 'Not found.' })
  await call('/auth/me', { token: 'invalid', status: 401 })
  await call('/state', { status: 401 })
  await register({ email: 'not-an-email', password: '123' }, 400)
  const { user, token, state } = await register(account)
  assert.deepEqual(user, { id: user.id, email: 'learner@example.com', name: 'Learner', loginStreak: 1, longestLoginStreak: 1 })
  assert.equal(state, null)
  assert.deepEqual(await call('/auth/me', { token }), { user, state: null })
  await register({ ...account, email: 'learner@example.com' }, 409)
  await login({ ...account, password: 'wrong password' }, 401)
  await call('/state', { token, method: 'PUT', body: { progress: [] }, status: 400 })
  const progress = { answers: { 1: { q1: 0 } }, best: {}, studied: {}, bookmarks: [], streak: 1 }
  const first = { progress, lastLocation: '#section-2.1', quizFilter: 'All', theme: 'light' }
  const saved = await call('/state', { token, method: 'PUT', body: first })
  assert.equal(saved.ok, true)
  assert.ok(Number.isFinite(Date.parse(saved.updatedAt)))
  const latest = { ...first, lastLocation: '#chapter-2/quiz', theme: 'dark' }
  await call('/state', { token, method: 'PUT', body: latest })

  const { token: otherToken } = await register({ email: 'other@example.com', password })
  assert.deepEqual(await call('/state', { token: otherToken }), { state: null })
  await stop()
  await start()
  assert.deepEqual(await call('/state', { token }), { state: latest })
  const resumed = await login(account)
  assert.deepEqual(resumed.user, user)
  assert.deepEqual(resumed.state, latest)

  await t.test('daily logon streak increments once, then resets after a gap', async () => {
    const setLastLogin = (daysAgo) => pool.query(`
      UPDATE ${schema}.users SET last_login_date = (NOW() AT TIME ZONE 'UTC')::date - $1::integer WHERE id = $2
    `, [daysAgo, user.id])
    await setLastLogin(1)
    const visits = await Promise.all([call('/auth/me', { token }), login(account), call('/auth/me', { token })])
    for (const visit of visits) {
      assert.equal(visit.user.loginStreak, 2)
      assert.equal(visit.user.longestLoginStreak, 2)
    }
    await setLastLogin(2)
    await login({ ...account, password: 'wrong password' }, 401)
    const { rows: [before] } = await pool.query('SELECT login_streak FROM ' + schema + '.users WHERE id = $1', [user.id])
    assert.equal(before.login_streak, 2)
    const after = await login(account)
    assert.equal(after.user.loginStreak, 1)
    assert.equal(after.user.longestLoginStreak, 2)
    assert.deepEqual((await call('/auth/me', { token })).user, after.user)
  })
})
