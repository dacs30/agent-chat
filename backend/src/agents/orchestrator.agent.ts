import { v4 as uuidv4 } from 'uuid'
import { BaseAgent } from './base.agent'
import { SpecialistAgent } from './specialist.agent'
import { SynthesizerAgent } from './synthesizer.agent'
import { SseService } from '../services/sse.service'
import { MessageBus } from '../services/message-bus.service'
import { AgentRole } from '../types/agent.types'
import { config } from '../config'

interface PlannedTask {
  id: string
  role: AgentRole
  description: string
  dependsOn: string[] // task IDs (not roles)
}

interface TaskState {
  task: PlannedTask
  agentId: string
  status: 'pending' | 'dispatched' | 'complete'
  output: string
}

const ORCHESTRATOR_SYSTEM_PROMPT = `You are an orchestrator. Plan which specialist agents are needed and their task dependencies.
Available roles: researcher, coder, writer, analyst, reviewer, coordinator.
Assign each task a unique ID (e.g. "task-1", "task-2") and use those IDs in dependsOn.
Tasks with no dependencies start immediately in parallel. Create a minimal effective team.`

export class OrchestratorAgent extends BaseAgent {
  constructor(sessionId: string, sseService: SseService, bus: MessageBus) {
    super('orchestrator', sessionId, sseService, bus)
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

    // Step 1: Plan the task graph
    const planResponse = await client.messages.create({
      model: config.model,
      max_tokens: 2048,
      system: ORCHESTRATOR_SYSTEM_PROMPT,
      messages,
      tools: [
        {
          name: 'create_plan',
          description: 'Plan the specialist agents and their task dependencies.',
          input_schema: {
            type: 'object' as const,
            properties: {
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', description: 'Unique task ID like "task-1"' },
                    role: {
                      type: 'string',
                      enum: ['researcher', 'coder', 'writer', 'analyst', 'reviewer', 'coordinator'],
                    },
                    description: { type: 'string', description: 'What this agent should do' },
                    dependsOn: {
                      type: 'array',
                      items: { type: 'string' },
                      description: 'Task IDs that must complete before this one can start',
                    },
                  },
                  required: ['id', 'role', 'description', 'dependsOn'],
                },
              },
            },
            required: ['tasks'],
          },
        },
      ],
      tool_choice: { type: 'tool', name: 'create_plan' },
    })

    if (abortSignal.aborted) return

    const toolBlock = planResponse.content.find((b) => b.type === 'tool_use')
    if (!toolBlock || toolBlock.type !== 'tool_use') {
      this.emit({ type: 'error', message: 'Orchestrator failed to create a plan' })
      return
    }

    const plan = toolBlock.input as { tasks: PlannedTask[] }

    // Step 2: Build task state map and spawn all agents upfront (they start idle)
    const taskStates = new Map<string, TaskState>()
    const agentTeam: Array<{ id: string; role: string; task: string }> = []

    for (const task of plan.tasks) {
      const agentId = `${task.role}-${uuidv4().slice(0, 6)}`
      taskStates.set(task.id, { task, agentId, status: 'pending', output: '' })
      agentTeam.push({ id: agentId, role: task.role, task: task.description })
    }

    this.emit({ type: 'team_formed', agents: agentTeam })
    if (abortSignal.aborted) return

    // Spawn all agent loops — they idle until a TASK message arrives
    const agentRunPromises: Promise<void>[] = []

    for (const state of taskStates.values()) {
      const agent = new SpecialistAgent(
        state.agentId,
        state.task.role,
        this.sessionId,
        this.sseService,
        this.bus
      )
      this.emit({ type: 'agent_spawned', agentId: state.agentId, role: state.task.role, task: state.task.description })
      agentRunPromises.push(agent.run(abortSignal))
    }

    // Wake orchestrator on abort so it doesn't hang in receive()
    const onAbort = () => this.wakeUp('ABORT')
    abortSignal.addEventListener('abort', onAbort)

    try {
      // Step 3: Dispatch all tasks with no dependencies immediately (they run in parallel)
      this.dispatchReady(taskStates)

      // Step 4: As agents complete, dispatch newly-unblocked tasks
      let remaining = taskStates.size

      while (remaining > 0 && !abortSignal.aborted) {
        const msg = await this.receive()

        if (abortSignal.aborted || msg.content === 'ABORT') break
        if (!msg.content.startsWith('DONE:')) continue

        const { taskId, output } = JSON.parse(msg.content.slice(5)) as {
          taskId: string
          output: string
        }

        const state = [...taskStates.values()].find((s) => s.task.id === taskId)
        if (!state) continue

        state.status = 'complete'
        state.output = output
        remaining--

        this.emit({
          type: 'agent_complete',
          agentId: state.agentId,
          summary: output.slice(0, 200) + (output.length > 200 ? '...' : ''),
        })

        // Dispatch any tasks whose dependencies are now all complete
        this.dispatchReady(taskStates)
      }
    } finally {
      abortSignal.removeEventListener('abort', onAbort)
    }

    if (abortSignal.aborted) return

    // Step 5: Shut down all agent loops
    for (const state of taskStates.values()) {
      this.bus.deliver('orchestrator', state.agentId, 'SHUTDOWN')
    }
    await Promise.all(agentRunPromises)

    // Step 6: Synthesize
    const outputs: Record<string, string> = {}
    for (const state of taskStates.values()) {
      const key = `${state.task.role} (${state.task.id})`
      outputs[key] = state.output
    }

    const synthesizer = new SynthesizerAgent('synthesizer', this.sessionId, this.sseService, this.bus)
    await synthesizer.run(message, outputs, abortSignal)
  }

  private dispatchReady(taskStates: Map<string, TaskState>): void {
    for (const state of taskStates.values()) {
      if (state.status !== 'pending') continue

      const allDepsComplete = state.task.dependsOn.every((depId) => {
        const dep = taskStates.get(depId)
        return dep?.status === 'complete'
      })

      if (!allDepsComplete) continue

      state.status = 'dispatched'

      // Build context from completed dependency outputs
      const context = state.task.dependsOn
        .map((depId) => {
          const dep = taskStates.get(depId)
          return dep ? `[${dep.task.role} — ${dep.task.id}]:\n${dep.output}` : null
        })
        .filter(Boolean)
        .join('\n\n---\n\n')

      // Emit visible task assignment in the workspace panel
      this.emit({
        type: 'agent_message',
        from: 'orchestrator',
        to: state.agentId,
        content: state.task.description + (context ? `\n\nContext provided from ${state.task.dependsOn.join(', ')}.` : ''),
        timestamp: new Date().toISOString(),
      })

      // Deliver structured task payload to the agent
      this.send(state.agentId, `TASK:${JSON.stringify({
        taskId: state.task.id,
        description: state.task.description,
        context,
      })}`)
    }
  }
}
