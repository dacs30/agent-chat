export type AgentRole = 'researcher' | 'coder' | 'writer' | 'analyst' | 'reviewer' | 'coordinator'
export type AgentStatus = 'spawned' | 'working' | 'complete' | 'error'

export interface AgentInfo {
  id: string
  role: AgentRole
  task: string
  status: AgentStatus
  output?: string
}
