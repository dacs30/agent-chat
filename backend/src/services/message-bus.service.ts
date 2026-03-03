export interface BusMessage {
  from: string
  to: string
  content: string
  timestamp: string
}

type MessageHandler = (msg: BusMessage) => void

export class MessageBus {
  private handlers = new Map<string, MessageHandler>()

  register(agentId: string, handler: MessageHandler): void {
    this.handlers.set(agentId, handler)
  }

  unregister(agentId: string): void {
    this.handlers.delete(agentId)
  }

  deliver(from: string, to: string, content: string): void {
    const handler = this.handlers.get(to)
    if (handler) {
      handler({ from, to, content, timestamp: new Date().toISOString() })
    }
  }
}
