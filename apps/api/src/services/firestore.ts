import type { ToolId } from "@promptos/shared";
import type { Skill, SkillSource } from "@promptos/shared";
import { TOOL_REGISTRY } from "@promptos/shared";
import { getFirestore } from "../lib/firebase.js";
import { decrypt, encrypt } from "../utils/encryption.js";

export { getRoutableModels } from "@promptos/shared";

export interface StoredApiKey {
  encryptedKey: string;
  iv: string;
  addedAt: string;
  lastValidated: string;
  modelsAvailable: string[];
}

export interface SubscriptionMeta {
  toolId: ToolId;
  name: string;
  isActive: boolean;
  connectedAt: string;
  lastUsedAt?: string;
  modelsAvailable: string[];
  enabledModels?: string[];
}

const devKeyStore = new Map<string, Map<ToolId, StoredApiKey>>();
const devSubStore = new Map<string, Map<ToolId, SubscriptionMeta>>();

interface UsageEventRecord {
  toolId: ToolId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
  timestamp: string;
}

const devUsageStore = new Map<string, UsageEventRecord[]>();
const devAgentSessionStore = new Map<string, Map<string, Record<string, unknown>>>();

function startOfMonthIso(): string {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

function getDevUsageEvents(uid: string, sinceIso?: string): UsageEventRecord[] {
  const events = devUsageStore.get(uid) ?? [];
  if (!sinceIso) return events;
  return events.filter((e) => e.timestamp >= sinceIso);
}

export async function storeLocalTool(
  uid: string,
  modelsAvailable: string[],
): Promise<void> {
  const now = new Date().toISOString();
  const meta: SubscriptionMeta = {
    toolId: "local_llama",
    name: TOOL_REGISTRY.local_llama.name,
    isActive: true,
    connectedAt: now,
    modelsAvailable,
    enabledModels: [...modelsAvailable],
  };

  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("subscriptions").doc("local_llama").set(meta);
    return;
  }

  if (!devSubStore.has(uid)) devSubStore.set(uid, new Map());
  devSubStore.get(uid)!.set("local_llama", meta);
}

export async function storeApiKey(
  uid: string,
  toolId: ToolId,
  apiKey: string,
  modelsAvailable: string[],
): Promise<void> {
  const { encryptedKey, iv } = encrypt(apiKey);
  const now = new Date().toISOString();
  const data: StoredApiKey = {
    encryptedKey,
    iv,
    addedAt: now,
    lastValidated: now,
    modelsAvailable,
  };

  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("apiKeys").doc(toolId).set(data);
    await db
      .collection("users")
      .doc(uid)
      .collection("subscriptions")
      .doc(toolId)
      .set({
        toolId,
        name: TOOL_REGISTRY[toolId].name,
        isActive: true,
        connectedAt: now,
        modelsAvailable,
        enabledModels: modelsAvailable,
      });
    return;
  }

  if (!devKeyStore.has(uid)) devKeyStore.set(uid, new Map());
  if (!devSubStore.has(uid)) devSubStore.set(uid, new Map());
  devKeyStore.get(uid)!.set(toolId, data);
  devSubStore.get(uid)!.set(toolId, {
    toolId,
    name: TOOL_REGISTRY[toolId].name,
    isActive: true,
    connectedAt: now,
    modelsAvailable,
    enabledModels: [...modelsAvailable],
  });
}

export async function updateSubscriptionModels(
  uid: string,
  toolId: ToolId,
  enabledModels: string[],
): Promise<SubscriptionMeta | null> {
  const db = getFirestore();

  if (db) {
    const ref = db.collection("users").doc(uid).collection("subscriptions").doc(toolId);
    const doc = await ref.get();
    if (!doc.exists) return null;

    const existing = doc.data() as SubscriptionMeta;
    const valid = enabledModels.filter((model) => existing.modelsAvailable.includes(model));
    if (valid.length === 0) return null;

    const updated: SubscriptionMeta = { ...existing, enabledModels: valid };
    await ref.set(updated, { merge: true });
    return updated;
  }

  const existing = devSubStore.get(uid)?.get(toolId);
  if (!existing) return null;

  const valid = enabledModels.filter((model) => existing.modelsAvailable.includes(model));
  if (valid.length === 0) return null;

  const updated: SubscriptionMeta = { ...existing, enabledModels: valid };
  devSubStore.get(uid)!.set(toolId, updated);
  return updated;
}

