#!/usr/bin/env node
/**
 * Daily dev: API + Metro for the PromptOS dev client on a physical iPhone.
 * Requires a one-time install via: pnpm install:iphone
 */
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const mobileRoot = path.join(root, "apps/mobile");
const preferredPort = Number(process.env.EXPO_DEV_PORT ?? 8081);
const apiPort = Number(process.env.PORT ?? 3001);

execSync("node scripts/sync-expo-env.mjs", { cwd: root, stdio: "inherit" });

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "127.0.0.1";
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(false));
    server.listen(port, "0.0.0.0", () => {
      server.close(() => resolve(true));
    });
  });
}

function killPort(port) {
  try {
    const pids = execSync(`lsof -ti tcp:${port} -sTCP:LISTEN`, { encoding: "utf8" })
      .trim()
      .split("\n")
      .filter(Boolean);
    for (const pid of pids) {
      console.log(`Stopping stale process on port ${port} (pid ${pid})…`);
      process.kill(Number(pid), "SIGTERM");
    }
    if (pids.length > 0) {
      execSync("sleep 1");
    }
  } catch {
    // nothing listening
  }
}

async function resolvePort() {
  if (await isPortFree(preferredPort)) return preferredPort;
  killPort(preferredPort);
  if (await isPortFree(preferredPort)) return preferredPort;

  for (let port = preferredPort + 1; port <= preferredPort + 10; port += 1) {
    if (await isPortFree(port)) {
      console.log(`Port ${preferredPort} busy — using ${port} instead.`);
      return port;
    }
  }

  throw new Error(`No free Expo port found near ${preferredPort}`);
}

async function isApiHealthy() {
  const ip = getLanIp();
  try {
    const res = await fetch(`http://${ip}:${apiPort}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const port = await resolvePort();
const apiAlreadyUp = await isApiHealthy();

console.log("");
console.log("PromptOS iPhone dev (development build, not Expo Go)");
console.log("──────────────────────────────────────────────────");
console.log("Open the PromptOS app on your iPhone (home screen icon).");
console.log("It should connect to Metro automatically on the same Wi‑Fi.");
console.log("");
console.log(`API:   http://${getLanIp()}:${apiPort}${apiAlreadyUp ? " (running)" : ""}`);
console.log(`Metro: port ${port} (LAN)`);
console.log("");
console.log("First time? Run: pnpm install:iphone  (USB cable + Mac only)");
console.log("");

let api = null;
if (!apiAlreadyUp) {
  api = spawn("pnpm", ["--filter", "@promptos/api", "dev"], {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });
}

const mobile = spawn(
  "npx",
  ["expo", "start", "--dev-client", "--lan", "--clear", "--port", String(port)],
  {
    cwd: mobileRoot,
    stdio: "inherit",
    env: process.env,
  },
);

function shutdown(code = 0) {
  api?.kill("SIGTERM");
  mobile.kill("SIGTERM");
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

api?.on("exit", (code) => {
  if (code && code !== 0) shutdown(code);
});
mobile.on("exit", (code) => {
  shutdown(code ?? 0);
});
