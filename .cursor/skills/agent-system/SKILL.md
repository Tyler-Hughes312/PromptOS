---
name: agent-system
description: Implements PromptOS autonomous browser agent — task planner, Puppeteer, tool caller. Use when working on agent routes, browser automation, or agent UI in apps/mobile.
---

# Agent System

## Flow

1. `POST /api/agent/plan` — LLM decomposes goal into steps
2. User approves steps in `AgentPlanApproval`
3. `POST /api/agent/execute` — SSE step updates
4. Puppeteer runs headless on backend only

## Security

- Irreversible steps require explicit approval
- 5 min session timeout
- Screenshots logged per step
- `--no-sandbox` in Docker (Railway)

## Files

- `services/agent/taskPlanner.ts`
- `services/agent/browserAgent.ts`
- `services/agent/toolCaller.ts`
- `routes/agent.ts`
