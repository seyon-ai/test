"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { createGoogleProvider, getClientAuth } from "@/lib/firebase-client";
import { adminRequest } from "@/lib/admin-request";

function friendlyError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  if (code === "auth/unauthorized-domain") return "This Vercel domain is not authorized in Firebase Authentication. Add it under Authentication → Settings → Authorized domains.";
  if (code === "auth/operation-not-allowed") return "Enable Google and Email/Password under Firebase Authentication → Sign-in method.";
  if (code === "auth/popup-blocked") return "The browser blocked the Google popup. Try again or use a browser that permits sign-in popups.";
  if (code === "auth/invalid-credential" || code === "auth/invalid-login-credentials" || code === "auth/wrong-password") return "Email or password is incorrect.";
  if (code === "auth/user-not-found") return "No Firebase Authentication account exists for this email.";
  return error instanceof Error ? error.message : "Sign-in could not be completed.";
}

async function checkAdminAccess(user: User): Promise<{ ok: boolean; message?: string }> {
  const response = await adminRequest("/api/admin/access", { method: "GET" });
  if (response.ok) return { ok: true };
  const data = await response.json().catch(() => ({})) as { error?: string; uid?: string };
  if (response.status === 403) {
    return { ok: false, message: `${data.error ?? "Admin role required."} In Firestore, set users/${user.uid}.role to the exact string "Admin".` };
  }
  return { ok: false, message: data.error ?? "Could not verify admin access." };
}

export default function LoginPage() {
  const router = useRouter();
  const checkedUid = useRef<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingUid, setPendingUid] = useState("");

  async function verify(user: User) {
    if (checkedUid.current === user.uid) return;
    checkedUid.current = user.uid;
    setBusy(true);
    setError("");
    setPendingUid(user.uid);
    try {
      const result = await checkAdminAccess(user);
      if (result.ok) router.replace("/admin");
      else setError(result.message ?? "This account is not an administrator.");
    } catch (failure) {
      setError(friendlyError(failure));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const auth = getClientAuth();
      unsubscribe = onAuthStateChanged(auth, (user) => {
        if (mounted && user) void verify(user);
      });
      void getRedirectResult(auth).then((result) => {
        if (mounted && result?.user) void verify(result.user);
      }).catch((failure: unknown) => {
        if (mounted) setError(friendlyError(failure));
      });
    } catch (failure) {
      setError(friendlyError(failure));
    }
    return () => { mounted = false; unsubscribe?.(); };
    // verify is stable for this screen lifecycle; auth listener is installed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPendingUid("");
    checkedUid.current = null;
    try {
      const result = await signInWithEmailAndPassword(getClientAuth(), email.trim(), password);
      await verify(result.user);
    } catch (failure) {
      setError(friendlyError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function submitGoogle() {
    setBusy(true);
    setError("");
    setPendingUid("");
    checkedUid.current = null;
    try {
      const auth = getClientAuth();
      const provider = createGoogleProvider();
      if (window.matchMedia("(pointer: coarse)").matches) {
        await signInWithRedirect(auth, provider);
        return;
      }
      const result = await signInWithPopup(auth, provider);
      await verify(result.user);
    } catch (failure) {
      setError(friendlyError(failure));
      setBusy(false);
    }
  }

  async function recheckRole() {
    const user = getClientAuth().currentUser;
    if (user) {
      checkedUid.current = null;
      await verify(user);
    }
  }

  async function leaveAccount() {
    await signOut(getClientAuth());
    checkedUid.current = null;
    setPendingUid("");
    setError("");
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="brand"><div className="brand-mark">S</div><div><div className="brand-name">Sarenga</div><div className="brand-caption">District content studio</div></div></div>
        <div>
          <div className="eyebrow" style={{ color: "#cfdda8" }}>Private workspace</div>
          <div className="login-art">Local stories.<br /><em>Thoughtfully</em><br />published.</div>
          <p className="login-note">A focused administration space for the Sarenga district app. Sign in with an approved account to manage the public directory.</p>
        </div>
        <div className="login-footer">SAR­ENGA · BANKURA, WEST BENGAL</div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="eyebrow">Administrator access</div>
          <h1>Welcome back</h1>
          <p>Sign in with your Firebase account. Only users whose Firestore profile has <strong>role: Admin</strong> can enter.</p>
          {error && <div className="notice error" role="alert">{error}{pendingUid && <div className="small-label" style={{ marginTop: 8 }}>Signed-in UID: <code>{pendingUid}</code></div>}</div>}
          {pendingUid && <div style={{ display: "flex", gap: 8, marginBottom: 12 }}><button className="button button-secondary" type="button" onClick={() => void recheckRole()}>Check role again</button><button className="button button-quiet" type="button" onClick={() => void leaveAccount()}>Switch account</button></div>}
          <button className="button button-secondary" type="button" onClick={() => void submitGoogle()} disabled={busy}>
            <span className="google-mark">G</span>{busy ? "Checking access…" : "Continue with Google"}
          </button>
          <div className="divider">or use email and password</div>
          <form className="login-form" onSubmit={submitEmail}>
            <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? <><span className="spinner" /> Signing in…</> : "Sign in securely"}</button>
          </form>
          <p className="auth-note">Admin accounts are provisioned in Firebase Authentication. There is no public sign-up page. A trusted project owner must assign the Firestore role.</p>
        </div>
      </section>
    </main>
  );
}
