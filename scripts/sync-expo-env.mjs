#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const envPath = path.join(root, "apps/mobile/.env");
const apiPort = process.env.PORT ?? "3001";

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

const ip = getLanIp();
const apiUrl = `http://${ip}:${apiPort}`;
const line = `EXPO_PUBLIC_API_URL=${apiUrl}`;

let contents = "";
if (fs.existsSync(envPath)) {
  contents = fs.readFileSync(envPath, "utf8");
  if (/^EXPO_PUBLIC_API_URL=.*$/m.test(contents)) {
    contents = contents.replace(/^EXPO_PUBLIC_API_URL=.*$/m, line);
  } else {
    contents = `${contents.trimEnd()}\n${line}\n`;
  }
} else {
  contents = `${line}\n`;
}

fs.writeFileSync(envPath, contents);

console.log("");
console.log("PromptOS Expo Go");
console.log("================");
console.log(`API URL written to apps/mobile/.env → ${apiUrl}`);
console.log("");
console.log("1. Run:  pnpm dev:expo-go");
console.log("2. In Expo Go, tap Scan QR code (not the iPhone Camera app)");
console.log("3. Tap “Continue in Dev Mode” if Firebase is not configured");
console.log("");
