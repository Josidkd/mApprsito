export function newestFirst(items) {
  return items.map((item, index) => ({ item, index, time: typeof item.createdAt === 'string' ? Date.parse(item.createdAt) : NaN }))
    .sort((a, b) => {
      const aKnown = Number.isFinite(a.time), bKnown = Number.isFinite(b.time);
      if (aKnown !== bKnown) return aKnown ? -1 : 1;
      if (!aKnown) return b.index - a.index; // Legacy demo: only array insertion order is known.
      if (a.time !== b.time) return b.time - a.time;
      const aId = String(a.item.id ?? ''), bId = String(b.item.id ?? '');
      return aId < bId ? -1 : aId > bId ? 1 : b.index - a.index;
    }).map(({ item }) => item);
}
export function expenseTone(profileId, profiles) {
  const index = profiles.findIndex(profile => profile.id === profileId);
  return index === 0 ? 'coral' : index === 1 ? 'sage' : 'neutral';
}
