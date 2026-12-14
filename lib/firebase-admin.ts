import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

export class AdminApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly uid?: string,
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

function getAdminApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const publicProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing Firebase Admin credentials. Configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY on Vercel.");
  }
  if (publicProjectId && projectId !== publicProjectId) {
    throw new Error("FIREBASE_PROJECT_ID must match NEXT_PUBLIC_FIREBASE_PROJECT_ID.");
  }

  const existing = getApps()[0];
  if (existing) return existing;
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

export function adminDb() {
  return getFirestore(getAdminApp());
}

export async function requireAdmin(request: Request): Promise<{ uid: string; email: string | null }> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AdminApiError("Sign in is required.", 401);

  let adminApp: App;
  try {
    adminApp = getAdminApp();
  } catch (error) {
    console.error("Firebase Admin initialization failed", error);
    throw new AdminApiError("Firebase Admin server settings are missing or mismatched. Check FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in Vercel; the project ID must match the public Firebase project.", 503);
  }

  let decoded;
  try {
    decoded = await getAuth(adminApp).verifyIdToken(token, true);
  } catch (error) {
    const code = (error as { code?: string })?.code ?? "unknown";
    const message = error instanceof Error ? error.message : String(error);
    console.error("Firebase ID-token verification failed", { code, message });
    if (code === "auth/id-token-expired") {
      throw new AdminApiError("Your Firebase ID token has expired. Sign in again.", 401);
    }
    if (code === "auth/id-token-revoked") {
      throw new AdminApiError("This Firebase sign-in was revoked. Sign in again.", 401);
    }
    if (code === "auth/argument-error" || code === "auth/invalid-id-token") {
      throw new AdminApiError("Firebase rejected this token. Confirm the web app and Firebase Admin service account use the same project, then sign in again.", 401);
    }
    throw new AdminApiError("The server could not verify this Firebase sign-in. Check the Firebase Admin service-account key and project in Vercel logs.", 503);
  }

  let userDoc;
  try {
    userDoc = await adminDb().collection("users").doc(decoded.uid).get();
  } catch (error) {
    console.error("Could not read administrator role from Firestore", error);
    throw new AdminApiError("Could not verify your admin role. Check Firebase Admin credentials.", 503, decoded.uid);
  }

  if (!userDoc.exists || userDoc.get("role") !== "Admin") {
    throw new AdminApiError("This account does not have the Firestore Admin role.", 403, decoded.uid);
  }

  return { uid: decoded.uid, email: decoded.email ?? null };
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof AdminApiError) {
    return NextResponse.json({ error: error.message, uid: error.uid }, { status: error.status });
  }
  console.error("Admin API request failed", error);
  return NextResponse.json({ error: "The request could not be completed." }, { status: 500 });
}

export function serializeFirestore(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serializeFirestore);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, serializeFirestore(child)]));
  }
  return value;
}
