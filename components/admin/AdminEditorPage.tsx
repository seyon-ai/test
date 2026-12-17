"use client";

import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import ContentEditor from "./ContentEditor";
import { adminRequest } from "@/lib/admin-request";
import { getClientAuth } from "@/lib/firebase-client";
import { emptyDraft, type CollectionName, type Draft } from "@/lib/content-model";

type Props = { collection: CollectionName; initialRecordId: string | null };
type AccessState = "checking" | "denied" | "ready";
type EditorStatus = { text: string; type: "error" | "success" } | null;
type AdminRecord = Draft & { id: string };

export default function AdminEditorPage({ collection, initialRecordId }: Props) {
  const router = useRouter();
  const [access, setAccess] = useState<AccessState>("checking");
  const [identity, setIdentity] = useState<User | null>(null);
  const [accessMessage, setAccessMessage] = useState("");
  const [recordId, setRecordId] = useState<string | null>(initialRecordId);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(collection));
  const [loading, setLoading] = useState(Boolean(initialRecordId));
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<EditorStatus>(null);

  const verifyAccess = useCallback(async (user: User) => {
    setIdentity(user);
    setAccess("checking");
    setAccessMessage("");
    try {
      const response = await adminRequest("/api/admin/access");
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setAccess("denied");
        setAccessMessage(data.error ?? "Could not verify administrator access.");
        return;
      }
      setAccess("ready");
    } catch (error) {
      console.error("Administrator access check failed", error);
      setAccess("denied");
      setAccessMessage("Could not confirm administrator access. Please try again or contact the site owner.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onAuthStateChanged(getClientAuth(), (user) => {
        if (!active) return;
        if (!user) {
          router.replace("/login");
          return;
        }
        void verifyAccess(user);
      });
    } catch (error) {
      console.error("Admin sign-in could not be initialized", error);
      setAccess("denied");
      setAccessMessage("Could not confirm administrator access. Please contact the site owner.");
    }
    return () => { active = false; unsubscribe?.(); };
  }, [router, verifyAccess]);

  const loadRecord = useCallback(async () => {
    if (access !== "ready" || !recordId) return;
    setLoading(true);
    setLoadError("");
    try {
      const response = await adminRequest(`/api/admin/${collection}/${encodeURIComponent(recordId)}`);
      const data = await response.json() as { item?: AdminRecord; error?: string };
      if (!response.ok || !data.item) throw new Error(data.error ?? "Could not load this content.");
      setDraft(data.item);
    } catch (error) {
      console.error("Admin content load failed", error);
      setLoadError(error instanceof Error ? error.message : "Could not load this content.");
    } finally {
      setLoading(false);
    }
  }, [access, collection, recordId]);

  useEffect(() => {
    if (access !== "ready") return;
    if (!recordId) {
      setDraft(emptyDraft(collection));
      setLoading(false);
      setLoadError("");
      return;
    }
    void loadRecord();
  }, [access, collection, loadRecord, recordId]);

  const backToCollection = useCallback(() => {
    router.replace(`/admin?collection=${encodeURIComponent(collection)}`);
  }, [collection, router]);

  async function saveRecord(value: Draft) {
    setSaving(true);
    setStatus(null);
    try {
      const payload = { ...value };
      delete payload.id;
      const response = recordId
        ? await adminRequest(`/api/admin/${collection}/${encodeURIComponent(recordId)}`, { method: "PATCH", body: JSON.stringify(payload) })
        : await adminRequest(`/api/admin/${collection}`, { method: "POST", body: JSON.stringify(payload) });
      const data = await response.json().catch(() => ({})) as { id?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save this record.");
      const savedId = recordId ?? data.id;
      if (!savedId) throw new Error("The content was saved, but it couldn’t be opened for editing. Return to the list and check it.");
      setStatus({ text: "Saved successfully. Changes are published to the app.", type: "success" });
      if (!recordId) {
        setRecordId(savedId);
        router.replace(`/admin/editor?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(savedId)}`, { scroll: false });
      }
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await signOut(getClientAuth());
    router.replace("/login");
  }

  if (access === "checking") return <main className="editor-page"><div className="editor-state"><div className="eyebrow">Sarenga admin</div><h1>Checking access</h1><div className="skeleton" /><p className="auth-note">Confirming administrator access.</p></div></main>;

  if (access === "denied") return <main className="editor-page"><section className="editor-state"><div className="eyebrow">Administrator access</div><h1>Access not granted</h1><div className="notice error">{accessMessage}</div><p className="auth-note">Only approved administrators can manage this site. Ask a site owner if you need access.</p><div className="foot-right"><button className="button button-secondary" onClick={() => identity && void verifyAccess(identity)}>Check again</button><button className="button button-primary" onClick={() => void logout()}>Sign out</button></div></section></main>;

  if (loading) return <main className="editor-page"><div className="editor-state"><div className="eyebrow">{collection}</div><h1>Opening content</h1><div className="skeleton" /><p className="auth-note">Getting this content ready to edit.</p></div></main>;

  if (loadError) return <main className="editor-page"><div className="editor-state"><div className="eyebrow">{collection}</div><h1>Could not open this record</h1><div className="notice error">{loadError}</div><div className="foot-right"><button className="button button-secondary" onClick={backToCollection}>Back to collection</button><button className="button button-primary" onClick={() => void loadRecord()}>Try again</button></div></div></main>;

  return <ContentEditor collection={collection} initial={draft} editing={Boolean(recordId)} saving={saving} status={status} onClose={backToCollection} onSave={saveRecord} />;
}
