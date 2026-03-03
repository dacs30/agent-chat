import type { SSEEvent } from '@/types/sse.types'

export type SSEEventHandler = (event: SSEEvent) => void

export function connectToStream(
  streamUrl: string,
  onEvent: SSEEventHandler,
  onError?: (err: Event) => void
): () => void {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  const fullUrl = streamUrl.startsWith('http') ? streamUrl : `${API_URL}${streamUrl}`

  const es = new EventSource(fullUrl)

  es.onmessage = (e: MessageEvent) => {
    try {
      const parsed = JSON.parse(e.data) as SSEEvent
      onEvent(parsed)
    } catch {
      console.error('Failed to parse SSE event:', e.data)
    }
  }

  es.onerror = (err) => {
    onError?.(err)
    es.close()
  }

  return () => es.close()
}
