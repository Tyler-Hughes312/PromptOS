import type { ConversationSummary, RoutingDecision, StoredChatMessage } from "@promptos/shared";
import { getFirestore } from "../lib/firebase.js";

interface ConversationDoc {
  title: string;
  preview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface DevConversation {
  meta: ConversationDoc;
  messages: StoredChatMessage[];
}

const devConversationStore = new Map<string, Map<string, DevConversation>>();

function devStore(uid: string): Map<string, DevConversation> {
  if (!devConversationStore.has(uid)) {
    devConversationStore.set(uid, new Map());
  }
  return devConversationStore.get(uid)!;
}

export function deriveConversationTitle(prompt: string): string {
  const line = prompt.trim().split(/\n/)[0] ?? "New chat";
  const cleaned = line.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New chat";
  return cleaned.length > 60 ? `${cleaned.slice(0, 57)}…` : cleaned;
}

export async function createConversation(uid: string, title?: string): Promise<string> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const doc: ConversationDoc = {
    title: title ?? "New chat",
    preview: "",
    messageCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const db = getFirestore();
  if (db) {
    await db.collection("users").doc(uid).collection("conversations").doc(id).set(doc);
    return id;
  }

  devStore(uid).set(id, { meta: doc, messages: [] });
  return id;
}

export async function listConversations(uid: string, limit = 50): Promise<ConversationSummary[]> {
  const db = getFirestore();
  if (db) {
    const snap = await db
      .collection("users")
      .doc(uid)
      .collection("conversations")
      .orderBy("updatedAt", "desc")
      .limit(limit)
      .get();

    return snap.docs.map((d) => {
      const data = d.data() as ConversationDoc;
      return {
        id: d.id,
        title: data.title,
        preview: data.preview,
        messageCount: data.messageCount,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  }

  const store = devStore(uid);
  return [...store.entries()]
    .map(([id, { meta }]) => ({
      id,
      title: meta.title,
      preview: meta.preview,
      messageCount: meta.messageCount,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export async function getConversation(
  uid: string,
  conversationId: string,
): Promise<{ conversation: ConversationSummary; messages: StoredChatMessage[] } | null> {
  const db = getFirestore();
  if (db) {
    const ref = db.collection("users").doc(uid).collection("conversations").doc(conversationId);
    const doc = await ref.get();
    if (!doc.exists) return null;

    const data = doc.data() as ConversationDoc;
    const messagesSnap = await ref.collection("messages").orderBy("timestamp", "asc").get();
    const messages = messagesSnap.docs.map((m) => m.data() as StoredChatMessage);

    return {
      conversation: {
        id: doc.id,
        title: data.title,
        preview: data.preview,
        messageCount: data.messageCount,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      messages,
    };
  }

  const entry = devStore(uid).get(conversationId);
  if (!entry) return null;

  return {
    conversation: {
      id: conversationId,
      title: entry.meta.title,
      preview: entry.meta.preview,
      messageCount: entry.meta.messageCount,
      createdAt: entry.meta.createdAt,
      updatedAt: entry.meta.updatedAt,
    },
    messages: [...entry.messages],
  };
}

export async function updateConversation(
  uid: string,
  conversationId: string,
  patch: { title?: string },
): Promise<ConversationSummary | null> {
  const db = getFirestore();
  const now = new Date().toISOString();

  if (db) {
    const ref = db.collection("users").doc(uid).collection("conversations").doc(conversationId);
    const doc = await ref.get();
    if (!doc.exists) return null;

    const data = doc.data() as ConversationDoc;
    const updated: ConversationDoc = {
      ...data,
      ...(patch.title ? { title: patch.title } : {}),
      updatedAt: now,
    };
    await ref.set(updated, { merge: true });

    return {
      id: doc.id,
      title: updated.title,
      preview: updated.preview,
      messageCount: updated.messageCount,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  const entry = devStore(uid).get(conversationId);
  if (!entry) return null;

  if (patch.title) entry.meta.title = patch.title;
  entry.meta.updatedAt = now;

  return {
    id: conversationId,
    title: entry.meta.title,
    preview: entry.meta.preview,
    messageCount: entry.meta.messageCount,
    createdAt: entry.meta.createdAt,
    updatedAt: entry.meta.updatedAt,
  };
}

export async function deleteConversation(uid: string, conversationId: string): Promise<boolean> {
  const db = getFirestore();
  if (db) {
    const ref = db.collection("users").doc(uid).collection("conversations").doc(conversationId);
    const doc = await ref.get();
    if (!doc.exists) return false;

    const messagesSnap = await ref.collection("messages").get();
    const batch = db.batch();
    messagesSnap.docs.forEach((m) => batch.delete(m.ref));
    batch.delete(ref);
    await batch.commit();
    return true;
  }

  return devStore(uid).delete(conversationId);
}

export async function ensureConversation(
  uid: string,
  conversationId: string | undefined,
  prompt: string,
): Promise<string> {
  if (conversationId) {
    const existing = await getConversation(uid, conversationId);
    if (existing) return conversationId;
  }
  return createConversation(uid, deriveConversationTitle(prompt));
}

export async function appendConversationMessages(
  uid: string,
  conversationId: string,
  messages: StoredChatMessage[],
): Promise<void> {
  if (messages.length === 0) return;

  const now = new Date().toISOString();
  const last = messages[messages.length - 1]!;
  const preview = last.content.slice(0, 120);

  const db = getFirestore();
  if (db) {
    const ref = db.collection("users").doc(uid).collection("conversations").doc(conversationId);
    const doc = await ref.get();
    if (!doc.exists) return;

    const data = doc.data() as ConversationDoc;
    const batch = db.batch();

    for (const msg of messages) {
      const msgRef = ref.collection("messages").doc(msg.id);
      batch.set(msgRef, msg);
    }

    batch.set(
      ref,
      {
        preview,
        messageCount: data.messageCount + messages.length,
        updatedAt: now,
        ...(data.messageCount === 0 && data.title === "New chat"
          ? { title: deriveConversationTitle(messages.find((m) => m.role === "user")?.content ?? preview) }
          : {}),
      },
      { merge: true },
    );

    await batch.commit();
    return;
  }

  const entry = devStore(uid).get(conversationId);
  if (!entry) return;

  entry.messages.push(...messages);
  entry.meta.preview = preview;
  entry.meta.messageCount += messages.length;
  entry.meta.updatedAt = now;

  if (entry.meta.messageCount === messages.length && entry.meta.title === "New chat") {
    const userMsg = messages.find((m) => m.role === "user");
    if (userMsg) entry.meta.title = deriveConversationTitle(userMsg.content);
  }
}

export function buildStoredMessages(params: {
  userMessageId: string;
  userContent: string;
  userTimestamp: string;
  hasImage?: boolean;
  assistantMessageId: string;
  assistantContent: string;
  assistantTimestamp: string;
  costUSD?: number;
  error?: string;
  workspaceLink?: StoredChatMessage["workspaceLink"];
  routing?: RoutingDecision | null;
  assistantImageMimeType?: string;
  assistantImageData?: string;
}): StoredChatMessage[] {
  const routingSummary = params.routing
    ? {
        selectedTool: params.routing.selectedTool,
        selectedModel: params.routing.selectedModel,
        thinkingLevel: params.routing.thinkingLevel,
      }
    : null;

  return [
    {
      id: params.userMessageId,
      role: "user",
      content: params.userContent.slice(0, 50000),
      timestamp: params.userTimestamp,
      hasImage: params.hasImage ?? false,
    },
    {
      id: params.assistantMessageId,
      role: "assistant",
      content: params.assistantContent.slice(0, 50000),
      timestamp: params.assistantTimestamp,
      costUSD: params.costUSD ?? null,
      error: params.error ?? null,
      workspaceLink: params.workspaceLink ?? null,
      routing: routingSummary,
      ...(params.assistantImageData
        ? {
            imageMimeType: params.assistantImageMimeType ?? "image/png",
            imageData: params.assistantImageData,
          }
        : {}),
    },
  ];
}
