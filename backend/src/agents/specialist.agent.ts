import { BaseAgent } from './base.agent'
import { SseService } from '../services/sse.service'
import { MessageBus } from '../services/message-bus.service'
import { AgentRole } from '../types/agent.types'
import { config } from '../config'

const ROLE_PROMPTS: Record<AgentRole, string> = {
  researcher: 'You are a research specialist. Gather and analyze relevant information comprehensively.',
  coder: 'You are a coding specialist. Write clean, efficient, well-documented code.',
  writer: 'You are a writing specialist. Create clear, engaging, well-structured content.',
  analyst: 'You are an analysis specialist. Break down complex problems and identify key insights.',
  reviewer: 'You are a review specialist. Critically evaluate work and suggest improvements.',
  coordinator: 'You are a coordination specialist. Synthesize information and manage workflows.',
}

interface TaskPayload {
  taskId: string
  description: string
  context: string
}

export class SpecialistAgent extends BaseAgent {
  private role: AgentRole

  constructor(
    agentId: string,
    role: AgentRole,
    sessionId: string,
    sseService: SseService,
    bus: MessageBus
  ) {
    super(agentId, sessionId, sseService, bus)
    this.role = role
  }

  // Long-lived actor: idle until a task arrives, then work, then idle again
  async run(abortSignal: AbortSignal): Promise<void> {
    // Wake up if aborted while idle
    const onAbort = () => this.wakeUp('SHUTDOWN')
    abortSignal.addEventListener('abort', onAbort)

    try {
      while (!abortSignal.aborted) {
        const msg = await this.receive()

        if (abortSignal.aborted || msg.content === 'SHUTDOWN') break
        if (!msg.content.startsWith('TASK:')) continue

        const payload: TaskPayload = JSON.parse(msg.content.slice(5))
        const orchestratorId = msg.from

        const output = await this.executeTask(payload, abortSignal)

        if (abortSignal.aborted) break

        // Emit visible SSE back to workspace panel
        this.emit({
          type: 'agent_message',
          from: this.agentId,
          to: orchestratorId,
          content: output.slice(0, 400) + (output.length > 400 ? '...' : ''),
          timestamp: new Date().toISOString(),
        })

        // Report structured completion to orchestrator
        this.send(orchestratorId, `DONE:${JSON.stringify({ taskId: payload.taskId, output })}`)
      }
    } finally {
      abortSignal.removeEventListener('abort', onAbort)
      this.destroy()
    }
  }

  private async executeTask(payload: TaskPayload, abortSignal: AbortSignal): Promise<string> {
    const client = this.getAnthropicClient()

    const userContent = payload.context
      ? `Task: ${payload.description}\n\nContext from other agents:\n${payload.context}`
      : `Task: ${payload.description}`

    const stream = client.messages.stream({
      model: config.model,
      max_tokens: 4096,
      system: ROLE_PROMPTS[this.role],
      messages: [{ role: 'user', content: userContent }],
    })

    let fullOutput = ''

    for await (const event of stream) {
      if (abortSignal.aborted) {
        stream.abort()
        return fullOutput
      }
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        fullOutput += event.delta.text
        this.emit({ type: 'agent_chunk', agentId: this.agentId, content: event.delta.text })
      }
    }

    return fullOutput
  }
}
