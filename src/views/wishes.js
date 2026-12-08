import { StoreView, escapeHTML as esc, safeURL, pageHeading, emptyState, showDialog, field, saveAction, confirmDialog } from '../lib/dom.js';
import { kingsArt } from '../lib/christmas-art.js';
class Wishes extends StoreView {
  render() {
    const s = this.store.getState();
    if (!s.activeProfileId || (s.mode === 'firebase' && s.authStatus !== 'ready')) { this.replaceChildren(); return; }
    if (this.activeUser !== s.activeProfileId) { this.activeUser = s.activeProfileId; this.selected = s.activeProfileId; }
    if (!s.profiles.some(p => p.id === this.selected)) this.selected = s.activeProfileId;
    const profile = s.profiles.find(p => p.id === this.selected), own = profile.id === s.activeProfileId;
    const wishes = s.wishes.filter(w => w.profileId === profile.id).sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const focused = this.contains(document.activeElement) ? document.activeElement.id : null;
    this.innerHTML = `${pageHeading('EL BUZÓN DE LOS DESEOS', 'Carta a los Reyes Magos', 'Una hoja, unas cuantas ilusiones y magia para compartir.')}
      <div class="tabs wish-tabs" role="tablist" aria-label="Cartas de los miembros">${s.profiles.map(p => `<button role="tab" id="letter-tab-${esc(p.id)}" aria-controls="letter-paper" aria-selected="${p.id === this.selected}" data-profile="${esc(p.id)}">${p.id === s.activeProfileId ? 'Mi carta' : `Carta de ${esc(p.name)}`}</button>`).join('')}</div>
      <div class="letter-shadow"><article id="letter-paper" class="letter-paper" role="tabpanel" aria-labelledby="letter-tab-${esc(profile.id)}"><div class="paper-holes" aria-hidden="true"></div><header class="letter-head"><div><span class="letter-address">PARA MELCHOR, GASPAR Y BALTASAR</span><h2 class="handwritten">Queridos Reyes Magos…</h2></div>${kingsArt()}</header><p class="letter-intro handwritten">Este año me haría mucha ilusión…</p>
      ${wishes.length ? `<ol class="wish-list">${wishes.map(w => `<li class="wish-item"><div class="wish-top"><h3 class="handwritten">${esc(w.title)}</h3>${own ? `<div class="wish-actions"><button id="wish-edit-${esc(w.id)}" data-edit="${esc(w.id)}" aria-label="Editar ${esc(w.title)}">✎ <span>Editar</span></button><button id="wish-delete-${esc(w.id)}" data-delete="${esc(w.id)}" aria-label="Eliminar ${esc(w.title)}">× <span>Quitar</span></button></div>` : ''}</div>${w.notes ? `<p class="pre-line">${esc(w.notes)}</p>` : ''}${safeURL(w.url) ? `<a class="external-link" href="${esc(safeURL(w.url))}" target="_blank" rel="noopener noreferrer">Ver enlace del regalo ↗</a>` : ''}</li>`).join('')}</ol>` : emptyState(own ? 'Tu primera ilusión' : 'Una carta por escribir', own ? 'Añade el primer regalo a tu carta.' : `${esc(profile.name)} todavía no ha añadido regalos.`)}
      ${own ? '<button class="button primary wish-add" id="add-wish" aria-label="Añadir regalo">＋ Añadir regalo</button>' : ''}<p class="letter-sign handwritten">Con cariño,<br>${esc(profile.name)} ♡</p></article></div><p class="letter-privacy">${own ? 'Solo tú puedes editar tu carta. Los demás miembros pueden leerla.' : 'Puedes leer esta carta. Solo su propietario puede modificarla.'}</p>`;
    this.querySelectorAll('[data-profile]').forEach(button => button.onclick = () => { this.selected = button.dataset.profile; this.render(); });
    this.querySelector('#add-wish')?.addEventListener('click', () => this.editWish());
    this.querySelectorAll('[data-edit]').forEach(button => button.onclick = () => this.editWish(wishes.find(w => w.id === button.dataset.edit)));
    this.querySelectorAll('[data-delete]').forEach(button => button.onclick = () => {
      const wish = wishes.find(w => w.id === button.dataset.delete);
      confirmDialog('¿Eliminar este regalo?', `Se quitará «${wish.title}» de tu carta.`, 'Sí, eliminar', () => saveAction(this.store, 'wish/delete', { id: wish.id }, 'Regalo eliminado'));
    });
    if (focused) this.querySelectorAll('[id]').forEach(node => { if (node.id === focused) node.focus(); });
  }
  editWish(wish) {
    const dialog = showDialog({ title: wish ? 'Editar regalo' : 'Añadir regalo', submit: 'Guardar regalo', body: `${field('Nombre del regalo', 'title', 'text', 'required maxlength="160"')}${field('Notas', 'notes', 'textarea', 'maxlength="2000"')}${field('Enlace', 'url', 'text', 'maxlength="2048" inputmode="url" placeholder="https://…"')}<p class="muted">El enlace y las notas son opcionales.</p>`, onSubmit: values => saveAction(this.store, wish ? 'wish/update' : 'wish/add', { ...values, ...(wish ? { id: wish.id } : {}) }, 'Regalo guardado') });
    if (wish) for (const key of ['title','notes','url']) dialog.querySelector(`[name="${key}"]`).value = wish[key];
  }
}
customElements.define('app-wishes', Wishes);
