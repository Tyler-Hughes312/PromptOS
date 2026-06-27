import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { initFirebase } from "./lib/firebase.js";
import { firebaseAuth } from "./middleware/firebaseAuth.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { healthRouter } from "./routes/health.js";
import { authRouter, verifyTokenHandler } from "./routes/auth.js";
import { subscriptionsRouter } from "./routes/subscriptions.js";
import { promptRouter } from "./routes/prompt.js";
import { agentRouter } from "./routes/agent.js";
import { analyticsRouter } from "./routes/analytics.js";
import { skillsRouter } from "./routes/skills.js";
import { googleRouter } from "./routes/google.js";
import { conversationsRouter } from "./routes/conversations.js";
import { AppError } from "./errors.js";

initFirebase();

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.use(healthRouter);

app.post("/api/auth/verify-token", verifyTokenHandler);

const apiRouter = express.Router();
apiRouter.use(firebaseAuth);
apiRouter.use("/auth", authRouter);
apiRouter.use("/subscriptions", subscriptionsRouter);
apiRouter.use("/route", rateLimit, promptRouter);
apiRouter.use("/agent", agentRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/google", googleRouter);
apiRouter.use("/skills", skillsRouter);
apiRouter.use("/conversations", conversationsRouter);

apiRouter.use((_req, res) => {
  res.status(404).json({ error: "Not found", code: "not_found" });
});

app.use("/api", apiRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error", code: "internal_error" });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`PromptOS API listening on http://0.0.0.0:${port}`);
});

export default app;
