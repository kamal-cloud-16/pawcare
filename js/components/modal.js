import { icon } from './icons.js';
import { esc } from '../utils/html.js';

// Bottom-sheet modal. onMount(sheetElement, close) wires up its contents.
export function openModal({ title, body, onMount }) {
  const root = document.getElementById('modal-root');
  const lastFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head">
        <h2>${esc(title)}</h2>
        <button class="icon-btn" type="button" data-close aria-label="Close">${icon('x')}</button>
      </div>
      <div class="sheet-body">${body}</div>
    </div>`;
  root.appendChild(wrap);
  document.body.style.overflow = 'hidden';

  const onKey = e => { if (e.key === 'Escape') close(); };
  function close() {
    wrap.remove();
    document.removeEventListener('keydown', onKey);
    if (!root.children.length) document.body.style.overflow = '';
    lastFocus?.focus?.({ preventScroll: true });
  }
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-close]')) close();
  });

  const sheet = wrap.querySelector('.sheet');
  onMount?.(sheet, close);
  sheet.querySelector('.sheet-body input:not([type=hidden]):not([type=file]), .sheet-body select, .sheet-body textarea, .sheet-body button')?.focus({ preventScroll: true });
  return close;
}

export function closeAllModals() {
  document.getElementById('modal-root').innerHTML = '';
  document.body.style.overflow = '';
}
