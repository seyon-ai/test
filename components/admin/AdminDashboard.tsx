"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { adminRequest } from "@/lib/admin-request";
import { getClientAuth } from "@/lib/firebase-client";
import { collections, recordTitle, type CollectionName, type Draft } from "@/lib/content-model";
import CommunityMembershipManager from "@/components/admin/CommunityMembershipManager";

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
  const [accessMessage, setAccessMessage] = useState("");
  const [collection, setCollection] = useState<CollectionName>("articles");
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [syncingPolicies, setSyncingPolicies] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: "error" | "success" } | null>(null);
  const [search, setSearch] = useState("");
  const [managingCommunity, setManagingCommunity] = useState<AdminRecord | null>(null);
  const listRequestSequence = useRef(0);

  const verifyRole = useCallback(async (user: User) => {
    setIdentity(user);
    setAccess("checking");
    setAccessMessage("");
    try {
      const response = await adminRequest("/api/admin/access");
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setAccess("denied");
        setAccessMessage(data.error ?? "This account isn’t approved to manage the site. Ask a site owner for access.");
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
        void verifyRole(user);
      });
    } catch (error) {
      console.error("Admin sign-in could not be initialized", error);
      setAccess("denied");
      setAccessMessage("Could not confirm administrator access. Please contact the site owner.");
    }
    return () => { active = false; unsubscribe?.(); };
  }, [router, verifyRole]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("collection");
    if (collections.some((item) => item.id === fromUrl)) setCollection(fromUrl as CollectionName);
  }, []);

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
      console.error("Admin content list could not be loaded", error);
      if (firstPage) setRecords([]);
      setNotice({ text: error instanceof Error ? error.message : "Could not load content. Please try again.", type: "error" });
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
  const createActionLabel = collection === "notices" ? "Post a notice" : `New ${singular}`;

  function startCreate() {
    setNotice(null);
    router.push(`/admin/editor?collection=${encodeURIComponent(collection)}`);
  }

  function startEdit(record: AdminRecord) {
    setNotice(null);
    router.push(`/admin/editor?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(record.id)}`);
  }

  async function syncCommunityPolicies() {
    setSyncingPolicies(true);
    setNotice(null);
    try {
      const response = await adminRequest("/api/admin/community-policies/sync", { method: "POST" });
      const result = await response.json().catch(() => ({})) as { synced?: number; skipped?: number; countsUpdated?: number; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sync community join policies.");
      const skipped = result.skipped ?? 0;
      setNotice({
        text: `Access settings refreshed for ${result.synced ?? 0} communities; automatic member counts refreshed for ${result.countsUpdated ?? 0}${skipped ? `; ${skipped} community record(s) need review` : ""}. New and edited communities update automatically.`,
        type: "success",
      });
    } catch (error) {
      console.error("Community access refresh failed", error);
      setNotice({ text: error instanceof Error ? error.message : "Could not refresh community access settings.", type: "error" });
    } finally {
      setSyncingPolicies(false);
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

  if (access === "checking") return <main className="login-panel"><div className="login-card"><div className="eyebrow">Sarenga admin</div><h1>Checking access</h1><div className="skeleton" /><p className="auth-note">Confirming administrator access.</p></div></main>;

  if (access === "denied") return <main className="login-panel" style={{ minHeight: "100vh" }}><div className="login-card"><div className="eyebrow">Administrator access</div><h1>Access not granted</h1><div className="notice error">{accessMessage}</div><p className="auth-note">Only approved administrators can manage this site. Ask a site owner if you need access.</p><div style={{ display: "flex", gap: 9 }}><button className="button button-primary" onClick={() => identity && void verifyRole(identity)}>Check again</button><button className="button button-secondary" onClick={() => void logout()}>Sign out</button></div></div></main>;

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">S</div><div><div className="brand-name">Sarenga</div><div className="brand-caption">Admin workspace</div></div></div>
      <div className="nav-label">Content</div>
      <nav className="nav-list" aria-label="Content collections">
        {collections.map((item) => <button key={item.id} className={`nav-item${collection === item.id ? " active" : ""}`} onClick={() => { setCollection(item.id); setSearch(""); setNotice(null); router.replace(`/admin?collection=${item.id}`, { scroll: false }); }}><span>{navGlyph[item.id]}</span><span>{item.label}</span><span className="nav-count">›</span></button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="admin-user"><div className="avatar">{(identity?.displayName ?? identity?.email ?? "A").slice(0, 1).toUpperCase()}</div><div><strong>{identity?.displayName || "Administrator"}</strong><br /><span style={{ color: "#b9c9bf" }}>{identity?.email ?? "Administrator account"}</span></div></div>
        <button className="button signout" onClick={() => void logout()}>↗ &nbsp; Sign out</button>
        <div style={{ marginTop: 13 }}>Administrator access confirmed.</div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb">Sarenga <span style={{ padding: "0 7px", color: "#b8c1ba" }}>/</span><strong>{selectedLabel}</strong></div><div className="top-actions"><span className="online"><i className="online-dot" /> Admin verified</span><button className="button button-quiet" onClick={() => void loadRecords()} disabled={loading || loadingMore} aria-label="Refresh list">↻</button></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">District directory</div><h1 className="page-title">{selectedLabel}</h1><p className="page-subtitle">{collection === "communities" ? "Create and update communities, manage members, and create or revoke private invite links. Use Repair community access for older records." : collection === "notices" ? "Post an announcement, government notice, or community update and link it to existing app content." : `Create, review, and publish ${singular} records to the Sarenga app.`}</p></div><div className="page-actions">{collection === "communities" && <button className="button button-secondary" onClick={() => void syncCommunityPolicies()} disabled={syncingPolicies}>{syncingPolicies ? <><span className="spinner" /> Updating…</> : "↻  Repair community access"}</button>}<button className="button button-primary" onClick={startCreate}>＋ &nbsp; {createActionLabel}</button></div></div>
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
        <div className="stats">
          <div className="stat-card"><div className="stat-icon">▤</div><div><div className="stat-value">{loading ? "—" : records.length}</div><div className="stat-label">Loaded records</div></div></div>
          <div className="stat-card"><div className="stat-icon">◷</div><div><div className="stat-value">{filteredRecords.length}</div><div className="stat-label">Search matches</div></div></div>
          <div className="stat-card"><div className="stat-icon">◎</div><div><div className="stat-value">Ready</div><div className="stat-label">Content library</div></div></div>
          <div className="stat-card"><div className="stat-icon">✓</div><div><div className="stat-value">Admin</div><div className="stat-label">Verified role</div></div></div>
        </div>
        <section className="table-card">
          <div className="toolbar"><label className="search"><span className="search-icon">⌕</span><input type="search" placeholder={`Search ${selectedLabel.toLowerCase()}…`} value={search} onChange={(e) => setSearch(e.target.value)} /></label><span className="record-count">{loading ? "Loading…" : `${filteredRecords.length} shown · ${records.length} loaded${nextCursor ? " · more available" : ""}`}</span></div>
          {loading ? <div style={{ padding: 24, display: "grid", gap: 12 }}><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
            : filteredRecords.length === 0 ? <div className="empty"><div className="empty-mark">{navGlyph[collection]}</div><strong>{search ? "No records match your search" : `No ${selectedLabel.toLowerCase()} yet`}</strong><p>Use “{createActionLabel}” to publish the first record.</p></div>
              : <div className="table-wrap"><table className="records"><thead><tr><th>Content</th><th>Category</th><th>Published</th><th style={{ textAlign: "right" }}>Actions</th></tr></thead><tbody>{filteredRecords.map((record) => {
                const secondary = collection === "articles" || collection === "notices" ? localizedValue(record.summary ?? record.body) : localizedValue(record.description ?? record.summary);
                return <tr key={record.id}><td><div className="title-cell">{recordTitle(collection, record)}</div><div className="sub-cell">{secondary || "No summary"}</div></td><td><span className="badge">{String(record.topic ?? record.type ?? "directory")}</span></td><td>{typeof record.publishedAt === "string" ? record.publishedAt : <span className="small-label">—</span>}</td><td><div className="row-actions">{collection === "communities" && <button className="icon-button" onClick={() => setManagingCommunity(record)} aria-label={`Manage members for ${recordTitle(collection, record)}`}>Members</button>}<button className="icon-button" onClick={() => startEdit(record)}>Edit</button><button className="icon-button" onClick={() => void deleteRecord(record)} aria-label={`Delete ${recordTitle(collection, record)}`}>Delete</button></div></td></tr>;
              })}</tbody></table></div>}
          {!loading && nextCursor && <div style={{ display: "flex", justifyContent: "center", padding: 14, borderTop: "1px solid var(--line)" }}><button className="button button-secondary" onClick={() => void loadRecords(nextCursor)} disabled={loadingMore}>{loadingMore ? <><span className="spinner" /> Loading…</> : "Load more records"}</button></div>}
        </section>
        <p className="small-label" style={{ margin: "14px 2px 0" }}>Saved changes are published to the Sarenga app. Use each community’s Members action for email-based membership and private invitation links.</p>
      </div>
    </main>
    {managingCommunity && <CommunityMembershipManager community={managingCommunity} onClose={() => setManagingCommunity(null)} />}
  </div>;
}
