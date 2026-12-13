import { NextResponse } from 'next/server';
import { getAdmin, adminDb } from '@/lib/firebase-admin';

/**
 * Image upload proxy → ImgBB (https://api.imgbb.com)
 *
 * Why a route instead of calling ImgBB from the browser?
 *   • IMGBB_API_KEY stays server-side (never shipped to clients)
 *   • Only signed-in editors (Firebase custom claim editor/admin) can upload
 *
 * Returns: { url, display_url, id }  ← store only the URL in Firestore.
 */
export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(req) {
  /* 1 ─ Auth: must be a signed-in user WITH the editor/admin claim */
  const authz = req.headers.get('authorization') || '';
  const token = authz.startsWith('Bearer ') ? authz.slice(7).trim() : null;
  if (!token) return NextResponse.json({ error: 'Unauthorized — sign in first.' }, { status: 401 });

  try {
    const app = await getAdmin();
    if (!app) {
      return NextResponse.json({ error: 'Firebase Admin is not configured on the server (FIREBASE_SERVICE_ACCOUNT).' }, { status: 500 });
    }
    const { getAuth } = await import('firebase-admin/auth');
    const decoded = await getAuth(app).verifyIdToken(token);

    // Editor access comes from EITHER the users/{uid}.role field (primary)
    // OR legacy custom claims, so both configurations keep working.
    let allowed = decoded.editor === true || decoded.admin === true;
    if (!allowed) {
      const db = await adminDb();
      if (db) {
        const snap = await db.doc(`users/${decoded.uid}`).get();
        const role = (snap.exists ? snap.data()?.role : '') || '';
        allowed = role === 'editor' || role === 'admin';
      }
    }
    if (!allowed) {
      return NextResponse.json({ error: 'Your account role is "pending" — ask an admin to promote you in Firestore → users.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid or expired session — sign in again.' }, { status: 401 });
  }

  /* 2 ─ Server config (checked only after auth so it is never exposed publicly) */
  const key = process.env.IMGBB_API_KEY;
  if (!key) {
    return NextResponse.json({ error: 'IMGBB_API_KEY is not set on the server (Vercel → Environment Variables).' }, { status: 500 });
  }

  /* 3 ─ Validate the file */
  let file;
  try {
    const form = await req.formData();
    file = form.get('file');
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data with a "file" field.' }, { status: 400 });
  }
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'No file received.' }, { status: 400 });
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json({ error: 'Only JPG, PNG, WEBP or GIF images are allowed.' }, { status: 415 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'Image is larger than 5 MB.' }, { status: 413 });
  }

  /* 4 ─ Forward to ImgBB as base64 (their documented format) */
  try {
    const b64 = Buffer.from(await file.arrayBuffer()).toString('base64');
    const body = new URLSearchParams();
    body.set('image', b64);
    body.set('name', (file.name || 'grambangla').replace(/\.[^.]+$/, '').slice(0, 64));

    const r = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      body,
      cache: 'no-store',
    });
    const j = await r.json().catch(() => null);

    if (!r.ok || !j?.success || !j?.data?.url) {
      return NextResponse.json({ error: j?.error?.message || `ImgBB responded ${r.status}.` }, { status: 502 });
    }

    return NextResponse.json({
      url: j.data.url, // direct: https://i.ibb.co/xxxx/file.jpg
      display_url: j.data.display_url,
      id: j.data.id,
    });
  } catch (e) {
    return NextResponse.json({ error: `ImgBB request failed: ${e?.message || 'network error'}` }, { status: 502 });
  }
}
