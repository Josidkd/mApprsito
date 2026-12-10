import { doc, collection, serverTimestamp, getDocsFromServer, getDocFromServer, query, where, orderBy, limit, startAfter } from 'firebase/firestore';
import { assertUnchanged, expenseEditRetryable } from '../data/editing.js';
import { parseCents } from '../lib/money.js';
import { dateKey } from '../lib/date.js';
import { text } from '../data/validation.js';
import { entityRef, onlineTransaction } from './operations.js';
export async function addExpense(context, { concept, amount }, operationId) {
  const cents = parseCents(amount), title = text(concept, 150, 'El concepto');
  entityRef(context, 'cycles', operationId);
  for (let attempt = 0; attempt < 5; attempt++) {
    let observed = null;
    try { return await onlineTransaction(context, async tx => {
    const rootRef = doc(context.db, 'spaces', context.spaceId), root = await tx.get(rootRef);
    const config = root.data(), cycleRef = entityRef(context, 'cycles', config.activeCycleId);
    const expenseRef = doc(cycleRef, 'expenses', operationId);
    const cycle = await tx.get(cycleRef);
    observed = { id: config.activeCycleId, ...cycle.data() };
    const previous = await tx.get(expenseRef);
    if (previous.exists()) {
      if (previous.data().profileId !== context.uid || previous.data().cents !== cents || previous.data().concept !== title) throw new Error('Ese envío ya existe con otros datos.');
      return;
    }
    if (cycle.data()?.status !== 'open') throw Object.assign(new Error('El ciclo cambió.'), { code: 'cycle-changed' });
    const key = config.profiles[0].id === context.uid ? 'paidA' : 'paidB';
    tx.set(expenseRef, { concept: title, cents, date: dateKey(), profileId: context.uid, createdAt: serverTimestamp() });
    tx.update(cycleRef, { [key]: cycle.data()[key] + cents, count: cycle.data().count + 1, lastExpenseId: operationId });
    }); } catch (error) {
      if (!observed || attempt === 4 || !['permission-denied', 'cycle-changed'].includes(error.code)) throw error;
      // Rules can reject a stale write before Firestore reports its version conflict.
      // Retry only after a fresh, authorized server read proves a real cycle change.
      const root = await getDocFromServer(doc(context.db, 'spaces', context.spaceId));
      const fresh = await getDocFromServer(entityRef(context, 'cycles', root.data().activeCycleId));
      if (fresh.id === observed.id && ['status', 'count', 'paidA', 'paidB'].every(key => fresh.data()[key] === observed[key])) throw error;
    }
  }
}
export async function updateExpense(context, { id, expectedCycleId, expected, concept, amount }) {
  const cents = parseCents(amount), title = text(concept, 150, 'El concepto');
  const cycleRef = entityRef(context, 'cycles', expectedCycleId);
  entityRef(context, 'tasks', id); // Apply the shared identifier guard before building the nested path.
  const expenseRef = doc(cycleRef, 'expenses', id), rootRef = doc(context.db, 'spaces', context.spaceId);
  const closed = () => Object.assign(new Error('Ese ciclo ya se liquidó. Reabre las cuentas para revisar los datos.'), { code: 'cycle-changed' });
  for (let attempt = 0; attempt < 5; attempt++) {
    let observed;
    try { return await onlineTransaction(context, async tx => {
      const root = await tx.get(rootRef), cycle = await tx.get(cycleRef), expense = await tx.get(expenseRef);
      if (root.data()?.activeCycleId !== expectedCycleId || cycle.data()?.status !== 'open') throw closed();
      if (!expense.exists()) throw new Error('No se encontró el gasto.');
      const current = expense.data();
      if (current.profileId !== context.uid) throw new Error('Solo el creador puede editar este gasto.');
      assertUnchanged('expense', current, expected);
      observed = cycle.data();
      if (current.cents === cents && current.concept === title) return;
      const key = root.data().profiles[0].id === context.uid ? 'paidA' : 'paidB';
      tx.update(expenseRef, { concept: title, cents });
      tx.update(cycleRef, { [key]: observed[key] + cents - current.cents, lastExpenseId: id });
    }); } catch (error) {
      if (!observed || error.code !== 'permission-denied') throw error;
      // A stale transaction may be denied before a version conflict is reported.
      // Fresh authorized reads distinguish content/cycle conflicts from real revocation.
      const root = await getDocFromServer(rootRef), cycle = await getDocFromServer(cycleRef), expense = await getDocFromServer(expenseRef);
      if (root.data()?.activeCycleId !== expectedCycleId || cycle.data()?.status !== 'open') throw closed();
      if (!expense.exists()) throw new Error('No se encontró el gasto.');
      assertUnchanged('expense', expense.data(), expected);
      if (!expenseEditRetryable(observed, cycle.data(), attempt)) throw error;
    }
  }
}
export async function deleteExpense(context, { id, expectedCycleId, expected }) {
  const cycleRef = entityRef(context, 'cycles', expectedCycleId);
  entityRef(context, 'cycles', id); // Validate the nested document ID with the shared guard.
  const expenseRef = doc(cycleRef, 'expenses', id), rootRef = doc(context.db, 'spaces', context.spaceId);
  const closed = () => Object.assign(new Error('Ese ciclo ya se liquidó. No se puede eliminar un gasto del historial.'), { code: 'cycle-changed' });
  const missing = () => Object.assign(new Error('Ese gasto ya está borrado o no se encontró. Revisa las cuentas.'), { code: 'edit-conflict' });
  for (let attempt = 0; attempt < 5; attempt++) {
    let observed;
    try { return await onlineTransaction(context, async tx => {
      const root = await tx.get(rootRef), cycle = await tx.get(cycleRef), expense = await tx.get(expenseRef);
      if (root.data()?.activeCycleId !== expectedCycleId || cycle.data()?.status !== 'open') throw closed();
      if (!expense.exists()) throw missing();
      const current = expense.data();
      if (current.profileId !== context.uid) throw new Error('Solo el creador puede eliminar este gasto.');
      assertUnchanged('expense', current, expected);
      observed = cycle.data();
      const key = root.data().profiles[0].id === context.uid ? 'paidA' : 'paidB';
      tx.delete(expenseRef);
      tx.update(cycleRef, { [key]: observed[key] - current.cents, count: observed.count - 1, lastExpenseId: id });
    }); } catch (error) {
      if (!observed || error.code !== 'permission-denied') throw error;
      const root = await getDocFromServer(rootRef), cycle = await getDocFromServer(cycleRef), expense = await getDocFromServer(expenseRef);
      if (root.data()?.activeCycleId !== expectedCycleId || cycle.data()?.status !== 'open') throw closed();
      if (!expense.exists()) throw missing();
      assertUnchanged('expense', expense.data(), expected);
      if (!expenseEditRetryable(observed, cycle.data(), attempt)) throw error;
    }
  }
}
export async function settleCycle(context, { expectedCycleId }, operationId) {
  entityRef(context, 'cycles', expectedCycleId);
  const nextRef = entityRef(context, 'cycles', operationId);
  return onlineTransaction(context, async tx => {
    const rootRef = doc(context.db, 'spaces', context.spaceId), root = await tx.get(rootRef);
    if (root.data().activeCycleId !== expectedCycleId) throw new Error('Ese ciclo ya se liquidó. Revisa las cuentas antes de continuar.');
    const currentRef = entityRef(context, 'cycles', expectedCycleId);
    const current = await tx.get(currentRef), next = await tx.get(nextRef);
    if (current.data()?.status !== 'open' || !current.data().count || next.exists()) throw new Error('No hay gastos pendientes que liquidar.');
    tx.update(currentRef, { status: 'closed', closedAt: serverTimestamp(), settledBy: context.uid, nextCycleId: operationId });
    tx.set(nextRef, { status: 'open', paidA: 0, paidB: 0, count: 0, lastExpenseId: null, createdAt: serverTimestamp(), closedAt: null, settledBy: null, nextCycleId: null });
    tx.update(rootRef, { activeCycleId: operationId });
  });
}
function mapped(snapshot) { const data = snapshot.data(); return { ...data, id: snapshot.id, createdAt: (data.closedAt || data.createdAt)?.toDate().toISOString() }; }
export async function historyPage(context, cursor = null) {
  const constraints = [where('status', '==', 'closed'), orderBy('closedAt', 'desc')];
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(20));
  const result = await getDocsFromServer(query(collection(context.db, 'spaces', context.spaceId, 'cycles'), ...constraints));
  return { items: result.docs.map(mapped), cursor: result.docs.at(-1) || cursor, hasMore: result.size === 20 };
}
export async function cycleExpenses(context, cycleId) {
  entityRef(context, 'cycles', cycleId);
  const result = await getDocsFromServer(collection(context.db, 'spaces', context.spaceId, 'cycles', cycleId, 'expenses'));
  return result.docs.map(mapped).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
