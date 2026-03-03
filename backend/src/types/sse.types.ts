export type SSEEvent =
  | { type: 'routing_decision'; mode: 'direct' | 'team'; reasoning: string }
  | { type: 'direct_chunk'; content: string }
  | { type: 'team_formed'; agents: Array<{ id: string; role: string; task: string }> }
  | { type: 'agent_spawned'; agentId: string; role: string; task: string }
  | { type: 'agent_message'; from: string; to: string; content: string; timestamp: string }
  | { type: 'agent_chunk'; agentId: string; content: string }
  | { type: 'agent_complete'; agentId: string; summary: string }
  | { type: 'synthesis_chunk'; content: string }
  | { type: 'done'; finalResponse: string }
  | { type: 'error'; message: string }
