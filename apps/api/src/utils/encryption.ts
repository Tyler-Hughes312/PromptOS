import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length < 32) {
    return crypto.scryptSync("dev-encryption-key-change-in-prod", "salt", 32);
  }
  return Buffer.from(key.slice(0, 32));
}

export function encrypt(plaintext: string): { encryptedKey: string; iv: string } {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);
  return {
    encryptedKey: combined.toString("base64"),
    iv: iv.toString("base64"),
  };
}

export function decrypt(encryptedKey: string, iv: string): string {
  const combined = Buffer.from(encryptedKey, "base64");
  const ivBuf = Buffer.from(iv, "base64");
  const authTag = combined.subarray(combined.length - 16);
  const encrypted = combined.subarray(0, combined.length - 16);
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), ivBuf);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
