---
name: ai-router
description: Implements PromptOS AI routing — classifier, router, optimizer, executor. Use when working on intent classification, model selection, token optimization, or AI provider streaming in apps/api/src/services.
---

# AI Router

## Pipeline

classify → route (owned tools only) → optimize → execute (SSE)

## Key Rules

- NEVER route to tools user hasn't connected
- Choose cheapest model that handles complexity
- Log usage to Firestore after each call
- Auto-fallback on rate limit via `getFallbackRoute`

## Files

- `services/classifier.ts` — keyword + confidence scoring
- `services/router.ts` — routing matrix per intent
- `services/optimizer.ts` — filler strip, system prompts
- `services/executor.ts` — provider adapters + streaming
