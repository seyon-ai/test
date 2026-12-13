'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES } from '@/lib/config';
import { plainText, slugify, toBn } from '@/lib/format';
import { isFirebaseConfigured, getFirebaseAuth, getDb } from '@/lib/firebase-client';
import FlashManager from './FlashManager';
import SettingsManager from './SettingsManager';
import UsersManager from './UsersManager';

/* ------------------------------------------------------------------ */
/* Admin / Newsroom                                                    */
/*  1. Firebase Auth (email + password)                                */
/*  2. On sign-in a users/{uid} document is created with role=pending  */
/*  3. The owner edits the role in Firestore (or the Users tab)        */
/*  4. Newsroom unlocks for role "editor" / "admin"                    */
/* ------------------------------------------------------------------ */

const EMPTY = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  categories: [],
  tags: [],
  image: '',
  status: 'published',
};

export default function AdminApp() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null); // { role, email, displayName }
  const [profileLoading, setProfileLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [posts, setPosts] = useState([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [view, setView] = useState('list'); // list | editor | flash | settings | users

  /* ---------- Auth state ---------- */
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setReady(true);
      return;
    }
    let unsub = () => {};
    (async () => {
      const { onAuthStateChanged } = await import('firebase/auth');
      const auth = getFirebaseAuth();
      unsub = onAuthStateChanged(auth, (u) => {
        setUser(u);
        setReady(true);
      });
    })();
    return () => unsub();
  }, []);

  /* ---------- Load / create the user's Firestore profile ---------- */
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setProfileLoading(true);
      try {
        const { doc, getDoc, setDoc, serverTimestamp } = await import('firebase/firestore');
        const db = getDb();
        const ref = doc(db, 'users', user.uid);
        const snap = await getDoc(ref);

        if (!snap.exists()) {
          // First sign-in → create profile with role "pending" (rules enforce this)
          await setDoc(ref, {
            email: user.email || '',
            displayName: user.displayName || '',
            photoURL: user.photoURL || '',
            role: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Always re-read so a role change made in Firestore shows up on refresh
        const fresh = await getDoc(ref);
        if (!cancelled) setProfile({ id: user.uid, ...(fresh.data() || {}) });
      } catch (e) {
        if (!cancelled) setProfile({ role: 'pending', error: e.message });
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const role = (profile?.role || 'pending').toString().toLowerCase();
  const isAdmin = role === 'admin';
  const isStaff = role === 'editor' || role === 'admin';

  /* ---------- Data ---------- */
  const loadPosts = async () => {
    if (!isFirebaseConfigured) return;
    const { collection, getDocs, orderBy, query, limit } = await import('firebase/firestore');
    const snap = await getDocs(query(collection(getDb(), 'posts'), orderBy('date', 'desc'), limit(300)));
    setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    if (user && isStaff) loadPosts().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isStaff]);

  const login = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    } catch (err) {
      setError(err?.code === 'auth/invalid-credential' ? 'Wrong email or password.' : err?.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    const { signOut } = await import('firebase/auth');
    await signOut(getFirebaseAuth());
    setUser(null);
    setProfile(null);
  };

  const save = async (data) => {
    setBusy(true);
    setError('');
    try {
      const { collection, addDoc, doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      const db = getDb();
      const payload = {
        ...data,
        slug: data.slug || slugify(data.title),
        categories: data.categories.length ? data.categories : ['uncategorized'],
        tags: typeof data.tags === 'string' ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : data.tags,
        date: data.date || new Date().toISOString(),
        updatedAt: serverTimestamp(),
        author: 'grambangla',
      };
      if (data.id) {
        await setDoc(doc(db, 'posts', data.id), payload, { merge: true });
      } else {
        await addDoc(collection(db, 'posts'), { ...payload, createdAt: serverTimestamp() });
      }
      await loadPosts();
      setView('list');
      setEditing(null);
    } catch (err) {
      setError(err?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this post permanently?')) return;
    const { doc, deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(getDb(), 'posts', id));
    await loadPosts();
  };

  const filtered = useMemo(() => {
    const n = q.toLowerCase().trim();
    if (!n) return posts;
    return posts.filter((p) => (p.title || '').toLowerCase().includes(n) || (p.slug || '').toLowerCase().includes(n));
  }, [posts, q]);

  const stats = useMemo(() => {
    const published = posts.filter((p) => (p.status || 'published') !== 'draft').length;
    return { total: posts.length, published, drafts: posts.length - published };
  }, [posts]);

  /* ---------- Not configured ---------- */
  if (!isFirebaseConfigured) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="font-heading text-2xl font-extrabold text-ink">Newsroom · Firebase setup required</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">
          This admin panel becomes active once Firebase is connected. Add your config to{' '}
          <code className="rounded bg-paper px-1.5 py-0.5 text-[13px]">.env.local</code> (see{' '}
          <code className="rounded bg-paper px-1.5 py-0.5 text-[13px]">.env.example</code>), enable{' '}
          <strong>Email/Password</strong> auth, create an editor user, then reload.
        </p>
        <ol className="mt-5 list-decimal space-y-2 pl-5 text-[14px] text-ink-soft">
          <li>Create a Firebase project → enable Firestore + Authentication (Email/Password).</li>
          <li>Paste the web config into <code>.env.local</code> (or Vercel → Environment Variables).</li>
          <li>Set <code>FIREBASE_SERVICE_ACCOUNT</code> and <code>IMGBB_API_KEY</code>.</li>
          <li>Run <code>npm run seed</code> to import the 1,469 migrated posts.</li>
          <li>
            In Firestore, open <code>users/{'{your-uid}'}</code> and set <code>role: "admin"</code> for your own account.
          </li>
        </ol>
      </div>
    );
  }

  /* ---------- Loading ---------- */
  if (!ready) return <div className="p-16 text-center text-ink-mute">Loading newsroom…</div>;

  /* ---------- Login ---------- */
  if (!user) {
    return (
      <div className="mx-auto max-w-sm px-4 py-16 sm:py-20">
        <div className="border border-neutral-200 bg-white p-6 sm:p-8">
          <h1 className="font-heading text-xl font-extrabold uppercase tracking-wide text-ink">Newsroom Login</h1>
          <p className="mt-1 text-[13px] text-ink-mute">Gram Bangla editorial access only.</p>
          <form onSubmit={login} className="mt-6 space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
            {error && <p className="rounded bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{error}</p>}
            <button
              disabled={busy}
              className="w-full bg-brand py-2.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ---------- Profile loading ---------- */
  if (profileLoading) return <div className="p-16 text-center text-ink-mute">Checking your access…</div>;

  /* ---------- Signed in, but role not granted ---------- */
  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center sm:py-20">
        <div className="border border-neutral-200 bg-white p-6 sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-2xl">⏳</div>
          <h1 className="mt-4 font-heading text-lg font-extrabold text-ink">Access pending</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
            You are signed in as <strong>{user.email}</strong>, but your account has role{' '}
            <code className="rounded bg-paper px-1.5 py-0.5 text-[12px] font-bold text-amber-700">{role}</code>.
          </p>
          <div className="mt-4 rounded border border-neutral-200 bg-paper p-3 text-left text-[12px] leading-relaxed text-ink-soft">
            <p className="font-bold uppercase tracking-wide text-ink-mute">A user document was created for you</p>
            <p className="mt-1">
              Firestore → <code>users</code> → <code>{user.uid.slice(0, 10)}…</code>
            </p>
            <p className="mt-1">
              Change <code>role</code> to <strong>editor</strong> or <strong>admin</strong>, then click “Refresh
              access” below.
            </p>
          </div>
          {profile?.error && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-[12px] text-red-700">{profile.error}</p>}
          <div className="mt-5 flex gap-2">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 bg-brand py-2.5 text-sm font-bold uppercase tracking-wide text-white hover:bg-brand-dark"
            >
              Refresh access
            </button>
            <button onClick={logout} className="border border-neutral-300 px-4 py-2.5 text-sm font-bold uppercase text-ink-soft">
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Dashboard ---------- */
  const TABS = [
    ['list', '📰 Posts'],
    ['flash', '📢 Flash News'],
    ['settings', '⚙️ Site Settings'],
    ...(isAdmin ? [['users', '👥 Users']] : []),
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold uppercase tracking-wide text-ink">Newsroom</h1>
          <p className="text-[12.5px] text-ink-mute">
            {user.email} · <span className="font-bold uppercase text-brand">{role}</span> · {toBn(stats.total)} posts
          </p>
        </div>
        <div className="flex gap-2">
          {(view === 'list' || view === 'editor') &&
            (view === 'list' ? (
              <button
                onClick={() => {
                  setEditing({ ...EMPTY });
                  setView('editor');
                }}
                className="bg-brand px-4 py-2 text-[12.5px] font-bold uppercase tracking-wide text-white hover:bg-brand-dark"
              >
                + নতুন খবর
              </button>
            ) : (
              <button onClick={() => setView('list')} className="border border-neutral-300 px-4 py-2 text-[12.5px] font-bold uppercase text-ink-soft">
                ← Back to list
              </button>
            ))}
          <button onClick={logout} className="border border-neutral-300 px-4 py-2 text-[12.5px] font-bold uppercase text-ink-soft hover:border-brand hover:text-brand">
            Logout
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav className="mt-4 flex gap-1 overflow-x-auto border-b border-neutral-200">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              setView(key);
              setEditing(null);
            }}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-bold uppercase tracking-wide transition ${
              view === key || (view === 'editor' && key === 'list') ? 'border-brand text-brand' : 'border-transparent text-ink-mute hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && <p className="mt-4 rounded bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{error}</p>}

      {view === 'flash' ? (
        <div className="mt-5">
          <FlashManager />
        </div>
      ) : view === 'settings' ? (
        <div className="mt-5">
          <SettingsManager />
        </div>
      ) : view === 'users' && isAdmin ? (
        <div className="mt-5">
          <UsersManager currentUid={user.uid} />
        </div>
      ) : view === 'list' ? (
        <>
          {/* Stats */}
          <div className="mt-5 grid grid-cols-3 gap-3">
            {[
              ['Total posts', stats.total, 'text-ink'],
              ['Published', stats.published, 'text-green-700'],
              ['Drafts', stats.drafts, 'text-amber-600'],
            ].map(([label, val, color]) => (
              <div key={label} className="border border-neutral-200 bg-white p-3 text-center">
                <div className={`font-heading text-xl font-extrabold ${color}`}>{toBn(val)}</div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-ink-mute">{label}</div>
              </div>
            ))}
          </div>

          <div className="mt-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search posts by title or slug…"
              className="w-full border border-neutral-300 px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
          </div>

          <div className="mt-4 divide-y divide-neutral-100 border border-neutral-200 bg-white">
            {filtered.map((p) => (
              <div key={p.id} className="flex items-center gap-2 p-3">
                {p.image ? (
                  <img src={p.image} alt="" className="hidden h-12 w-16 shrink-0 object-cover sm:block" />
                ) : (
                  <div className="hidden h-12 w-16 shrink-0 bg-paper sm:block" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-ink">{p.title}</p>
                  <p className="truncate text-[11.5px] text-ink-mute">
                    {new Date(p.date || Date.now()).toLocaleDateString('en-GB')} ·{' '}
                    <span className={(p.status || 'published') === 'draft' ? 'font-bold text-amber-600' : 'text-green-700'}>
                      {p.status || 'published'}
                    </span>
                  </p>
                </div>
                <a
                  href={`/post/${p.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="hidden px-2 py-1.5 text-[12px] font-bold uppercase text-ink-mute hover:text-ink sm:block"
                >
                  View
                </a>
                <button
                  onClick={() => {
                    setEditing({ ...EMPTY, ...p, tags: (p.tags || []).join(', ') });
                    setView('editor');
                  }}
                  className="px-2.5 py-1.5 text-[12px] font-bold uppercase text-brand hover:underline"
                >
                  Edit
                </button>
                {isAdmin && (
                  <button onClick={() => remove(p.id)} className="px-2.5 py-1.5 text-[12px] font-bold uppercase text-red-600 hover:underline">
                    Delete
                  </button>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="p-8 text-center text-[13px] text-ink-mute">
                {posts.length === 0 ? 'No posts yet. Create your first one.' : 'No posts match your search.'}
              </p>
            )}
          </div>
        </>
      ) : (
        <Editor
          initial={editing}
          busy={busy}
          onCancel={() => {
            setView('list');
            setEditing(null);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Editor({ initial, busy, onSave, onCancel }) {
  const [form, setForm] = useState(initial);
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const toggleCat = (slug) =>
    setForm((f) => ({
      ...f,
      categories: f.categories.includes(slug) ? f.categories.filter((c) => c !== slug) : [...f.categories, slug],
    }));

  const preview = useMemo(() => plainText(form.content, 140), [form.content]);

  // Images go to ImgBB via our protected /api/upload route (no Firebase Storage).
  const uploadImage = async (file) => {
    if (!file) return;
    setErr('');
    if (file.size > 5 * 1024 * 1024) {
      setErr('Image is larger than 5 MB — compress it or paste a URL instead.');
      return;
    }
    setUploading(true);
    try {
      const { getFirebaseAuth } = await import('@/lib/firebase-client');
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      if (!token) throw new Error('Session expired — sign in again.');

      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch('/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error || 'Upload failed.');
      setForm((f) => ({ ...f, image: j.url }));
    } catch (e) {
      setErr('Upload failed: ' + (e?.message || 'unknown error') + ' — you can also paste an image URL below.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="border border-neutral-200 bg-white p-4 sm:p-5">
          <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">Headline (শিরোনাম)</label>
          <input
            value={form.title}
            onChange={set('title')}
            className="w-full border border-neutral-300 px-3 py-2.5 font-heading text-[17px] font-bold outline-none focus:border-brand"
            placeholder="খবরের শিরোনাম…"
          />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">
                Slug {form.slug ? '' : <span className="normal-case text-neutral-400">(auto)</span>}
              </label>
              <input
                value={form.slug}
                onChange={set('slug')}
                placeholder={slugify(form.title)}
                className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">Featured image</label>
              <div className="flex gap-2">
                <input
                  value={form.image || ''}
                  onChange={set('image')}
                  placeholder="/uploads/… or https://…"
                  className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
                />
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => uploadImage(e.target.files?.[0])} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="shrink-0 border border-neutral-300 px-3 text-[12px] font-bold uppercase text-ink-soft hover:border-brand hover:text-brand disabled:opacity-50"
                  title="Upload to ImgBB"
                >
                  {uploading ? '…' : 'Upload'}
                </button>
              </div>
            </div>
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">Excerpt / সারসংক্ষেপ</label>
            <textarea value={form.excerpt} onChange={set('excerpt')} rows={2} className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand" />
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">
              Content — HTML allowed (&lt;p&gt;, &lt;strong&gt;, &lt;img&gt;…)
            </label>
            <textarea
              value={form.content}
              onChange={set('content')}
              rows={14}
              className="w-full border border-neutral-300 px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-brand"
              placeholder="<p>খবরের বিস্তারিত…</p>"
            />
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-ink-soft">Tags (comma separated)</label>
            <input value={form.tags || ''} onChange={set('tags')} className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand" />
          </div>
          {err && <p className="mt-3 rounded bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">{err}</p>}
        </div>

        <div className="flex gap-2">
          <button
            disabled={busy || !form.title}
            onClick={() => onSave(form)}
            className="bg-brand px-6 py-2.5 text-[13px] font-bold uppercase tracking-wide text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Saving…' : form.id ? 'Update post' : 'Publish post'}
          </button>
          <button onClick={onCancel} className="border border-neutral-300 px-5 py-2.5 text-[13px] font-bold uppercase text-ink-soft">
            Cancel
          </button>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="border border-neutral-200 bg-white p-4 sm:p-5">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">Categories</p>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.slug}
                onClick={() => toggleCat(c.slug)}
                className={`rounded-sm border px-2.5 py-1 text-[12.5px] font-semibold ${
                  form.categories.includes(c.slug) ? 'border-brand bg-brand text-white' : 'border-neutral-300 text-ink-soft'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <p className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wide text-ink-soft">Status</p>
          <select value={form.status || 'published'} onChange={set('status')} className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand">
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="border border-neutral-200 bg-white p-4 sm:p-5">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">Live preview</p>
          {form.image && <img src={form.image} alt="" className="mb-2 aspect-[16/10] w-full object-cover" />}
          <p className="font-heading text-[15px] font-bold leading-snug text-ink">{form.title || 'শিরোনাম…'}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{form.excerpt || preview || 'Excerpt…'}</p>
        </div>
      </aside>
    </div>
  );
}
