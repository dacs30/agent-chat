import Anthropic from '@anthropic-ai/sdk'
import { SseService } from '../services/sse.service'
import { MessageBus, BusMessage } from '../services/message-bus.service'
import { SSEEvent } from '../types/sse.types'
import { config } from '../config'

class AsyncQueue<T> {
  private items: T[] = []
  private waiters: ((value: T) => void)[] = []

  push(item: T): void {
    const waiter = this.waiters.shift()
    if (waiter) {
      waiter(item)
    } else {
      this.items.push(item)
    }
  }

  async pop(): Promise<T> {
    const item = this.items.shift()
    if (item !== undefined) return item
    return new Promise((resolve) => this.waiters.push(resolve))
  }

  // Wake all blocked waiters — used for abort/shutdown
  flush(value: T): void {
    this.items = []
    const pending = this.waiters.splice(0)
    for (const w of pending) w(value)
  }
}

export abstract class BaseAgent {
  protected agentId: string
  protected sessionId: string
  protected sseService: SseService
  protected bus: MessageBus
  private queue: AsyncQueue<BusMessage>

  constructor(agentId: string, sessionId: string, sseService: SseService, bus: MessageBus) {
    this.agentId = agentId
    this.sessionId = sessionId
    this.sseService = sseService
    this.bus = bus
    this.queue = new AsyncQueue()
    bus.register(agentId, (msg) => this.queue.push(msg))
  }

  protected emit(event: SSEEvent): void {
    this.sseService.emitEvent(this.sessionId, event)
  }

  // Send a message to another agent via the bus (internal, no SSE)
  protected send(to: string, content: string): void {
    this.bus.deliver(this.agentId, to, content)
  }

  // Wait for the next incoming message
  protected receive(): Promise<BusMessage> {
    return this.queue.pop()
  }

  // Unblock a receive() call — used to wake up idle agents on abort
  protected wakeUp(content: string): void {
    this.queue.flush({
      from: 'system',
      to: this.agentId,
      content,
      timestamp: new Date().toISOString(),
    })
  }

  protected getAnthropicClient(): Anthropic {
    return new Anthropic({ apiKey: config.anthropicApiKey })
  }

  destroy(): void {
    this.bus.unregister(this.agentId)
  }
}
