#!/usr/bin/env node
/**
 * Seed Firestore with the migrated Gram Bangla dataset (1,469 posts).
 *
 * Usage:
 *   1. cp .env.example .env.local  → fill FIREBASE_SERVICE_ACCOUNT
 *   2. npm run seed
 *
 * Collection: posts  (documents keyed by slug)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// tiny .env.local loader (no extra dependency)
function loadEnv() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

async function main() {
  loadEnv();

  let credential = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, '\n');
    credential = cert(sa);
    console.log('→ Using FIREBASE_SERVICE_ACCOUNT credentials');
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = applicationDefault();
    console.log('→ Using GOOGLE_APPLICATION_CREDENTIALS');
  } else {
    console.error('✖ No credentials. Set FIREBASE_SERVICE_ACCOUNT in .env.local (see .env.example).');
    process.exit(1);
  }

  const app = initializeApp({ credential });
  const db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });

  const posts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'posts.json'), 'utf8'));
  console.log(`→ Seeding ${posts.length} posts into Firestore…`);

  const col = db.collection('posts');
  let done = 0;
  const BATCH = 400;

  for (let i = 0; i < posts.length; i += BATCH) {
    const batch = db.batch();
    for (const p of posts.slice(i, i + BATCH)) {
      const ref = col.doc(p.slug);
      batch.set(
        ref,
        {
          ...p,
          status: p.status || 'published',
          migratedFrom: 'wordpress/grambangla.in',
          seededAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    await batch.commit();
    done += Math.min(BATCH, posts.length - i);
    console.log(`   committed ${done}/${posts.length}`);
  }

  console.log('✔ Seed complete. Open /admin to manage content, or reload the homepage.');
  process.exit(0);
}

main().catch((e) => {
  console.error('✖ Seed failed:', e);
  process.exit(1);
});
