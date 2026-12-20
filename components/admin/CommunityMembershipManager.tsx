"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adminRequest } from "@/lib/admin-request";

export type CommunityForMembership = {
  id: string;
  name?: unknown;
  visibility?: unknown;
};

type MemberRecord = {
  uid: string;
  displayName: string;
  role: "admin" | "contributor" | "member";
  photoUrl: string | null;
};

type MembershipResult = {
  community?: { name?: unknown; visibility?: unknown };
  members?: MemberRecord[];
  inviteActive?: boolean;
  error?: string;
};

function localizedValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const text = value as Record<string, unknown>;
    if (typeof text.en === "string" && text.en.trim()) return text.en.trim();
    if (typeof text.bn === "string" && text.bn.trim()) return text.bn.trim();
  }
  return "Community";
}

export default function CommunityMembershipManager({
  community,
  onClose,
}: {
  community: CommunityForMembership;
  onClose: () => void;
}) {
  const [communityName, setCommunityName] = useState(localizedValue(community.name));
  const [visibility, setVisibility] = useState(String(community.visibility ?? "public"));
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [inviteActive, setInviteActive] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "contributor">("member");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const endpoint = `/api/admin/communities/${encodeURIComponent(community.id)}/members`;

  const refresh = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await adminRequest(endpoint);
      const result = await response.json().catch(() => ({})) as MembershipResult;
      if (!response.ok) throw new Error(result.error ?? "Could not load community members.");
      setCommunityName(localizedValue(result.community?.name ?? community.name));
      setVisibility(String(result.community?.visibility ?? community.visibility ?? "public"));
      setMembers(Array.isArray(result.members) ? result.members : []);
      setInviteActive(result.inviteActive === true);
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not load community members." });
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [community.name, community.visibility, endpoint]);

  useEffect(() => { void refresh(true); }, [refresh]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdding(true);
    setNotice(null);
    try {
      const response = await adminRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; member?: MemberRecord };
      if (!response.ok) throw new Error(result.error ?? "Could not add this member.");
      setEmail("");
      setNotice({ type: "success", text: `${result.member?.displayName ?? "Member"} was added to ${communityName}.` });
      await refresh();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not add this member." });
    } finally {
      setAdding(false);
    }
  }

  async function removeMember(member: MemberRecord) {
    if (!window.confirm(`Remove ${member.displayName} from ${communityName}?`)) return;
    setNotice(null);
    try {
      const response = await adminRequest(`${endpoint}/${encodeURIComponent(member.uid)}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not remove this member.");
      setNotice({ type: "success", text: `${member.displayName} was removed.` });
      await refresh();
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not remove this member." });
    }
  }

  async function createInvite() {
    setInviteBusy(true);
    setNotice(null);
    setCopied(false);
    try {
      const response = await adminRequest(`/api/admin/communities/${encodeURIComponent(community.id)}/invite`, { method: "POST" });
      const result = await response.json().catch(() => ({})) as { url?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not create an invitation link.");
      if (!result.url) throw new Error("The invitation link was not returned. Please try again.");
      setInviteUrl(result.url);
      setInviteActive(true);
      setNotice({ type: "success", text: "Invitation link created. It can be reused until it is revoked or replaced." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not create an invitation link." });
    } finally {
      setInviteBusy(false);
    }
  }

  async function revokeInvite() {
    if (!window.confirm("Revoke this invitation link? Anyone who has it will no longer be able to join.")) return;
    setInviteBusy(true);
    setNotice(null);
    try {
      const response = await adminRequest(`/api/admin/communities/${encodeURIComponent(community.id)}/invite`, { method: "DELETE" });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not revoke this invitation link.");
      setInviteActive(false);
      setInviteUrl("");
      setCopied(false);
      setNotice({ type: "success", text: "Invitation link revoked." });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not revoke this invitation link." });
    } finally {
      setInviteBusy(false);
    }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice({ type: "error", text: "Clipboard access was blocked. Select and copy the link from the field." });
    }
  }

  const isPrivate = visibility === "invitationOnly";
  const showInvite = isPrivate || inviteActive;

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal membership-modal" role="dialog" aria-modal="true" aria-labelledby="membership-title">
      <header className="modal-head">
        <div><div className="eyebrow">Community access</div><h2 className="modal-title" id="membership-title">Members &amp; invitations</h2><div className="membership-community-name">{communityName}</div></div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Close member manager">✕</button>
      </header>
      <div className="modal-body membership-body">
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
        <section className="membership-section">
          <div className="membership-section-heading"><div><h3>Manage members</h3><p>Add an existing Sarenga account by email, or remove a member.</p></div><span className="badge">{loading ? "…" : `${members.length} member${members.length === 1 ? "" : "s"}`}</span></div>
          <form className="membership-add-form" onSubmit={(event) => void addMember(event)}>
            <div className="field"><label htmlFor="member-email">Account email</label><input id="member-email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
            <div className="field"><label htmlFor="member-role">Role</label><select id="member-role" value={role} onChange={(event) => setRole(event.target.value as "member" | "contributor")}><option value="member">Member</option><option value="contributor">Contributor</option></select></div>
            <button className="button button-primary" type="submit" disabled={adding || loading}>{adding ? <><span className="spinner" /> Adding…</> : "Add member"}</button>
          </form>
          <div className="member-list" aria-live="polite">
            {loading ? <><div className="skeleton" /><div className="skeleton" /></> : members.length === 0 ? <div className="member-empty">No members yet.</div> : members.map((member) => <div className="member-row" key={member.uid}>
              <div className="member-avatar">{member.photoUrl ? <img src={member.photoUrl} alt="" /> : member.displayName.slice(0, 1).toUpperCase()}</div>
              <div className="member-details"><strong>{member.displayName}</strong><span>{member.role === "admin" ? "Community admin" : member.role === "contributor" ? "Contributor" : "Member"}</span></div>
              <button className="icon-button" type="button" onClick={() => void removeMember(member)} aria-label={`Remove ${member.displayName}`}>Remove</button>
            </div>)}
          </div>
        </section>

        {showInvite && <section className="membership-section invite-section">
          <div className="membership-section-heading"><div><h3>Reusable invitation link</h3><p>{isPrivate ? "Anyone with this link can sign in and join this private community until you revoke it." : "This community is public. The existing link is inactive while public, but can be revoked here."}</p></div><span className={`badge ${inviteActive ? "badge-active" : ""}`}>{inviteActive ? "Active" : "No active link"}</span></div>
          {inviteActive && !inviteUrl && <p className="field-hint invite-hint">For security, the link is shown only when it is created. Create a replacement to reveal a new link; the current link will stop working.</p>}
          {inviteUrl && <div className="invite-link-row"><input aria-label="Invitation link" value={inviteUrl} readOnly onFocus={(event) => event.currentTarget.select()} /><button className="button button-secondary" type="button" onClick={() => void copyInvite()}>{copied ? "Copied" : "Copy link"}</button></div>}
          <div className="invite-actions">
            {isPrivate && <button className="button button-primary" type="button" onClick={() => void createInvite()} disabled={inviteBusy}>{inviteBusy ? <><span className="spinner" /> Working…</> : inviteActive ? "Create replacement link" : "Create invitation link"}</button>}
            {inviteActive && <button className="button button-danger" type="button" onClick={() => void revokeInvite()} disabled={inviteBusy}>Revoke link</button>}
          </div>
        </section>}
      </div>
      <footer className="modal-foot"><span className="small-label">Member counts update automatically after membership changes.</span><div className="foot-right"><button className="button button-secondary" type="button" onClick={() => void refresh(true)} disabled={loading}>Refresh list</button><button className="button button-primary" type="button" onClick={onClose}>Done</button></div></footer>
    </section>
  </div>;
}
