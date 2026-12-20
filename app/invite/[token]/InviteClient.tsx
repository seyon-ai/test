"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { adminRequest } from "@/lib/admin-request";
import { createGoogleProvider, getClientAuth } from "@/lib/firebase-client";

type InviteResult = {
  community?: { name?: unknown; id?: string };
  alreadyJoined?: boolean;
  error?: string;
};

function localizedValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const text = value as Record<string, unknown>;
    if (typeof text.en === "string" && text.en.trim()) return text.en.trim();
    if (typeof text.bn === "string" && text.bn.trim()) return text.bn.trim();
  }
  return "private community";
}

function authError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  if (code === "auth/invalid-credential" || code === "auth/invalid-login-credentials" || code === "auth/wrong-password") return "Email or password is incorrect.";
  if (code === "auth/user-not-found") return "No account was found for this email. Create an account below or check the address.";
  if (code === "auth/email-already-in-use") return "An account already exists for this email. Sign in instead.";
  if (code === "auth/weak-password") return "Choose a password with at least six characters.";
  if (code === "auth/unauthorized-domain") return "Sign-in is not enabled for this website domain. Contact the site owner.";
  if (code === "auth/operation-not-allowed") return "This sign-in method is not enabled. Contact the site owner.";
  if (code === "auth/popup-blocked") return "Your browser blocked Google sign-in. Try again or choose email and password.";
  if (code === "auth/popup-closed-by-user") return "Google sign-in was closed before it finished.";
  return "Sign-in could not be completed. Check your connection and try again.";
}

