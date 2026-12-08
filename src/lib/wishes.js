export function validateWish(payload) {
  const text = (value, label, max) => {
    if (typeof value !== 'string') throw new Error(`${label}: usa texto.`);
    const result = value.trim();
    if (result.length > max) throw new Error(`${label}: máximo ${max} caracteres.`);
    return result;
  };
  const title = text(payload.title, 'El regalo', 160);
  if (!title) throw new Error('El nombre del regalo es obligatorio.');
  const notes = text(payload.notes ?? '', 'Las notas', 2000);
  let url = text(payload.url ?? '', 'El enlace', 2048);
  if (url) {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      url = parsed.href;
      if (url.length > 2048) throw new Error();
    } catch { throw new Error('Usa un enlace completo HTTP o HTTPS de hasta 2048 caracteres.'); }
  }
  return { title, notes, url };
}
