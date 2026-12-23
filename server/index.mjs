import { createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import pg from 'pg'
import { askTutor, TutorError, validateTutorInput } from './tutor.mjs'

const deriveKey = promisify(scrypt)
const { DATABASE_URL, JWT_SECRET, NODE_ENV, PGSSLMODE, PORT, RENDER } = process.env
if (!DATABASE_URL) throw new Error('DATABASE_URL is required')
if ((!JWT_SECRET || Buffer.byteLength(JWT_SECRET) < 32) && NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be at least 32 bytes in production')
}
if (!JWT_SECRET) console.warn('JWT_SECRET is unset; using an ephemeral development secret.')
const secret = JWT_SECRET || randomBytes(32).toString('hex')
const databaseUrl = new URL(DATABASE_URL)
const localDatabase = ['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)
const ssl = PGSSLMODE === 'require' || !localDatabase || NODE_ENV === 'production'
const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl: ssl ? { rejectUnauthorized: databaseUrl.searchParams.get('sslmode') !== 'require' && PGSSLMODE !== 'require' } : undefined,
})
pool.on('error', (error) => console.error('Unexpected PostgreSQL connection error', error.code))
await pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  ALTER TABLE users
    ADD COLUMN IF NOT EXISTS login_streak INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS longest_login_streak INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_login_date DATE,
    ADD COLUMN IF NOT EXISTS username TEXT,
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS auth_version INTEGER NOT NULL DEFAULT 0,
    ALTER COLUMN password_hash DROP NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (LOWER(username)) WHERE username IS NOT NULL;
  CREATE TABLE IF NOT EXISTS user_state (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    progress JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_location TEXT,
    quiz_filter TEXT,
    theme TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS email_otps (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS email_otps_lookup_idx ON email_otps (email, purpose, id DESC);
`)

const app = express()
app.disable('x-powered-by')
if (RENDER === 'true') app.set('trust proxy', 1)
app.use('/api', cors(), express.json({ limit: '64kb' }), (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
const limitAuth = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Too many attempts. Try again in 15 minutes.' } })
const limitTutor = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: 'Too many tutor questions. Try again in 15 minutes.' } })
const userFields = 'id, email, name, username, email_verified AS "emailVerified", login_streak AS "loginStreak", longest_login_streak AS "longestLoginStreak"'
const validUsername = (value) => typeof value === 'string' && /^[a-zA-Z0-9_-]{3,24}$/.test(value)
const usernameError = { error: 'Use 3–24 letters, numbers, underscores, or hyphens for your username.' }

function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (email.length <= 254 && !email.includes('\0') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email
}

function normalizeName(value) {
  const name = typeof value === 'string' ? value.trim() : ''
  return name.length <= 100 && !name.includes('\0') ? name : null
}

function credentials(body) {
  const email = normalizeEmail(body?.email)
  const password = body?.password
  if (!email || typeof password !== 'string' || password.length < 6 || password.length > 256) return
  return { email, password }
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await deriveKey(password, salt, 64)
  return salt + ':' + hash.toString('hex')
}

const dummySalt = randomBytes(16).toString('hex')

async function passwordMatches(password, stored) {
  const [salt, hash] = stored?.split(':') ?? [dummySalt, '00'.repeat(64)]
  const expected = Buffer.from(hash, 'hex')
  const actual = await deriveKey(password, salt, 64)
  return timingSafeEqual(actual, expected) && Boolean(stored)
}

function tokenFor(user, version) {
  return jwt.sign({ version }, secret, { algorithm: 'HS256', issuer: 'aipython-studio', subject: String(user.id), expiresIn: '30d' })
}

async function authenticate(req, res, next) {
  try {
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1]
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'aipython-studio' })
    req.userId = Number(claims.sub)
    req.authVersion = claims.version ?? 0
    if (!Number.isInteger(req.userId) || req.userId < 1 || req.userId > 2147483647) throw new Error('Invalid subject')
  } catch {
    return res.status(401).json({ error: 'Please sign in.' })
  }
  const { rows: [user] } = await pool.query('SELECT auth_version FROM users WHERE id = $1', [req.userId])
  if (!user || user.auth_version !== req.authVersion) return res.status(401).json({ error: 'Please sign in.' })
  next()
}

async function getState(id) {
  const { rows } = await pool.query(`
    SELECT progress, last_location AS "lastLocation", quiz_filter AS "quizFilter", theme
    FROM user_state WHERE user_id = $1
  `, [id])
  return rows[0] ?? null
}

async function recordLoginStreak(userId, nowDate, version, db = pool) {
  const day = nowDate.toISOString().slice(0, 10)
  const { rows: [user] } = await db.query(`
    UPDATE users
    SET login_streak = CASE
          WHEN last_login_date >= $2::date THEN login_streak
          WHEN last_login_date = $2::date - 1 THEN login_streak + 1
          ELSE 1
        END,
        longest_login_streak = GREATEST(longest_login_streak, CASE
          WHEN last_login_date >= $2::date THEN login_streak
          WHEN last_login_date = $2::date - 1 THEN login_streak + 1
          ELSE 1
        END),
        last_login_date = GREATEST(last_login_date, $2::date)
    WHERE id = $1 AND auth_version = $3
    RETURNING ${userFields}
  `, [userId, day, version])
  return user
}

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1')
  res.json({ ok: true })
})

app.post('/api/tutor/ask', limitTutor, async (req, res) => {
  try {
    res.json(await askTutor(validateTutorInput(req.body)))
  } catch (error) {
    if (!(error instanceof TutorError)) throw error
    res.status(error.status).json({ error: error.message })
  }
})

app.post('/api/auth/register', limitAuth, async (req, res) => {
  const input = credentials(req.body)
  if (!input) return res.status(400).json({ error: 'Enter a valid email and a password of 6–256 characters.' })
  const { email, password } = input
  const name = normalizeName(req.body.name)
  if (name === null) {
    return res.status(400).json({ error: 'Enter a valid email and a name of up to 100 characters.' })
  }
  const { username } = req.body
  if (!validUsername(username)) return res.status(400).json(usernameError)
  const { rows: [created] } = await pool.query(`
    INSERT INTO users (email, name, password_hash, username) VALUES ($1, $2, $3, $4)
    ON CONFLICT (email) DO NOTHING RETURNING id, auth_version
  `, [email, name, await hashPassword(password), username])
  if (!created) return res.status(409).json({ error: 'An account already exists for that email.' })
  const user = await recordLoginStreak(created.id, new Date(), created.auth_version)
  if (!user) return res.status(409).json({ error: 'An account already exists for that email.' })
  res.status(201).json({ token: tokenFor(user, created.auth_version), user, state: null })
})

app.post('/api/auth/login', limitAuth, async (req, res) => {
  const input = credentials(req.body)
  if (!input) return res.status(401).json({ error: 'Incorrect email or password.' })
  const { rows: [row] } = await pool.query('SELECT id, password_hash, auth_version FROM users WHERE email = $1', [input.email])
  if (!await passwordMatches(input.password, row?.password_hash)) return res.status(401).json({ error: 'Incorrect email or password.' })
  const user = await recordLoginStreak(row.id, new Date(), row.auth_version)
  if (!user) return res.status(401).json({ error: 'Incorrect email or password.' })
  res.json({ token: tokenFor(user, row.auth_version), user, state: await getState(user.id) })
})

app.get('/api/auth/me', authenticate, async (req, res) => {
  const user = await recordLoginStreak(req.userId, new Date(), req.authVersion)
  if (!user) return res.status(401).json({ error: 'Please sign in.' })
  res.json({ user, state: await getState(user.id) })
})

app.put('/api/auth/username', authenticate, async (req, res) => {
  const username = req.body?.username
  if (!validUsername(username)) return res.status(400).json(usernameError)
  const { rows: [user] } = await pool.query(`
    UPDATE users SET username = $2 WHERE id = $1 AND auth_version = $3 RETURNING ${userFields}
  `, [req.userId, username, req.authVersion])
  if (!user) return res.status(401).json({ error: 'Please sign in.' })
  res.json({ user })
})

app.get('/api/leaderboard', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT u.username, u.login_streak AS "loginStreak", u.longest_login_streak AS "longestLoginStreak",
           totals.score, totals."completedChapters"
    FROM users u
    LEFT JOIN user_state s ON s.user_id = u.id
    CROSS JOIN LATERAL (
      SELECT COALESCE(SUM(CASE WHEN jsonb_typeof(value) = 'number' THEN value::numeric END), 0) AS score,
             COUNT(*)::int AS "completedChapters"
      FROM jsonb_each(CASE WHEN jsonb_typeof(s.progress->'best') = 'object' THEN s.progress->'best' ELSE '{}'::jsonb END)
    ) totals
    WHERE u.username IS NOT NULL
    ORDER BY totals.score DESC, totals."completedChapters" DESC, u.longest_login_streak DESC, u.created_at ASC, u.id ASC
    LIMIT 50
  `)
  res.json({ leaderboard: rows.map((entry, index) => ({
    rank: index + 1, ...entry, score: Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, Number(entry.score))),
  })) })
})

