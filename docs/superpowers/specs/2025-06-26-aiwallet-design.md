# AIWallet — Product & Architecture Design

> **Superseded:** This document describes an early finance-app pivot. The active product spec is [2025-06-26-promptos-design.md](./2025-06-26-promptos-design.md).

**Status:** Approved for implementation  
**Date:** 2025-06-26  
**Version:** 1.0

---

## Problem Statement

People struggle to understand their spending patterns and make proactive financial decisions. Traditional budgeting apps require manual categorization and offer static reports. AIWallet uses AI to categorize transactions, surface insights, and answer natural-language questions about personal finances.

## Goals (MVP)

1. User can sign up, sign in, and manage a profile
2. User can add, edit, and delete manual transactions
3. AI auto-categorizes transactions and suggests budgets
4. User can chat with an AI assistant about their spending
5. Dashboard shows balance summary, recent transactions, and weekly insights

## Non-Goals (MVP)

- Bank/Plaid integration (Phase 2)
- Multi-currency support
- Shared household accounts
- Investment tracking
- Offline-first sync

---

## Architecture

```
┌─────────────────┐     HTTPS/JSON      ┌─────────────────┐
│  Expo Mobile    │ ◄──────────────────► │  Fastify API    │
│  (React Native) │                      │  (TypeScript)   │
└────────┬────────┘                      └────────┬────────┘
         │                                        │
         │  Expo SecureStore (tokens)             │  Drizzle ORM
         │                                        ▼
         │                               ┌─────────────────┐
         │                               │  PostgreSQL     │
         │                               │  (Neon)         │
         │                               └─────────────────┘
         │                                        │
         │                                        │  Server-side only
         │                                        ▼
         │                               ┌─────────────────┐
         └──────────────────────────────►│  OpenAI API     │
              (no direct AI keys)         │  (via API proxy)│
                                          └─────────────────┘
```

### Monorepo Layout

| Path | Responsibility |
|------|----------------|
| `apps/mobile` | Expo app — UI, navigation, local state, API client |
| `apps/api` | REST API — auth, transactions, AI proxy, business logic |
| `packages/shared` | Zod schemas, TypeScript types, constants shared by both apps |

### Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Mobile framework | Expo (React Native) | Cross-platform, fast iteration, strong agent tooling |
| API framework | Fastify + TypeScript | Lightweight, schema-first, excellent DX |
| Database | PostgreSQL via Neon | Relational data, serverless scaling, MCP integration |
| ORM | Drizzle | Type-safe, SQL-like, lightweight migrations |
| Auth | JWT + refresh tokens | Simple MVP; upgrade to Better Auth in Phase 2 |
| AI | OpenAI via backend proxy | Keys never on device; rate limiting at API layer |
| Monorepo | pnpm workspaces | Shared types, single repo, parallel agent tasks |

---

## Data Model (MVP)

### users
- `id` UUID PK
- `email` unique
- `password_hash`
- `display_name`
- `created_at`, `updated_at`

### categories
- `id` UUID PK
- `user_id` FK (nullable for system defaults)
- `name`, `icon`, `color`
- `is_system` boolean

### transactions
- `id` UUID PK
- `user_id` FK
- `category_id` FK
- `amount` decimal (negative = expense, positive = income)
- `description` text
- `date` date
- `ai_category_confidence` float nullable
- `created_at`, `updated_at`

### budgets
- `id` UUID PK
- `user_id` FK
- `category_id` FK
- `amount` decimal (monthly limit)
- `period` enum: monthly

### chat_messages
- `id` UUID PK
- `user_id` FK
- `role` enum: user | assistant
- `content` text
- `created_at`

---

## API Endpoints (MVP)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Get access + refresh tokens |
| POST | `/auth/refresh` | Refresh access token |
| GET | `/users/me` | Current user profile |
| GET/POST/PATCH/DELETE | `/transactions` | CRUD transactions |
| GET/POST | `/categories` | List/create categories |
| GET/POST/PATCH | `/budgets` | Budget management |
| GET | `/dashboard/summary` | Balance, spend by category, trends |
| POST | `/ai/categorize` | Categorize a transaction description |
| POST | `/ai/chat` | Streaming chat about finances |
| GET | `/ai/insights` | Weekly AI-generated insight |

---

## Mobile Screens (MVP)

1. **Auth** — Login, Register
2. **Dashboard** — Balance card, spending chart, insight card
3. **Transactions** — List with filters, add/edit modal
4. **Budgets** — Category budget bars with progress
5. **AI Chat** — Conversation UI with suggested prompts
6. **Settings** — Profile, sign out

---

## Agentic Build Phases

| Phase | Scope | Plan File |
|-------|-------|-----------|
| 0 — Foundation | Monorepo, tooling, CI skeleton | `2025-06-26-aiwallet-foundation.md` |
| 1 — Auth & DB | Schema, migrations, auth endpoints, mobile auth screens | `2025-06-26-aiwallet-auth.md` (next) |
| 2 — Transactions | CRUD API + mobile transaction flows | TBD |
| 3 — Dashboard | Summary API + dashboard UI | TBD |
| 4 — AI Features | Categorization, chat, insights | TBD |
| 5 — Polish | Error states, loading, tests, App Store prep | TBD |

Each phase is implemented via **subagent-driven development**: one subagent per task, spec review, then code quality review.

---

## Security

- Passwords hashed with bcrypt (cost 12)
- JWT access tokens: 15 min expiry; refresh tokens: 7 days
- All endpoints except `/auth/*` require Bearer token
- AI API keys stored in server env only
- Input validated with Zod on both client and server
- Rate limit `/ai/*` endpoints: 20 req/min per user

---

## Testing Strategy

| Layer | Tool | Coverage Target |
|-------|------|-----------------|
| API unit | Vitest | Services, utilities |
| API integration | Vitest + test DB | All endpoints |
| Mobile unit | Jest + RNTL | Hooks, utilities |
| Mobile E2E | Maestro (Phase 5) | Critical flows |

---

## Environment Variables

```bash
# apps/api/.env
DATABASE_URL=postgresql://...
JWT_SECRET=...
OPENAI_API_KEY=...
PORT=3001

# apps/mobile/.env
EXPO_PUBLIC_API_URL=http://localhost:3001
```
