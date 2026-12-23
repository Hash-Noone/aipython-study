import type { Progress } from './progress'

const base = import.meta.env.VITE_API_URL || ''
const tokenKey = 'aipython-studio-token-v1'
export const themeKey = 'aipython-studio-theme-v1'
export type Theme = 'dark' | 'light'

export interface User {
  id: number
  email: string
  name: string
  username: string | null
  emailVerified: boolean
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
export interface AuthProviders { google: boolean; apple: boolean; emailOtp: boolean }
export type OAuthProvider = 'google' | 'apple'
export type OtpPurpose = 'login' | 'verify'
export interface LeaderboardEntry {
  rank: number
  username: string
  score: number
  completedChapters: number
  loginStreak: number
  longestLoginStreak: number
}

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

export function signIn(mode: 'register' | 'login', input: { email: string; password: string; name?: string; username?: string }) {
  return request<Profile & { token: string }>('/auth/' + mode, { method: 'POST', body: JSON.stringify(input) })
}

export function getAuthProviders(signal: AbortSignal) {
  return request<AuthProviders>('/auth/providers', { signal })
}

export function requestOtp(email: string, purpose: OtpPurpose, token?: string) {
  return request<{ ok: true }>('/auth/otp/request', { method: 'POST', token, body: JSON.stringify({ email, purpose }) })
}

export function verifyOtp(email: string, code: string, purpose: OtpPurpose, token?: string) {
  return request<Profile & { token: string }>('/auth/otp/verify', { method: 'POST', token, body: JSON.stringify({ email, code, purpose }) })
}

export function updateUsername(token: string, username: string) {
  return request<{ user: User }>('/auth/username', { method: 'PUT', token, body: JSON.stringify({ username }) })
}

export function getLeaderboard(signal: AbortSignal) {
  return request<{ leaderboard: LeaderboardEntry[] }>('/leaderboard', { signal })
}

export function oauthUrl(provider: OAuthProvider) {
  return base + '/api/auth/oauth/' + provider
}

export const usernamePattern = '[A-Za-z0-9_\\-]{3,24}'
export const usernameHint = '3–24 letters, numbers, underscores, or hyphens.'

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