async function transaction(work) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    const result = await work(db)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    db.release()
  }
}

function lockEmail(db, email) {
  return db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 214))', [email])
}

function otpHash(email, purpose, code) {
  return createHmac('sha256', secret).update(JSON.stringify(['email-otp', email, purpose, code])).digest()
}

function verificationSession(req, res, next) {
  if (req.body?.purpose === 'verify') return authenticate(req, res, next)
  next()
}

function otpInput(req) {
  const email = normalizeEmail(req.body?.email)
  const purpose = req.body?.purpose ?? 'login'
  if (email && (purpose === 'login' || purpose === 'verify')) return { email, purpose }
}

async function matchesVerificationSession(db, req, email) {
  const { rowCount } = await db.query('SELECT 1 FROM users WHERE id = $1 AND email = $2 AND auth_version = $3 FOR UPDATE',
    [req.userId, email, req.authVersion])
  return rowCount === 1
}

const verificationError = { error: 'Sign in to the account for this email to verify it.' }

app.post('/api/auth/otp/request', limitAuth, verificationSession, async (req, res) => {
  const input = otpInput(req)
  if (!input) return res.status(400).json({ error: 'Enter a valid email and code purpose.' })
  const { email, purpose } = input
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey && NODE_ENV !== 'test') {
    return res.status(503).json({
      error: 'Email delivery is not configured yet. Set RESEND_API_KEY (and EMAIL_FROM) on the API server.',
      code: 'EMAIL_NOT_CONFIGURED',
    })
  }

  const code = String(randomInt(100000, 1000000))
  const result = await transaction(async (db) => {
    await lockEmail(db, email)
    if (purpose === 'verify' && !await matchesVerificationSession(db, req, email)) return { mismatch: true }
    const { rowCount } = await db.query(`
      SELECT 1 FROM email_otps WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
        AND created_at > NOW() - INTERVAL '1 minute' LIMIT 1
    `, [email, purpose])
    if (rowCount) return { throttled: true }
    await db.query('DELETE FROM email_otps WHERE email = $1 AND expires_at <= NOW()', [email])
    await db.query('UPDATE email_otps SET consumed_at = NOW() WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL', [email, purpose])
    const { rows: [otp] } = await db.query(`
      INSERT INTO email_otps (email, purpose, code_hash, expires_at)
      VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes') RETURNING id
    `, [email, purpose, otpHash(email, purpose, code).toString('hex')])
    return otp
  })
  if (result.mismatch) return res.status(403).json(verificationError)
  if (result.throttled) return res.status(429).json({ error: 'Wait one minute before requesting another code.' })
  if (!apiKey) return res.json({ ok: true, delivery: 'test', devCode: code })

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'AIPython Studio <onboarding@resend.dev>',
      to: [email], subject: 'Your AIPython Studio code',
      text: `Your AIPython Studio code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
    }),
  }).catch(() => null)
  if (!response?.ok) {
    await pool.query('DELETE FROM email_otps WHERE id = $1', [result.id])
    return res.status(502).json({ error: 'Could not send your code. Try again later.' })
  }
  res.json({ ok: true, delivery: 'email' })
})

async function verifiedUser(db, email, name, username, keepPassword = false) {
  // Proof of mailbox ownership must not leave an unverified registrant's password or session active.
  const { rows: [user] } = await db.query(`
    INSERT INTO users (email, name, username, email_verified) VALUES ($1, $2, $3, TRUE)
    ON CONFLICT (email) DO UPDATE SET
      username = COALESCE(users.username, $3),
      email_verified = TRUE,
      auth_version = users.auth_version + CASE WHEN users.email_verified OR $4 THEN 0 ELSE 1 END,
      password_hash = CASE WHEN users.email_verified OR $4 THEN users.password_hash ELSE NULL END
    RETURNING id, auth_version
  `, [email, name, username, keepPassword])
  return user
}

app.post('/api/auth/otp/verify', limitAuth, verificationSession, async (req, res) => {
  const input = otpInput(req)
  const { code, username, name: inputName } = req.body ?? {}
  const name = normalizeName(inputName)
  if (!input || typeof code !== 'string' || !/^\d{6}$/.test(code) || name === null) {
    return res.status(400).json({ error: 'Enter a valid email and a six-digit code.' })
  }
  if (username !== undefined && !validUsername(username)) return res.status(400).json(usernameError)
  const { email, purpose } = input
  const result = await transaction(async (db) => {
    await lockEmail(db, email)
    if (purpose === 'verify' && !await matchesVerificationSession(db, req, email)) return { mismatch: true }
    const { rows: [otp] } = await db.query(`
      SELECT id, code_hash, attempts FROM email_otps
      WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > NOW()
      ORDER BY id DESC LIMIT 1 FOR UPDATE
    `, [email, purpose])
    if (!otp || otp.attempts >= 5) return null
    if (!timingSafeEqual(otpHash(email, purpose, code), Buffer.from(otp.code_hash, 'hex'))) {
      await db.query('UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1', [otp.id])
      return null
    }
    if (username === undefined && purpose === 'login') {
      const { rowCount } = await db.query('SELECT 1 FROM users WHERE email = $1', [email])
      if (!rowCount) return { usernameRequired: true }
    }
    const account = await verifiedUser(db, email, name, username, purpose === 'verify')
    await db.query('UPDATE email_otps SET consumed_at = NOW() WHERE id = $1', [otp.id])
    const user = await recordLoginStreak(account.id, new Date(), account.auth_version, db)
    return { token: tokenFor(user, account.auth_version), user }
  })
  if (result?.mismatch) return res.status(403).json(verificationError)
  if (result?.usernameRequired) return res.status(400).json({
    error: 'Choose a unique username (3–24 letters, numbers, _ or -) to create your account.',
    code: 'USERNAME_REQUIRED',
  })
  if (!result) return res.status(400).json({ error: 'That code is invalid or expired. Check it or request a new code.' })
  res.json({ ...result, state: await getState(result.user.id) })
})

app.get('/api/auth/providers', (_req, res) => res.json({ emailOtp: Boolean(process.env.RESEND_API_KEY) }))

app.get('/api/state', authenticate, async (req, res) => {
  res.json({ state: await getState(req.userId) })
})

function validText(value) {
  return value === null || (typeof value === 'string' && value.length <= 512 && !value.includes('\0'))
}

app.put('/api/state', authenticate, async (req, res) => {
  const { progress, lastLocation, quizFilter, theme } = req.body ?? {}
  if (!progress || typeof progress !== 'object' || Array.isArray(progress) ||
      JSON.stringify(progress).includes('\\u0000') ||
      !validText(lastLocation) || !validText(quizFilter) || ![null, 'dark', 'light'].includes(theme)) {
    return res.status(400).json({ error: 'Invalid study state.' })
  }
  const { rows: [saved] } = await pool.query(`
    INSERT INTO user_state (user_id, progress, last_location, quiz_filter, theme)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id) DO UPDATE SET progress = EXCLUDED.progress,
      last_location = EXCLUDED.last_location, quiz_filter = EXCLUDED.quiz_filter,
      theme = EXCLUDED.theme, updated_at = NOW()
    RETURNING updated_at AS "updatedAt"
  `, [req.userId, progress, lastLocation, quizFilter, theme])
  res.json({ ok: true, updatedAt: saved.updatedAt })
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }))
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const index = fileURLToPath(new URL('../dist/index.html', import.meta.url))
if (existsSync(index)) {
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(index))
}

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Study state is too large.' })
  if (error.code === '23503') return res.status(401).json({ error: 'Please sign in.' })
  if (error.code === '23505' && error.constraint === 'users_username_lower_idx') {
    return res.status(409).json({ error: 'That username is already taken.' })
  }
  console.error('Request failed', error.code ?? error.name)
  res.status(500).json({ error: 'Something went wrong. Try again later.' })
})

app.listen(Number(PORT ?? 3001), () => console.log('AIPython Studio server is ready.'))
