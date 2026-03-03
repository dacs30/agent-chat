import { Router } from 'express'
import { SessionService } from '../services/session.service'
import { SseService } from '../services/sse.service'
import { MessageBus } from '../services/message-bus.service'
import { RouterAgent } from '../agents/router.agent'

export function createChatRouter(sessionService: SessionService, sseService: SseService): Router {
  const router = Router()

  router.post('/', (req, res) => {
    const { message, sessionId: existingSessionId, conversationHistory } = req.body

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'message is required' })
      return
    }

    let session = existingSessionId ? sessionService.getSession(existingSessionId) : undefined

    if (!session) {
      session = sessionService.createSession(conversationHistory)
    }

    const { sessionId } = session

    res.json({
      sessionId,
      streamUrl: `/api/stream/${sessionId}`,
    })

    // Create a fresh MessageBus for this session's agent network
    const bus = new MessageBus()
    const routerAgent = new RouterAgent(sessionId, sseService, bus)
    const history = session.conversationHistory || []

    routerAgent.run(message, history, session.abortController.signal).then(() => {
      sessionService.updateSession(sessionId, { status: 'done' })
      const doneEvents = (sseService as any).buffers?.get(sessionId) || []
      const finalEvent = doneEvents.find((e: any) => e.type === 'done')
      if (finalEvent) {
        history.push({ role: 'user', content: message })
        history.push({ role: 'assistant', content: finalEvent.finalResponse })
        sessionService.updateSession(sessionId, { conversationHistory: history })
      }
    }).catch((err: unknown) => {
      if (err instanceof Error && err.name === 'AbortError') return
      const errorMessage = err instanceof Error ? err.message : 'Unknown error'
      sseService.emitEvent(sessionId, { type: 'error', message: errorMessage })
      sessionService.updateSession(sessionId, { status: 'error' })
    })
  })

  router.delete('/:sessionId', (req, res) => {
    const { sessionId } = req.params
    const session = sessionService.getSession(sessionId)

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    sessionService.cancelSession(sessionId)
    res.json({ status: 'cancelled' })
  })

  return router
}
