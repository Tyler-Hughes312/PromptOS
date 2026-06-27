---
name: api-endpoints
description: Builds Express REST API endpoints for PromptOS with SSE streaming, Firebase auth middleware, and Zod validation. Use when creating routes or middleware in apps/api.
---

# PromptOS API Endpoints

## Stack

Express 4 + TypeScript + `@promptos/shared` Zod schemas

## SSE Pattern

```typescript
res.setHeader("Content-Type", "text/event-stream");
res.write(`data: ${JSON.stringify({ type, data })}\n\n`);
```

## Middleware

- `firebaseAuth` on all `/api/*`
- `rateLimit` on `/api/route` (100/day)
