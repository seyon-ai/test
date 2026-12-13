'use client';

import { useEffect, useState } from 'react';
import { isFirebaseConfigured, getDb } from '@/lib/firebase-client';
import { toBn } from '@/lib/format';

/* ------------------------------------------------------------------ */
/* Flash News Manager — add / edit / reorder / activate items that     */
/* appear in the header marquee under the logo.                        */
/* Firestore: collection `flash`, doc { text, link, order, active }    */
/* ------------------------------------------------------------------ */

const EMPTY = { text: '', link: '', active: true };

export default function FlashManager() {
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (!isFirebaseConfigured) return;
    const { collection, getDocs, orderBy, query } = await import('firebase/firestore');
    const snap = await getDocs(query(collection(getDb(), 'flash'), orderBy('order', 'asc')));
    setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    load().catch((e) => setMsg(e.message));
  }, []);

  const save = async () => {
    if (!draft.text.trim()) return setMsg('Flash text is required.');
    setBusy(true);
    setMsg('');
    try {
      const { collection, addDoc, doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      const db = getDb();
      if (editingId) {
        await setDoc(doc(db, 'flash', editingId), { ...draft, updatedAt: serverTimestamp() }, { merge: true });
      } else {
        const nextOrder = items.length ? Math.max(...items.map((i) => i.order ?? 0)) + 1 : 0;
        await addDoc(collection(db, 'flash'), {
          ...draft,
          order: nextOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setDraft(EMPTY);
      setEditingId(null);
      await load();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (it) => {
    const { doc, setDoc } = await import('firebase/firestore');
    await setDoc(doc(getDb(), 'flash', it.id), { active: !(it.active !== false) }, { merge: true });
    await load();
  };

  const remove = async (id) => {
    if (!confirm('Delete this flash item?')) return;
    const { doc, deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(getDb(), 'flash', id));
    await load();
  };

  const move = async (it, dir) => {
    const idx = items.findIndex((x) => x.id === it.id);
    const swap = items[idx + dir];
    if (!swap) return;
    const { doc, setDoc } = await import('firebase/firestore');
    const db = getDb();
    await Promise.all([
      setDoc(doc(db, 'flash', it.id), { order: swap.order ?? idx + dir }, { merge: true }),
      setDoc(doc(db, 'flash', swap.id), { order: it.order ?? idx }, { merge: true }),
    ]);
    await load();
  };

  const edit = (it) => {
    setEditingId(it.id);
    setDraft({ text: it.text || '', link: it.link || '', active: it.active !== false });
  };

  const startNew = () => {
    setEditingId(null);
    setDraft(EMPTY);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Editor */}
      <div className="border border-neutral-200 bg-white p-5">
        <h2 className="font-heading text-sm font-extrabold uppercase tracking-wide text-ink">
          {editingId ? 'Edit flash item' : 'Add flash item'}
        </h2>
        <label className="mb-1 mt-3 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">Text (শিরোনাম)</label>
        <textarea
          value={draft.text}
          onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
          rows={2}
          className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
          placeholder="তাঁতিদের দুর্গা; সীমান্ত এলাকার একমাত্র পূজো।"
        />
        <label className="mb-1 mt-3 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">
          Link (optional — leave empty for plain text)
        </label>
        <input
          value={draft.link}
          onChange={(e) => setDraft((d) => ({ ...d, link: e.target.value }))}
          className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
          placeholder="/post/slug or https://…"
        />
        <label className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
          <input type="checkbox" checked={draft.active} onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))} />
          Active (show in marquee)
        </label>
        {msg && <p className="mt-3 rounded bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">{msg}</p>}
        <div className="mt-4 flex gap-2">
          <button
            onClick={save}
            disabled={busy}
            className="bg-brand px-5 py-2 text-[12.5px] font-bold uppercase tracking-wide text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Saving…' : editingId ? 'Update' : 'Add'}
          </button>
          {(editingId || draft.text) && (
            <button onClick={startNew} className="border border-neutral-300 px-4 py-2 text-[12.5px] font-bold uppercase text-ink-soft">
              Clear
            </button>
          )}
        </div>
        <p className="mt-4 text-[12px] leading-relaxed text-neutral-400">
          Stored in Firestore <code className="rounded bg-paper px-1">flash</code>. Changes go live on the next page
          load (≤60 s). Tip: add a link to make each headline clickable.
        </p>
      </div>

      {/* List */}
      <div className="border border-neutral-200 bg-white">
        <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
          <h2 className="font-heading text-sm font-extrabold uppercase tracking-wide text-ink">
            Live flash items <span className="ml-1 rounded bg-paper px-1.5 text-[11px] text-ink-mute">{toBn(items.length)}</span>
          </h2>
        </div>
        <div className="divide-y divide-neutral-100">
          {items.map((it, i) => (
            <div key={it.id} className="flex items-start gap-2 px-4 py-3">
              <div className="mt-0.5 flex flex-col">
                <button onClick={() => move(it, -1)} disabled={i === 0} className="text-[10px] text-neutral-400 hover:text-brand disabled:opacity-30" aria-label="Move up">
                  ▲
                </button>
                <button onClick={() => move(it, 1)} disabled={i === items.length - 1} className="text-[10px] text-neutral-400 hover:text-brand disabled:opacity-30" aria-label="Move down">
                  ▼
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-[13.5px] font-semibold leading-snug ${it.active === false ? 'text-neutral-400 line-through' : 'text-ink'}`}>
                  {it.text}
                </p>
                {it.link && <p className="truncate text-[11px] text-neutral-400">→ {it.link}</p>}
              </div>
              <button onClick={() => toggle(it)} className="shrink-0 px-1.5 py-1 text-[11px] font-bold uppercase text-amber-600 hover:underline">
                {it.active === false ? 'Show' : 'Hide'}
              </button>
              <button onClick={() => edit(it)} className="shrink-0 px-1.5 py-1 text-[11px] font-bold uppercase text-brand hover:underline">
                Edit
              </button>
              <button onClick={() => remove(it.id)} className="shrink-0 px-1.5 py-1 text-[11px] font-bold uppercase text-red-600 hover:underline">
                Del
              </button>
            </div>
          ))}
          {items.length === 0 && (
            <p className="p-6 text-center text-[13px] text-ink-mute">No flash items yet — add your first one on the left.</p>
          )}
        </div>
      </div>
    </div>
  );
}
