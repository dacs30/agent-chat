'use client'

import { useState, useRef, useCallback, KeyboardEvent } from 'react'
import { Send, X } from 'lucide-react'

interface ChatInputProps {
  onSubmit: (text: string) => void
  disabled: boolean
  isStreaming: boolean
  onCancel: () => void
}

export default function ChatInput({ onSubmit, disabled, isStreaming, onCancel }: ChatInputProps) {
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSubmit(trimmed)
    setText('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [text, disabled, onSubmit])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleInput = () => {
    const el = textareaRef.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = Math.min(el.scrollHeight, 5 * 24) + 'px'
    }
  }

  return (
    <div className="flex items-end gap-2">
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          handleInput()
        }}
        onKeyDown={handleKeyDown}
        placeholder="Type a message..."
        rows={1}
        disabled={disabled}
        className="flex-1 resize-none rounded-xl bg-gray-800 border border-gray-700 px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
      />

      {isStreaming ? (
        <button
          onClick={onCancel}
          className="flex-shrink-0 rounded-xl bg-red-600 hover:bg-red-700 p-3 transition-colors"
          title="Cancel"
        >
          <X className="w-5 h-5" />
        </button>
      ) : (
        <button
          onClick={handleSubmit}
          disabled={!text.trim() || disabled}
          className="flex-shrink-0 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 p-3 transition-colors"
          title="Send"
        >
          <Send className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}
