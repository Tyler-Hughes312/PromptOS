import { Router } from "express";
import { AppendMessagesSchema, UpdateConversationSchema } from "@promptos/shared";
import {
  appendConversationMessages,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  updateConversation,
} from "../services/conversations.js";

export const conversationsRouter = Router();

conversationsRouter.get("/", async (req, res) => {
  const uid = req.user!.uid;
  const conversations = await listConversations(uid);
  res.json({ conversations });
});

conversationsRouter.post("/", async (req, res) => {
  const uid = req.user!.uid;
  const title = typeof req.body?.title === "string" ? req.body.title : undefined;
  const id = await createConversation(uid, title);
  const result = await getConversation(uid, id);
  res.status(201).json(result);
});

conversationsRouter.get("/:conversationId", async (req, res) => {
  const uid = req.user!.uid;
  const result = await getConversation(uid, req.params.conversationId!);
  if (!result) {
    res.status(404).json({ error: "Conversation not found", code: "not_found" });
    return;
  }
  res.json(result);
});

conversationsRouter.patch("/:conversationId", async (req, res) => {
  const body = UpdateConversationSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const conversation = await updateConversation(uid, req.params.conversationId!, body.data);
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found", code: "not_found" });
    return;
  }
  res.json({ conversation });
});

conversationsRouter.delete("/:conversationId", async (req, res) => {
  const uid = req.user!.uid;
  const deleted = await deleteConversation(uid, req.params.conversationId!);
  if (!deleted) {
    res.status(404).json({ error: "Conversation not found", code: "not_found" });
    return;
  }
  res.json({ success: true });
});

conversationsRouter.post("/:conversationId/messages", async (req, res) => {
  const body = AppendMessagesSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Invalid request", code: "validation_error" });
    return;
  }

  const uid = req.user!.uid;
  const conversationId = req.params.conversationId!;
  const existing = await getConversation(uid, conversationId);
  if (!existing) {
    res.status(404).json({ error: "Conversation not found", code: "not_found" });
    return;
  }

  await appendConversationMessages(uid, conversationId, body.data.messages);
  const updated = await getConversation(uid, conversationId);
  res.json(updated);
});
