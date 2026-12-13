'use client';

import { useEffect, useState } from 'react';
import { isFirebaseConfigured, getDb } from '@/lib/firebase-client';

/* ------------------------------------------------------------------ */
/* Site Settings — brand name, tagline, contact, social links          */
/* Firestore: document `settings/site`                                 */
/* ------------------------------------------------------------------ */

const FIELDS = [
  ['siteName', 'Site name', 'Gram Bangla'],
  ['tagline', 'Tagline (Bengali)', 'গ্রামের খবর, গ্রামের কথা'],
  ['email', 'Contact email', 'bankuragrambangla@gmail.com'],
  ['address', 'Address', 'At – Sarenga, Post & PS – Sarenga, Dist – Bankura, West Bengal, Pin – 722150'],
  ['facebook', 'Facebook URL', 'https://www.facebook.com/bankuragrambangla'],
  ['youtube', 'YouTube URL', 'https://www.youtube.com/@GRAMBANGLAWB'],
  ['instagram', 'Instagram URL', 'https://www.instagram.com/bankuragrambangla'],
];

export default function SettingsManager() {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      if (!isFirebaseConfigured) return;
      const { doc, getDoc } = await import('firebase/firestore');
      const snap = await getDoc(doc(getDb(), 'settings', 'site'));
      if (snap.exists()) setForm(snap.data());
    })().catch((e) => setMsg(e.message));
  }, []);

  const save = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      await setDoc(doc(getDb(), 'settings', 'site'), { ...form, updatedAt: serverTimestamp() }, { merge: true });
      setMsg('Saved ✓ — live on next page load');
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl border border-neutral-200 bg-white p-5">
      <h2 className="font-heading text-sm font-extrabold uppercase tracking-wide text-ink">Site settings</h2>
      <p className="mt-1 text-[12.5px] text-neutral-400">These values appear in the header, footer and social buttons.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([key, label, ph]) => (
          <div key={key} className={key === 'address' ? 'sm:col-span-2' : ''}>
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">{label}</label>
            <input
              value={form[key] ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              placeholder={ph}
              className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </div>
        ))}
      </div>
      {msg && <p className="mt-3 rounded bg-paper px-3 py-2 text-[12.5px] text-ink-soft">{msg}</p>}
      <button
        onClick={save}
        disabled={busy}
        className="mt-4 bg-brand px-5 py-2 text-[12.5px] font-bold uppercase tracking-wide text-white hover:bg-brand-dark disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Save settings'}
      </button>
    </div>
  );
}
