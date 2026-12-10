import { doc } from 'firebase/firestore';
import { updateOwnedEntity } from './editing.js';
import { recipeData, civilDate } from '../data/validation.js';
import { createEntity, entityRef, onlineTransaction } from './operations.js';
export async function createRecipe(context, payload, operationId) {
  return createEntity(context, entityRef(context, 'recipes', operationId), recipeData(payload));
}
export function updateRecipe(context, payload) { return updateOwnedEntity(context, 'recipe', payload, recipeData(payload)); }
export async function setMenu(context, { date, slot, recipeId }) {
  civilDate(date);
  if (!['lunch', 'dinner'].includes(slot)) throw new Error('Turno del menú no válido.');
  const ref = doc(context.db, 'spaces', context.spaceId, 'menu', date);
  return onlineTransaction(context, async tx => {
    const previous = await tx.get(ref);
    if (recipeId) { const recipe = await tx.get(entityRef(context, 'recipes', recipeId)); if (!recipe.exists()) throw new Error('Selecciona una receta existente.'); }
    tx.set(ref, { lunch: '', dinner: '', ...(previous.exists() ? previous.data() : {}), [slot]: recipeId || '' });
  });
}
