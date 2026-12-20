import { maybeAskForAlerts } from '../components/alertsPrompt.js';
import * as auth from '../core/auth.js';
import { getCart, setCart, emit } from '../core/state.js';
import { addOrder, backendName } from '../core/db.js';
import { toast, notify } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { pageHead, empty, money, disclaimer } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc, formData } from '../utils/html.js';
import { load } from '../utils/data.js';
import { addDays, todayISO, fmtDate } from '../utils/date.js';
import { orderNumber } from '../utils/id.js';
import { isEmail, required } from '../utils/validate.js';
import { FREE_DELIVERY_OVER, DELIVERY_FEE } from '../config.js';

export const title = 'Cart';

export async function render(el, params) {
  const products = await load('products');

  if (params.placed) {
    el.innerHTML = `
      <div class="card success">
        <span class="tick">${icon('check')}</span>
        <h1>Order placed!</h1>
        <p>Order <strong>${esc(params.placed)}</strong> has been saved.</p>
        <p class="muted small">This is a prototype: no payment was taken and nothing will be shipped.</p>
        <div class="row mt"><a class="btn" href="#/orders">View orders</a><a class="btn ghost" href="#/shop">Keep shopping</a></div>
      </div>`;
    return;
  }

  const cart = getCart().filter(i => products.some(p => p.id === i.productId));
  if (!cart.length) {
    el.innerHTML = pageHead('Your cart') + empty('Your cart is empty', 'Browse medicines, supplements and supplies.', '<a class="btn" href="#/shop">Go to shop</a>');
    return;
  }

  const lines = cart.map(i => ({ ...i, p: products.find(p => p.id === i.productId) }));
  const subtotal = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_OVER ? 0 : DELIVERY_FEE;
  const total = subtotal + delivery;
  const hasRx = lines.some(l => l.p.rx);

  el.innerHTML = `
    ${pageHead('Your cart', `${lines.reduce((n, l) => n + l.qty, 0)} items`)}
    <div class="list">
      ${lines.map(l => `
        <article class="card cart-item">
          <div class="top">
            <span class="tl-icon" aria-hidden="true">${l.p.emoji}</span>
            <div class="grow"><strong>${esc(l.p.name)}</strong>
              <p class="muted small">${money(l.p.price)} each${l.p.rx ? ' · <span class="pill warn">Rx</span>' : ''}</p></div>
            <div class="stepper" aria-label="Quantity of ${esc(l.p.name)}">
              <button data-dec="${l.productId}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-inc="${l.productId}" aria-label="Increase">+</button>
            </div>
          </div>
          ${l.p.refillable ? `
          <div class="refill">
            <label class="check"><input type="checkbox" data-refill="${l.productId}" ${l.autoRefill ? 'checked' : ''}> ${icon('refresh')} Auto-refill</label>
            <select data-days="${l.productId}" aria-label="Refill interval" ${l.autoRefill ? '' : 'disabled'}>
              ${[15, 30, 60, 90].map(d => `<option value="${d}" ${l.refillDays === d ? 'selected' : ''}>Every ${d} days</option>`).join('')}
            </select>
          </div>` : ''}
        </article>`).join('')}
    </div>

    <section class="card section summary">
      <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <div><span>Delivery</span><span>${delivery ? money(delivery) : 'Free'}</span></div>
      ${delivery ? `<p class="muted small">Add ${money(FREE_DELIVERY_OVER - subtotal)} more for free delivery.</p>` : ''}
      <div class="total"><span>Total</span><span>${money(total)}</span></div>
    </section>
    ${hasRx ? disclaimer('Your cart has prescription (Rx) items. A valid prescription from your vet would be checked before dispatch.') : ''}
    <button class="btn block mt" id="checkout">Checkout · ${money(total)}</button>
    <button class="btn outline block mt" id="clear">Empty cart</button>`;

  const change = fn => { const c = getCart(); fn(c); setCart(c); emit('refresh'); };
  el.querySelectorAll('[data-inc]').forEach(b => b.addEventListener('click', () => change(c => { const i = c.find(x => x.productId === b.dataset.inc); i.qty = Math.min(20, i.qty + 1); })));
  el.querySelectorAll('[data-dec]').forEach(b => b.addEventListener('click', () => change(c => { const i = c.find(x => x.productId === b.dataset.dec); i.qty -= 1; })));
  el.querySelectorAll('[data-refill]').forEach(b => b.addEventListener('change', () => change(c => { c.find(x => x.productId === b.dataset.refill).autoRefill = b.checked; })));
  el.querySelectorAll('[data-days]').forEach(s => s.addEventListener('change', () => change(c => { c.find(x => x.productId === s.dataset.days).refillDays = Number(s.value); })));
  el.querySelector('#clear').addEventListener('click', () => { if (confirm('Remove everything from your cart?')) change(c => c.splice(0)); });
  el.querySelector('#checkout').addEventListener('click', () => openCheckout({ lines, subtotal, delivery, total, hasRx }));
}

