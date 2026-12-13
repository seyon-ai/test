// Firebase Admin SDK (server only). Initialised lazily from env vars / service account JSON.
import 'server-only';

let adminApp = null;
let initTried = false;

function serviceAccountFromEnv() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.private_key) parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdmin() {
  if (initTried) return adminApp;
  initTried = true;
  const sa = serviceAccountFromEnv();
  const projectId = process.env.NEXT_PUBLIC_FB_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  if (!sa && !projectId) return null;
  try {
    const { getApps, initializeApp, cert } = await import('firebase-admin/app');
    adminApp = getApps().length ? getApps()[0] : initializeApp(sa ? { credential: cert(sa), projectId: sa.project_id } : { projectId });
    return adminApp;
  } catch (e) {
    console.error('[firebase-admin] init failed:', e?.message);
    return null;
  }
}

export async function adminDb() {
  const app = await getAdmin();
  if (!app) return null;
  const { getFirestore } = await import('firebase-admin/firestore');
  return getFirestore(app);
}

export function adminConfigured() {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.NEXT_PUBLIC_FB_PROJECT_ID || process.env.FIREBASE_PROJECT_ID);
}
