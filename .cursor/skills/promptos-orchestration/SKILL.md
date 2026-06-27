---
name: promptos-orchestration
description: Orchestrates PromptOS full-stack development. Use when starting work on PromptOS, picking build phases, coordinating subagents, or when the user asks about project structure or next steps.
---

# PromptOS Orchestration

## Start Here

1. Read `AGENTS.md`
2. Read `docs/superpowers/specs/2025-06-26-promptos-design.md`
3. Invoke domain skill from `.cursor/skills/`

## Verification

```bash
pnpm test && pnpm lint
curl http://localhost:3001/health
```

## Expo Go

`EXPO_PUBLIC_API_URL` must use LAN IP for physical devices.
