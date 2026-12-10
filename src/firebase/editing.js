import { assertUnchanged } from '../data/editing.js';
import { entityRef, onlineTransaction } from './operations.js';
export async function updateOwnedEntity(context, kind, payload, fields) {
  const ref = entityRef(context, { task: 'tasks', event: 'events', recipe: 'recipes' }[kind], payload.id);
  return onlineTransaction(context, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new Error('No se encontró el elemento.');
    const current = snapshot.data();
    if (current.profileId !== context.uid) throw new Error('Solo el creador puede editar este elemento.');
    assertUnchanged(kind, current, payload.expected);
    tx.update(ref, fields);
  });
}
