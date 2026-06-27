#!/usr/bin/env node
/**
 * One-time (or after native changes): build PromptOS on your Mac and install it
 * on a USB-connected iPhone. No terminal or sideloading on the phone itself.
 */
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const mobileRoot = path.join(root, "apps/mobile");

execSync("node scripts/sync-expo-env.mjs", { cwd: root, stdio: "inherit" });

console.log("");
console.log("Install PromptOS on your iPhone (from this Mac)");
console.log("──────────────────────────────────────────────");
console.log("1. Plug your iPhone into this Mac with a USB cable");
console.log("2. Unlock the phone and tap Trust This Computer if prompted");
console.log("3. Xcode will ask you to sign in with your Apple ID (free is fine)");
console.log("");
console.log("First build can take 10–20 minutes. The app installs automatically.");
console.log("After that, use: pnpm dev:iphone");
console.log("");

execSync("npx expo run:ios --device", {
  cwd: mobileRoot,
  stdio: "inherit",
  env: { ...process.env, EXPO_PUBLIC_NATIVE_LLAMA: "1" },
});
