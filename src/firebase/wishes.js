import { createEntity, entityRef, onlineTransaction } from './operations.js';
import { validateWish } from '../lib/wishes.js';
export async function createWish(context, payload, operationId) {
  const fields = validateWish(payload);
  return createEntity(context, entityRef(context, 'wishes', operationId), fields);
}
async function changeWish(context, payload, fields) {
  const ref = entityRef(context, 'wishes', payload.id);
  return onlineTransaction(context, async tx => {
    const previous = await tx.get(ref);
    if (!previous.exists()) throw new Error('No se encontró el regalo.');
    if (previous.data().profileId !== context.uid) throw new Error('Solo puedes modificar tu carta.');
    if (fields) tx.update(ref, fields);
    else tx.delete(ref);
  });
}
export function updateWish(context, payload) { return changeWish(context, payload, validateWish(payload)); }
export function deleteWish(context, payload) { return changeWish(context, payload, null); }
