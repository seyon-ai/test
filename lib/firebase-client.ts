"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

// The Firebase Web config is public client metadata for the repository's default project.
// Environment variables override it for a different Firebase project/deployment.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDCK_ZMgHzNAdciMfnLWr-500mgWuQ-nw",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "testpro-80599.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "testpro-80599",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:228668102396:web:fb24a0a78ceb9cc1d4e979",
};

let cachedAuth: Auth | undefined;

export function getClientAuth(): Auth {
  if (typeof window === "undefined") throw new Error("Firebase Auth is available in the browser only.");
  if (cachedAuth) return cachedAuth;

  const missing = Object.entries(firebaseConfig).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    throw new Error(`Missing Firebase web configuration: ${missing.join(", ")}. Add it to the Vercel environment.`);
  }

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}
