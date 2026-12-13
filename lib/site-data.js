import 'server-only';
import { adminDb } from './firebase-admin';
import { SITE } from './config';

/**
 * Site-wide editable data (Firestore collections/flash + settings/site).
 * Falls back gracefully when Firebase isn't configured so the site
 * and the local preview always render.
 */

export async function getFlashItems() {
  try {
    const db = await adminDb();
    if (!db) return [];
    const snap = await db.collection('flash').orderBy('order', 'asc').get();
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((i) => i.active !== false && i.text);
  } catch {
    return [];
  }
}

export async function getSiteSettings() {
  try {
    const db = await adminDb();
    if (!db) return {};
    const doc = await db.doc('settings/site').get();
    return doc.exists ? doc.data() : {};
  } catch {
    return {};
  }
}

/** Merge Firestore settings over built-in defaults. */
export function mergeSettings(s = {}) {
  return {
    ...SITE,
    name: s.siteName || SITE.name,
    tagline: s.tagline || SITE.tagline,
    email: s.email || SITE.email,
    address: s.address || SITE.address,
    social: {
      facebook: s.facebook || SITE.social.facebook,
      youtube: s.youtube || SITE.social.youtube,
      instagram: s.instagram || SITE.social.instagram,
    },
  };
}
