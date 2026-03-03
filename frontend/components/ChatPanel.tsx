'use client'

import { useEffect, useRef } from 'react'
import { useChatStore } from '@/store/useChatStore'
import MessageBubble from './MessageBubble'
import ChatInput from './ChatInput'
import ReactMarkdown from 'react-markdown'

export default function ChatPanel() {
  const {
    conversationHistory,
    streamingContent,
    isStreaming,
    mode,
    routingReason,
    submitMessage,
    cancelStream,
  } = useChatStore()

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [conversationHistory, streamingContent])

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 py-4 border-b border-gray-800">
        <h1 className="text-lg font-semibold">Agent Chat</h1>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {conversationHistory.map((msg, i) => (
          <MessageBubble
            key={i}
            role={msg.role}
            content={msg.content}
            timestamp={msg.timestamp}
          />
        ))}

        {isStreaming && streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-gray-800 text-gray-100">
              <div className="prose prose-invert prose-sm max-w-none">
                <ReactMarkdown>{streamingContent}</ReactMarkdown>
              </div>
              <span className="inline-block w-0.5 h-4 bg-blue-400 animate-pulse ml-1" />
            </div>
          </div>
        )}

        {mode === 'thinking' && !streamingContent && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 bg-gray-800 text-gray-400">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-sm">Thinking...</span>
              </div>
            </div>
          </div>
        )}

        {routingReason && (
          <div className="flex justify-start pl-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full ${
                mode === 'direct'
                  ? 'bg-blue-900/50 text-blue-300'
                  : 'bg-purple-900/50 text-purple-300'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {mode === 'direct' ? 'Answering directly' : 'Assembling team...'}
            </span>
          </div>
        )}
      </div>

      <div className="px-6 py-4 border-t border-gray-800">
        <ChatInput
          onSubmit={submitMessage}
          disabled={isStreaming}
          isStreaming={isStreaming}
          onCancel={cancelStream}
        />
      </div>
    </div>
  )
}
