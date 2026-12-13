// Unified content layer.
// • If Firebase Admin is configured  → reads live from Firestore (collection: posts)
// • Otherwise                        → falls back to the bundled dataset (data/posts.json)
// This lets the app run instantly in preview and "go live" the moment Firebase keys are added.

import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { adminDb } from './firebase-admin';

const DATA_DIR = path.join(process.cwd(), 'data');
let localCache = null;

function loadLocal() {
  if (localCache) return localCache;
  const posts = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'posts.json'), 'utf8'));
  const artwork = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'artwork.json'), 'utf8'));
  localCache = { posts, artwork };
  return localCache;
}

function normalize(p) {
  return {
    id: String(p.id ?? p.slug ?? ''),
    title: p.title ?? '',
    slug: p.slug ?? '',
    date: p.date ?? new Date().toISOString(),
    excerpt: p.excerpt ?? '',
    content: p.content ?? '',
    categories: Array.isArray(p.categories) ? p.categories : [],
    tags: Array.isArray(p.tags) ? p.tags : [],
    author: p.author ?? 'grambangla',
    image: p.image || null,
    views: p.views ?? 0,
    status: p.status ?? 'published',
  };
}

function firstImg(html = '') {
  const m = /<img[^>]+src="([^"]+)"/i.exec(html);
  return m ? m[1] : null;
}

export function decorate(p, artwork) {
  const img = p.image || (artwork && artwork[p.slug]) || firstImg(p.content) || null;
  return { ...p, image: img };
}

async function fromFirestore() {
  const db = await adminDb();
  if (!db) return null;
  const snap = await db.collection('posts').orderBy('date', 'desc').limit(600).get();
  if (snap.empty) return null;
  return snap.docs.map((d) => normalize({ id: d.id, ...d.data() }));
}

export async function getAllPosts() {
  const fb = await fromFirestore().catch(() => null);
  const { posts, artwork } = loadLocal();
  const list = (fb && fb.length ? fb : posts.map(normalize)).filter((p) => (p.status ?? 'published') === 'published');
  return list
    .map((p) => decorate(p, artwork))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function getPostBySlug(slug) {
  const all = await getAllPosts();
  return all.find((p) => p.slug === slug) || null;
}

export async function getPostsByCategory(catSlug, { limit } = {}) {
  const all = await getAllPosts();
  const filtered = all.filter((p) => p.categories.includes(catSlug));
  return limit ? filtered.slice(0, limit) : filtered;
}

export async function searchPosts(q) {
  const all = await getAllPosts();
  const needle = String(q || '').toLowerCase().trim();
  if (!needle) return [];
  return all.filter(
    (p) => p.title.toLowerCase().includes(needle) || p.excerpt.toLowerCase().includes(needle) || p.content.toLowerCase().includes(needle)
  );
}

export async function relatedPosts(post, n = 3) {
  const all = await getAllPosts();
  return all
    .filter((p) => p.slug !== post.slug && p.categories.some((c) => post.categories.includes(c)))
    .slice(0, n);
}

export function getCategoryCounts(posts) {
  const counts = {};
  for (const p of posts) for (const c of p.categories) counts[c] = (counts[c] || 0) + 1;
  return counts;
}

/** Light list for the header marquee (no content payload). */
export async function getFlashPosts(n = 8) {
  const all = await getAllPosts();
  return all.slice(0, n).map((p) => ({ slug: p.slug, title: p.title }));
}
