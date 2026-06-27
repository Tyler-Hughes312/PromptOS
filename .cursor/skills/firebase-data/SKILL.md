---
name: firebase-data
description: Manages Firebase Auth and Firestore for PromptOS. Use when configuring auth, Firestore rules, data models, or Firebase Admin SDK in apps/api.
---

# Firebase Data

## Collections (under `/users/{uid}/`)

- `apiKeys/{toolId}` — encrypted, server-only
- `subscriptions/{toolId}` — client-readable metadata
- `promptHistory/{promptId}` — routing logs
- `usageEvents/{eventId}` — billing events
- `agentSessions/{sessionId}` — agent state

## Rules

Client can read subscriptions, promptHistory, agentSessions — never apiKeys.

## Mobile

Use `firebase` JS SDK (Expo Go compatible), not `@react-native-firebase`.

## Dev Mode

Without `FIREBASE_SERVICE_ACCOUNT_JSON`, API uses in-memory store + `Bearer dev:dev-user`.
