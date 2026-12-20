// Toasts, notification permission, per-category preferences and system notifications.
// System notifications go through the service worker (required on Android Chrome,
// and on iPhone when PawCare is added to the Home Screen).

import { store } from './storage.js';

export function toast(message, type = '') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  box.appendChild(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => el.remove(), 3200);
}

export const CATEGORIES = {
  reminders: { label: 'Care reminders', desc: 'Medicines, meals, walks, vaccine due dates', emoji: '🔔' },
  bookings: { label: 'Bookings', desc: 'Confirmations, plus alerts a day and an hour before', emoji: '📅' },
  refills: { label: 'Auto-refills', desc: 'When a medicine refill is due', emoji: '🔁' },
  orders: { label: 'Orders', desc: 'Order confirmations', emoji: '📦' },
};

export function getPrefs() {
  const defaults = Object.fromEntries(Object.keys(CATEGORIES).map(k => [k, true]));
  return { ...defaults, ...store.get('notifyPrefs', {}) };
}

export function setPref(key, on) {
  store.set('notifyPrefs', { ...getPrefs(), [key]: on });
}

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** 'granted' | 'denied' | 'default' | 'ios-install' (iPhone, not added to Home Screen) | 'unsupported' */
export function permissionState() {
  if (!('Notification' in window)) return isIOS() && !isStandalone() ? 'ios-install' : 'unsupported';
  return Notification.permission;
}

export const notificationsSupported = () => 'Notification' in window;
export const notificationsOn = () => permissionState() === 'granted';

export async function askNotificationPermission() {
  const state = permissionState();
  if (state === 'ios-install') throw new Error('On iPhone, add PawCare to your Home Screen first (Share → Add to Home Screen).');
  if (state === 'unsupported') throw new Error('This browser does not support notifications.');
  if (state === 'denied') throw new Error('Notifications are blocked. Allow them in your browser\'s site settings.');
  const result = await Notification.requestPermission();
  if (result !== 'granted') throw new Error('Notifications were not allowed.');
}

// ---- Service worker ----
let swReady = Promise.resolve(null);

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  swReady = navigator.serviceWorker.register('service-worker.js')
    .then(() => navigator.serviceWorker.ready)
    .catch(err => { console.warn('Service worker not registered', err); return null; });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'navigate') {
      const hash = new URL(e.data.url).hash;
      if (hash && hash !== location.hash) location.hash = hash;
    }
  });
}

async function showSystem(title, body, url, tag) {
  const options = {
    body,
    icon: 'assets/icons/icon-192.png',
    badge: 'assets/icons/badge-96.png',
    data: { url },
    ...(tag ? { tag, renotify: true } : {}),
  };
  const reg = await Promise.race([swReady, new Promise(r => setTimeout(() => r(null), 3000))]);
  if (reg?.showNotification) { await reg.showNotification(title, options); return; }
  new Notification(title, options); // desktop fallback without a service worker
}

/**
 * Send a notification in a category the user can switch off.
 * Shows an in-app toast when PawCare is on screen, and a system notification when allowed.
 */
export async function notify(category, title, body, { url = '#/home', tag } = {}) {
  if (!getPrefs()[category]) return false;
  if (document.visibilityState === 'visible') toast(`🔔 ${body}`);
  if (!notificationsOn()) return false;
  try {
    await showSystem(title, body, url, tag);
    return true;
  } catch (err) {
    console.warn('Notification failed', err);
    return false;
  }
}

export async function sendTest() {
  await showSystem('PawCare', 'Notifications are working 🐾', '#/notifications', 'test');
}

// ---- Install prompt (Android / desktop Chrome) ----
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
window.addEventListener('appinstalled', () => { installEvent = null; });
export const canInstall = () => !!installEvent;
export async function promptInstall() {
  if (!installEvent) return false;
  installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  return outcome === 'accepted';
}
