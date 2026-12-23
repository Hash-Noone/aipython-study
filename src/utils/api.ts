import type { Progress } from './progress'

const base = import.meta.env.VITE_API_URL || ''
const tokenKey = 'aipython-studio-token-v1'
export const themeKey = 'aipython-studio-theme-v1'
export type Theme = 'dark' | 'light'

export interface User {
  id: number
  email: string
  name: string
  loginStreak: number
  longestLoginStreak: number
}
export interface StudyState {
  progress: Progress
  lastLocation: string | null
  quizFilter: string | null
  theme: Theme | null
}
export interface Profile { user: User; state: StudyState | null }
export interface TutorContext { chapterId?: number; chapterTitle?: string; mode?: 'quiz' | 'study'; filename?: string }
export interface TutorMessage { role: 'user' | 'assistant'; content: string }
interface TutorQuestion { message: string; history?: TutorMessage[]; context?: TutorContext; sessionId?: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export function readToken() {
  try { return localStorage.getItem(tokenKey) } catch { return null }
}

export function storeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(tokenKey, token)
    else localStorage.removeItem(tokenKey)
  } catch { /* Storage unavailable. */ }
}

async function request<T>(path: string, { token, body, ...options }: RequestInit & { token?: string } = {}): Promise<T> {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body) headers.set('Content-Type', 'application/json')
  const response = await fetch(base + '/api' + path, { ...options, headers, body })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? 'The study server is unavailable. Try again later.')
  }
  return data
}

export function signIn(mode: 'register' | 'login', input: { email: string; password: string; name?: string }) {
  return request<Profile & { token: string }>('/auth/' + mode, { method: 'POST', body: JSON.stringify(input) })
}

export function getProfile(token: string, signal: AbortSignal) {
  return request<Profile>('/auth/me', { token, signal })
}

export function saveStudyState(token: string, body: string) {
  return request<{ ok: true }>('/state', { token, body, method: 'PUT', keepalive: true })
}

export function askTutor(input: TutorQuestion, signal: AbortSignal) {
  return request<{ reply: string; provider: 'gemini' | 'devin'; sessionId?: string }>(
    '/tutor/ask', { method: 'POST', body: JSON.stringify(input), signal },
  )
}
