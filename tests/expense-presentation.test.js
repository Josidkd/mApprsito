import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/data/store.js';
test('newest-first uses creation time rather than ID, input order or expense date and does not mutate rows',async()=>{
 const {newestFirst}=await import('../src/lib/expense-presentation.js');
 const rows=[{id:'z-old',date:'2026-12-20',createdAt:'2026-12-10T09:00:00Z'},{id:'a-new',date:'2026-12-01',createdAt:'2026-12-10T12:00:00Z'},{id:'m-mid',date:'2026-12-25',createdAt:'2026-12-10T10:00:00Z'}];
 const before=structuredClone(rows);assert.deepEqual(newestFirst(rows).map(x=>x.id),['a-new','m-mid','z-old']);assert.deepEqual(rows,before);assert.notEqual(newestFirst(rows),rows);
});
test('equal creation times break ties stably by ID across differently ordered snapshots',async()=>{
 const {newestFirst}=await import('../src/lib/expense-presentation.js');
 const rows=[{id:'z',createdAt:'2026-12-10T10:00:00Z'},{id:'a',createdAt:'2026-12-10T10:00:00Z'}];
 assert.deepEqual(newestFirst(rows).map(x=>x.id),['a','z']);assert.deepEqual(newestFirst([...rows].reverse()).map(x=>x.id),['a','z']);
});
test('old demo timestamps stay unknown and preserve newest insertion first without dropping data',async()=>{
 const {newestFirst}=await import('../src/lib/expense-presentation.js');
 const rows=[{id:'first'},{id:'second',createdAt:'not-a-date'},{id:'new',createdAt:'2026-12-10T10:00:00Z'},{id:'third',createdAt:null}];
 assert.deepEqual(newestFirst(rows).map(x=>x.id),['new','third','second','first']);assert.equal(rows[0].createdAt,undefined);assert.deepEqual(newestFirst([]),[]);
});
test('payer tones follow stable profile identity rather than the active user and unknown payers remain neutral',async()=>{
 const {expenseTone}=await import('../src/lib/expense-presentation.js');const profiles=[{id:'alice'},{id:'bob'}];
 assert.equal(expenseTone('alice',profiles),'coral');assert.equal(expenseTone('bob',profiles),'sage');assert.equal(expenseTone('stranger',profiles),'neutral');assert.equal(expenseTone('alice',[]),'neutral');
});
test('new demo expenses persist their creation time and editing keeps that original time',()=>{
 let raw;const memory={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};const s=createStore(memory);s.dispatch('login',{profileId:'alex'});const before=Date.now();s.dispatch('expense/add',{concept:'Orden estable',amount:'10'});const expense=s.getState().expenses.at(-1);
 assert.equal(typeof expense.createdAt,'string');assert.ok(Date.parse(expense.createdAt)>=before);assert.ok(Date.parse(expense.createdAt)<=Date.now());
 s.dispatch('expense/update',{id:expense.id,expected:{concept:'Orden estable',cents:1000},concept:'Corregido',amount:'12'});assert.equal(s.getState().expenses.at(-1).createdAt,expense.createdAt);assert.equal(createStore(memory).getState().expenses.at(-1).createdAt,expense.createdAt);
});