export async function refreshSubscriptionModels(
  uid: string,
  toolId: ToolId,
  modelsAvailable: string[],
): Promise<SubscriptionMeta | null> {
  if (modelsAvailable.length === 0) return null;

  const db = getFirestore();

  if (db) {
    const ref = db.collection("users").doc(uid).collection("subscriptions").doc(toolId);
    const doc = await ref.get();
    if (!doc.exists) return null;

    const existing = doc.data() as SubscriptionMeta;
    const enabledSet = new Set(existing.enabledModels ?? existing.modelsAvailable);
    const stillEnabled = modelsAvailable.filter((model) => enabledSet.has(model));
    const enabledModels = stillEnabled.length > 0 ? stillEnabled : [...modelsAvailable];
    const updated: SubscriptionMeta = { ...existing, modelsAvailable, enabledModels };
    await ref.set(updated, { merge: true });

    const keyRef = db.collection("users").doc(uid).collection("apiKeys").doc(toolId);
    const keyDoc = await keyRef.get();
    if (keyDoc.exists) {
      await keyRef.set(
        { modelsAvailable, lastValidated: new Date().toISOString() },
        { merge: true },
      );
    }
    return updated;
  }

  const existing = devSubStore.get(uid)?.get(toolId);
  if (!existing) return null;

  const enabledSet = new Set(existing.enabledModels ?? existing.modelsAvailable);
  const stillEnabled = modelsAvailable.filter((model) => enabledSet.has(model));
  const enabledModels = stillEnabled.length > 0 ? stillEnabled : [...modelsAvailable];
  const updated: SubscriptionMeta = { ...existing, modelsAvailable, enabledModels };
  devSubStore.get(uid)!.set(toolId, updated);

  const storedKey = devKeyStore.get(uid)?.get(toolId);
  if (storedKey) {
    devKeyStore.get(uid)!.set(toolId, {
      ...storedKey,
      modelsAvailable,
      lastValidated: new Date().toISOString(),
    });
  }
  return updated;
}

export async function getApiKey(uid: string, toolId: ToolId): Promise<string | null> {
  const db = getFirestore();
  if (db) {
    const doc = await db.collection("users").doc(uid).collection("apiKeys").doc(toolId).get();
    if (!doc.exists) return null;
    const data = doc.data() as StoredApiKey;
    return decrypt(data.encryptedKey, data.iv);
  }

  const stored = devKeyStore.get(uid)?.get(toolId);
  if (!stored) return null;
  return decrypt(stored.encryptedKey, stored.iv);
}

export async function getConnectedTools(uid: string): Promise<SubscriptionMeta[]> {
  const db = getFirestore();
  if (db) {
    const snap = await db.collection("users").doc(uid).collection("subscriptions").get();
    return snap.docs.map((d) => d.data() as SubscriptionMeta);
  }

  return Array.from(devSubStore.get(uid)?.values() ?? []);
}

export async function removeApiKey(uid: string, toolId: ToolId): Promise<void> {
  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("apiKeys").doc(toolId).delete();
    await db.collection("users").doc(uid).collection("subscriptions").doc(toolId).delete();
    return;
  }

  devKeyStore.get(uid)?.delete(toolId);
  devSubStore.get(uid)?.delete(toolId);
}

