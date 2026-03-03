'use client'

import ChatPanel from './ChatPanel'
import AgentWorkspace from './AgentWorkspace'

export default function ChatLayout() {
  return (
    <div className="flex h-screen">
      <div className="flex-[3] flex flex-col border-r border-gray-800">
        <ChatPanel />
      </div>
      <div className="flex-[2] flex flex-col">
        <AgentWorkspace />
      </div>
    </div>
  )
}
