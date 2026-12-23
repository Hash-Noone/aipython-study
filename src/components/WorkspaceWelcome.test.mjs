import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false } })
after(() => vite.close())
const { AuthModal } = await vite.ssrLoadModule('/src/components/AuthModal.tsx')
const { WelcomeBar } = await vite.ssrLoadModule('/src/components/WelcomeBar.tsx')

const render = (Component, props) => renderToStaticMarkup(createElement(Component, props))

test('greets signed-in learners by username, with a fallback for legacy profiles', () => {
  const user = { username: 'PythonLearner', name: 'Learner', email: 'learner@example.com' }
  const welcome = (user) => render(WelcomeBar, { user, tutorOpen: false, onOpenTutor() {} })
  assert.match(welcome(user), /Good day, PythonLearner/)
  assert.match(welcome({ ...user, username: null }), /Good day, Learner/)
  assert.match(welcome({ ...user, username: null, name: '' }), /Good day, learner@example\.com/)
})

test('guests see an explicit launcher connected to the tutor popup', () => {
  const html = render(WelcomeBar, { tutorOpen: false, onOpenTutor() {} })
  assert.match(html, /Need help with Python\?/)
  assert.match(html, /aria-haspopup="dialog" aria-controls="tutor-chat" aria-expanded="false"/)
  assert.match(html, /Ask Tutor<\/button>/)
  assert.doesNotMatch(html, /Good day/)
})

test('sign-in starts on Email code and password registration requires a username', () => {
  const auth = { onClose() {}, onSignIn() {} }
  const html = render(AuthModal, auth)
  assert.match(html, /aria-pressed="true">Email code<\/button>/)
  assert.match(html, />Send code<\/button>/)
  assert.doesNotMatch(html, /Continue with|name="password"|name="username"/)
  const signup = render(AuthModal, { ...auth, initialMode: 'register' })
  assert.match(signup, /<input(?=[^>]*name="username")(?=[^>]*required="")[^>]*>/)
})

test('the automatic verification dialog is for the new account email only', () => {
  const html = render(AuthModal, { initialEmail: 'learner@example.com', verificationToken: 'signed-in',
    autoSendCode: true, onClose() {}, onSignIn() {} })
  assert.match(html, />Verify your email<\/h2>/)
  assert.match(html, /<input(?=[^>]*readonly="")(?=[^>]*value="learner@example\.com")[^>]*>/i)
  assert.match(html, /<button[^>]+disabled="">Please wait…<\/button>/)
  assert.doesNotMatch(html, /Password sign-in|Create account/)
})
