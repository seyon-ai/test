#!/usr/bin/env node
/**
 * Grant/revoke editor & admin custom claims.
 *
 * The hardened Firestore rules do NOT trust "any signed-in user" —
 * they require custom claims. Run this once per staff member.
 *
 * Usage:
 *   node scripts/set-claims.mjs editor  user1@example.com
 *   node scripts/set-claims.mjs admin   owner@example.com
 *   node scripts/set-claims.mjs revoke  user1@example.com
 *
 * Requires FIREBASE_SERVICE_ACCOUNT in .env.local (same as npm run seed).
 * The user must already exist in Firebase Authentication.
 */
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function loadEnv() {
  const p = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}

async function main() {
  const [role, email] = process.argv.slice(2);
  if (!role || !email || !['editor', 'admin', 'revoke'].includes(role)) {
    console.error('Usage: node scripts/set-claims.mjs <editor|admin|revoke> <email>');
    process.exit(1);
  }

  loadEnv();
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error('✖ FIREBASE_SERVICE_ACCOUNT missing in .env.local');
    process.exit(1);
  }
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, '\n');
  initializeApp({ credential: cert(sa) });
  const auth = getAuth();

  const user = await auth.getUserByEmail(email);
  const claims = role === 'revoke' ? {} : { [role]: true };
  await auth.setCustomUserClaims(user.uid, claims);

  // Force token refresh so the new claim takes effect immediately
  await auth.revokeRefreshTokens(user.uid);

  console.log(`✔ ${email} → claims ${JSON.stringify(claims)} (tokens revoked; user must re-login)`);
  process.exit(0);
}

main().catch((e) => {
  console.error('✖ Failed:', e.message);
  process.exit(1);
});
