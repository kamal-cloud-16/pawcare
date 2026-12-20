import {
  CATEGORIES, getPrefs, setPref, permissionState, askNotificationPermission,
  sendTest, toast, canInstall, promptInstall, isIOS, isStandalone,
} from '../core/notify.js';
import { emit } from '../core/state.js';
import { runChecks } from '../core/scheduler.js';
import { pageHead } from '../components/ui.js';
import { icon } from '../components/icons.js';

export const title = 'Notifications';

export function render(el) {
  const state = permissionState();
  const prefs = getPrefs();

  const status = {
    granted: `<span class="pill ok">On</span>
      <p class="small mt">This device will show PawCare alerts.</p>
      <button class="btn ghost block mt" id="test">${icon('bell')} Send a test notification</button>`,
    default: `<span class="pill grey">Off</span>
      <p class="small mt">Turn on notifications to get alerts for reminders, bookings, refills and orders.</p>
      <button class="btn accent block mt" id="enable">${icon('bell')} Turn on notifications</button>`,
    denied: `<span class="pill danger">Blocked</span>
      <p class="small mt">Notifications are blocked for this site. To allow them:</p>
      <ul class="small mt">
        <li><strong>Android Chrome:</strong> tap ⋮ → Settings → Site settings → Notifications → allow PawCare.</li>
        <li><strong>Desktop:</strong> click the icon left of the address → Notifications → Allow.</li>
      </ul>
      <button class="btn ghost block mt" id="reload">Reload after allowing</button>`,
    'ios-install': `<span class="pill warn">Needs Home Screen</span>
      <p class="small mt">On iPhone and iPad, notifications only work after you add PawCare to your Home Screen:</p>
      <ol class="small mt">
        <li>Tap the <strong>Share</strong> button in Safari.</li>
        <li>Choose <strong>Add to Home Screen</strong>.</li>
        <li>Open PawCare from the new icon and come back to this page.</li>
      </ol>`,
    unsupported: `<span class="pill grey">Not supported</span>
      <p class="small mt">This browser can't show notifications. Try Chrome, Edge or Firefox. You'll still see alerts inside the app.</p>`,
  }[state];

  el.innerHTML = `
    ${pageHead('Notifications', 'Choose what PawCare alerts you about')}
    <section class="card">
      <div class="row" style="justify-content:space-between"><h2>This device</h2></div>
      <div class="mt">${status}</div>
    </section>

    ${canInstall() ? `
    <section class="card section row">
      <span class="tl-icon">📲</span>
      <p class="grow small">Install PawCare as an app for faster access and more reliable alerts.</p>
      <button class="btn sm" id="install">Install</button>
    </section>` : ''}

    <h2 class="section-title" style="margin-top:1.5rem">Alert types</h2>
    <div class="card menu">
      ${Object.entries(CATEGORIES).map(([k, c]) => `
        <label class="toggle-row">
          <span class="tl-icon" aria-hidden="true">${c.emoji}</span>
          <span class="grow"><strong>${c.label}</strong><br><span class="muted small">${c.desc}</span></span>
          <input type="checkbox" class="switch" data-pref="${k}" ${prefs[k] ? 'checked' : ''} aria-label="${c.label}">
        </label>`).join('')}
    </div>

    <section class="card section">
      <h3>How alerts work</h3>
      <p class="small mt">PawCare checks every minute while it's open or running in the background, and catches up on anything missed as soon as you open it again.</p>
      <p class="muted small mt">${isIOS() && !isStandalone() ? 'iPhone needs the Home Screen app for alerts. ' : ''}Alerts while the app is fully closed would need a push server, which is planned for a future version.</p>
      <p class="small mt"><strong>Android tip:</strong> install PawCare (Chrome ⋮ → <em>Add to Home screen</em> / <em>Install app</em>) and leave it in your recent apps, so alerts keep arriving while you use other apps.</p>
    </section>`;

  el.querySelector('#enable')?.addEventListener('click', async () => {
    try {
      await askNotificationPermission();
      toast('Notifications are on.', 'ok');
      await sendTest();
      runChecks();
    } catch (x) {
      toast(x.message, 'error');
    }
    emit('refresh');
  });
  el.querySelector('#test')?.addEventListener('click', async () => {
    try { await sendTest(); toast('Test notification sent.', 'ok'); } catch (x) { toast(`Could not send: ${x.message}`, 'error'); }
  });
  el.querySelector('#reload')?.addEventListener('click', () => location.reload());
  el.querySelector('#install')?.addEventListener('click', async () => {
    if (await promptInstall()) toast('PawCare installed.', 'ok');
    emit('refresh');
  });
  el.querySelectorAll('[data-pref]').forEach(input => input.addEventListener('change', () => {
    setPref(input.dataset.pref, input.checked);
    toast(`${CATEGORIES[input.dataset.pref].label} ${input.checked ? 'on' : 'off'}.`);
  }));
}
