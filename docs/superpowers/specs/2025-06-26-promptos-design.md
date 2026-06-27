# PromptOS Design Spec

**Product:** Intelligent AI router mobile app  
**Date:** 2025-06-26

## Core Flow

User submits prompt → classifier detects intent → router selects model from **owned tools only** → optimizer compresses prompt → executor streams response → usage logged to Firestore.

## Tech Stack

- Mobile: Expo 56 + NativeWind + Zustand + bottom sheets
- API: Express + TypeScript
- DB: Firebase Firestore
- Auth: Firebase Auth (dev mode without Firebase)

## Security

- API keys AES-256-GCM encrypted server-side
- Firestore rules block client access to apiKeys
- Rate limit: 100 prompts/day
- Agent irreversible steps require approval

## UI

Single command center surface with bottom sheet navigation (Tools, Spend, Agent, Settings).
