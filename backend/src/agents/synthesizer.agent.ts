import { BaseAgent } from './base.agent'
import { SseService } from '../services/sse.service'
import { MessageBus } from '../services/message-bus.service'
import { config } from '../config'

const SYNTHESIZER_SYSTEM_PROMPT = `You are a synthesis specialist. Combine the outputs from multiple specialist agents into a comprehensive, coherent final response.`

export class SynthesizerAgent extends BaseAgent {
  constructor(agentId: string, sessionId: string, sseService: SseService, bus: MessageBus) {
    super(agentId, sessionId, sseService, bus)
  }

  async run(
    originalMessage: string,
    agentOutputs: Record<string, string>,
    abortSignal: AbortSignal
  ): Promise<void> {
    const client = this.getAnthropicClient()

    const outputSummary = Object.entries(agentOutputs)
      .map(([label, output]) => `[${label}]:\n${output}`)
      .join('\n\n---\n\n')

    const userContent = `Original user request: ${originalMessage}\n\nAgent outputs:\n\n${outputSummary}\n\nPlease synthesize these into a comprehensive final response.`

    const stream = client.messages.stream({
      model: config.model,
      max_tokens: 4096,
      system: SYNTHESIZER_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
    })

    let fullResponse = ''

    for await (const event of stream) {
      if (abortSignal.aborted) {
        stream.abort()
        return
      }
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        fullResponse += event.delta.text
        this.emit({ type: 'synthesis_chunk', content: event.delta.text })
      }
    }

    this.emit({ type: 'done', finalResponse: fullResponse })
  }
}
