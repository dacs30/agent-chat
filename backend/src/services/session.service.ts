import { v4 as uuidv4 } from 'uuid'

export interface SessionState {
  sessionId: string
  conversationHistory: Array<{ role: string; content: string }>
  status: 'processing' | 'done' | 'error' | 'cancelled'
  createdAt: Date
  abortController: AbortController
}

export class SessionService {
  private sessions = new Map<string, SessionState>()

  createSession(conversationHistory?: Array<{ role: string; content: string }>): SessionState {
    const sessionId = uuidv4()
    const session: SessionState = {
      sessionId,
      conversationHistory: conversationHistory || [],
      status: 'processing',
      createdAt: new Date(),
      abortController: new AbortController(),
    }
    this.sessions.set(sessionId, session)
    return session
  }

  getSession(sessionId: string): SessionState | undefined {
    return this.sessions.get(sessionId)
  }

  updateSession(sessionId: string, updates: Partial<Pick<SessionState, 'status' | 'conversationHistory'>>): void {
    const session = this.sessions.get(sessionId)
    if (session) {
      Object.assign(session, updates)
    }
  }

  cancelSession(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.abortController.abort()
      session.status = 'cancelled'
    }
  }

  cleanupOldSessions(maxAgeMs: number = 30 * 60 * 1000): void {
    const now = Date.now()
    for (const [id, session] of this.sessions) {
      if (now - session.createdAt.getTime() > maxAgeMs) {
        this.sessions.delete(id)
      }
    }
  }
}
