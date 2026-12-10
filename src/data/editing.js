const fields = {
  task: ['title', 'description'],
  event: ['title', 'description', 'date', 'time', 'image', 'info'],
  recipe: ['title', 'ingredients', 'instructions', 'image', 'info'],
  expense: ['concept', 'cents']
};
export function editableContent(kind, entity) {
  if (!fields[kind] || !entity) throw new Error('No se encontró el contenido original.');
  const source = kind === 'recipe' && typeof entity.ingredientsText === 'string' ? { ...entity, ingredients: entity.ingredientsText.split('\n') } : entity;
  return structuredClone(Object.fromEntries(fields[kind].map(key => [key, source[key]])));
}
export function expenseEditRetryable(previous, current, attempt) {
  const changed = ['count', 'paidA', 'paidB', 'lastExpenseId'].some(key => current[key] !== previous[key]);
  if (!changed) return false; // No evidence of contention: preserve the original authorization error.
  if (attempt >= 4) throw Object.assign(new Error('Las cuentas están cambiando. Reabre el formulario y vuelve a intentarlo.'), { code: 'edit-conflict' });
  return true;
}
export function assertUnchanged(kind, current, expected) {
  if (!expected || JSON.stringify(editableContent(kind, current)) !== JSON.stringify(editableContent(kind, expected))) {
    throw Object.assign(new Error('Ha cambiado este elemento mientras lo editabas. Reabre el formulario para revisar los datos actuales.'), { code: 'edit-conflict' });
  }
}
