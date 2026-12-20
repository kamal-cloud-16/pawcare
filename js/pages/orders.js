import * as auth from '../core/auth.js';
import { getOrders, backendName } from '../core/db.js';
import { addToCart } from '../core/state.js';
import { toast } from '../core/notify.js';
import { pageHead, empty, money } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc } from '../utils/html.js';
import { fmtDateTime, fmtDate, todayISO } from '../utils/date.js';

export const title = 'My orders';

export async function render(el) {
  const user = auth.current();
  const orders = await getOrders(user.id);

  el.innerHTML = `
    ${pageHead('My orders', `Stored in the ${esc(backendName())}`)}
    <div class="list">
      ${orders.length ? orders.map(o => `
        <article class="card order">
          <div class="top">
            <div><h3>${esc(o.orderId)}</h3><p class="muted small">${fmtDateTime(o.createdAt)}</p></div>
            <span class="pill ok">${o.status === 'placed' ? 'Placed' : esc(o.status)}</span>
          </div>
          <ul>${o.items.map(i => `<li><span>${i.qty} × ${esc(i.name)}${i.autoRefill ? ` <span class="pill">${icon('refresh')} ${i.refillDays}d</span>` : ''}</span><span>${money(i.price * i.qty)}</span></li>`).join('')}</ul>
          <div class="row" style="justify-content:space-between"><span class="muted small">${esc(o.paymentMethod)} · payment ${esc(o.paymentStatus)}</span><strong>${money(o.total)}</strong></div>
          <p class="muted small">For ${esc(o.customerName)} · ${esc(o.customerEmail)}</p>
          ${o.nextRefillDate ? `<p class="refill-note">${icon('refresh')} ${o.nextRefillDate <= todayISO() ? 'Refill due now' : 'Next automatic refill'}: ${fmtDate(o.nextRefillDate)}</p>` : ''}
          <button class="btn ghost sm" data-reorder="${esc(o.orderId)}">${icon('cart')} Order again</button>
        </article>`).join('')
        : empty('No orders yet', 'Orders you place in the shop appear here.', '<a class="btn" href="#/shop">Go to shop</a>')}
    </div>`;

  el.querySelectorAll('[data-reorder]').forEach(b => b.addEventListener('click', () => {
    const o = orders.find(x => x.orderId === b.dataset.reorder);
    o.items.forEach(i => addToCart(i.productId, i.qty));
    toast('Items added to your cart.', 'ok');
    location.hash = '#/cart';
  }));
}
