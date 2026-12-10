import test,{before,beforeEach,after}from'node:test';
import assert from'node:assert/strict';
import{assertFails}from'@firebase/rules-unit-testing';
import{doc,getDoc,getDocs,collection,deleteDoc,updateDoc,writeBatch}from'firebase/firestore';
import{testEnvironment}from'./helpers.js';import{seedSpace}from'./provision-fixture.js';
import{addExpense,updateExpense,settleCycle}from'../../src/firebase/accounts.js';
let env;before(async()=>{env=await testEnvironment();});beforeEach(async()=>{await env.clearFirestore();await seedSpace(env);});after(()=>env?.cleanup());
const ctx=(uid,verified=true)=>({uid,spaceId:'marsito',db:env.authenticatedContext(uid,{email_verified:verified}).firestore()});
const cycle=(c,id='initial')=>doc(c.db,`spaces/marsito/cycles/${id}`);
const expense=(c,id='target',cycleId='initial')=>doc(cycle(c,cycleId),'expenses',id);
async function remove(c,patch={}){const{deleteExpense}=await import('../../src/firebase/accounts.js');return deleteExpense(c,{id:'target',expectedCycleId:'initial',expected:{concept:'Compra',cents:3000},...patch});}
async function assertCounters(c,id='initial'){
 const s=(await getDoc(cycle(c,id))).data();const rows=(await getDocs(collection(cycle(c,id),'expenses'))).docs.map(x=>x.data());
 assert.equal(s.count,rows.length);assert.equal(s.paidA,rows.filter(x=>x.profileId==='alice').reduce((n,x)=>n+x.cents,0));assert.equal(s.paidB,rows.filter(x=>x.profileId==='bob').reduce((n,x)=>n+x.cents,0));
 return s;
}
test('deleting own open expenses decrements the correct contribution and the last deletion allows a new expense',async()=>{
 const a=ctx('alice'),b=ctx('bob');await addExpense(a,{concept:'Compra',amount:'30'},'target');await addExpense(b,{concept:'Pan',amount:'10'},'other');
 await remove(a);assert.equal((await getDoc(expense(b))).exists(),false);let s=await assertCounters(a);assert.equal(s.paidA,0);assert.equal(s.paidB,1000);assert.equal(s.count,1);
 await remove(b,{id:'other',expected:{concept:'Pan',cents:1000}});s=await assertCounters(a);assert.equal(s.count,0);assert.equal(s.paidA+s.paidB,0);assert.equal(s.status,'open');
 await assert.rejects(settleCycle(a,{expectedCycleId:'initial'},'empty'));
 await addExpense(a,{concept:'Nuevo',amount:'5'},'new');s=await assertCounters(a);assert.equal(s.paidA,500);assert.equal(s.count,1);
});
test('rules deny isolated deletion, forged decrements and deleting multiple documents with one witness',async()=>{
 const a=ctx('alice');await addExpense(a,{concept:'Compra',amount:'30'},'target');await addExpense(a,{concept:'Otra',amount:'10'},'two');
 await assertFails(deleteDoc(expense(a)));
 for(const patch of [{paidA:0,count:1},{paidA:1000,count:0},{paidA:4000,paidB:-3000,count:1},{paidA:1000,count:1,status:'closed'},{paidA:1000,count:1,extra:true}]){const batch=writeBatch(a.db);batch.delete(expense(a));batch.update(cycle(a),{lastExpenseId:'target',...patch});await assertFails(batch.commit());}
 const batch=writeBatch(a.db);batch.delete(expense(a));batch.delete(expense(a,'two'));batch.update(cycle(a),{paidA:0,count:0,lastExpenseId:'target'});await assertFails(batch.commit());
 const isolated=writeBatch(a.db);isolated.update(cycle(a),{paidA:1000,count:1,lastExpenseId:'target'});await assertFails(isolated.commit());await assertCounters(a);
});
test('valid delete protocol still rejects foreign, unverified, unapproved, anonymous and revoked accounts',async()=>{
 const a=ctx('alice');await addExpense(a,{concept:'Compra',amount:'30'},'target');
 for(const c of [ctx('bob'),ctx('stranger'),ctx('alice',false),{db:env.unauthenticatedContext().firestore()}]){const batch=writeBatch(c.db);batch.delete(expense(c));batch.update(cycle(c),{paidA:0,count:0,lastExpenseId:'target'});await assertFails(batch.commit());}
 await assert.rejects(remove(ctx('bob')),/creador/);await env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'betaMembers/alice'),{enabled:false}));await assert.rejects(remove(a));
});
test('stale confirmation and closed history cannot be deleted',async()=>{
 const a=ctx('alice');await addExpense(a,{concept:'Compra',amount:'30'},'target');
 await assert.rejects(remove(a,{expected:{concept:'Compra',cents:1}}),/cambiado/);await assert.rejects(remove(a,{expected:null}),/cambiado|original/);await assert.rejects(remove(a,{id:'missing'}),/borr|encontr/);
 await settleCycle(a,{expectedCycleId:'initial'},'next');await assert.rejects(remove(a),/liquid|ciclo/);await assertFails(deleteDoc(expense(a)));assert.equal((await getDoc(expense(a))).data().cents,3000);
});
test('racing delete and edit either removes the confirmed original or preserves the updated expense',async()=>{
 const a=ctx('alice');for(let i=0;i<5;i++){const id='target-'+i;await addExpense(a,{concept:'Compra',amount:'30'},id);
 const results=await Promise.allSettled([remove(a,{id}),updateExpense(a,{id,expectedCycleId:'initial',expected:{concept:'Compra',cents:3000},concept:'Corregido',amount:'12.50'})]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);const row=await getDoc(expense(a,id));assert.equal(row.exists(),results[1].status==='fulfilled');if(row.exists())assert.equal(row.data().cents,1250);await assertCounters(a);
 if(row.exists())await remove(a,{id,expected:{concept:'Corregido',cents:1250}});
 }
});
test('racing delete with settlement conserves the closed cycle and never rewrites its history',async()=>{
 const a=ctx('alice'),b=ctx('bob');for(let i=0;i<5;i++){const cycleId=(await getDoc(doc(a.db,'spaces/marsito'))).data().activeCycleId;await addExpense(a,{concept:'Compra',amount:'30'},'target');await addExpense(b,{concept:'Pan',amount:'10'},'other');
 const results=await Promise.allSettled([remove(a,{expectedCycleId:cycleId}),settleCycle(b,{expectedCycleId:cycleId},'next-'+i)]);assert.equal(results[1].status,'fulfilled',results[1].reason?.message);
 const s=await assertCounters(a,cycleId);assert.equal(s.status,'closed');assert.equal(s.paidA,results[0].status==='fulfilled'?0:3000);assert.equal(s.paidB,1000);await assertFails(deleteDoc(expense(a,'target',cycleId)));
 }
});
test('two simultaneous deletes decrement once while a competing new expense is conserved',async()=>{
 const a=ctx('alice'),b=ctx('bob');await addExpense(a,{concept:'Compra',amount:'30'},'target');
 const results=await Promise.allSettled([remove(a),remove(a),addExpense(b,{concept:'Pan',amount:'10'},'other')]);
 assert.equal(results.slice(0,2).filter(x=>x.status==='fulfilled').length,1);assert.equal(results[2].status,'fulfilled',results[2].reason?.message);const s=await assertCounters(a);assert.equal(s.paidA,0);assert.equal(s.paidB,1000);assert.equal(s.count,1);
});