export default function InviteClient({ token }: { token: string }) {
  const [communityName, setCommunityName] = useState("private community");
  const [inviteLoading, setInviteLoading] = useState(true);
  const [inviteError, setInviteError] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | "join" | null>(null);
  const [error, setError] = useState("");
  const [joined, setJoined] = useState(false);
  const [alreadyJoined, setAlreadyJoined] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/community-invites/${encodeURIComponent(token)}/accept`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => ({})) as InviteResult;
        if (!response.ok) throw new Error(result.error ?? "This invitation link is invalid or has been revoked.");
        if (!active) return;
        setCommunityName(localizedValue(result.community?.name));
      })
      .catch((failure: unknown) => {
        if (active) setInviteError(failure instanceof Error ? failure.message : "Could not validate this invitation.");
      })
      .finally(() => { if (active) setInviteLoading(false); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const auth = getClientAuth();
      unsubscribe = onAuthStateChanged(auth, (current) => {
        if (!active) return;
        setUser(current);
        setAuthReady(true);
      });
      void getRedirectResult(auth).then((result) => {
        if (active && result?.user) setUser(result.user);
      }).catch((failure: unknown) => {
        console.error("Invitation sign-in redirect failed", failure);
        if (active) setError(authError(failure));
      });
    } catch (failure) {
      console.error("Invitation sign-in could not be initialized", failure);
      setError("Sign-in could not be started. Please contact the site owner.");
      setAuthReady(true);
    }
    return () => { active = false; unsubscribe?.(); };
  }, []);

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("email");
    setError("");
    try {
      const auth = getClientAuth();
      if (mode === "signup") {
        const cleanName = displayName.trim();
        if (!cleanName) throw new Error("Enter your name to create an account.");
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(result.user, { displayName: cleanName.slice(0, 100) });
        setUser(result.user);
      } else {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        setUser(result.user);
      }
      setPassword("");
    } catch (failure) {
      console.error("Invitation email sign-in failed", failure);
      setError(failure instanceof Error && !("code" in failure) ? failure.message : authError(failure));
    } finally {
      setBusy(null);
    }
  }

  async function signInGoogle() {
    setBusy("google");
    setError("");
    try {
      const auth = getClientAuth();
      const provider = createGoogleProvider();
      if (window.matchMedia("(pointer: coarse)").matches) {
        await signInWithRedirect(auth, provider);
        return;
      }
      const result = await signInWithPopup(auth, provider);
      setUser(result.user);
    } catch (failure) {
      console.error("Invitation Google sign-in failed", failure);
      setError(authError(failure));
      setBusy(null);
    }
  }

  async function acceptInvite() {
    setBusy("join");
    setError("");
    try {
      const response = await adminRequest(`/api/community-invites/${encodeURIComponent(token)}/accept`, { method: "POST" });
      const result = await response.json().catch(() => ({})) as InviteResult;
      if (!response.ok) throw new Error(result.error ?? "Could not join this community.");
      setCommunityName(localizedValue(result.community?.name) || communityName);
      setAlreadyJoined(result.alreadyJoined === true);
      setJoined(true);
    } catch (failure) {
      console.error("Community invitation could not be accepted", failure);
      setError(failure instanceof Error ? failure.message : "Could not join this community. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function switchAccount() {
    setError("");
    setJoined(false);
    setAlreadyJoined(false);
    await signOut(getClientAuth());
    setUser(null);
    setMode("signin");
  }

  return <main className="invite-page">
    <div className="invite-brand"><div className="brand-mark">S</div><div><div className="brand-name">Sarenga</div><div className="brand-caption">Community invitation</div></div></div>
    <section className="invite-card">
      <div className="invite-icon" aria-hidden="true">✳</div>
      <div className="eyebrow">Private community</div>
      <h1>{joined ? "You’re in." : inviteLoading ? "Checking your invitation" : inviteError ? "Invitation unavailable" : `Join ${communityName}`}</h1>
      {inviteLoading ? <div className="invite-loading"><div className="skeleton" /><div className="skeleton" /></div>
        : inviteError ? <div className="notice error" role="alert">{inviteError}</div>
          : joined ? <div className="invite-success" role="status">
            <div className="success-mark">✓</div>
            <p>{alreadyJoined ? `You were already a member of ${communityName}.` : `You’ve joined ${communityName}.`}</p>
            <p className="small-label">Open the Sarenga app and find it under your joined communities.</p>
          </div>
            : <>
              <p className="invite-copy">Sign in to your Sarenga account to join. This link can be reused until the community administrator revokes it.</p>
              {!authReady ? <div className="invite-loading"><div className="skeleton" /></div>
                : user ? <div className="invite-signed-in">
                  <div className="invite-account"><div className="avatar">{(user.displayName || user.email || "S").slice(0, 1).toUpperCase()}</div><div><strong>{user.displayName || "Signed in"}</strong><span>{user.email}</span></div></div>
                  {error && <div className="notice error" role="alert">{error}</div>}
                  <button className="button button-primary invite-join-button" type="button" onClick={() => void acceptInvite()} disabled={busy !== null}>{busy === "join" ? <><span className="spinner" /> Joining…</> : `Join ${communityName}`}</button>
                  <button className="button button-quiet invite-switch" type="button" onClick={() => void switchAccount()} disabled={busy !== null}>Use a different account</button>
                </div>
                  : <>
                    {error && <div className="notice error" role="alert">{error}</div>}
                    <button className="button button-secondary invite-google" type="button" onClick={() => void signInGoogle()} disabled={busy !== null}>
                      <span className="google-mark">G</span>{busy === "google" ? "Opening Google…" : "Continue with Google"}
                    </button>
                    <div className="divider">or use email and password</div>
                    <div className="invite-mode-switch" role="tablist" aria-label="Account access">
                      <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "selected" : ""} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button>
                      <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); setError(""); }}>Create account</button>
                    </div>
                    <form className="invite-form" onSubmit={(event) => void submitCredentials(event)}>
                      {mode === "signup" && <div className="field"><label htmlFor="invite-name">Your name</label><input id="invite-name" type="text" autoComplete="name" maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} required /></div>}
                      <div className="field"><label htmlFor="invite-email">Email address</label><input id="invite-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
                      <div className="field"><label htmlFor="invite-password">Password</label><input id="invite-password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 6 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
                      <button className="button button-primary" type="submit" disabled={busy !== null}>{busy === "email" ? <><span className="spinner" /> {mode === "signup" ? "Creating account…" : "Signing in…"}</> : mode === "signup" ? "Create account and continue" : "Sign in and continue"}</button>
                    </form>
                    <p className="invite-footnote">Your sign-in is handled by Firebase Authentication. The invitation is only accepted after you choose Join.</p>
                  </>}
            </>}
    </section>
    <div className="invite-page-footer">SAR­ENGA · BANKURA, WEST BENGAL</div>
  </main>;
}
