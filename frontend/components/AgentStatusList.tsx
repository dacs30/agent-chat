'use client'

import { Search, Code, PenTool, BarChart, Eye, GitBranch, Bot } from 'lucide-react'
import type { AgentInfo, AgentStatus } from '@/types/sse.types'

const roleIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  researcher: Search,
  coder: Code,
  writer: PenTool,
  analyst: BarChart,
  reviewer: Eye,
  coordinator: GitBranch,
}

const statusStyles: Record<AgentStatus, string> = {
  spawned: 'bg-yellow-900/50 text-yellow-300 border-yellow-700',
  working: 'bg-blue-900/50 text-blue-300 border-blue-700',
  complete: 'bg-green-900/50 text-green-300 border-green-700',
  error: 'bg-red-900/50 text-red-300 border-red-700',
}

const statusLabels: Record<AgentStatus, string> = {
  spawned: 'Spawned',
  working: 'Working',
  complete: 'Complete',
  error: 'Error',
}

interface AgentStatusListProps {
  agents: Map<string, AgentInfo>
}

export default function AgentStatusList({ agents }: AgentStatusListProps) {
  const agentList = Array.from(agents.values())

  return (
    <div className="grid grid-cols-2 gap-2">
      {agentList.map((agent) => {
        const Icon = roleIcons[agent.role.toLowerCase()] || Bot
        const style = statusStyles[agent.status]

        return (
          <div
            key={agent.id}
            className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${style}`}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium capitalize truncate">{agent.role}</p>
              <p className="text-xs opacity-70 truncate">{agent.task}</p>
            </div>
            <span className="text-xs flex-shrink-0">
              {statusLabels[agent.status]}
              {agent.status === 'working' && (
                <span className="inline-block w-1 h-1 bg-current rounded-full ml-1 animate-pulse" />
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