export async function logUsageEvent(
  uid: string,
  event: {
    toolId: ToolId;
    model: string;
    inputTokens: number;
    outputTokens: number;
    costUSD: number;
  },
): Promise<void> {
  const db = getFirestore();
  const data: UsageEventRecord = { ...event, timestamp: new Date().toISOString() };
  if (db) {
    await db.collection("users").doc(uid).collection("usageEvents").add(data);
    return;
  }

  if (!devUsageStore.has(uid)) devUsageStore.set(uid, []);
  devUsageStore.get(uid)!.push(data);
}

export async function logPromptHistory(
  uid: string,
  data: Record<string, unknown>,
): Promise<void> {
  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("promptHistory").add({
      ...data,
      timestamp: new Date().toISOString(),
    });
  }
}

export async function getDailyPromptCount(uid: string): Promise<number> {
  const db = getFirestore();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  if (db) {
    const snap = await db
      .collection("users")
      .doc(uid)
      .collection("promptHistory")
      .where("timestamp", ">=", startOfDay.toISOString())
      .get();
    return snap.size;
  }

  return 0;
}

const devRateLimitStore = new Map<string, number>();

function rateLimitDevKey(uid: string, action: string): string {
  return `${uid}:${action}:${new Date().toDateString()}`;
}

/** Daily count for non-prompt rate limit buckets (agent, skill_generate, connect). */
export async function getDailyActionCount(uid: string, action: string): Promise<number> {
  const db = getFirestore();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  if (db) {
    const snap = await db
      .collection("users")
      .doc(uid)
      .collection("rateLimits")
      .where("action", "==", action)
      .where("timestamp", ">=", startOfDay.toISOString())
      .get();
    return snap.size;
  }

  return devRateLimitStore.get(rateLimitDevKey(uid, action)) ?? 0;
}

/** Record a rate-limited action after the request is allowed through. */
export async function logRateLimitAction(uid: string, action: string): Promise<void> {
  const db = getFirestore();
  const timestamp = new Date().toISOString();

  if (db) {
    await db.collection("users").doc(uid).collection("rateLimits").add({
      action,
      timestamp,
    });
    return;
  }

  const key = rateLimitDevKey(uid, action);
  devRateLimitStore.set(key, (devRateLimitStore.get(key) ?? 0) + 1);
}

export async function getMonthlySpend(uid: string): Promise<{ totalUSD: number; byTool: Record<string, number> }> {
  const db = getFirestore();
  const since = startOfMonthIso();
  const byTool: Record<string, number> = {};
  let totalUSD = 0;

  const events: Array<{ toolId: string; costUSD: number }> = db
    ? (await db
        .collection("users")
        .doc(uid)
        .collection("usageEvents")
        .where("timestamp", ">=", since)
        .get())
        .docs.map((doc) => {
          const d = doc.data();
          return { toolId: d.toolId as string, costUSD: (d.costUSD as number) ?? 0 };
        })
    : getDevUsageEvents(uid, since).map((e) => ({ toolId: e.toolId, costUSD: e.costUSD }));

  for (const { toolId, costUSD } of events) {
    totalUSD += costUSD;
    byTool[toolId] = (byTool[toolId] ?? 0) + costUSD;
  }

  return { totalUSD, byTool };
}

export async function getMonthlyUsageHistory(
  uid: string,
): Promise<{ history: Array<{ date: string; costUSD: number }>; promptCount: number }> {
  const db = getFirestore();
  const since = startOfMonthIso();

  const events: UsageEventRecord[] = db
    ? (await db
        .collection("users")
        .doc(uid)
        .collection("usageEvents")
        .where("timestamp", ">=", since)
        .get())
        .docs.map((doc) => doc.data() as UsageEventRecord)
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    : getDevUsageEvents(uid, since).sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const byDay = new Map<string, number>();
  for (const event of events) {
    const day = event.timestamp.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + event.costUSD);
  }

  const history = [...byDay.entries()].map(([date, costUSD]) => ({ date, costUSD }));
  return { history, promptCount: events.length };
}

