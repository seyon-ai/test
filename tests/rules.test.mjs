import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import fs from 'node:fs';

const env = await initializeTestEnvironment({
  projectId: 'demo-test',
  firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: 'localhost', port: 8080 },
});

const anon   = env.unauthenticatedContext().firestore();
const editor = env.authenticatedContext('u1', { editor: true }).firestore();
const admin  = env.authenticatedContext('u2', { admin: true }).firestore();
const plain  = env.authenticatedContext('u3', {}).firestore();   // signed in, no claim

const valid = {
  title: 'পরীক্ষামূলক খবর', slug: 'test-post', date: new Date().toISOString(),
  excerpt: '', content: '<p>ok</p>', categories: ['জেলা'], tags: [], author: 'grambangla',
  image: '', views: 0, status: 'published',
};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); console.log('✔ ' + name); pass++; }
  catch (e) { console.log('✖ ' + name + ' → ' + e.message.split('\n')[0]); fail++; }
}

// seed a published + draft post as editor
await t('editor can create valid post', async () => { await setDoc(doc(editor, 'posts/p1'), valid); });
await t('editor can create draft', async () => { await setDoc(doc(editor, 'posts/d1'), { ...valid, slug: 'draft-one', status: 'draft' }); });

await t('anon CANNOT list posts (draft leak blocked)', async () => { await assertFails(getDocs(collection(anon, 'posts'))); });
await t('anon can get published post', async () => { await assertSucceeds(getDoc(doc(anon, 'posts/p1'))); });
await t('anon CANNOT get draft', async () => { await assertFails(getDoc(doc(anon, 'posts/d1'))); });
await t('anon CANNOT create post', async () => { await assertFails(setDoc(doc(anon, 'posts/x'), valid)); });

await t('signed-in WITHOUT claim CANNOT write', async () => { await assertFails(setDoc(doc(plain, 'posts/x'), { ...valid, slug: 'x-post' })); });
await t('editor CANNOT delete (admin only)', async () => { await assertFails(deleteDoc(doc(editor, 'posts/p1'))); });

await t('editor CANNOT write invalid category', async () => { await assertFails(setDoc(doc(editor, 'posts/bad1'), { ...valid, slug: 'bad-cat', categories: ['hacked'] })); });
await t('editor CANNOT write lowercase status', async () => { await assertFails(setDoc(doc(editor, 'posts/bad2'), { ...valid, slug: 'bad-status', status: 'PUBLISHED' })); });
await t('editor CANNOT write unknown field', async () => { await assertFails(setDoc(doc(editor, 'posts/bad3'), { ...valid, slug: 'bad-field', isAdmin: true })); });
await t('editor CANNOT write slug with spaces', async () => { await assertFails(setDoc(doc(editor, 'posts/bad4'), { ...valid, slug: 'bad slug here' })); });
await t('editor CANNOT write 30MB content', async () => { await assertFails(setDoc(doc(editor, 'posts/bad5'), { ...valid, slug: 'big', content: 'x'.repeat(300001) })); });
await t('editor CANNOT overwrite author field', async () => { await assertFails(updateDoc(doc(editor, 'posts/p1'), { author: 'hacker', updatedAt: serverTimestamp() })); });

await t('editor CAN update valid post (with server timestamp)', async () => { await assertSucceeds(updateDoc(doc(editor, 'posts/p1'), { title: 'আপডেট করা শিরোনাম', updatedAt: serverTimestamp() })); });
await t('editor CANNOT update draft-creation with bogus timestamp', async () => { await assertFails(updateDoc(doc(editor, 'posts/p1'), { title: 'x2', updatedAt: '2020-01-01T00:00:00Z' })); });

await t('admin CAN delete post', async () => { await assertSucceeds(deleteDoc(doc(admin, 'posts/d1'))); });

// claims collection must be untouchable from clients
await t('nobody can write to /claims', async () => { await assertFails(setDoc(doc(editor, 'claims/u1'), { editor: true })); });

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
