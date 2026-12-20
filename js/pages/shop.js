import { addToCart, getCart, activePet } from '../core/state.js';
import { toast } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { pageHead, empty, money, disclaimer } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc } from '../utils/html.js';
import { load } from '../utils/data.js';

export const title = 'Shop';

const speciesLabel = s => (s.length === 2 ? 'Dogs & cats' : s[0] === 'cat' ? 'Cats' : 'Dogs');

export async function render(el) {
  const products = await load('products');
  const categories = ['All', ...new Set(products.map(p => p.category))];
  const pet = activePet();
  let cat = 'All';
  let forPet = false;

  el.innerHTML = `
    ${pageHead('Pet shop', 'Medicines, supplements and care supplies', `<a class="btn ghost sm" href="#/orders">${icon('box')} Orders</a>`)}
    <div class="search">${icon('search')}<input type="search" id="q" placeholder="Search products" aria-label="Search products"></div>
    <div class="chips" id="cats">
      ${categories.map(c => `<button class="chip ${c === 'All' ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
      ${pet ? `<button class="chip" id="forPet">${pet.species === 'cat' ? '🐱' : '🐶'} For ${esc(pet.name)}</button>` : ''}
    </div>
    <div class="product-grid" id="grid"></div>
    ${disclaimer('Prescription (Rx) items need a valid vet prescription. Orders and pharmacy fulfilment are simulated in this prototype.')}`;

  const grid = el.querySelector('#grid');
  const q = el.querySelector('#q');

  const draw = () => {
    const term = q.value.trim().toLowerCase();
    const inCart = new Map(getCart().map(i => [i.productId, i.qty]));
    const list = products.filter(p =>
      (cat === 'All' || p.category === cat) &&
      (!forPet || p.species.includes(pet.species)) &&
      (!term || `${p.name} ${p.desc} ${p.category}`.toLowerCase().includes(term)));
    grid.innerHTML = list.length ? list.map(p => `
      <article class="card product" data-open="${p.id}" tabindex="0" aria-label="${esc(p.name)}">
        <div class="thumb" aria-hidden="true">${p.emoji}</div>
        <div class="row wrap">${p.rx ? '<span class="pill warn">Rx</span>' : ''}<span class="pill grey">${speciesLabel(p.species)}</span></div>
        <h3>${esc(p.name)}</h3>
        <div class="foot">
          <span class="price">${money(p.price)}</span>
          <button class="btn sm ${inCart.has(p.id) ? 'ghost' : ''}" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">${inCart.has(p.id) ? `${inCart.get(p.id)} in cart` : `${icon('plus')} Add`}</button>
        </div>
      </article>`).join('') : `<div style="grid-column:1/-1">${empty('No products found', 'Try a different search or category.')}</div>`;
  };
  draw();

  q.addEventListener('input', draw);
  el.querySelector('#cats').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    if (chip.id === 'forPet') {
      forPet = !forPet;
      chip.classList.toggle('on', forPet);
    } else {
      cat = chip.dataset.cat;
      el.querySelectorAll('[data-cat]').forEach(c => c.classList.toggle('on', c === chip));
    }
    draw();
  });
  grid.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) {
      const p = products.find(x => x.id === add.dataset.add);
      addToCart(p.id);
      toast(`${p.name} added to cart.`, 'ok');
      draw();
      return;
    }
    const card = e.target.closest('[data-open]');
    if (card) openProduct(products.find(x => x.id === card.dataset.open), draw);
  });
  grid.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('[data-open]')) openProduct(products.find(x => x.id === e.target.dataset.open), draw);
  });
}

function openProduct(p, onAdd) {
  let qty = 1;
  openModal({
    title: p.name,
    body: `
      <div class="product-detail">
        <div class="thumb" aria-hidden="true">${p.emoji}</div>
        <div class="row wrap">
          <span class="pill">${esc(p.category)}</span><span class="pill grey">${speciesLabel(p.species)}</span>
          ${p.rx ? '<span class="pill warn">Prescription required</span>' : ''}
          ${p.refillable ? '<span class="pill ok">Auto-refill available</span>' : ''}
        </div>
        <p class="mt">${esc(p.desc)}</p>
        <p class="muted small mt">Pack: ${esc(p.pack)}</p>
        <div class="row mt" style="justify-content:space-between">
          <strong style="font-size:1.3rem">${money(p.price)}</strong>
          <div class="stepper" aria-label="Quantity">
            <button type="button" data-step="-1" aria-label="Decrease">−</button><span id="qty">1</span><button type="button" data-step="1" aria-label="Increase">+</button>
          </div>
        </div>
        <button class="btn block mt" id="addBtn">${icon('cart')} Add to cart</button>
      </div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
        qty = Math.min(20, Math.max(1, qty + Number(b.dataset.step)));
        sheet.querySelector('#qty').textContent = qty;
      }));
      sheet.querySelector('#addBtn').addEventListener('click', () => {
        addToCart(p.id, qty);
        toast(`${qty} × ${p.name} added to cart.`, 'ok');
        close();
        onAdd();
      });
    },
  });
}
