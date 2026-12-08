import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORAGE_KEY } from '../src/data/store.js';
import { seed } from '../src/data/seed.js';
const storage = (saved) => { let value = saved; return { getItem: () => value, setItem: (_, next) => { value = next; } }; };
const setup = () => { const s = createStore(storage()); s.dispatch('login', { profileId: 'alex' }); return s; };
test('wishes are persisted, edited and deleted only by their owner', () => {
  const memory = storage(); const s = createStore(memory); s.dispatch('login', { profileId: 'alex' });
  s.dispatch('wish/add', { title: '  Libro  ', notes: ' Ilustrado ', url: 'https://example.com/book' });
  const wish = s.getState().wishes[0]; assert.equal(wish.title, 'Libro'); assert.equal(wish.profileId, 'alex');
  assert.equal(wish.notes, 'Ilustrado'); assert.ok(wish.createdAt);
  assert.equal(createStore(memory).getState().wishes[0].id, wish.id);
  s.dispatch('login', { profileId: 'sam' }); assert.equal(s.getState().wishes.length, 1);
  for (const action of ['wish/update', 'wish/delete']) assert.throws(() => s.dispatch(action, { id: wish.id, title: 'Robado' }), /tu carta|permiso/i);
  s.dispatch('login', { profileId: 'alex' }); s.dispatch('wish/update', { id: wish.id, title: '<b>Bufanda</b>' });
  assert.equal(s.getState().wishes[0].title, '<b>Bufanda</b>'); assert.equal(s.getState().wishes[0].createdAt, wish.createdAt);
  s.dispatch('wish/delete', { id: wish.id }); assert.deepEqual(s.getState().wishes, []);
});
test('wish validation enforces content limits and safe URLs', () => {
  const s = setup();
  for (const payload of [{ title: '' }, { title: 'x'.repeat(161) }, { title: 9 }, { title: 'x', notes: 'x'.repeat(2001) }, { title: 'x', notes: [] }, { title: 'x', url: 'javascript:alert(1)' }, { title: 'x', url: '/relative' }, { title: 'x', url: 'https://example.com/' + 'a'.repeat(2048) }]) assert.throws(() => s.dispatch('wish/add', payload));
  s.dispatch('wish/add', { title: 'x'.repeat(160), notes: 'n'.repeat(2000), url: 'http://example.com' });
  assert.equal(s.getState().wishes[0].notes.length, 2000);
  s.dispatch('logout'); assert.throws(() => s.dispatch('wish/add', { title: 'No' }));
});
test('old demo state acquires an empty wish list without resetting existing data', () => {
  const old = seed(); delete old.wishes; old.tasks[0].title = 'Conservar';
  const s = createStore(storage(JSON.stringify(old))); assert.deepEqual(s.getState().wishes, []);
  assert.equal(s.getState().tasks[0].title, 'Conservar'); assert.equal(s.getState().storageWarning, '');
});
test('corrupt persisted wishes are rejected with a visible warning', () => {
  const broken = seed(); broken.wishes = [{ id: 'x', profileId: 'stranger', title: 'x' }];
  assert.match(createStore(storage(JSON.stringify(broken))).getState().storageWarning, /leer/);
});
