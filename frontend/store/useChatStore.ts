'use client'

import { create } from 'zustand'
import { submitChat, cancelSession } from '@/lib/api'
import { connectToStream } from '@/lib/sse'
import type { Message, AgentInfo, AgentMessageItem, SSEEvent } from '@/types/sse.types'

interface ChatStore {
  sessionId: string | null
  conversationHistory: Message[]
  mode: 'idle' | 'thinking' | 'direct' | 'team' | 'done'
  routingReason: string | null
  agents: Map<string, AgentInfo>
  agentMessages: AgentMessageItem[]
  streamingContent: string
  isStreaming: boolean

  submitMessage: (text: string) => Promise<void>
  cancelStream: () => void
  resetSession: () => void
  _handleSSEEvent: (event: SSEEvent) => void
  _cleanupStream: (() => void) | null
}

export const useChatStore = create<ChatStore>((set, get) => ({
  sessionId: null,
  conversationHistory: [],
  mode: 'idle',
  routingReason: null,
  agents: new Map(),
  agentMessages: [],
  streamingContent: '',
  isStreaming: false,
  _cleanupStream: null,

  submitMessage: async (text: string) => {
    const state = get()
    const userMessage: Message = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    }

    set({
      conversationHistory: [...state.conversationHistory, userMessage],
      mode: 'thinking',
      isStreaming: true,
      agents: new Map(),
      agentMessages: [],
      streamingContent: '',
      routingReason: null,
    })

    try {
      const updatedState = get()
      const response = await submitChat({
        message: text,
        sessionId: updatedState.sessionId,
        conversationHistory: updatedState.conversationHistory.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      })

      set({ sessionId: response.sessionId })

      const cleanup = connectToStream(
        response.streamUrl,
        get()._handleSSEEvent,
        () => {
          set({ isStreaming: false, mode: 'done' })
        }
      )

      set({ _cleanupStream: cleanup })
    } catch (err) {
      console.error('Failed to submit chat:', err)
      set({ isStreaming: false, mode: 'done' })
    }
  },

  cancelStream: () => {
    const state = get()
    if (state.sessionId) {
      cancelSession(state.sessionId)
    }
    if (state._cleanupStream) {
      state._cleanupStream()
    }
    set({ isStreaming: false, _cleanupStream: null })
  },

  resetSession: () => {
    const state = get()
    if (state._cleanupStream) {
      state._cleanupStream()
    }
    set({
      sessionId: null,
      conversationHistory: [],
      mode: 'idle',
      routingReason: null,
      agents: new Map(),
      agentMessages: [],
      streamingContent: '',
      isStreaming: false,
      _cleanupStream: null,
    })
  },

  _handleSSEEvent: (event: SSEEvent) => {
    const state = get()

    switch (event.type) {
      case 'routing_decision':
        set({ mode: event.mode, routingReason: event.reasoning })
        break

      case 'direct_chunk':
        set({ streamingContent: state.streamingContent + event.content })
        break

      case 'team_formed': {
        const newAgents = new Map<string, AgentInfo>()
        for (const agent of event.agents) {
          newAgents.set(agent.id, {
            id: agent.id,
            role: agent.role,
            task: agent.task,
            status: 'spawned',
          })
        }
        set({ agents: newAgents })
        break
      }

      case 'agent_spawned': {
        const agents = new Map(state.agents)
        const existing = agents.get(event.agentId)
        if (existing) {
          agents.set(event.agentId, { ...existing, status: 'spawned' })
        } else {
          agents.set(event.agentId, {
            id: event.agentId,
            role: event.role,
            task: event.task,
            status: 'spawned',
          })
        }
        set({ agents })
        break
      }

      case 'agent_message':
        set({
          agentMessages: [
            ...state.agentMessages,
            {
              from: event.from,
              to: event.to,
              content: event.content,
              timestamp: event.timestamp,
            },
          ],
        })
        break

      case 'agent_chunk': {
        const agents = new Map(state.agents)
        const agent = agents.get(event.agentId)
        if (agent) {
          agents.set(event.agentId, {
            ...agent,
            status: 'working',
            output: (agent.output || '') + event.content,
          })
          set({ agents })
        }
        break
      }

      case 'agent_complete': {
        const agents = new Map(state.agents)
        const agent = agents.get(event.agentId)
        if (agent) {
          agents.set(event.agentId, {
            ...agent,
            status: 'complete',
            output: event.summary,
          })
          set({ agents })
        }
        break
      }

      case 'synthesis_chunk':
        set({ streamingContent: state.streamingContent + event.content })
        break

      case 'done': {
        const assistantMessage: Message = {
          role: 'assistant',
          content: event.finalResponse,
          timestamp: new Date().toISOString(),
        }
        set({
          conversationHistory: [...state.conversationHistory, assistantMessage],
          streamingContent: '',
          isStreaming: false,
          mode: 'done',
        })
        if (state._cleanupStream) {
          state._cleanupStream()
          set({ _cleanupStream: null })
        }
        break
      }

      case 'error':
        set({ isStreaming: false, mode: 'done' })
        break
    }
  },
}))
