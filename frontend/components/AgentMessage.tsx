'use client'

import { Search, Code, PenTool, BarChart, Eye, GitBranch, Bot } from 'lucide-react'
import ReactMarkdown from 'react-markdown'

const roleIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  researcher: Search,
  coder: Code,
  writer: PenTool,
  analyst: BarChart,
  reviewer: Eye,
  coordinator: GitBranch,
}

const roleColors: Record<string, string> = {
  researcher: 'text-blue-400',
  coder: 'text-green-400',
  writer: 'text-purple-400',
  analyst: 'text-yellow-400',
  reviewer: 'text-orange-400',
  coordinator: 'text-cyan-400',
}

interface AgentMessageProps {
  from: string
  to: string
  content: string
  timestamp: string
}

export default function AgentMessage({ from, to, content, timestamp }: AgentMessageProps) {
  const fromRole = from.toLowerCase()
  const Icon = roleIcons[fromRole] || Bot
  const color = roleColors[fromRole] || 'text-gray-400'
  const time = new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <div className="rounded-lg border border-gray-700 bg-gray-800/50 px-4 py-3">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-3.5 h-3.5 ${color}`} />
        <span className={`text-sm font-medium ${color}`}>{from}</span>
        <span className="text-gray-600 text-xs">-&gt;</span>
        <span className="text-sm text-gray-400">{to}</span>
        <span className="text-xs text-gray-600 ml-auto">{time}</span>
      </div>
      <div className="prose prose-invert prose-xs max-w-none text-sm text-gray-300">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </div>
  )
}
