"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

// These values are public client metadata. Environment variables can select another Firebase project.
const firebaseProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "testpro-80599";

function firebaseConfig() {
  const configuredAuthDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const firebaseHostedAuthDomain = `${firebaseProjectId}.firebaseapp.com`;
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDCK_ZMgHzNAdciMfnLWr-500mgWuQ-nw",
    // Older deployments often set the Firebase-hosted domain explicitly. Treat that default as
    // same-origin so mobile redirect flows use the /__/auth proxy configured in next.config.ts.
    authDomain: configuredAuthDomain && configuredAuthDomain !== firebaseHostedAuthDomain
      ? configuredAuthDomain
      : window.location.host,
    projectId: firebaseProjectId,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:228668102396:web:fb24a0a78ceb9cc1d4e979",
  };
}

let cachedAuth: Auth | undefined;

export function getClientAuth(): Auth {
  if (typeof window === "undefined") throw new Error("Firebase Auth is available in the browser only.");
  if (cachedAuth) return cachedAuth;

  const config = firebaseConfig();
  const missing = Object.entries(config).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    throw new Error(`Missing Firebase web configuration: ${missing.join(", ")}. Add it to the Vercel environment.`);
  }

  const app = getApps().length ? getApp() : initializeApp(config);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}
