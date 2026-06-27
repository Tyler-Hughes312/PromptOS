# PromptOS — Agent Orchestration Guide

**PromptOS** is an intelligent AI router mobile app. It classifies user prompts, routes only through AI tools the user has connected, optimizes for token efficiency, and runs autonomous browser agents.

## Stack

| Layer | Tech |
|-------|------|
| Mobile | Expo 54 + Expo Router + NativeWind + Zustand |
| API | Express + TypeScript |
| Database | Firebase Firestore |
| Auth | Firebase Auth |
| Shared | `@promptos/shared` (Zod + types) |

## Commands

```bash
pnpm install
pnpm dev              # API + mobile
pnpm dev:api          # http://localhost:3001
pnpm dev:mobile       # Expo Go
pnpm test
pnpm lint
maestro test apps/mobile/maestro/smoke.yaml  # E2E smoke (requires Maestro CLI)
```

## Build Phases

| Phase | Scope | Status |
|-------|-------|--------|
| 0 | Foundation pivot | Complete |
| 1 | Auth + subscriptions | Complete |
| 2 | Routing + streaming | Complete |
| 3 | All providers + analytics | Complete |
| 4 | Agent system | Complete |
| 5 | Deploy + polish | Complete |

## Agent Workflow

1. Read this file + `docs/superpowers/specs/2025-06-26-promptos-design.md`
2. Invoke skill from `.cursor/skills/`
3. Use subagent-driven-development for multi-task work

## Directory Ownership

| Domain | Path | Skill |
|--------|------|-------|
| Orchestration | Root, docs | `promptos-orchestration` |
| Mobile UI | `apps/mobile/**` | `mobile-ui` |
| API | `apps/api/**` | `api-endpoints` |
| AI Router | `apps/api/src/services/**` | `ai-router` |
| Firebase | `firebase/**` | `firebase-data` |
| Agent | `apps/api/src/services/agent/**` | `agent-system` |

## Security

- API keys encrypted AES-256-GCM server-side only
- Never expose decrypted keys to mobile
- Dev mode: `Bearer dev:dev-user` when Firebase not configured

## Expo Go

Set `EXPO_PUBLIC_API_URL` to your LAN IP (not localhost) when testing on a physical device.
