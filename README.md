# PromptOS

Intelligent AI router — detects intent, routes prompts only through AI tools you own, optimizes tokens, and runs autonomous browser agents.

## Quick Start

```bash
pnpm install
cp .env.example apps/api/.env
cp .env.example apps/mobile/.env
# .env and .env.production stay local. Do not commit them.

# Start API + Expo
pnpm dev
```

### Expo Go on Device

1. Set `EXPO_PUBLIC_API_URL` to your computer's LAN IP (e.g. `http://192.168.1.100:3001`)
2. Run `pnpm dev:mobile` and scan QR code with Expo Go

### Dev Mode (no Firebase)

Without `FIREBASE_SERVICE_ACCOUNT_JSON`, the API accepts `Bearer dev:dev-user`. Tap "Continue in Dev Mode" on the login screen.

## Architecture

- **Mobile:** Expo + command center UI + bottom sheets
- **API:** Express with classifier → router → optimizer → executor pipeline
- **Storage:** Firestore (encrypted API keys server-side only)

## Connect a Tool

1. Open Tools sheet (bottom dock)
2. Expand a provider card
3. Paste API key → Test & Connect

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/route` | Route prompt (SSE stream) |
| POST | `/api/subscriptions/connect` | Connect AI tool |
| GET | `/api/subscriptions` | List connected tools |
| POST | `/api/agent/plan` | Create agent plan |
| POST | `/api/agent/execute` | Execute agent (SSE) |
| GET | `/api/analytics/spend` | Spend analytics |

## Deploy

```bash
# Railway / Render
docker build -t promptos-api .
docker run -p 3001:3001 --env-file apps/api/.env promptos-api

# Firestore rules
firebase deploy --only firestore:rules
```

## Agentic Development

See [AGENTS.md](AGENTS.md) and `.cursor/skills/` for AI-agent build workflows.
