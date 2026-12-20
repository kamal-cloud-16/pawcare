import * as auth from '../core/auth.js';
import { col } from '../core/storage.js';
import { activePet, petName, emit } from '../core/state.js';
import { avatar } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc } from '../utils/html.js';
import { age, relative, fmtDate, parseLocal, occurrence } from '../utils/date.js';
import { load } from '../utils/data.js';
import { HEALTH_TYPES } from './health.js';
import { permissionState, toast } from '../core/notify.js';
import { enableAlerts, openAlertsSheet } from '../components/alertsPrompt.js';
import { store } from '../core/storage.js';

export const title = 'Home';

export async function render(el) {
  const user = auth.current();
  const pet = activePet();
  const services = await load('services');
  const now = new Date();
  const hour = now.getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const nextBookings = col('bookings').all()
    .filter(b => b.status === 'upcoming' && parseLocal(b.date, b.time) >= now)
    .sort((a, b) => parseLocal(a.date, a.time) - parseLocal(b.date, b.time))
    .slice(0, 2);

  const reminders = col('reminders').all()
    .filter(r => r.active)
    .map(r => ({ r, o: occurrence(r, now) }))
    .filter(x => !x.o.done)
    .sort((a, b) => a.o.due - b.o.due)
    .slice(0, 3);

  const recent = pet
    ? col('health').all().filter(h => h.petId === pet.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
    : [];

  const quick = [
    ['#/booking', 'calendar', 'Book a service', ''],
    ['#/health', 'heart', 'Health log', ''],
    ['#/reminders', 'bell', 'Reminders', 'orange'],
    ['#/meals', 'utensils', 'Meal planner', 'orange'],
    ['#/emergency', 'alert', 'Emergency', 'red'],
    ['#/shop', 'bag', 'Pet shop', ''],
  ];

  el.innerHTML = `
    <section class="card hero">
      ${avatar(pet, 'xl')}
      <div class="grow">
        <p class="small">${greet}, ${esc(user.name.split(' ')[0])}</p>
        ${pet
          ? `<h1>${esc(pet.name)}</h1><p class="small">${pet.species === 'cat' ? 'Cat' : 'Dog'}${pet.breed ? ' · ' + esc(pet.breed) : ''}${pet.dob ? ' · ' + age(pet.dob) : ''}${pet.weight ? ' · ' + pet.weight + ' kg' : ''}</p>`
          : `<h1>Let's add your pet</h1><a class="btn sm" href="#/pets?add=1">${icon('plus')} Add pet</a>`}
      </div>
    </section>

    ${['default', 'ios-install'].includes(permissionState()) && !store.get('notifyPromptDismissed', false) ? `
    <div class="card row" id="notifPrompt" style="margin-top:1rem">
      <span class="tl-icon">🔔</span>
      <p class="grow small"><strong>Turn on alerts</strong><br>Reminders, bookings, refills and orders.</p>
      <button class="btn accent sm" id="turnOnAlerts">Turn on</button>
      <button class="icon-btn" id="dismissNotif" aria-label="Dismiss">${icon('x')}</button>
    </div>` : ''}

    <div class="quick-grid">
      ${quick.map(([href, ic, label, cls]) => `<a class="quick ${cls}" href="${href}"><span class="qi">${icon(ic)}</span>${label}</a>`).join('')}
    </div>

    <section class="section">
      <h2 class="section-title">Reminders <a href="#/reminders">See all</a></h2>
      ${reminders.length ? `<div class="list">${reminders.map(({ r, o }) => {
        const due = o.due <= now;
        return `<div class="card reminder ${due ? 'due' : ''}">
          <span class="tl-icon">🔔</span>
          <div class="grow"><strong>${esc(r.title)}</strong>
            <p class="muted small">${r.petId ? esc(petName(r.petId)) + ' · ' : ''}${relative(o.due)}</p></div>
          ${due ? `<button class="btn sm" data-done="${r.id}">Done</button>` : '<span class="pill grey">Upcoming</span>'}
        </div>`;
      }).join('')}</div>` : `<div class="card muted small">No reminders yet. <a href="#/reminders">Create one</a> for meds, meals or walks.</div>`}
    </section>

    <section class="section">
      <h2 class="section-title">Next bookings <a href="#/booking">Book</a></h2>
      ${nextBookings.length ? `<div class="list">${nextBookings.map(b => {
        const s = services.find(x => x.id === b.service);
        return `<a class="card mini" href="#/booking" style="text-decoration:none;color:inherit">
          <span class="emoji">${s?.emoji || '📅'}</span>
          <div class="grow"><strong>${esc(s?.name || b.service)}</strong>
          <p class="muted small">${esc(petName(b.petId))} · ${relative(parseLocal(b.date, b.time))}</p></div>
          ${icon('chevron')}
        </a>`;
      }).join('')}</div>` : `<div class="card muted small">Nothing booked. <a href="#/booking">Book grooming, a vet visit and more.</a></div>`}
    </section>

    ${pet ? `<section class="section">
      <h2 class="section-title">Recent health · ${esc(pet.name)} <a href="#/health">Open</a></h2>
      ${recent.length ? `<div class="list">${recent.map(h => `
        <div class="card mini"><span class="emoji">${HEALTH_TYPES[h.type].emoji}</span>
          <div class="grow"><strong>${HEALTH_TYPES[h.type].label}${h.value !== '' ? ': ' + esc(h.value) + (h.type === 'weight' ? ' kg' : '') : ''}</strong>
          <p class="muted small">${fmtDate(h.date)}</p></div></div>`).join('')}</div>`
        : `<div class="card muted small">No health records for ${esc(pet.name)} yet. <a href="#/health">Add one</a>.</div>`}
    </section>` : ''}
  `;

  el.querySelector('#turnOnAlerts')?.addEventListener('click', async () => {
    if (permissionState() === 'ios-install') { openAlertsSheet(); return; }
    try { await enableAlerts(); } catch (x) { toast(x.message, 'error'); }
  });
  el.querySelector('#dismissNotif')?.addEventListener('click', () => {
    store.set('notifyPromptDismissed', true);
    el.querySelector('#notifPrompt')?.remove();
  });
  el.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
    col('reminders').update(b.dataset.done, { lastDone: new Date().toISOString() });
    emit('refresh');
  }));
}
