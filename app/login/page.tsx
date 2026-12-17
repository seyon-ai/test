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
  if (code === "auth/unauthorized-domain") return "Sign-in isn’t available for this site. Please contact the site owner.";
  if (code === "auth/operation-not-allowed") return "This sign-in method isn’t available. Try another method or contact the site owner.";
  if (code === "auth/popup-blocked") return "Your browser blocked the sign-in window. Try again or use another sign-in method.";
  if (code === "auth/invalid-credential" || code === "auth/invalid-login-credentials" || code === "auth/wrong-password") return "Email or password is incorrect.";
  if (code === "auth/user-not-found") return "No account was found for this email. Check the address or contact the site owner.";
  return "Sign-in could not be completed. Check your connection and try again.";
}

async function checkAdminAccess(): Promise<{ ok: boolean; message?: string }> {
  const response = await adminRequest("/api/admin/access", { method: "GET" });
  if (response.ok) return { ok: true };
  const data = await response.json().catch(() => ({})) as { error?: string };
  if (response.status === 403) {
    return { ok: false, message: data.error ?? "This account isn’t approved to manage the site. Ask a site owner for access." };
  }
  return { ok: false, message: data.error ?? "Could not confirm administrator access. Please try again." };
}

export default function LoginPage() {
  const router = useRouter();
  const checkedUid = useRef<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingAccount, setPendingAccount] = useState(false);

  async function verify(user: User) {
    if (checkedUid.current === user.uid) return;
    checkedUid.current = user.uid;
    setBusy(true);
    setError("");
    setPendingAccount(true);
    try {
      const result = await checkAdminAccess();
      if (result.ok) router.replace("/admin");
      else setError(result.message ?? "This account isn’t approved to manage the site.");
    } catch (failure) {
      console.error("Administrator access check failed", failure);
      setError("Could not confirm administrator access. Please try again or contact the site owner.");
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
        console.error("Sign-in redirect failed", failure);
        if (mounted) setError(friendlyError(failure));
      });
    } catch (failure) {
      console.error("Admin sign-in could not be initialized", failure);
      setError("Sign-in could not be started. Please contact the site owner.");
    }
    return () => { mounted = false; unsubscribe?.(); };
    // verify is stable for this screen lifecycle; auth listener is installed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPendingAccount(false);
    checkedUid.current = null;
    try {
      const result = await signInWithEmailAndPassword(getClientAuth(), email.trim(), password);
      await verify(result.user);
    } catch (failure) {
      console.error("Email sign-in failed", failure);
      setError(friendlyError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function submitGoogle() {
    setBusy(true);
    setError("");
    setPendingAccount(false);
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
      console.error("Google sign-in failed", failure);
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
    setPendingAccount(false);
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
          <p>Sign in with your approved administrator account.</p>
          {error && <div className="notice error" role="alert">{error}</div>}
          {pendingAccount && <div style={{ display: "flex", gap: 8, marginBottom: 12 }}><button className="button button-secondary" type="button" onClick={() => void recheckRole()}>Check access again</button><button className="button button-quiet" type="button" onClick={() => void leaveAccount()}>Switch account</button></div>}
          <button className="button button-secondary" type="button" onClick={() => void submitGoogle()} disabled={busy}>
            <span className="google-mark">G</span>{busy ? "Checking access…" : "Continue with Google"}
          </button>
          <div className="divider">or use email and password</div>
          <form className="login-form" onSubmit={submitEmail}>
            <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
            <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? <><span className="spinner" /> Signing in…</> : "Sign in securely"}</button>
          </form>
          <p className="auth-note">Administrator accounts are created by a site owner. There is no public sign-up page.</p>
        </div>
      </section>
    </main>
  );
}
