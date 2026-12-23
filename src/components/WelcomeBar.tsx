import { MessageSquare } from 'lucide-react'
import type { User } from '../utils/api'

export function WelcomeBar({ user, tutorOpen, onOpenTutor }: { user?: User; tutorOpen: boolean; onOpenTutor: () => void }) {
  return <div className="welcome-bar">
    <strong>{user ? 'Good day, ' + (user.username || user.name || user.email) : 'Need help with Python?'}</strong>
    <button className="btn primary" type="button" aria-haspopup="dialog" aria-controls="tutor-chat"
      aria-expanded={tutorOpen} onClick={onOpenTutor}><MessageSquare size={16} /> Ask Tutor</button>
  </div>
}
