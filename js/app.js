// PawCare – app entry: auth guard + hash router.

import * as auth from './core/auth.js';
import { on } from './core/state.js';
import { renderHeader } from './components/header.js';
import { renderNav } from './components/nav.js';
import { closeAllModals } from './components/modal.js';
import { esc } from './utils/html.js';

import * as login from './pages/login.js';
import * as register from './pages/register.js';
import * as dashboard from './pages/dashboard.js';
import * as petsPage from './pages/pets.js';
import * as booking from './pages/booking.js';
import * as health from './pages/health.js';
import * as reminders from './pages/reminders.js';
import * as meals from './pages/meals.js';
import * as emergency from './pages/emergency.js';
import * as shop from './pages/shop.js';
import * as cart from './pages/cart.js';
import * as orders from './pages/orders.js';
import * as more from './pages/more.js';
import * as notifications from './pages/notifications.js';
import { registerServiceWorker } from './core/notify.js';
import { startScheduler } from './core/scheduler.js';

const routes = {
  '/login': { page: login, public: true },
  '/register': { page: register, public: true },
  '/home': { page: dashboard, nav: 'home' },
  '/pets': { page: petsPage, nav: 'more' },
  '/booking': { page: booking, nav: 'booking' },
  '/health': { page: health, nav: 'health' },
  '/reminders': { page: reminders, nav: 'more' },
  '/meals': { page: meals, nav: 'more' },
  '/emergency': { page: emergency, nav: '' },
  '/shop': { page: shop, nav: 'shop' },
  '/cart': { page: cart, nav: 'shop' },
  '/orders': { page: orders, nav: 'more' },
  '/more': { page: more, nav: 'more' },
  '/notifications': { page: notifications, nav: 'more' },
};

let renderId = 0;

async function router({ keepScroll = false } = {}) {
  const [path, query] = (location.hash.slice(1) || '/home').split('?');
  const params = Object.fromEntries(new URLSearchParams(query || ''));
  const route = routes[path];
  const user = auth.current();

  if (!route) { location.hash = user ? '#/home' : '#/login'; return; }
  if (!route.public && !user) { location.hash = '#/login'; return; }
  if (route.public && user) { location.hash = '#/home'; return; }

  const id = ++renderId;
  const view = document.getElementById('view');
  const scroll = window.scrollY;
  document.body.classList.toggle('auth-mode', !!route.public);
  if (!keepScroll) closeAllModals();
  if (user) { renderHeader(); renderNav(route.nav); }

  if (!keepScroll) view.innerHTML = '<div class="loader" aria-label="Loading"></div>';
  try {
    const target = keepScroll ? document.createElement('div') : view;
    await route.page.render(target, params);
    if (id !== renderId) return; // a newer navigation started meanwhile
    if (keepScroll) view.replaceChildren(...target.childNodes);
  } catch (err) {
    console.error(err);
    if (id === renderId) view.innerHTML = `<div class="empty"><h3>Something went wrong</h3><p>${esc(err.message)}</p><a class="btn" href="#/home">Go home</a></div>`;
  }
  document.title = `${route.page.title ? route.page.title + ' · ' : ''}PawCare`;
  if (keepScroll) window.scrollTo(0, scroll);
  else { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
}

// 'pet' and 'refresh' re-render the current page in place; 'cart' only updates the header.
on(type => {
  if (!auth.current()) return;
  if (type === 'cart') renderHeader();
  else router({ keepScroll: true });
});

window.addEventListener('hashchange', () => router());
registerServiceWorker();
router();
startScheduler();
