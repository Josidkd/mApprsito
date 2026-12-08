import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { testEnvironment } from './helpers.js';
import { seedSpace } from './provision-fixture.js';
let env; before(async () => { env = await testEnvironment(); }); beforeEach(async () => { await env.clearFirestore(); await seedSpace(env); }); after(() => env?.cleanup());
const ctx = (uid, verified = true) => ({ uid, spaceId: 'marsito', db: env.authenticatedContext(uid, { email_verified: verified }).firestore() });
const ref = (c, id='gift') => doc(c.db, 'spaces/marsito/wishes', id);
const base = () => ({ title: 'Libro', notes: '', url: 'https://example.com/', profileId: 'alice', createdAt: serverTimestamp() });
test('members share wishes but only owners can create, edit or remove their own', async () => {
  const a=ctx('alice'), b=ctx('bob'); await setDoc(ref(a), base());
  assert.equal((await getDoc(ref(b))).data().title, 'Libro'); assert.equal((await getDocs(collection(b.db,'spaces/marsito/wishes'))).size,1);
  await assertFails(updateDoc(ref(b),{title:'Robado'})); await assertFails(deleteDoc(ref(b)));
  for(const patch of [{profileId:'bob'},{createdAt:Timestamp.fromMillis(0)},{extra:true},{title:' '},{title:'x'.repeat(161)},{notes:'x'.repeat(2001)},{url:'javascript:alert(1)'},{url:'https://example.com/'+'a'.repeat(2048)}]) await assertFails(updateDoc(ref(a),patch));
  await updateDoc(ref(a),{title:'Bufanda',notes:'Suave',url:''}); assert.equal((await getDoc(ref(b))).data().title,'Bufanda');
  await deleteDoc(ref(a)); assert.equal((await getDoc(ref(b))).exists(),false);
});
test('unapproved, unverified, anonymous and revoked users cannot read or write wishes', async () => {
  const a=ctx('alice'); await setDoc(ref(a),base());
  for(const c of [ctx('stranger'),ctx('alice',false),{db:env.unauthenticatedContext().firestore()}]) { await assertFails(getDoc(ref(c))); await assertFails(setDoc(ref(c,'new'),base())); }
  await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'betaMembers/alice'),{enabled:false}));
  await assertFails(getDoc(ref(a))); await assertFails(updateDoc(ref(a),{title:'No'})); await assertFails(deleteDoc(ref(a)));
});
test('forged creates and invalid content are denied by rules independently of client validation', async () => {
  const a=ctx('alice');
  for(const patch of [{profileId:'bob'},{createdAt:Timestamp.fromMillis(0)},{extra:true},{title:''},{title:'x'.repeat(161)},{notes:[]},{notes:'x'.repeat(2001)},{url:'/relative'},{url:'javascript:alert(1)'}]) await assertFails(setDoc(ref(a,crypto.randomUUID()),{...base(),...patch}));
});
test('wish operations validate content, preserve creation metadata and retry create idempotently', async () => {
  const {createWish,updateWish,deleteWish}=await import('../../src/firebase/wishes.js');
  const a=ctx('alice'), b=ctx('bob'); const payload={title:'  Libro  ',notes:' Ilustrado ',url:'https://example.com'};
  await createWish(a,payload,'gift'); await createWish(a,payload,'gift');
  const first=(await getDoc(ref(a))).data(); assert.equal(first.title,'Libro'); assert.equal(first.notes,'Ilustrado');
  await updateWish(a,{id:'gift',title:'Nuevo'}); assert.equal((await getDoc(ref(a))).data().createdAt.toMillis(),first.createdAt.toMillis());
  await assert.rejects(updateWish(b,{id:'gift',title:'Robado'})); await assert.rejects(deleteWish(b,{id:'gift'}));
  await assert.rejects(createWish(a,{title:'Mal',url:'javascript:alert(1)'},'bad'));
  await assert.rejects(updateWish(a,{id:'missing',title:'No'}));
  await deleteWish(a,{id:'gift'}); assert.equal((await getDoc(ref(a))).exists(),false);
});
