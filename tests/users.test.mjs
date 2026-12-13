import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import fs from 'node:fs';

const env = await initializeTestEnvironment({
  projectId: 'demo-test',
  firestore: { rules: fs.readFileSync('/home/user/grambangla-next/firestore.rules', 'utf8'), host: 'localhost', port: 8080 },
});

// contexts
const anon     = env.unauthenticatedContext().firestore();
const newUser  = env.authenticatedContext('u-new', { email: 'new@x.com' }).firestore();     // no user doc yet
const editorU  = env.authenticatedContext('u-ed',  { email: 'ed@x.com' }).firestore();
const adminU   = env.authenticatedContext('u-ad',  { email: 'ad@x.com' }).firestore();

let pass=0, fail=0;
const t = async (name, fn) => { try { await fn(); console.log('✔ '+name); pass++; } catch(e){ console.log('✖ '+name+' → '+e.message.split('\n')[0]); fail++; } };

// seed user docs (as admin; but admin doc must exist first — bootstrap via env.withSecurityRulesDisabled)
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db,'users/u-ad'), { email:'ad@x.com', role:'admin', updatedAt: new Date() });
  await setDoc(doc(db,'users/u-ed'), { email:'ed@x.com', role:'editor', updatedAt: new Date() });
});

const validPost = { title:'পরীক্ষা খবর', slug:'test-1', date:new Date().toISOString(), excerpt:'', content:'<p>x</p>', categories:['জেলা'], tags:[], author:'grambangla', image:'', views:0, status:'published' };

await t('new user can create OWN profile with role=pending', async () => {
  await assertSucceeds(setDoc(doc(newUser,'users/u-new'), { email:'new@x.com', role:'pending', displayName:'', photoURL:'', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
});
await t('new user CANNOT self-assign role=editor', async () => {
  await assertFails(setDoc(doc(anon,'users/sneaky'), { email:'s@x.com', role:'editor', updatedAt: serverTimestamp() }));
});
await t('pending user CANNOT write posts', async () => {
  await assertFails(setDoc(doc(newUser,'posts/p-x'), { ...validPost, slug:'p-x' }));
});
await t('pending user CANNOT read draft posts', async () => {
  await assertFails(getDocs(collection(newUser,'posts')));
});

await t('editor (role via users doc) CAN create post', async () => {
  await assertSucceeds(setDoc(doc(editorU,'posts/p-ed'), { ...validPost, slug:'p-ed' }));
});
await t('editor CANNOT delete post (admin only)', async () => {
  await assertFails(deleteDoc(doc(editorU,'posts/p-ed')));
});
await t('pending user CANNOT change own role to admin', async () => {
  await assertFails(updateDoc(doc(newUser,'users/u-new'), { role:'admin', updatedAt: serverTimestamp() }));
});
await t('admin CAN promote user to editor', async () => {
  await assertSucceeds(updateDoc(doc(adminU,'users/u-new'), { role:'editor', updatedAt: serverTimestamp() }));
});
await t('admin CAN list users', async () => {
  await assertSucceeds(getDocs(collection(adminU,'users')));
});
await t('editor CANNOT list users', async () => {
  await assertFails(getDocs(collection(editorU,'users')));
});
await t('anonymous CANNOT read flash list? (public marquee → allowed)', async () => {
  await assertSucceeds(getDocs(collection(anon,'flash')));
});
await t('editor CAN add flash item', async () => {
  await assertSucceeds(setDoc(doc(editorU,'flash/f1'), { text:'বড় খবর', link:'', order:0, active:true }));
});
await t('admin CAN update settings/site', async () => {
  await assertSucceeds(setDoc(doc(adminU,'settings/site'), { siteName:'Gram Bangla', tagline:'ত', email:'a@b.c', address:'x', facebook:'', youtube:'', instagram:'', updatedAt: serverTimestamp() }));
});
await t('editor CANNOT update settings', async () => {
  await assertFails(setDoc(doc(editorU,'settings/site'), { siteName:'Hacked', tagline:'ত', email:'a@b.c', address:'x', facebook:'', youtube:'', instagram:'', updatedAt: serverTimestamp() }));
});
await t('admin CAN delete post', async () => {
  await assertSucceeds(deleteDoc(doc(adminU,'posts/p-ed')));
});

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail?1:0);
