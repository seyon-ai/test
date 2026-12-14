"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import ContentEditor from "./ContentEditor";
import { adminRequest } from "@/lib/admin-request";
import { getClientAuth } from "@/lib/firebase-client";
import { collections, emptyDraft, recordTitle, type CollectionName, type Draft } from "@/lib/content-model";

type AdminRecord = Draft & { id: string };
type AccessState = "checking" | "denied" | "ready";

const navGlyph: Record<CollectionName, string> = { articles: "▤", schemes: "◫", communities: "◉", notices: "◈" };

function localizedValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const text = value as Record<string, unknown>;
    if (typeof text.en === "string" && text.en) return text.en;
    if (typeof text.bn === "string") return text.bn;
  }
  return "";
}

export default function AdminDashboard() {
  const router = useRouter();
  const [access, setAccess] = useState<AccessState>("checking");
  const [identity, setIdentity] = useState<User | null>(null);
  const [uid, setUid] = useState("");
  const [accessMessage, setAccessMessage] = useState("");
  const [collection, setCollection] = useState<CollectionName>("articles");
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: "error" | "success" } | null>(null);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<{ draft: Draft; editing: boolean } | null>(null);
  const listRequestSequence = useRef(0);

  const verifyRole = useCallback(async (user: User) => {
    setIdentity(user);
    setUid(user.uid);
    setAccess("checking");
    setAccessMessage("");
    try {
      const response = await adminRequest("/api/admin/access");
      const data = await response.json().catch(() => ({})) as { error?: string; uid?: string };
      if (!response.ok) {
        setAccess("denied");
        setAccessMessage(`${data.error ?? "Admin role is required."} Set users/${user.uid}.role to the exact string "Admin" in Firestore, then check again.`);
        return;
      }
      setAccess("ready");
    } catch (error) {
      setAccess("denied");
      setAccessMessage(error instanceof Error ? error.message : "Could not verify administrator access.");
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
        void verifyRole(user);
      });
    } catch (error) {
      setAccess("denied");
      setAccessMessage(error instanceof Error ? error.message : "Firebase web configuration is missing.");
    }
    return () => { active = false; unsubscribe?.(); };
  }, [router, verifyRole]);

  const loadRecords = useCallback(async (cursor: string | null = null) => {
    if (access !== "ready") return;
    const requestId = ++listRequestSequence.current;
    const firstPage = cursor === null;
    if (firstPage) {
      setLoading(true);
      setNextCursor(null);
    } else {
      setLoadingMore(true);
    }
    try {
      const suffix = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      const response = await adminRequest(`/api/admin/${collection}${suffix}`);
      const data = await response.json() as { items?: AdminRecord[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not load records.");
      if (requestId !== listRequestSequence.current) return;
      const items = data.items ?? [];
      setRecords((current) => firstPage ? items : [...current, ...items.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setNextCursor(data.nextCursor ?? null);
    } catch (error) {
      if (requestId !== listRequestSequence.current) return;
      if (firstPage) setRecords([]);
      setNotice({ text: error instanceof Error ? error.message : "Could not load records.", type: "error" });
    } finally {
      if (requestId === listRequestSequence.current) {
        if (firstPage) setLoading(false);
        else setLoadingMore(false);
      }
    }
  }, [access, collection]);

  useEffect(() => { void loadRecords(); }, [loadRecords]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    const sorted = [...records].sort((a, b) => String(b.publishedAt ?? "").localeCompare(String(a.publishedAt ?? "")) || recordTitle(collection, a).localeCompare(recordTitle(collection, b)));
    if (!query) return sorted;
    return sorted.filter((record) => `${record.id} ${recordTitle(collection, record)} ${JSON.stringify(record)}`.toLowerCase().includes(query));
  }, [collection, records, search]);

  const selectedLabel = collections.find((item) => item.id === collection)?.label ?? collection;
  const singular = collections.find((item) => item.id === collection)?.singular ?? "record";

  function startCreate() {
    setNotice(null);
    setEditor({ draft: emptyDraft(collection), editing: false });
  }

  function startEdit(record: AdminRecord) {
    setNotice(null);
    setEditor({ draft: { ...record }, editing: true });
  }

  async function saveRecord(draft: Draft) {
    setSaving(true);
    setNotice(null);
    try {
      const payload = { ...draft };
      const id = typeof payload.id === "string" ? payload.id : "";
      delete payload.id;
      const response = id
        ? await adminRequest(`/api/admin/${collection}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) })
        : await adminRequest(`/api/admin/${collection}`, { method: "POST", body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({})) as { id?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save this record.");
      const savedId = id || result.id;
      if (!savedId) throw new Error("The record was saved, but the server did not return its document ID.");
      const savedRecord = { ...payload, id: savedId } as AdminRecord;
      setRecords((current) => current.some((record) => record.id === savedId)
        ? current.map((record) => record.id === savedId ? savedRecord : record)
        : [savedRecord, ...current]);
      setEditor(null);
      setNotice({ text: `${singular.charAt(0).toUpperCase()}${singular.slice(1)} saved successfully.`, type: "success" });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Could not save this record.", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(record: AdminRecord) {
    if (!window.confirm(`Delete “${recordTitle(collection, record)}”? This cannot be undone.`)) return;
    setNotice(null);
    try {
      const response = await adminRequest(`/api/admin/${collection}/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete this record.");
      setRecords((current) => current.filter((item) => item.id !== record.id));
      setNotice({ text: `${singular} deleted.`, type: "success" });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Could not delete this record.", type: "error" });
    }
  }

  async function logout() {
    await signOut(getClientAuth());
    router.replace("/login");
  }

  if (access === "checking") return <main className="login-panel"><div className="login-card"><div className="eyebrow">Sarenga admin</div><h1>Checking access</h1><div className="skeleton" /><p className="auth-note">Verifying your Firebase account and Firestore role.</p></div></main>;

  if (access === "denied") return <main className="login-panel" style={{ minHeight: "100vh" }}><div className="login-card"><div className="eyebrow">Administrator access</div><h1>Access not granted</h1><div className="notice error">{accessMessage}<div className="small-label" style={{ marginTop: 10 }}>UID: <code>{uid || "not available"}</code></div></div><p className="auth-note">Role changes must be made by a trusted project owner in Firebase Console or with the Firebase Admin SDK. This panel cannot grant its own role.</p><div style={{ display: "flex", gap: 9 }}><button className="button button-primary" onClick={() => identity && void verifyRole(identity)}>Check again</button><button className="button button-secondary" onClick={() => void logout()}>Sign out</button></div></div></main>;

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">S</div><div><div className="brand-name">Sarenga</div><div className="brand-caption">Admin workspace</div></div></div>
      <div className="nav-label">Content</div>
      <nav className="nav-list" aria-label="Content collections">
        {collections.map((item) => <button key={item.id} className={`nav-item${collection === item.id ? " active" : ""}`} disabled={saving} onClick={() => { setEditor(null); setCollection(item.id); setSearch(""); setNotice(null); }}><span>{navGlyph[item.id]}</span><span>{item.label}</span><span className="nav-count">›</span></button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="admin-user"><div className="avatar">{(identity?.displayName ?? identity?.email ?? "A").slice(0, 1).toUpperCase()}</div><div><strong>{identity?.displayName || "Administrator"}</strong><br /><span style={{ color: "#b9c9bf" }}>{identity?.email ?? "Firebase account"}</span></div></div>
        <button className="button signout" onClick={() => void logout()}>↗ &nbsp; Sign out</button>
        <div style={{ marginTop: 13 }}>Admin role verified from<br /><code>users/{uid}.role</code></div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb">Sarenga <span style={{ padding: "0 7px", color: "#b8c1ba" }}>/</span><strong>{selectedLabel}</strong></div><div className="top-actions"><span className="online"><i className="online-dot" /> Admin verified</span><button className="button button-quiet" onClick={() => void loadRecords()} disabled={loading || loadingMore} aria-label="Refresh list">↻</button></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">District directory</div><h1 className="page-title">{selectedLabel}</h1><p className="page-subtitle">Create, review, and publish {singular} records to the Sarenga app.</p></div><button className="button button-primary" onClick={startCreate}>＋ &nbsp; New {singular}</button></div>
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
        <div className="stats">
          <div className="stat-card"><div className="stat-icon">▤</div><div><div className="stat-value">{loading ? "—" : records.length}</div><div className="stat-label">Loaded records</div></div></div>
          <div className="stat-card"><div className="stat-icon">◷</div><div><div className="stat-value">{filteredRecords.length}</div><div className="stat-label">Search matches</div></div></div>
          <div className="stat-card"><div className="stat-icon">◎</div><div><div className="stat-value">Live</div><div className="stat-label">Firestore connection</div></div></div>
          <div className="stat-card"><div className="stat-icon">✓</div><div><div className="stat-value">Admin</div><div className="stat-label">Verified role</div></div></div>
        </div>
        <section className="table-card">
          <div className="toolbar"><label className="search"><span className="search-icon">⌕</span><input type="search" placeholder={`Search ${selectedLabel.toLowerCase()}…`} value={search} onChange={(e) => setSearch(e.target.value)} /></label><span className="record-count">{loading ? "Loading…" : `${filteredRecords.length} shown · ${records.length} loaded${nextCursor ? " · more available" : ""}`}</span></div>
          {loading ? <div style={{ padding: 24, display: "grid", gap: 12 }}><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
            : filteredRecords.length === 0 ? <div className="empty"><div className="empty-mark">{navGlyph[collection]}</div><strong>{search ? "No records match your search" : `No ${selectedLabel.toLowerCase()} yet`}</strong><p>Use “New {singular}” to publish the first record.</p></div>
              : <div className="table-wrap"><table className="records"><thead><tr><th>Content</th><th>Category</th><th>Published</th><th style={{ textAlign: "right" }}>Actions</th></tr></thead><tbody>{filteredRecords.map((record) => {
                const secondary = collection === "articles" || collection === "notices" ? localizedValue(record.summary ?? record.body) : localizedValue(record.description ?? record.summary);
                return <tr key={record.id}><td><div className="title-cell">{recordTitle(collection, record)}</div><div className="sub-cell">{secondary || "No summary"}</div><div className="small-label" style={{ marginTop: 5, fontFamily: "monospace", userSelect: "all" }}>ID: {record.id}</div></td><td><span className="badge">{String(record.topic ?? record.type ?? "directory")}</span></td><td>{typeof record.publishedAt === "string" ? record.publishedAt : <span className="small-label">—</span>}</td><td><div className="row-actions"><button className="icon-button" onClick={() => startEdit(record)}>Edit</button><button className="icon-button" onClick={() => void deleteRecord(record)} aria-label={`Delete ${recordTitle(collection, record)}`}>Delete</button></div></td></tr>;
              })}</tbody></table></div>}
          {!loading && nextCursor && <div style={{ display: "flex", justifyContent: "center", padding: 14, borderTop: "1px solid var(--line)" }}><button className="button button-secondary" onClick={() => void loadRecords(nextCursor)} disabled={loadingMore}>{loadingMore ? <><span className="spinner" /> Loading…</> : "Load more records"}</button></div>}
        </section>
        <p className="small-label" style={{ margin: "14px 2px 0" }}>Catalog writes use the server-side Firebase Admin SDK and are authorized only after the Firestore <code>users/{uid}.role</code> check. Community membership and chat are not managed here.</p>
      </div>
    </main>
    {editor && <ContentEditor key={`${collection}-${editor.editing ? String(editor.draft.id ?? "edit") : "new"}`} collection={collection} initial={editor.draft} editing={editor.editing} saving={saving} onClose={() => setEditor(null)} onSave={saveRecord} />}
  </div>;
}