function openCheckout({ lines, subtotal, delivery, total, hasRx }) {
  const user = auth.current();
  openModal({
    title: 'Checkout',
    body: `
      <form class="form" id="coForm" novalidate>
        <label>Full name<input name="name" type="text" autocomplete="name" value="${esc(user.name)}" required></label>
        <label>Email<input name="email" type="email" autocomplete="email" value="${esc(user.email)}" required></label>
        <label>Phone<input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="10-digit mobile number"></label>
        <label>Delivery address<textarea name="address" autocomplete="street-address" required placeholder="House, street, area, city, PIN"></textarea></label>
        <div class="field">Payment <span class="hint">Simulated – no payment is taken</span>
          <div class="radio-row">
            <label><input type="radio" name="payment" value="UPI" checked> UPI</label>
            <label><input type="radio" name="payment" value="Card"> Card</label>
            <label><input type="radio" name="payment" value="Cash on delivery"> Cash on delivery</label>
          </div>
        </div>
        ${hasRx ? `<label class="check"><input type="checkbox" name="rxConfirm"> I have a valid vet prescription for the Rx items</label>` : ''}
        <div class="price-line"><span>Total</span><span>${money(total)}</span></div>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit" id="placeBtn">Place order</button>
        <p class="fine" style="margin:0">Saved to: ${esc(backendName())}</p>
      </form>`,
    onMount(sheet, close) {
      const form = sheet.querySelector('#coForm');
      const err = sheet.querySelector('#err');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const d = formData(form);
        if (!required(d.name)) return (err.textContent = 'Enter your name.');
        if (!isEmail(d.email)) return (err.textContent = 'Enter a valid email address.');
        if (d.phone && !/^\+?[\d\s-]{10,15}$/.test(d.phone)) return (err.textContent = 'Enter a valid phone number.');
        if (!required(d.address) || d.address.length < 10) return (err.textContent = 'Enter your full delivery address.');
        if (hasRx && !d.rxConfirm) return (err.textContent = 'Confirm you have a prescription for the Rx items.');

        const refillLines = lines.filter(l => l.autoRefill && l.p.refillable);
        const minDays = refillLines.length ? Math.min(...refillLines.map(l => l.refillDays)) : 0;
        const order = {
          orderId: orderNumber(),
          userId: user.id,
          customerName: d.name,
          customerEmail: d.email.toLowerCase(),
          phone: d.phone || '',
          address: d.address,
          items: lines.map(l => ({
            productId: l.p.id, name: l.p.name, price: l.p.price, qty: l.qty, rx: !!l.p.rx,
            autoRefill: !!(l.autoRefill && l.p.refillable), refillDays: l.autoRefill && l.p.refillable ? l.refillDays : null,
          })),
          subtotal, delivery, total,
          paymentMethod: d.payment,
          paymentStatus: 'simulated',
          status: 'placed',
          nextRefillDate: minDays ? todayISO(addDays(new Date(), minDays)) : null,
          createdAt: new Date().toISOString(),
        };
        const btn = sheet.querySelector('#placeBtn');
        btn.disabled = true; btn.textContent = 'Placing order…';
        try {
          await addOrder(order);
          setCart([]);
          close();
          notify('orders', 'Order placed', `${order.orderId} · ${money(order.total)}${order.nextRefillDate ? ` · next refill ${fmtDate(order.nextRefillDate)}` : ''}`, { url: '#/orders', tag: order.orderId });
          location.hash = `#/cart?placed=${order.orderId}`;
          if (order.nextRefillDate) maybeAskForAlerts('Get an alert when your auto-refill is due.');
        } catch (x) {
          err.textContent = `Could not place the order: ${x.message}`;
          btn.disabled = false; btn.textContent = 'Place order';
        }
      });
    },
  });
}
