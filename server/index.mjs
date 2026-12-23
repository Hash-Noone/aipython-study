import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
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
    ADD COLUMN IF NOT EXISTS last_login_date DATE;
  CREATE TABLE IF NOT EXISTS user_state (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    progress JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_location TEXT,
    quiz_filter TEXT,
    theme TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );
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

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body?.password
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 6 || password.length > 256) return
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

function tokenFor(user) {
  return jwt.sign({}, secret, { algorithm: 'HS256', issuer: 'aipython-studio', subject: String(user.id), expiresIn: '30d' })
}

function authenticate(req, res, next) {
  try {
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1]
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'aipython-studio' })
    req.userId = Number(claims.sub)
    if (!Number.isInteger(req.userId) || req.userId < 1 || req.userId > 2147483647) throw new Error('Invalid subject')
  } catch {
    return res.status(401).json({ error: 'Please sign in.' })
  }
  next()
}

async function getState(id) {
  const { rows } = await pool.query(`
    SELECT progress, last_location AS "lastLocation", quiz_filter AS "quizFilter", theme
    FROM user_state WHERE user_id = $1
  `, [id])
  return rows[0] ?? null
}

async function recordLoginStreak(userId, nowDate) {
  const day = nowDate.toISOString().slice(0, 10)
  const { rows: [user] } = await pool.query(`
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
    WHERE id = $1
    RETURNING id, email, name, login_streak AS "loginStreak", longest_login_streak AS "longestLoginStreak"
  `, [userId, day])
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
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  if (name.length > 100 || name.includes('\0') || email.includes('\0')) {
    return res.status(400).json({ error: 'Enter a valid email and a name of up to 100 characters.' })
  }
  const { rows: [created] } = await pool.query(`
    INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
    ON CONFLICT (email) DO NOTHING RETURNING id
  `, [email, name, await hashPassword(password)])
  if (!created) return res.status(409).json({ error: 'An account already exists for that email.' })
  const user = await recordLoginStreak(created.id, new Date())
  res.status(201).json({ token: tokenFor(user), user, state: null })
})

app.post('/api/auth/login', limitAuth, async (req, res) => {
  const input = credentials(req.body)
  if (!input || input.email.includes('\0')) return res.status(401).json({ error: 'Incorrect email or password.' })
  const { rows: [row] } = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', [input.email])
  if (!await passwordMatches(input.password, row?.password_hash)) return res.status(401).json({ error: 'Incorrect email or password.' })
  const user = await recordLoginStreak(row.id, new Date())
  if (!user) return res.status(401).json({ error: 'Incorrect email or password.' })
  res.json({ token: tokenFor(user), user, state: await getState(user.id) })
})

app.get('/api/auth/me', authenticate, async (req, res) => {
  const user = await recordLoginStreak(req.userId, new Date())
  if (!user) return res.status(401).json({ error: 'Please sign in.' })
  res.json({ user, state: await getState(user.id) })
})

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
  console.error('Request failed', error.code ?? error.name)
  res.status(500).json({ error: 'Something went wrong. Try again later.' })
})

app.listen(Number(PORT ?? 3001), () => console.log('AIPython Studio server is ready.'))
