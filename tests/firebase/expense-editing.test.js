import test,{before,beforeEach,after}from'node:test';
import assert from'node:assert/strict';
import{assertFails}from'@firebase/rules-unit-testing';
import{doc,getDoc,updateDoc,writeBatch}from'firebase/firestore';
import{testEnvironment}from'./helpers.js';import{seedSpace}from'./provision-fixture.js';
import{addExpense,settleCycle}from'../../src/firebase/accounts.js';
let env;before(async()=>{env=await testEnvironment();});beforeEach(async()=>{await env.clearFirestore();await seedSpace(env);});after(()=>env?.cleanup());
const ctx=uid=>({uid,spaceId:'marsito',db:env.authenticatedContext(uid,{email_verified:true}).firestore()});
const ref=(c,id='gift',cycle='initial')=>doc(c.db,`spaces/marsito/cycles/${cycle}/expenses/${id}`);const cycle=c=>doc(c.db,'spaces/marsito/cycles/initial');
const edit=async(c,patch={})=>{const{updateExpense}=await import('../../src/firebase/accounts.js');return updateExpense(c,{id:'gift',expectedCycleId:'initial',expected:{concept:'Compra',cents:3000},concept:'Corregido',amount:'12.50',...patch});};
test('editing own open expense adjusts only its payer contribution and preserves metadata/count',async()=>{
 const a=ctx('alice'),b=ctx('bob');await addExpense(a,{concept:'Compra',amount:'30'},'gift');await addExpense(b,{concept:'Pan',amount:'10'},'other');const original=(await getDoc(ref(a))).data();
 await edit(a);let c=(await getDoc(cycle(a))).data();assert.equal(c.paidA,1250);assert.equal(c.paidB,1000);assert.equal(c.count,2);let e=(await getDoc(ref(a))).data();assert.equal(e.date,original.date);assert.equal(e.createdAt.toMillis(),original.createdAt.toMillis());assert.equal(e.profileId,'alice');
 await edit(a,{expected:{concept:'Corregido',cents:1250},amount:'40'});assert.equal((await getDoc(cycle(a))).data().paidA,4000);
 await edit(a,{expected:{concept:'Corregido',cents:4000},concept:'Solo concepto',amount:'40'});assert.equal((await getDoc(ref(a))).data().concept,'Solo concepto');
 await assert.rejects(edit(a),/cambiado/i);await assert.rejects(edit(b,{expected:{concept:'Solo concepto',cents:4000}}),/creador/i);
 await settleCycle(b,{expectedCycleId:'initial'},'next');await assert.rejects(edit(a,{expected:{concept:'Solo concepto',cents:4000}}),/liquid|ciclo/i);assert.equal((await getDoc(ref(a))).data().cents,4000);
});
test('rules reject isolated amounts, forged counters, metadata changes and multi-expense manipulation',async()=>{
 const a=ctx('alice');await addExpense(a,{concept:'Compra',amount:'30'},'gift');await addExpense(a,{concept:'Otra',amount:'10'},'two');
 await assertFails(updateDoc(ref(a),{cents:5000}));await assertFails(updateDoc(cycle(a),{paidA:5000,lastExpenseId:'gift'}));
 for(const patch of [{cents:0},{cents:1.5},{cents:100000001},{concept:' '},{profileId:'bob'},{date:'2020-01-01'},{extra:true}]){const batch=writeBatch(a.db);batch.update(ref(a),patch);batch.update(cycle(a),{paidA:4000+((patch.cents??3000)-3000),lastExpenseId:'gift'});await assertFails(batch.commit());}
 const batch=writeBatch(a.db);batch.update(ref(a),{cents:5000});batch.update(ref(a,'two'),{cents:3000});batch.update(cycle(a),{paidA:8000,lastExpenseId:'gift'});await assertFails(batch.commit());
 const transfer=writeBatch(a.db);transfer.update(ref(a),{cents:5000});transfer.update(cycle(a),{paidB:2000,lastExpenseId:'gift'});await assertFails(transfer.commit());
});
test('expense edits competing with settlement never modify closed history or lose cents',async()=>{
 const a=ctx('alice'),b=ctx('bob');
 for(let i=0;i<5;i++){
  const id=(await getDoc(doc(a.db,'spaces/marsito'))).data().activeCycleId;await addExpense(a,{concept:'Compra',amount:'30'},'gift');
  const results=await Promise.allSettled([edit(a,{expectedCycleId:id}),settleCycle(b,{expectedCycleId:id},'next-'+i)]);
  assert.equal(results[1].status,'fulfilled',results[1].reason?.message);const c=(await getDoc(doc(a.db,`spaces/marsito/cycles/${id}`))).data();const e=(await getDoc(ref(a,'gift',id))).data();
  assert.equal(c.status,'closed');assert.equal(c.paidA,e.cents);assert.equal(e.cents,results[0].status==='fulfilled'?1250:3000);assert.equal(c.count,1);
 }
});
test('concurrent edits reject stale originals while a competing new expense is conserved',async()=>{
 const a=ctx('alice'),b=ctx('bob');await addExpense(a,{concept:'Compra',amount:'30'},'gift');
 const results=await Promise.allSettled([edit(a,{amount:'20'}),edit(a,{amount:'40'}),addExpense(b,{concept:'Otro',amount:'10'},'new')]);
 assert.equal(results.slice(0,2).filter(r=>r.status==='fulfilled').length,1);assert.match(results.slice(0,2).find(r=>r.status==='rejected').reason.message,/cambiado/);assert.equal(results[2].status,'fulfilled',results[2].reason?.message);
 const c=(await getDoc(cycle(a))).data();assert.equal(c.paidA,(await getDoc(ref(a))).data().cents);assert.equal(c.paidB,1000);assert.equal(c.count,2);
});
