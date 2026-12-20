import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabaseWithUrl } from "firebase-admin/database";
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
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || process.env.FIREBASE_ADMIN_PROJECT_ID?.trim();
  const publicProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY?.trim() || process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim();
  const privateKey = rawPrivateKey
    ?.replace(/^['\"]|['\"]$/g, "")
    .replaceAll("\\n", "\n")
    .replace(/\r\n/g, "\n");
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID (or FIREBASE_ADMIN_PROJECT_ID)",
    !clientEmail && "FIREBASE_CLIENT_EMAIL (or FIREBASE_ADMIN_CLIENT_EMAIL)",
    !privateKey && "FIREBASE_PRIVATE_KEY (or FIREBASE_ADMIN_PRIVATE_KEY)",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing or empty server variables: ${missing.join(", ")}.`);
  if (publicProjectId && projectId !== publicProjectId) {
    throw new Error("FIREBASE_PROJECT_ID (or FIREBASE_ADMIN_PROJECT_ID) does not equal NEXT_PUBLIC_FIREBASE_PROJECT_ID.");
  }
  if (!privateKey?.includes("-----BEGIN PRIVATE KEY-----") || !privateKey.includes("-----END PRIVATE KEY-----")) {
    throw new Error("FIREBASE_PRIVATE_KEY is not a PEM private key. Use the private_key value from the service-account JSON.");
  }
  const serviceAccountProjectId = clientEmail?.match(/@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/i)?.[1];
  if (serviceAccountProjectId && projectId !== serviceAccountProjectId) {
    throw new Error("FIREBASE_CLIENT_EMAIL belongs to a different Google Cloud project than FIREBASE_PROJECT_ID.");
  }

  const existing = getApps()[0];
  if (existing) return existing;
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

export function adminDb() {
  return getFirestore(getAdminApp());
}

export function adminAuth() {
  return getAuth(getAdminApp());
}

/** Admin-only RTDB access used to keep each Firestore community's join/post policy in sync. */
export function adminRtdb() {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || process.env.FIREBASE_ADMIN_PROJECT_ID?.trim();
  const databaseUrl = process.env.FIREBASE_DATABASE_URL?.trim()
    || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL?.trim()
    || (projectId === "testpro-80599" ? "https://testpro-80599-default-rtdb.europe-west1.firebasedatabase.app" : "");
  if (!databaseUrl) {
    throw new AdminApiError(
      "Realtime Database URL is missing. Set FIREBASE_DATABASE_URL to the Database URL from Firebase Console.",
      503,
    );
  }
  if (!databaseUrl.startsWith("https://")) {
    throw new AdminApiError("FIREBASE_DATABASE_URL must be the HTTPS Realtime Database URL from Firebase Console.", 503);
  }
  try {
    return getDatabaseWithUrl(databaseUrl, getAdminApp());
  } catch (error) {
    console.error("Firebase Realtime Database initialization failed", error);
    throw new AdminApiError(
      "Could not initialize Realtime Database. Confirm FIREBASE_DATABASE_URL points to this project and the service account can access Realtime Database.",
      503,
    );
  }
}

export async function requireSignedInUser(request: Request): Promise<{ uid: string; email: string | null }> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AdminApiError("Sign in is required.", 401);
  let auth;
  try {
    auth = adminAuth();
  } catch (error) {
    console.error("Firebase Admin could not initialize for user-token verification", error);
    throw new AdminApiError("Firebase sign-in verification is temporarily unavailable.", 503);
  }
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch (error) {
    console.error("Firebase user ID-token verification failed", error);
    throw new AdminApiError("Please sign in again to continue.", 401);
  }
  return { uid: decoded.uid, email: decoded.email ?? null };
}

export async function requireAdmin(request: Request): Promise<{ uid: string; email: string | null }> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AdminApiError("Sign in is required.", 401);

  let adminApp: App;
  try {
    adminApp = getAdminApp();
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown Firebase Admin initialization error.";
    console.error("Firebase Admin initialization failed", { detail });
    if (detail.startsWith("Missing or empty server variables:")) {
      throw new AdminApiError(`${detail} Make sure these variables are enabled for this Vercel environment, then redeploy.`, 503);
    }
    if (detail.includes("does not equal NEXT_PUBLIC_FIREBASE_PROJECT_ID") || detail.includes("belongs to a different Google Cloud project")) {
      throw new AdminApiError(detail, 503);
    }
    if (detail.includes("FIREBASE_PRIVATE_KEY")) {
      throw new AdminApiError(`${detail} Paste only the private_key value from the service-account JSON; do not include JSON quotes.`, 503);
    }
    throw new AdminApiError("Firebase Admin could not initialize the service account. Check that FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY come from the same Firebase project's service-account JSON; see Vercel Function Logs for the parsing detail.", 503);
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
    console.error("Admin API request could not be completed", { status: error.status, detail: error.message, uid: error.uid });
    const message = error.status === 401
      ? "Please sign in again."
      : error.status === 403
        ? "This account isn’t approved to manage the site. Ask a site owner for access."
        : error.message;
    return NextResponse.json({ error: message }, { status: error.status });
  }
  console.error("Admin API request failed", error);
  return NextResponse.json({ error: "The request could not be completed. Please try again." }, { status: 500 });
}

export function serializeFirestore(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serializeFirestore);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, serializeFirestore(child)]));
  }
  return value;
}
