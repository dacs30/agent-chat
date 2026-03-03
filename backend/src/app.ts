import express from 'express'
import cors from 'cors'
import { config } from './config'
import { createChatRouter } from './routes/chat.router'
import { createStreamRouter } from './routes/stream.router'
import { SseService } from './services/sse.service'
import { SessionService } from './services/session.service'

export function createApp() {
  const app = express()

  app.use(cors({ origin: config.corsOrigin }))
  app.use(express.json())

  const sseService = new SseService()
  const sessionService = new SessionService()

  app.use('/api/chat', createChatRouter(sessionService, sseService))
  app.use('/api/stream', createStreamRouter(sessionService, sseService))

  return app
}
