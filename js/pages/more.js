import * as auth from '../core/auth.js';
import { store } from '../core/storage.js';
import { pets } from '../core/state.js';
import { toast, notificationsOn, notificationsSupported, askNotificationPermission } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { icon } from '../components/icons.js';
import { disclaimer } from '../components/ui.js';
import { esc } from '../utils/html.js';
import { fmtDate } from '../utils/date.js';

export const title = 'More';

export function render(el) {
  const user = auth.current();
  const item = (href, ic, label, extra = '') => `<a href="${href}">${icon(ic)}<span>${label}</span>${extra}${icon('chevron')}</a>`;

  el.innerHTML = `
    <section class="card profile">
      <span class="initial" aria-hidden="true">${esc(user.name.charAt(0).toUpperCase())}</span>
      <div class="grow"><h2>${esc(user.name)}</h2><p class="muted small">${esc(user.email)}</p>
        <p class="muted small">Member since ${fmtDate(user.createdAt)} · ${pets().length} pet${pets().length === 1 ? '' : 's'}</p></div>
    </section>

    <nav class="card menu section" aria-label="More">
      ${item('#/pets', 'paw', 'My pets')}
      ${item('#/reminders', 'bell', 'Reminders')}
      ${item('#/meals', 'utensils', 'Meal planner')}
      ${item('#/emergency', 'alert', 'Emergency vet finder')}
      ${item('#/orders', 'box', 'My orders')}
      ${item('#/cart', 'cart', 'Cart')}
    </nav>

    <div class="card menu section">
      ${notificationsSupported() ? `<button id="notif">${icon('bell')}<span>Notifications</span><span class="pill ${notificationsOn() ? 'ok' : 'grey'}" style="margin-left:auto">${notificationsOn() ? 'On' : 'Off'}</span></button>` : ''}
      <button id="about">${icon('info')}<span>About PawCare</span>${icon('chevron')}</button>
      <button id="reset" class="danger">${icon('trash')}<span>Delete my data</span></button>
      <button id="logout" class="danger">${icon('logout')}<span>Log out</span></button>
    </div>
    <p class="fine">PawCare prototype · v1.0</p>`;

  el.querySelector('#notif')?.addEventListener('click', async () => {
    if (notificationsOn()) { toast('Notifications are on. Turn them off in your browser settings.'); return; }
    try { await askNotificationPermission(); toast('Notifications on.', 'ok'); render(el); } catch (x) { toast(x.message, 'error'); }
  });
  el.querySelector('#about').addEventListener('click', () => openModal({
    title: 'About PawCare',
    body: `
      <p>PawCare brings bookings, health records, reminders, meal planning, emergency clinic lookup and a medicine shop together for dog and cat owners.</p>
      ${disclaimer('This is a prototype. Login security, clinic listings, payments and pharmacy fulfilment are simulated. Your data is stored in this browser only.')}
      <p class="muted small">Health, meal and medicine content is general guidance and not a substitute for advice from a veterinarian.</p>`,
  }));
  el.querySelector('#reset').addEventListener('click', () => {
    if (!confirm('Delete your account and all pets, bookings, health records, reminders and cart from this browser? This cannot be undone.')) return;
    store.clearUser();
    auth.deleteAccount(user.id);
    toast('Your account and data were deleted.');
    location.hash = '#/login';
  });
  el.querySelector('#logout').addEventListener('click', () => {
    auth.logout();
    location.hash = '#/login';
  });
}
