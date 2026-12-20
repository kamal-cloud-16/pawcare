// "Allow notifications" sheet. Shown at moments when alerts matter (first pet,
// a booking, a reminder, an auto-refill order) so people actually turn them on.
// Browsers only allow the permission request from a tap, so the sheet's button makes it.

import { openModal } from './modal.js';
import { permissionState, askNotificationPermission, sendTest, toast } from '../core/notify.js';
import { store } from '../core/storage.js';
import { emit } from '../core/state.js';
import { runChecks } from '../core/scheduler.js';
import { esc } from '../utils/html.js';

const DAY = 864e5;

/** Ask at a key moment, at most once a day and three times in total. */
export function maybeAskForAlerts(reason) {
  const state = permissionState();
  if (state !== 'default' && state !== 'ios-install') return;
  const asked = store.get('alertsAsked', { count: 0, at: 0 });
  if (asked.count >= 3 || Date.now() - asked.at < DAY) return;
  store.set('alertsAsked', { count: asked.count + 1, at: Date.now() });
  setTimeout(() => openAlertsSheet(reason), 450);
}

export async function enableAlerts() {
  await askNotificationPermission();
  toast('Notifications are on.', 'ok');
  await sendTest().catch(() => {});
  runChecks();
  emit('refresh');
}

export function openAlertsSheet(reason = 'Never miss your pet\'s care.') {
  const ios = permissionState() === 'ios-install';
  openModal({
    title: 'Turn on alerts',
    body: `
      <div class="alerts-sheet">
        <div class="bell" aria-hidden="true">🔔</div>
        <p class="lead">${esc(reason)}</p>
        <ul class="check-list">
          <li>Medicine, meal and walk reminders</li>
          <li>Booking confirmed, plus a heads-up a day and an hour before</li>
          <li>Auto-refill due and order updates</li>
        </ul>
        ${ios ? `
          <ol class="small steps">
            <li>Tap <strong>Share</strong> in Safari</li>
            <li>Choose <strong>Add to Home Screen</strong></li>
            <li>Open PawCare from the icon and turn alerts on</li>
          </ol>` : `
          <button class="btn accent block" id="allowAlerts">Allow notifications</button>
          <p class="fine" style="margin:.5rem 0 0">Your browser asks next. Tap <strong>Allow</strong>.</p>`}
        <button class="btn outline block mt" type="button" data-close>Not now</button>
      </div>`,
    onMount(sheet, close) {
      sheet.querySelector('#allowAlerts')?.addEventListener('click', async () => {
        try { await enableAlerts(); } catch (x) { toast(x.message, 'error'); }
        close();
      });
    },
  });
}
