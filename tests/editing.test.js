import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/data/store.js';
import { dateKey } from '../src/lib/date.js';
const setup = () => { const s=createStore({getItem:()=>null,setItem:()=>{}});s.dispatch('login',{profileId:'alex'});return s; };
const cases=[
  ['task','tasks',{title:'Título',description:'Descripción'},{title:'Corregido',description:'Nueva descripción'}],
  ['event','events',{title:'Plan',description:'Descripción',date:dateKey(),time:'20:00',image:'',info:''},{title:'Corregido',description:'Nueva descripción',date:dateKey(),time:'21:30',image:'',info:''}],
  ['recipe','recipes',{title:'Sopa',ingredients:['Agua'],instructions:'Hervir',image:'',info:''},{title:'Corregido',ingredients:['Agua','Sal'],instructions:'Mezclar',image:'',info:''}],
  ['expense','expenses',{concept:'Compra',amount:'30.00'},{concept:'Corregido',amount:'12.50'}]
];
for(const [kind,list,original,next] of cases) test(`${kind} edits preserve ownership, reject stale content and allow only the author`,async()=>{
  const s=setup();s.dispatch(`${kind}/add`,original);const current=s.getState()[list].at(-1);
  // No helper from production computes these expected values.
  const expected=kind==='expense'?{concept:'Compra',cents:3000}:original;
  s.dispatch('login',{profileId:'sam'});assert.throws(()=>s.dispatch(`${kind}/update`,{...next,id:current.id,expected}),/creador|autor|propio|permiso/i);
  s.dispatch('login',{profileId:'alex'});assert.throws(()=>s.dispatch(`${kind}/update`,{...next,id:current.id}),/cambiado|original/i);
  s.dispatch(`${kind}/update`,{...next,id:current.id,expected,profileId:'sam',createdAt:'fake'});
  const edited=s.getState()[list].find(x=>x.id===current.id);assert.equal(edited.profileId,'alex');assert.equal(edited.id,current.id);assert.equal(edited.createdAt,current.createdAt);
  assert.equal(edited[kind==='expense'?'concept':'title'],'Corregido');
  if(kind==='expense')assert.equal(edited.cents,1250);
  assert.throws(()=>s.dispatch(`${kind}/update`,{...next,id:current.id,expected}),/cambiado/i);
});
test('task content edits preserve changes to done and both members can undo each other',()=>{
  const s=setup();s.dispatch('task/add',{title:'Compra',description:'Leche'});const task=s.getState().tasks.at(-1);
  s.dispatch('login',{profileId:'sam'});s.dispatch('task/toggle',{id:task.id});
  s.dispatch('login',{profileId:'alex'});s.dispatch('task/update',{id:task.id,title:'Compra corregida',description:'Pan',expected:{title:'Compra',description:'Leche'}});
  assert.equal(s.getState().tasks.at(-1).done,true);
  s.dispatch('task/toggle',{id:task.id});assert.equal(s.getState().tasks.at(-1).done,false);
});
test('event comments/attendance and recipe menu references survive content edits',()=>{
  const s=setup();const event=s.getState().events[0];
  s.dispatch('event/update',{...event,title:'Nuevo picnic',expected:{title:event.title,description:event.description,date:event.date,time:event.time,image:event.image,info:event.info}});
  assert.deepEqual(s.getState().events[0].comments,event.comments);assert.deepEqual(s.getState().events[0].attendance,event.attendance);
  const recipe=s.getState().recipes[0];s.dispatch('recipe/update',{...recipe,title:'Pasta nueva',expected:{title:recipe.title,ingredients:recipe.ingredients,instructions:recipe.instructions,image:recipe.image,info:recipe.info}});
  assert.equal(s.getState().menu[dateKey()].lunch,'r1');
});
test('expense deletion is owner-only and removes exactly the confirmed current expense', () => {
  const s = setup(), original = s.getState().expenses[0];
  const payload = { id: original.id, expected: { concept: original.concept, cents: original.cents } };
  s.dispatch('login', { profileId: 'sam' });
  assert.throws(() => s.dispatch('expense/delete', payload), /creador/);
  s.dispatch('login', { profileId: 'alex' });
  assert.throws(() => s.dispatch('expense/delete', { ...payload, expected: { concept: original.concept, cents: 1 } }), /cambiado/);
  assert.throws(() => s.dispatch('expense/delete', { id: original.id }), /cambiado|original/);
  s.dispatch('expense/delete', payload);
  assert.deepEqual(s.getState().expenses.map(e => e.id), ['g2']);
  assert.equal(s.getState().expenses.reduce((sum,e) => sum + e.cents, 0), 3200);
  assert.throws(() => s.dispatch('expense/delete', payload));
  s.dispatch('login', { profileId: 'sam' });
  const last = s.getState().expenses[0];
  s.dispatch('expense/delete', { id: last.id, expected: { concept: last.concept, cents: last.cents } });
  assert.deepEqual(s.getState().expenses, []);
  assert.throws(() => s.dispatch('expense/settle'));
  s.dispatch('expense/add', { concept: 'Nuevo ciclo vacío', amount: '5' });
  assert.equal(s.getState().expenses[0].cents, 500);
});
test('expense deletion cannot alter settled demo history', () => {
  const s = setup(), original = s.getState().expenses[0];
  s.dispatch('expense/settle');
  assert.throws(() => s.dispatch('expense/delete', { id: original.id, expected: { concept: original.concept, cents: original.cents } }));
  assert.equal(s.getState().settlements[0].expenses[0].cents, 4850);
});
test('exhausted expense contention is a retry conflict rather than an authorization failure', async () => {
  const { expenseEditRetryable } = await import('../src/data/editing.js');
  const previous = { count: 1, paidA: 3000, paidB: 0, lastExpenseId: 'original' };
  assert.throws(() => expenseEditRetryable(previous, { ...previous, count: 2, paidB: 100 }, 4), error => error.code === 'edit-conflict');
  assert.equal(expenseEditRetryable(previous, { ...previous, paidB: 100 }, 0), true);
  assert.equal(expenseEditRetryable(previous, { ...previous }, 0), false);
});
test('invalid updates do not change state and closed expenses cannot be edited',()=>{
  const s=setup();const t=s.getState().tasks[0],expected={title:t.title,description:t.description};
  assert.throws(()=>s.dispatch('task/update',{id:t.id,title:' ',description:'X',expected}));assert.equal(s.getState().tasks[0].title,t.title);
  const e=s.getState().expenses[0];for(const amount of ['0','-1','1.234'])assert.throws(()=>s.dispatch('expense/update',{id:e.id,expected:{concept:e.concept,cents:e.cents},concept:'X',amount}));
  s.dispatch('expense/settle');assert.throws(()=>s.dispatch('expense/update',{id:e.id,expected:{concept:e.concept,cents:e.cents},concept:'X',amount:'10'}));
  assert.equal(s.getState().settlements[0].expenses[0].cents,e.cents);
});
