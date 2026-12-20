// Background checker: runs on start, every minute, and whenever the app comes back
// to the foreground, so alerts missed while the phone was locked are caught up.
//   • reminders  – once/daily/weekly reminders that have become due
//   • bookings   – a day before (if booked earlier than that) and an hour before
//   • refills    – auto-refill orders whose next refill date has arrived

import * as auth from './auth.js';
import { col, store } from './storage.js';
import { petName, emit } from './state.js';
import { notify } from './notify.js';
import { getOrders } from './db.js';
import { load } from '../utils/data.js';
import { occurrence, parseLocal, todayISO, fmtTime, relative } from '../utils/date.js';

const MIN = 60e3;
const HOUR = 60 * MIN;
let lastRefillCheck = 0;

function checkReminders(now) {
  const c = col('reminders');
  let changed = false;
  const list = c.all().map(r => {
    if (!r.active) return r;
    const o = occurrence(r, now);
    const key = o.due.toISOString();
    // Alert once per occurrence; skip occurrences more than 12 h old.
    if (!o.done && o.due <= now && now - o.due < 12 * HOUR && r.notifiedFor !== key) {
      const who = r.petId ? petName(r.petId) : '';
      notify('reminders', `Reminder${who ? ' · ' + who : ''}`, r.title, { url: '#/reminders', tag: `rem-${r.id}` });
      changed = true;
      return { ...r, notifiedFor: key };
    }
    return r;
  });
  if (changed) c.save(list);
  return changed;
}

async function checkBookings(now) {
  const services = await load('services').catch(() => []);
  const c = col('bookings');
  let changed = false;
  const list = c.all().map(b => {
    if (b.status !== 'upcoming') return b;
    const start = parseLocal(b.date, b.time);
    const left = start - now;
    if (left <= 0) return b;
    const name = services.find(s => s.id === b.service)?.name || 'Booking';
    const pet = petName(b.petId);
    if (left <= HOUR && !b.notified1h) {
      notify('bookings', `${name} soon`, `${name} for ${pet} at ${fmtTime(b.time)} (in ${Math.max(1, Math.round(left / MIN))} min)`,
        { url: '#/booking', tag: `book-${b.id}` });
      changed = true;
      return { ...b, notified1h: true, notified24h: true };
    }
    const bookedAhead = start - new Date(b.createdAt) > 24 * HOUR;
    if (left <= 24 * HOUR && !b.notified24h && bookedAhead) {
      notify('bookings', `Upcoming: ${name}`, `${name} for ${pet} · ${relative(start, now)}`,
        { url: '#/booking', tag: `book-${b.id}` });
      changed = true;
      return { ...b, notified24h: true };
    }
    return b;
  });
  if (changed) c.save(list);
}

async function checkRefills(user, now) {
  if (now - lastRefillCheck < 30 * MIN) return;
  lastRefillCheck = now.getTime();
  const orders = await getOrders(user.id).catch(() => []);
  const seen = store.get('refillNotified', {});
  const today = todayISO(now);
  let changed = false;
  for (const o of orders) {
    if (o.nextRefillDate && o.nextRefillDate <= today && seen[o.orderId] !== o.nextRefillDate) {
      const items = o.items.filter(i => i.autoRefill).map(i => i.name).join(', ');
      notify('refills', 'Auto-refill due', `Time to refill: ${items}`, { url: '#/orders', tag: `refill-${o.orderId}` });
      seen[o.orderId] = o.nextRefillDate;
      changed = true;
    }
  }
  if (changed) store.set('refillNotified', seen);
}

let running = false;
let lastUser = null;

export async function runChecks() {
  if (running) return;
  const user = auth.current();
  if (!user) return;
  if (user.id !== lastUser) { lastUser = user.id; lastRefillCheck = 0; }
  running = true;
  try {
    const now = new Date();
    const remindersChanged = checkReminders(now);
    await checkBookings(now);
    await checkRefills(user, now);
    const hash = location.hash || '#/home';
    if (remindersChanged && (hash.startsWith('#/home') || hash.startsWith('#/reminders'))) emit('refresh');
  } catch (err) {
    console.warn('Scheduler error', err);
  } finally {
    running = false;
  }
}

export function startScheduler() {
  setTimeout(runChecks, 1500);
  setInterval(runChecks, MIN);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') runChecks(); });
}
