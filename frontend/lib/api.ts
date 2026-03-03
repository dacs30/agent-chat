const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export interface ChatRequest {
  message: string
  sessionId?: string | null
  conversationHistory: Array<{ role: string; content: string }>
}

export interface ChatResponse {
  sessionId: string
  streamUrl: string
}

export async function submitChat(req: ChatRequest): Promise<ChatResponse> {
  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })
  if (!res.ok) throw new Error(`Chat request failed: ${res.statusText}`)
  return res.json()
}

export async function cancelSession(sessionId: string): Promise<void> {
  await fetch(`${API_URL}/api/chat/${sessionId}`, { method: 'DELETE' })
}
