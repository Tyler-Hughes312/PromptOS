#!/usr/bin/env node
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const mobileRoot = path.join(root, "apps/mobile");
const preferredPort = Number(process.env.EXPO_DEV_PORT ?? 8081);

execSync("node scripts/sync-expo-env.mjs", { cwd: root, stdio: "inherit" });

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

const port = await resolvePort();

console.log("");
console.log(`Starting Expo on port ${port} (LAN mode for Expo Go)…`);
console.log("");

const child = spawn(
  "npx",
  ["expo", "start", "--go", "--lan", "--clear", "--port", String(port)],
  {
    cwd: mobileRoot,
    stdio: "inherit",
    env: process.env,
  },
);

child.on("exit", (code) => process.exit(code ?? 0));
