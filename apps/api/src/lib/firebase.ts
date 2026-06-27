import admin from "firebase-admin";

let initialized = false;

export function initFirebase(): admin.app.App | null {
  if (initialized) return admin.apps[0] ?? null;

  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  try {
    if (serviceAccountJson) {
      const serviceAccount = JSON.parse(serviceAccountJson) as admin.ServiceAccount;
      admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    } else if (process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT) {
      admin.initializeApp({
        projectId: process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? "aiwallet-462b5",
      });
    } else {
      console.warn("[firebase] No credentials — running in dev mode without Firestore");
      return null;
    }
    initialized = true;
    return admin.app();
  } catch (err) {
    console.error("[firebase] Failed to initialize:", err);
    return null;
  }
}

export function isFirebaseEnabled(): boolean {
  initFirebase();
  return admin.apps.length > 0;
}

export function getFirestore(): admin.firestore.Firestore | null {
  initFirebase();
  if (!admin.apps.length) return null;
  return admin.firestore();
}

export function getAuth(): admin.auth.Auth | null {
  initFirebase();
  if (!admin.apps.length) return null;
  return admin.auth();
}

export { admin };
