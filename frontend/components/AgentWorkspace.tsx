'use client'

import { useEffect, useRef } from 'react'
import { useChatStore } from '@/store/useChatStore'
import AgentStatusList from './AgentStatusList'
import AgentMessage from './AgentMessage'

export default function AgentWorkspace() {
  const { agents, agentMessages } = useChatStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [agentMessages])

  const isEmpty = agents.size === 0 && agentMessages.length === 0

  return (
    <div className="flex flex-col h-full bg-gray-900/50">
      <div className="px-6 py-4 border-b border-gray-800">
        <h2 className="text-lg font-semibold">Agent Workspace</h2>
      </div>

      {isEmpty ? (
        <div className="flex-1 flex items-center justify-center px-8">
          <p className="text-gray-500 text-center text-sm">
            Ask me anything — I'll decide whether to answer directly or assemble a team
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {agents.size > 0 && (
            <div className="px-6 py-4 border-b border-gray-800">
              <AgentStatusList agents={agents} />
            </div>
          )}

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
            {agentMessages.map((msg, i) => (
              <AgentMessage
                key={i}
                from={msg.from}
                to={msg.to}
                content={msg.content}
                timestamp={msg.timestamp}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
