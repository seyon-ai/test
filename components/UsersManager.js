'use client';

import { useEffect, useState } from 'react';
import { getDb } from '@/lib/firebase-client';
import { toBn } from '@/lib/format';

/* ------------------------------------------------------------------ */
/* Users Manager (admin only)                                          */
/*  Lists users/{uid} documents and lets an admin change `role`.       */
/*  Rules: only role "admin" may list users and update roles.          */
/* ------------------------------------------------------------------ */

const ROLES = ['pending', 'editor', 'admin'];
const ROLE_STYLE = {
  admin: 'bg-brand text-white',
  editor: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
};

export default function UsersManager({ currentUid }) {
  const [users, setUsers] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState('');

  const load = async () => {
    const { collection, getDocs, orderBy, query } = await import('firebase/firestore');
    const snap = await getDocs(query(collection(getDb(), 'users'), orderBy('createdAt', 'desc')));
    setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    load().catch((e) => setMsg(e.message));
  }, []);

  const changeRole = async (u, role) => {
    if (u.id === currentUid && role !== 'admin') {
      if (!confirm('You are about to remove your own admin role. Continue?')) return;
    }
    setBusyId(u.id);
    setMsg('');
    try {
      const { doc, updateDoc, serverTimestamp } = await import('firebase/firestore');
      await updateDoc(doc(getDb(), 'users', u.id), { role, updatedAt: serverTimestamp() });
      await load();
      setMsg(`Role updated for ${u.email || u.id.slice(0, 8)} → ${role}`);
    } catch (e) {
      setMsg('Update failed: ' + e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="border border-neutral-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
        <div>
          <h2 className="font-heading text-sm font-extrabold uppercase tracking-wide text-ink">
            Users <span className="ml-1 rounded bg-paper px-1.5 text-[11px] text-ink-mute">{toBn(users.length)}</span>
          </h2>
          <p className="mt-0.5 text-[12px] text-neutral-400">
            Every signed-in account appears here with role <strong>pending</strong> until you promote it.
          </p>
        </div>
        <button onClick={load} className="border border-neutral-300 px-3 py-1.5 text-[12px] font-bold uppercase text-ink-soft hover:border-brand hover:text-brand">
          Refresh
        </button>
      </div>

      {msg && <p className="border-b border-neutral-100 bg-paper px-4 py-2 text-[12.5px] text-ink-soft">{msg}</p>}

      <div className="divide-y divide-neutral-100">
        {users.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-[13px] font-bold text-ink-soft">
              {(u.email || '?')[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold text-ink">
                {u.email || '(no email)'} {u.id === currentUid && <span className="ml-1 text-[11px] font-bold uppercase text-brand">you</span>}
              </p>
              <p className="truncate text-[11px] text-neutral-400">
                uid: {u.id.slice(0, 16)}…{' '}
                {u.createdAt?.seconds ? `· joined ${new Date(u.createdAt.seconds * 1000).toLocaleDateString('en-GB')}` : ''}
              </p>
            </div>
            <span className={`rounded-sm px-2 py-0.5 text-[11px] font-bold uppercase ${ROLE_STYLE[(u.role || 'pending')] || ROLE_STYLE.pending}`}>
              {u.role || 'pending'}
            </span>
            <select
              value={u.role || 'pending'}
              disabled={busyId === u.id}
              onChange={(e) => changeRole(u, e.target.value)}
              className="rounded-sm border border-neutral-300 px-2 py-1.5 text-[12.5px] outline-none focus:border-brand disabled:opacity-50"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        ))}
        {users.length === 0 && <p className="p-6 text-center text-[13px] text-ink-mute">No users yet.</p>}
      </div>

      <div className="border-t border-neutral-100 bg-paper px-4 py-3 text-[12px] leading-relaxed text-neutral-500">
        <strong>Roles:</strong> <code>admin</code> — full control incl. delete + user management ·{' '}
        <code>editor</code> — create/edit posts &amp; flash · <code>pending</code> — signed-in but no access.
        You can also edit the role directly in Firestore → <code>users</code>.
      </div>
    </div>
  );
}
