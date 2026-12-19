import { seed } from './seed.js';
import { assertUnchanged } from './editing.js';
import { taskData, eventData, recipeData, text } from './validation.js';
import { validateWish } from '../lib/wishes.js';
import { dateKey, validDate } from '../lib/date.js';
import { parseCents, getBalance } from '../lib/money.js';
export const STORAGE_KEY = 'marsito.demo.v1';
const copy = value => structuredClone(value);
const required = (value, name) => { const text = String(value ?? '').trim(); if (!text) throw new Error(`${name} es obligatorio.`); if (text.length > 10000) throw new Error(`${name} es demasiado largo.`); return text; };
function optionalURL(value) {
  const text = String(value ?? '').trim(); if (!text) return '';
  try { const url = new URL(text); if (['http:', 'https:'].includes(url.protocol)) return url.href; } catch { /* invalid URL */ }
  throw new Error('Usa una URL completa que empiece por https:// o http://.');
}
function id() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  // HTTP over a private LAN is not a secure context; getRandomValues still works.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function validProfiles(profiles) {
  return Array.isArray(profiles) && profiles.length === 2
    && profiles.every(p => p && typeof p.id === 'string' && p.id.trim() && typeof p.name === 'string' && p.name.trim())
    && new Set(profiles.map(p => p.id)).size === 2;
}
function validBalance(balance, expenses, profiles) {
  if (!balance || !balance.shares) return false;
  const expected = getBalance(expenses, profiles);
  if (balance.total !== expected.total || !profiles.every(p => balance.shares[p.id] === expected.shares[p.id])) return false;
  if (!expected.transfer) return balance.transfer === null;
  return balance.transfer?.from === expected.transfer.from && balance.transfer?.to === expected.transfer.to && balance.transfer?.cents === expected.transfer.cents;
}
function validState(s) {
  if (!s || s.version !== 1 || !validProfiles(s.profiles)) return false;
  const profile = value => s.profiles.some(p => p.id === value);
  if (s.activeProfileId !== null && !profile(s.activeProfileId)) return false;
  if (!['events', 'tasks', 'recipes', 'expenses', 'settlements'].every(key => Array.isArray(s[key]))) return false;
  if (!s.menu || typeof s.menu !== 'object' || Array.isArray(s.menu)) return false;
  const base = x => x && typeof x.id === 'string' && profile(x.profileId);
  const expense = x => base(x) && typeof x.concept === 'string' && Number.isSafeInteger(x.cents) && x.cents > 0 && validDate(x.date);
  if (!Array.isArray(s.wishes) || !s.wishes.every(w => {
    try { return base(w) && typeof w.createdAt === 'string' && Number.isFinite(Date.parse(w.createdAt)) && JSON.stringify(validateWish(w)) === JSON.stringify({ title: w.title, notes: w.notes, url: w.url }); }
    catch { return false; }
  })) return false;
  return s.events.every(x => base(x) && typeof x.title === 'string' && validDate(x.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) && typeof x.description === 'string' && x.attendance && typeof x.attendance === 'object' && Array.isArray(x.comments) && x.comments.every(c => base(c) && typeof c.text === 'string'))
    && s.tasks.every(x => base(x) && typeof x.title === 'string' && typeof x.description === 'string' && typeof x.done === 'boolean')
    && s.recipes.every(x => base(x) && typeof x.title === 'string' && Array.isArray(x.ingredients) && x.ingredients.every(i => typeof i === 'string') && typeof x.instructions === 'string')
    && s.expenses.every(expense)
    && s.settlements.every(x => x && typeof x.id === 'string' && typeof x.createdAt === 'string' && Number.isFinite(Date.parse(x.createdAt)) && Array.isArray(x.expenses) && x.expenses.every(expense) && validProfiles(x.profiles) && x.profiles.every(p => profile(p.id)) && validBalance(x.balance, x.expenses, x.profiles))
    && Object.entries(s.menu).every(([key, slots]) => validDate(key) && slots && typeof slots === 'object' && Object.entries(slots).every(([slot, recipeId]) => ['lunch', 'dinner'].includes(slot) && (recipeId === '' || s.recipes.some(r => r.id === recipeId))));
}
export function createStore(storage) {
  let state = seed(); const listeners = new Set();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) { const saved = JSON.parse(raw); if (saved && !Object.hasOwn(saved, 'wishes')) saved.wishes = []; if (!validState(saved)) throw Error('invalid'); state = { ...saved, storageWarning: '' }; }
  } catch { state.storageWarning = 'No se pudieron leer los datos guardados. Mostramos una nueva demostración.'; }
  function save(next) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify({ ...next, storageWarning: '' })); }
    catch { next.storageWarning = 'No se pueden guardar los cambios en este navegador. Se conservarán solo durante esta sesión.'; }
    state = next; listeners.forEach(fn => fn());
  }
  return {
    getState: () => copy(state),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispatch(type, payload = {}) {
      let next = copy(state);
      const find = (list, key) => { const item = list.find(x => x.id === key); if (!item) throw new Error('No se encontró el elemento.'); return item; };
      const profileId = next.activeProfileId;
      if (!['login', 'register', 'logout', 'reset'].includes(type) && !profileId) throw new Error('Entra en la demostración para continuar.');
      switch (type) {
        case 'login': find(next.profiles, payload.profileId); next.activeProfileId = payload.profileId; break;
        case 'register': find(next.profiles, payload.profileId).name = required(payload.name, 'El nombre').slice(0, 40); next.activeProfileId = payload.profileId; break;
        case 'logout': next.activeProfileId = null; break;
        case 'reset': next = seed(); next.activeProfileId = profileId; break;
        case 'event/add': {
          const event = { id: id(), profileId, title: required(payload.title, 'El título'), date: required(payload.date, 'La fecha'), time: required(payload.time, 'La hora'), description: required(payload.description, 'La descripción'), image: optionalURL(payload.image), info: optionalURL(payload.info), attendance: {}, comments: [] };
          if (!validDate(event.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) throw new Error('Revisa la fecha y la hora.');
          next.events.push(event); break;
        }
        case 'event/attendance': {
          if (!['yes', 'no'].includes(payload.answer)) throw new Error('Selecciona sí o no.');
          find(next.events, payload.id).attendance[profileId] = payload.answer; break;
        }
        case 'event/comment': find(next.events, payload.id).comments.push({ id: id(), profileId, text: required(payload.text, 'El comentario'), createdAt: new Date().toISOString() }); break;
        case 'task/add': next.tasks.push({ id: id(), profileId, title: required(payload.title, 'El título'), description: required(payload.description, 'La tarea'), done: false }); break;
        case 'task/toggle': { const task = find(next.tasks, payload.id); task.done = !task.done; break; }
        case 'recipe/add': {
          const ingredients = (Array.isArray(payload.ingredients) ? payload.ingredients : []).map(x => String(x).trim()).filter(Boolean);
          if (!ingredients.length) throw new Error('Añade al menos un ingrediente.');
          next.recipes.push({ id: id(), profileId, title: required(payload.title, 'El título'), ingredients, instructions: required(payload.instructions, 'Las instrucciones'), image: optionalURL(payload.image), info: optionalURL(payload.info), emoji: '🍽️' }); break;
        }
        case 'menu/set': {
          if (!validDate(payload.date) || !['lunch', 'dinner'].includes(payload.slot)) throw new Error('Revisa el día y el turno del menú.');
          if (payload.recipeId) find(next.recipes, payload.recipeId);
          next.menu[payload.date] ??= {}; next.menu[payload.date][payload.slot] = payload.recipeId || ''; break;
        }
        case 'expense/delete': {
          const expense = find(next.expenses, payload.id);
          if (expense.profileId !== profileId) throw new Error('Solo el creador puede eliminar este gasto.');
          assertUnchanged('expense', expense, payload.expected);
          next.expenses = next.expenses.filter(e => e.id !== payload.id);
          break;
        }
        case 'task/update':
        case 'event/update':
        case 'recipe/update':
        case 'expense/update': {
          const kind = type.split('/')[0], list = { task: 'tasks', event: 'events', recipe: 'recipes', expense: 'expenses' }[kind];
          const item = find(next[list], payload.id);
          if (item.profileId !== profileId) throw new Error('Solo el creador puede editar este elemento.');
          assertUnchanged(kind, item, payload.expected);
          if (kind === 'task') { const { done, ...fields } = taskData(payload); Object.assign(item, fields); }
          if (kind === 'event') { const { attendance, ...fields } = eventData(payload); Object.assign(item, fields); }
          if (kind === 'recipe') { const { ingredientsText, ...fields } = recipeData(payload); Object.assign(item, fields, { ingredients: ingredientsText.split('\n') }); }
          if (kind === 'expense') Object.assign(item, { concept: text(payload.concept, 150, 'El concepto'), cents: parseCents(payload.amount) });
          break;
        }
        case 'wish/add': next.wishes.push({ ...validateWish(payload), id: id(), profileId, createdAt: new Date().toISOString() }); break;
        case 'wish/update':
        case 'wish/delete': {
          const wish = find(next.wishes, payload.id);
          if (wish.profileId !== profileId) throw new Error('Solo puedes modificar tu carta.');
          if (type === 'wish/update') Object.assign(wish, validateWish(payload));
          else next.wishes = next.wishes.filter(w => w.id !== payload.id);
          break;
        }
        case 'expense/add': next.expenses.push({ id: id(), profileId, concept: required(payload.concept, 'El concepto'), cents: parseCents(payload.amount), date: dateKey(), createdAt: new Date().toISOString() }); break;
        case 'expense/settle': {
          if (!next.expenses.length) throw new Error('No hay gastos que liquidar.');
          next.settlements.push({ id: id(), createdAt: new Date().toISOString(), expenses: copy(next.expenses), profiles: copy(next.profiles), balance: getBalance(next.expenses, next.profiles) }); next.expenses = []; break;
        }
        default: throw new Error('Acción no disponible.');
      }
      save(next);
    }
  };
}
