import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { generateKeyPairSync, randomUUID } from 'node:crypto'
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
  async function start(providerEnv = {}, imports = []) {
    child = spawn(process.execPath, [...imports, 'server/index.mjs'], {
      env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_URL: url.toString(),
        JWT_SECRET: randomSecret, RESEND_API_KEY: '', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '',
        APPLE_CLIENT_ID: '', APPLE_TEAM_ID: '', APPLE_KEY_ID: '', APPLE_PRIVATE_KEY: '', ...providerEnv },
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
  assert.deepEqual(user, { id: user.id, email: 'learner@example.com', name: 'Learner', username: null,
    emailVerified: false, loginStreak: 1, longestLoginStreak: 1 })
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

  await t.test('leaderboard excludes unnamed users, totals scores, and ranks users with no study state', async () => {
    assert.deepEqual(await call('/leaderboard'), { leaderboard: [] })
    const setUsername = (token, username, status = 200) => call('/auth/username', {
      method: 'PUT', body: { username }, token, status,
    })
    await setUsername(undefined, 'Learner', 401)
    await setUsername(token, 'a b', 400)
    assert.equal((await setUsername(token, 'Learner')).user.username, 'Learner')
    await setUsername(otherToken, 'learner', 409)
    await register({ email: 'duplicate@example.com', password, username: 'LEARNER' }, 409)
    assert.equal((await setUsername(token, 'LEARNER')).user.username, 'LEARNER')
    assert.equal((await register({ email: 'third@example.com', password, username: 'Zero-Scores' })).user.username, 'Zero-Scores')
    await call('/state', { token, method: 'PUT', body: { ...latest, progress: { ...progress, best: { 1: 3, 2: 7, 3: '20' } } } })
    assert.deepEqual(await call('/leaderboard'), { leaderboard: [
      { rank: 1, username: 'LEARNER', score: 10, completedChapters: 3, loginStreak: 1, longestLoginStreak: 2 },
      { rank: 2, username: 'Zero-Scores', score: 0, completedChapters: 0, loginStreak: 1, longestLoginStreak: 1 },
    ] })
  })

  await t.test('email codes can sign in, approve a password account, and cannot be replayed', async () => {
    const requestCode = (body, status = 200, token) => call('/auth/otp/request', { method: 'POST', body, status, token })
    const verifyCode = (body, status = 200, token) => call('/auth/otp/verify', { method: 'POST', body, status, token })
    assert.deepEqual(await call('/auth/providers'), { google: false, apple: false, emailOtp: false })
    await call('/auth/oauth/google', { status: 503 })
    await call('/auth/oauth/apple', { status: 503 })
    await requestCode({}, 400)
    await requestCode({ email: account.email, purpose: 'verify' }, 401)
    await requestCode({ email: 'another@example.com', purpose: 'verify' }, 403, token)
    const { devCode, delivery, ok } = await requestCode({ email: account.email, purpose: 'verify' }, 200, token)
    assert.equal(delivery, 'test')
    assert.equal(ok, true)
    assert.match(devCode, /^\d{6}$/)
    await verifyCode({ email: account.email, code: devCode }, 400)
    const approved = await verifyCode({ email: account.email, code: devCode, purpose: 'verify' }, 200, token)
    assert.equal(approved.user.emailVerified, true)
    assert.equal(approved.user.id, user.id)
    assert.equal((await login(account)).user.emailVerified, true)

    const email = '  New-OTP@example.com '
    const issued = await requestCode({ email })
    await requestCode({ email }, 429)
    const wrongCode = issued.devCode === '100000' ? '100001' : '100000'
    await verifyCode({ email, code: wrongCode }, 400)
    await verifyCode({ email, code: issued.devCode, username: 'LEARNER' }, 409)
    const profile = await verifyCode({ email, code: issued.devCode, username: 'New-OTP', name: 'New OTP' })
    assert.deepEqual(profile.user, { id: profile.user.id, email: 'new-otp@example.com', name: 'New OTP',
      username: 'New-OTP', emailVerified: true, loginStreak: 1, longestLoginStreak: 1 })
    assert.equal(profile.state, null)
    assert.deepEqual(await call('/auth/me', { token: profile.token }), { user: profile.user, state: null })
    await verifyCode({ email, code: issued.devCode }, 400)
    await login({ email, password }, 401)

    const unverifiedEmail = 'unverified@example.com'
    const unverified = await register({ email: unverifiedEmail, password })
    const recovered = await verifyCode({ email: unverifiedEmail, code: (await requestCode({ email: unverifiedEmail })).devCode })
    assert.equal(recovered.user.id, unverified.user.id)
    assert.equal(recovered.user.emailVerified, true)
    await call('/auth/me', { token: unverified.token, status: 401 })
  })

  await t.test('five mismatches lock a code and expired codes are rejected', async () => {
    await stop()
    await start()
    const requestCode = (email) => call('/auth/otp/request', { method: 'POST', body: { email } })
    const verifyCode = (email, code) => call('/auth/otp/verify', { method: 'POST', body: { email, code }, status: 400 })
    const email = 'locked@example.com'
    const { devCode } = await requestCode(email)
    const wrongCode = devCode === '100000' ? '100001' : '100000'
    await Promise.all(Array.from({ length: 5 }, () => verifyCode(email, wrongCode)))
    await verifyCode(email, devCode)

    const staleEmail = 'stale@example.com'
    const stale = await requestCode(staleEmail)
    await pool.query("UPDATE " + schema + ".email_otps SET expires_at = NOW() - INTERVAL '1 second' WHERE email = $1", [staleEmail])
    await verifyCode(staleEmail, stale.devCode)
  })

  await t.test('Google and Apple link verified accounts only after browser-bound OAuth callbacks', async () => {
    await stop()
    const ecKey = generateKeyPairSync('ec', { namedCurve: 'P-256', privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey
    const mockFetch = async (url, options) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        const code = options.body.get('code')
        const unmanaged = code.startsWith('unmanaged:')
        return Response.json({ access_token: 'test-access-token',
          id_token: jwt.sign({ nonce: unmanaged ? code.slice('unmanaged:'.length) : code,
            email: 'oauth@example.com', hd: unmanaged ? undefined : 'example.com' }, providerKey.privateKey, {
            algorithm: 'RS256', keyid: 'provider-key', issuer: 'https://accounts.google.com', audience: 'google-test',
            subject: 'google-subject', expiresIn: '5m',
          }) })
      }
      if (url === 'https://openidconnect.googleapis.com/v1/userinfo') {
        if (options.headers.Authorization !== 'Bearer test-access-token') return new Response(null, { status: 401 })
        return Response.json({ sub: 'google-subject', name: 'Google Learner', email: 'oauth@example.com', email_verified: true })
      }
      if (url === 'https://appleid.apple.com/auth/token') {
        const nonce = options.body.get('code')
        return Response.json({ id_token: jwt.sign({ nonce, email: 'oauth@example.com', email_verified: 'true' }, providerKey.privateKey, {
          algorithm: 'RS256', keyid: 'provider-key', issuer: 'https://appleid.apple.com', audience: 'apple-test',
          subject: 'apple-subject', expiresIn: '5m',
        }) })
      }
      if (url === 'https://appleid.apple.com/auth/keys' || url === 'https://www.googleapis.com/oauth2/v3/certs') {
        return Response.json({ keys: [{ ...providerKey.publicKey.export({ format: 'jwk' }), kid: 'provider-key', use: 'sig' }] })
      }
      throw new Error('Unexpected mock request: ' + url)
    }
    const mock = `import jwt from ${JSON.stringify(import.meta.resolve('jsonwebtoken'))};
      import { generateKeyPairSync } from 'node:crypto';
      const providerKey = generateKeyPairSync('rsa', { modulusLength: 2048 });
      globalThis.fetch = ${mockFetch.toString()};`
    await start({ GOOGLE_CLIENT_ID: 'google-test', GOOGLE_CLIENT_SECRET: 'test-secret', APPLE_CLIENT_ID: 'apple-test',
      APPLE_KEY_ID: 'test-key', APPLE_TEAM_ID: 'test-team', APPLE_PRIVATE_KEY: ecKey.replaceAll('\n', '\\n'),
      API_URL: 'https://api.example.com', FRONTEND_URL: 'https://app.example.com' },
    ['--import', 'data:text/javascript;base64,' + Buffer.from(mock).toString('base64')])
    const root = 'http://127.0.0.1:' + port + '/api/auth/oauth/'
    assert.deepEqual(await call('/auth/providers'), { google: true, apple: true, emailOtp: false })

    async function callback(provider, { cookie = true, correctNonce = true, unmanaged = false } = {}) {
      const start = await fetch(root + provider, { redirect: 'manual' })
      assert.equal(start.status, 302)
      const url = new URL(start.headers.get('location'))
      assert.equal(url.searchParams.get('redirect_uri'), 'https://api.example.com/api/auth/oauth/' + provider + '/callback')
      const headers = cookie ? { Cookie: start.headers.get('set-cookie').split(';')[0] } : {}
      const code = correctNonce ? url.searchParams.get('nonce') : 'wrong-nonce'
      const params = new URLSearchParams({ state: url.searchParams.get('state'), code: unmanaged ? 'unmanaged:' + code : code })
      const route = root + provider + '/callback'
      const response = provider === 'apple'
        ? await fetch(route, { method: 'POST', body: params, headers, redirect: 'manual' })
        : await fetch(route + '?' + params, { headers, redirect: 'manual' })
      assert.equal(response.status, 303)
      const destination = new URL(response.headers.get('location'))
      assert.equal(destination.origin, 'https://app.example.com')
      return destination.hash
    }
    assert.equal(await callback('google', { cookie: false }), '#auth-error=google')
    assert.equal(await callback('google', { correctNonce: false }), '#auth-error=google')
    assert.equal(await callback('google', { unmanaged: true }), '#auth-error=google')
    const google = await callback('google')
    assert.match(google, /^#auth-token=/)
    const profile = await call('/auth/me', { token: google.slice('#auth-token='.length) })
    assert.equal(profile.user.emailVerified, true)
    assert.equal(profile.user.email, 'oauth@example.com')
    assert.equal(await callback('apple', { correctNonce: false }), '#auth-error=apple')
    for (const provider of ['apple', 'apple', 'google']) {
      const hash = await callback(provider)
      assert.match(hash, /^#auth-token=/)
      const linked = await call('/auth/me', { token: hash.slice('#auth-token='.length) })
      assert.deepEqual(linked, profile)
    }
  })
})