export async function saveAgentSession(
  uid: string,
  sessionId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("agentSessions").doc(sessionId).set(data, { merge: true });
    return;
  }
  if (!devAgentSessionStore.has(uid)) devAgentSessionStore.set(uid, new Map());
  const existing = devAgentSessionStore.get(uid)!.get(sessionId) ?? {};
  devAgentSessionStore.get(uid)!.set(sessionId, { ...existing, ...data });
}

export async function getAgentSession(
  uid: string,
  sessionId: string,
): Promise<Record<string, unknown> | null> {
  const db = getFirestore();
  if (db) {
    const doc = await db.collection("users").doc(uid).collection("agentSessions").doc(sessionId).get();
    return doc.exists ? (doc.data() as Record<string, unknown>) : null;
  }
  return devAgentSessionStore.get(uid)?.get(sessionId) ?? null;
}

function sessionToSummary(sessionId: string, data: Record<string, unknown>) {
  const plan = data.plan as { steps?: unknown[] } | undefined;
  const stepUpdates = (data.stepUpdates as Array<{ status?: string }> | undefined) ?? [];
  return {
    taskId: sessionId,
    goal: String(data.goal ?? ""),
    status: (data.status as string) ?? "planning",
    startedAt: String(data.startedAt ?? new Date().toISOString()),
    completedAt: data.completedAt ? String(data.completedAt) : undefined,
    stepCount: plan?.steps?.length ?? 0,
    completedSteps: stepUpdates.filter((u) => u.status === "completed").length,
  };
}

export async function listAgentSessions(
  uid: string,
  limit = 30,
): Promise<Array<ReturnType<typeof sessionToSummary>>> {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const db = getFirestore();

  if (db) {
    const snap = await db
      .collection("users")
      .doc(uid)
      .collection("agentSessions")
      .orderBy("startedAt", "desc")
      .limit(limit)
      .get();

    return snap.docs
      .map((doc) => sessionToSummary(doc.id, doc.data() as Record<string, unknown>))
      .filter((m) => {
        if (m.status !== "cancelled") return true;
        return new Date(m.startedAt).getTime() >= cutoff;
      });
  }

  const sessions = devAgentSessionStore.get(uid);
  if (!sessions) return [];

  return [...sessions.entries()]
    .map(([id, data]) => sessionToSummary(id, data))
    .filter((m) => {
      if (m.status !== "cancelled") return true;
      return new Date(m.startedAt).getTime() >= cutoff;
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, limit);
}

export async function countActiveAgentSessions(uid: string): Promise<number> {
  const missions = await listAgentSessions(uid, 50);
  return missions.filter(
    (m) =>
      m.status === "running" ||
      m.status === "awaiting_approval" ||
      m.status === "awaiting_confirmation",
  ).length;
}

export interface StoredGoogleTokens {
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  accessIv: string;
  refreshIv: string;
  email: string;
  expiresAt: string;
  connectedAt: string;
}

const devGoogleStore = new Map<string, StoredGoogleTokens>();

export async function storeGoogleTokens(
  uid: string,
  tokens: { accessToken: string; refreshToken: string; email: string; expiresAt: string },
): Promise<void> {
  const access = encrypt(tokens.accessToken);
  const refresh = encrypt(tokens.refreshToken || "none");
  const data: StoredGoogleTokens = {
    encryptedAccessToken: access.encryptedKey,
    accessIv: access.iv,
    encryptedRefreshToken: refresh.encryptedKey,
    refreshIv: refresh.iv,
    email: tokens.email,
    expiresAt: tokens.expiresAt,
    connectedAt: new Date().toISOString(),
  };

  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("integrations").doc("google").set(data);
    return;
  }

  devGoogleStore.set(uid, data);
}

