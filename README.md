# Agent Chat

A chat app where users can talk to a single AI agent or watch it assemble a team of specialists. Agent-to-agent messages stream live in a workspace panel.

## Stack

- **Frontend**: NextJS 14, TypeScript, Tailwind CSS, Zustand
- **Backend**: Node.js, Express, TypeScript, Anthropic SDK
- **Streaming**: Server-Sent Events (SSE)
- **No Redis**: all state is in-memory

## Quick Start

1. Copy `.env.example` to `.env` and add your Anthropic API key:
   ```bash
   cp .env.example .env
   # Edit .env and set ANTHROPIC_API_KEY
   ```

2. Start with Docker Compose:
   ```bash
   docker compose up --build
   ```

3. Open http://localhost:3000

## How It Works

1. You send a message
2. A **Router Agent** decides: answer directly or assemble a team
3. **Direct mode**: streams a response straight to you
4. **Team mode**:
   - An **Orchestrator Agent** plans which specialists are needed
   - Specialists run in parallel batches (researcher, coder, writer, analyst, reviewer, coordinator)
   - Agent-to-agent messages stream live in the right panel
   - A **Synthesizer Agent** combines all outputs into the final response

## Development (without Docker)

### Backend
```bash
cd backend
npm install
ANTHROPIC_API_KEY=your_key npm run dev
```

### Frontend
```bash
cd frontend
npm install
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev
```

## SSE Event Flow

```
routing_decision → direct_chunk* → done
                → team_formed → agent_spawned* → agent_message* → agent_chunk* → agent_complete* → synthesis_chunk* → done
```
