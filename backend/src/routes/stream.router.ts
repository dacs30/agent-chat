import { Router } from 'express'
import { SessionService } from '../services/session.service'
import { SseService } from '../services/sse.service'

export function createStreamRouter(sessionService: SessionService, sseService: SseService): Router {
  const router = Router()

  router.get('/:sessionId', (req, res) => {
    const { sessionId } = req.params
    const session = sessionService.getSession(sessionId)

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    sseService.registerConnection(sessionId, res)

    req.on('close', () => {
      sseService.removeConnection(sessionId, res)
    })
  })

  return router
}
