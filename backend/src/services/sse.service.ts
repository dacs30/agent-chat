import { Response } from 'express'
import { SSEEvent } from '../types/sse.types'

export class SseService {
  private connections = new Map<string, Set<Response>>()
  private buffers = new Map<string, SSEEvent[]>()

  registerConnection(sessionId: string, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()

    // Replay buffered events
    const buffer = this.buffers.get(sessionId) || []
    for (const event of buffer) {
      res.write(`data: ${JSON.stringify(event)}\n\n`)
    }

    if (!this.connections.has(sessionId)) {
      this.connections.set(sessionId, new Set())
    }
    this.connections.get(sessionId)!.add(res)
  }

  emitEvent(sessionId: string, event: SSEEvent): void {
    // Buffer the event (keep last 100)
    if (!this.buffers.has(sessionId)) {
      this.buffers.set(sessionId, [])
    }
    const buffer = this.buffers.get(sessionId)!
    buffer.push(event)
    if (buffer.length > 100) {
      buffer.shift()
    }

    // Write to all active connections
    const connections = this.connections.get(sessionId)
    if (connections) {
      const data = `data: ${JSON.stringify(event)}\n\n`
      for (const res of connections) {
        res.write(data)
      }
    }
  }

  removeConnection(sessionId: string, res: Response): void {
    const connections = this.connections.get(sessionId)
    if (connections) {
      connections.delete(res)
      if (connections.size === 0) {
        this.connections.delete(sessionId)
      }
    }
  }
}
