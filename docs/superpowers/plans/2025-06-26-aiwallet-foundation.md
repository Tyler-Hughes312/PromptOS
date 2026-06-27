# AIWallet Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaffold the monorepo with working mobile and API shells, shared types, database connection, and dev tooling so Phase 1 (Auth) can begin immediately.

**Architecture:** pnpm workspace monorepo with `apps/mobile` (Expo), `apps/api` (Fastify), and `packages/shared` (Zod schemas + types). Drizzle ORM connects API to Neon PostgreSQL.

**Tech Stack:** Expo 52, Fastify 5, Drizzle ORM, PostgreSQL (Neon), TypeScript 5, Vitest, Zod

---

## File Map

```
AIWallet/
├── package.json                 # Root scripts: dev, build, test, lint
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── apps/
│   ├── mobile/
│   │   ├── app/                 # Expo Router screens
│   │   ├── src/lib/api.ts       # API client
│   │   └── package.json
│   └── api/
│       ├── src/
│       │   ├── index.ts         # Server entry
│       │   ├── db/schema.ts     # Drizzle schema
│       │   ├── db/index.ts      # DB connection
│       │   └── routes/health.ts
│       ├── drizzle.config.ts
│       └── package.json
└── packages/
    └── shared/
        ├── src/index.ts
        ├── src/schemas/health.ts
        └── package.json
```

---

### Task 1: Root Monorepo Tooling

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.env.example`

- [ ] **Step 1: Create pnpm workspace config**

`pnpm-workspace.yaml`:
```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 2: Create root package.json**

```json
{
  "name": "aiwallet",
  "private": true,
  "scripts": {
    "dev": "pnpm -r --parallel dev",
    "dev:api": "pnpm --filter @aiwallet/api dev",
    "dev:mobile": "pnpm --filter @aiwallet/mobile dev",
    "build": "pnpm -r build",
    "test": "pnpm -r test",
    "lint": "pnpm -r lint",
    "db:generate": "pnpm --filter @aiwallet/api db:generate",
    "db:migrate": "pnpm --filter @aiwallet/api db:migrate"
  },
  "engines": {
    "node": ">=20"
  }
}
```

- [ ] **Step 3: Create tsconfig.base.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 4: Run pnpm install at root**

Run: `pnpm install`  
Expected: Creates lockfile, no errors

---

### Task 2: Shared Package

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/schemas/health.ts`

- [ ] **Step 1: Create shared package.json**

```json
{
  "name": "@aiwallet/shared",
  "version": "0.0.1",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: Create health schema**

`packages/shared/src/schemas/health.ts`:
```typescript
import { z } from "zod";

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  version: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
```

- [ ] **Step 3: Export from index**

`packages/shared/src/index.ts`:
```typescript
export * from "./schemas/health";
```

- [ ] **Step 4: Verify types compile**

Run: `pnpm --filter @aiwallet/shared lint`  
Expected: PASS (no errors)

---

### Task 3: API Shell

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/src/index.ts`, `apps/api/src/routes/health.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/index.ts`, `apps/api/drizzle.config.ts`

- [ ] **Step 1: Create API package.json**

```json
{
  "name": "@aiwallet/api",
  "version": "0.0.1",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "lint": "tsc --noEmit",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate"
  },
  "dependencies": {
    "@aiwallet/shared": "workspace:*",
    "@fastify/cors": "^10.0.0",
    "dotenv": "^16.4.0",
    "drizzle-orm": "^0.38.0",
    "fastify": "^5.2.0",
    "postgres": "^3.4.0",
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "drizzle-kit": "^0.30.0",
    "tsx": "^4.19.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: Create health route**

`apps/api/src/routes/health.ts`:
```typescript
import { FastifyPluginAsync } from "fastify";
import { HealthResponseSchema } from "@aiwallet/shared";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => {
    return HealthResponseSchema.parse({
      status: "ok",
      version: "0.0.1",
      timestamp: new Date().toISOString(),
    });
  });
};
```

- [ ] **Step 3: Create server entry**

`apps/api/src/index.ts`:
```typescript
import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { healthRoutes } from "./routes/health.js";

const app = Fastify({ logger: true });
const port = Number(process.env.PORT ?? 3001);

await app.register(cors, { origin: true });
await app.register(healthRoutes);

try {
  await app.listen({ port, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
```

- [ ] **Step 4: Create placeholder Drizzle schema**

`apps/api/src/db/schema.ts`:
```typescript
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

- [ ] **Step 5: Verify API starts**

Run: `pnpm --filter @aiwallet/api dev`  
Run: `curl http://localhost:3001/health`  
Expected: `{"status":"ok","version":"0.0.1","timestamp":"..."}`

---

### Task 4: Mobile Shell

**Files:**
- Create: Expo app via `create-expo-app`, configure Expo Router, API client

- [ ] **Step 1: Scaffold Expo app**

Run from repo root:
```bash
cd apps && npx create-expo-app@latest mobile --template tabs
```

- [ ] **Step 2: Rename package in apps/mobile/package.json**

Set `"name": "@aiwallet/mobile"`

- [ ] **Step 3: Add shared dependency**

In `apps/mobile/package.json` add:
```json
"@aiwallet/shared": "workspace:*"
```

- [ ] **Step 4: Create API client**

`apps/mobile/src/lib/api.ts`:
```typescript
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

export async function checkHealth() {
  const res = await fetch(`${API_URL}/health`);
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}
```

- [ ] **Step 5: Verify mobile starts**

Run: `pnpm --filter @aiwallet/mobile dev`  
Expected: Expo dev server starts, app loads in simulator

---

### Task 5: Integration Smoke Test

- [ ] **Step 1: Write API health test**

`apps/api/src/routes/health.test.ts`:
```typescript
import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { healthRoutes } from "./health";

describe("GET /health", () => {
  it("returns ok status", async () => {
    const app = Fastify();
    await app.register(healthRoutes);
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).status).toBe("ok");
    await app.close();
  });
});
```

- [ ] **Step 2: Run tests**

Run: `pnpm --filter @aiwallet/api test`  
Expected: PASS

---

## Next Phase

After foundation is complete, proceed to **Phase 1 — Auth & DB** using skill `aiwallet-orchestration` and plan `2025-06-26-aiwallet-auth.md` (to be written).
