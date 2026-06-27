import type { UserProfile } from "@promptos/shared";
import { getFirestore } from "../lib/firebase.js";

const devProfileStore = new Map<string, UserProfile>();

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName?: string,
): Promise<UserProfile> {
  const db = getFirestore();
  const now = new Date().toISOString();

  if (!db) {
    const existing = devProfileStore.get(uid);
    if (existing) {
      const updated: UserProfile = {
        ...existing,
        email: email || existing.email,
        lastLoginAt: now,
        updatedAt: now,
      };
      devProfileStore.set(uid, updated);
      return updated;
    }
    const profile: UserProfile = {
      uid,
      email,
      displayName: displayName ?? email.split("@")[0],
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      onboardingComplete: false,
    };
    devProfileStore.set(uid, profile);
    return profile;
  }

  const ref = db.collection("users").doc(uid);
  const doc = await ref.get();

  if (!doc.exists) {
    const profile: UserProfile = {
      uid,
      email,
      displayName: displayName ?? email.split("@")[0],
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      onboardingComplete: false,
    };
    await ref.set(profile);
    return profile;
  }

  const existing = doc.data() as UserProfile;
  const updated: UserProfile = {
    ...existing,
    email: email || existing.email,
    lastLoginAt: now,
    updatedAt: now,
  };
  await ref.set(updated, { merge: true });
  return updated;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirestore();
  if (!db) return devProfileStore.get(uid) ?? null;

  const doc = await db.collection("users").doc(uid).get();
  if (!doc.exists) return null;
  return doc.data() as UserProfile;
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | "displayName"
      | "onboardingComplete"
      | "defaultThinkingLevel"
      | "systemInstructions"
      | "routerPreference"
      | "routerEnabled"
    >
  >,
): Promise<UserProfile | null> {
  const db = getFirestore();
  const now = new Date().toISOString();

  if (!db) {
    const existing = devProfileStore.get(uid);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: now } as UserProfile;
    devProfileStore.set(uid, updated);
    return updated;
  }

  const ref = db.collection("users").doc(uid);
  const doc = await ref.get();
  if (!doc.exists) return null;

  const updated = { ...doc.data(), ...patch, updatedAt: now } as UserProfile;
  await ref.set(updated, { merge: true });
  return updated;
}