export async function getGoogleTokens(
  uid: string,
): Promise<{ accessToken: string; refreshToken: string; email: string; expiresAt: string } | null> {
  const db = getFirestore();
  let data: StoredGoogleTokens | undefined;

  if (db) {
    const doc = await db.collection("users").doc(uid).collection("integrations").doc("google").get();
    if (!doc.exists) return null;
    data = doc.data() as StoredGoogleTokens;
  } else {
    data = devGoogleStore.get(uid);
    if (!data) return null;
  }

  return {
    accessToken: decrypt(data.encryptedAccessToken, data.accessIv),
    refreshToken: decrypt(data.encryptedRefreshToken, data.refreshIv),
    email: data.email,
    expiresAt: data.expiresAt,
  };
}

export async function getGoogleConnectionStatus(
  uid: string,
): Promise<{ connected: boolean; email?: string; isDevMode?: boolean }> {
  const tokens = await getGoogleTokens(uid);
  if (!tokens) return { connected: false };
  return {
    connected: true,
    email: tokens.email,
    isDevMode: tokens.email === "dev@promptos.local",
  };
}

export async function removeGoogleTokens(uid: string): Promise<void> {
  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("integrations").doc("google").delete();
    return;
  }
  devGoogleStore.delete(uid);
}

const MAX_SKILLS_PER_USER = 50;
const devSkillStore = new Map<string, Map<string, Skill>>();

export async function listSkills(uid: string): Promise<Skill[]> {
  const db = getFirestore();
  if (db) {
    const snap = await db.collection("users").doc(uid).collection("skills").orderBy("updatedAt", "desc").get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Skill));
  }

  return Array.from(devSkillStore.get(uid)?.values() ?? []).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function getSkill(uid: string, skillId: string): Promise<Skill | null> {
  const db = getFirestore();
  if (db) {
    const doc = await db.collection("users").doc(uid).collection("skills").doc(skillId).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() } as Skill;
  }

  return devSkillStore.get(uid)?.get(skillId) ?? null;
}

export async function createSkill(
  uid: string,
  data: {
    name: string;
    description: string;
    content: string;
    source: SkillSource;
    triggers?: string[];
    isEnabled?: boolean;
  },
): Promise<Skill> {
  const existing = await listSkills(uid);
  if (existing.length >= MAX_SKILLS_PER_USER) {
    throw new Error("Skill limit reached");
  }

  const now = new Date().toISOString();
  const skill: Omit<Skill, "id"> = {
    name: data.name,
    description: data.description,
    content: data.content,
    source: data.source,
    isEnabled: data.isEnabled ?? true,
    triggers: data.triggers ?? [],
    createdAt: now,
    updatedAt: now,
  };

  const db = getFirestore();
  if (db) {
    const ref = db.collection("users").doc(uid).collection("skills").doc();
    await ref.set(skill);
    return { id: ref.id, ...skill };
  }

  const id = crypto.randomUUID();
  const full: Skill = { id, ...skill };
  if (!devSkillStore.has(uid)) devSkillStore.set(uid, new Map());
  devSkillStore.get(uid)!.set(id, full);
  return full;
}

export async function updateSkill(
  uid: string,
  skillId: string,
  patch: Partial<Pick<Skill, "name" | "description" | "content" | "triggers" | "isEnabled">>,
): Promise<Skill | null> {
  const existing = await getSkill(uid, skillId);
  if (!existing) return null;

  const updated: Skill = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const db = getFirestore();
  if (db) {
    const { id: _id, ...data } = updated;
    await db.collection("users").doc(uid).collection("skills").doc(skillId).set(data);
    return updated;
  }

  devSkillStore.get(uid)?.set(skillId, updated);
  return updated;
}

export async function deleteSkill(uid: string, skillId: string): Promise<boolean> {
  const existing = await getSkill(uid, skillId);
  if (!existing) return false;

  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("skills").doc(skillId).delete();
    return true;
  }

  return devSkillStore.get(uid)?.delete(skillId) ?? false;
}
