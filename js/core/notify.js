export function toast(message, type = '') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  box.appendChild(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => el.remove(), 3200);
}

export const notificationsSupported = () => 'Notification' in window;
export const notificationsOn = () => notificationsSupported() && Notification.permission === 'granted';

export async function askNotificationPermission() {
  if (!notificationsSupported()) throw new Error('Notifications are not supported in this browser.');
  const result = await Notification.requestPermission();
  if (result !== 'granted') throw new Error('Notifications were not allowed.');
}

export function notify(title, body) {
  toast(`🔔 ${body}`);
  if (notificationsOn()) {
    try { new Notification(title, { body, icon: 'assets/images/logo.svg' }); } catch { /* some mobile browsers need a service worker */ }
  }
}
