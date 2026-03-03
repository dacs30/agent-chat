import { BaseAgent } from './base.agent'
import { OrchestratorAgent } from './orchestrator.agent'
import { SseService } from '../services/sse.service'
import { MessageBus } from '../services/message-bus.service'
import { config } from '../config'

const ROUTER_SYSTEM_PROMPT = `You are a routing agent. Decide if this query is simple enough for a direct response or complex enough to require a team.
Use team mode for: multi-step research, complex analysis, tasks requiring multiple expertise areas.
Use direct for: simple questions, conversational exchanges, single-domain tasks.`

export class RouterAgent extends BaseAgent {
  constructor(sessionId: string, sseService: SseService, bus: MessageBus) {
    super('router', sessionId, sseService, bus)
  }

  async run(
    message: string,
    conversationHistory: Array<{ role: string; content: string }>,
    abortSignal: AbortSignal
  ): Promise<void> {
    const client = this.getAnthropicClient()

    const messages = [
      ...conversationHistory.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user' as const, content: message },
    ]

    const routeResponse = await client.messages.create({
      model: config.model,
      max_tokens: 1024,
      system: ROUTER_SYSTEM_PROMPT,
      messages,
      tools: [
        {
          name: 'route_decision',
          description: 'Decide whether to handle this query directly or form a team of specialists.',
          input_schema: {
            type: 'object' as const,
            properties: {
              mode: {
                type: 'string',
                enum: ['direct', 'team'],
                description: 'Whether to respond directly or form a team',
              },
              reasoning: {
                type: 'string',
                description: 'Brief reasoning for the routing decision',
              },
            },
            required: ['mode', 'reasoning'],
          },
        },
      ],
      tool_choice: { type: 'tool', name: 'route_decision' },
    })

    if (abortSignal.aborted) return

    const toolBlock = routeResponse.content.find((b) => b.type === 'tool_use')
    if (!toolBlock || toolBlock.type !== 'tool_use') {
      this.emit({ type: 'error', message: 'Router failed to make a decision' })
      return
    }

    const decision = toolBlock.input as { mode: 'direct' | 'team'; reasoning: string }
    this.emit({ type: 'routing_decision', mode: decision.mode, reasoning: decision.reasoning })

    if (decision.mode === 'direct') {
      await this.handleDirect(messages, abortSignal)
    } else {
      const orchestrator = new OrchestratorAgent(this.sessionId, this.sseService, this.bus)
      await orchestrator.run(message, conversationHistory, abortSignal)
    }
  }

  private async handleDirect(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    abortSignal: AbortSignal
  ): Promise<void> {
    const client = this.getAnthropicClient()

    const stream = client.messages.stream({
      model: config.model,
      max_tokens: 4096,
      messages,
    })

    let fullResponse = ''

    for await (const event of stream) {
      if (abortSignal.aborted) {
        stream.abort()
        return
      }
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        fullResponse += event.delta.text
        this.emit({ type: 'direct_chunk', content: event.delta.text })
      }
    }

    this.emit({ type: 'done', finalResponse: fullResponse })
  }
}
