import { maybeAskForAlerts } from '../components/alertsPrompt.js';
import { col } from '../core/storage.js';
import { pets, activePet, petName, emit } from '../core/state.js';
import { toast, notify } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { pageHead, needPet, empty, money } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc, formData } from '../utils/html.js';
import { todayISO, parseLocal, fmtDate, fmtTime, relative } from '../utils/date.js';
import { load } from '../utils/data.js';
import { uid } from '../utils/id.js';

export const title = 'Book a service';

const SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

const isPast = b => parseLocal(b.date, b.time) < new Date();
const byDate = (a, b) => parseLocal(a.date, a.time) - parseLocal(b.date, b.time);

export async function render(el, params) {
  const services = await load('services');
  if (!pets().length) { el.innerHTML = pageHead('Book a service') + needPet('bookings'); return; }

  const tab = params.tab === 'history' ? 'history' : 'upcoming';
  const all = col('bookings').all();
  const upcoming = all.filter(b => b.status === 'upcoming' && !isPast(b)).sort(byDate);
  const past = all.filter(b => !(b.status === 'upcoming' && !isPast(b))).sort(byDate).reverse();
  const shown = tab === 'upcoming' ? upcoming : past;

  el.innerHTML = `
    ${pageHead('Book a service', 'Choose a service to pick a date and time')}
    <div class="service-grid">
      ${services.map(s => `
        <button class="service" data-svc="${s.id}">
          <span class="emoji" aria-hidden="true">${s.emoji}</span>
          <strong>${esc(s.name)}</strong>
          <span class="muted small">${money(s.price)}/${s.unit}</span>
        </button>`).join('')}
    </div>
    <div class="seg" role="tablist">
      <a href="#/booking" class="${tab === 'upcoming' ? 'on' : ''}" role="tab">Upcoming (${upcoming.length})</a>
      <a href="#/booking?tab=history" class="${tab === 'history' ? 'on' : ''}" role="tab">History (${past.length})</a>
    </div>
    <div class="list">
      ${shown.length ? shown.map(b => card(b, services.find(s => s.id === b.service))).join('')
        : empty(tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings', tab === 'upcoming' ? 'Pick a service above to book one.' : 'Completed and cancelled bookings appear here.')}
    </div>
    <p class="fine">Service providers and payments are simulated in this prototype.</p>`;

  el.querySelectorAll('[data-svc]').forEach(b => b.addEventListener('click', () =>
    openBookingForm({ services, serviceId: b.dataset.svc })));
  el.querySelectorAll('[data-resched]').forEach(b => b.addEventListener('click', () =>
    openBookingForm({ services, booking: col('bookings').get(b.dataset.resched) })));
  el.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Cancel this booking?')) return;
    col('bookings').update(b.dataset.cancel, { status: 'cancelled' });
    toast('Booking cancelled.');
    emit('refresh');
  }));

  if (params.service) {
    history.replaceState(null, '', '#/booking');
    openBookingForm({ services, serviceId: params.service });
  }
}

function card(b, s) {
  const status = b.status === 'cancelled' ? ['Cancelled', 'danger'] : isPast(b) ? ['Completed', 'grey'] : ['Confirmed', 'ok'];
  const live = b.status === 'upcoming' && !isPast(b);
  return `
    <article class="card booking-card">
      <span class="tl-icon" aria-hidden="true">${s?.emoji || '📅'}</span>
      <div class="grow">
        <div class="row" style="justify-content:space-between"><h3>${esc(s?.name || b.service)}</h3><span class="pill ${status[1]}">${status[0]}</span></div>
        <p class="muted small">${esc(petName(b.petId) || 'Removed pet')} · ${live ? relative(parseLocal(b.date, b.time)) : `${fmtDate(b.date)}, ${fmtTime(b.time)}`}</p>
        <p class="small">${b.nights > 1 ? `${b.nights} nights · ` : ''}${money(b.price)}${b.notes ? ' · ' + esc(b.notes) : ''}</p>
        ${live ? `<div class="actions">
          <button class="btn ghost sm" data-resched="${b.id}">${icon('calendar')} Reschedule</button>
          <button class="btn outline sm" data-cancel="${b.id}">Cancel</button></div>` : ''}
      </div>
    </article>`;
}

function openBookingForm({ services, serviceId, booking }) {
  const petList = pets();
  const current = booking || {};
  const svcId = booking?.service || serviceId || services[0].id;
  const petId = booking?.petId || activePet()?.id;
  // Default to the next free slot: later today, or tomorrow morning.
  const now = new Date();
  const laterToday = SLOTS.find(t => parseLocal(todayISO(now), t) > now);
  const defDate = current.date || (laterToday ? todayISO(now) : todayISO(new Date(now.getTime() + 86400e3)));
  const defTime = current.time || laterToday || SLOTS[0];

  openModal({
    title: booking ? 'Reschedule booking' : 'New booking',
    body: `
      <form class="form" id="bookForm" novalidate>
        <label>Service<select name="service" ${booking ? 'disabled' : ''}>
          ${services.map(s => `<option value="${s.id}" ${s.id === svcId ? 'selected' : ''}>${s.emoji} ${esc(s.name)} – ${money(s.price)}/${s.unit}</option>`).join('')}
        </select></label>
        <p class="muted small" id="svcDesc"></p>
        <label>Pet<select name="petId" ${booking ? 'disabled' : ''}>
          ${petList.map(p => `<option value="${p.id}" ${p.id === petId ? 'selected' : ''}>${p.species === 'cat' ? '🐱' : '🐶'} ${esc(p.name)}</option>`).join('')}
        </select></label>
        <div class="grid-2">
          <label>Date<input type="date" name="date" min="${todayISO()}" value="${defDate}" required></label>
          <label>Time<select name="time">${SLOTS.map(t => `<option value="${t}" ${defTime === t ? 'selected' : ''}>${fmtTime(t)}</option>`).join('')}</select></label>
        </div>
        <label id="nightsField" hidden>Nights<input type="number" name="nights" min="1" max="30" value="${current.nights || 1}"></label>
        <label>Notes <span class="hint">Optional</span><textarea name="notes" maxlength="200" placeholder="Anything the provider should know">${esc(current.notes || '')}</textarea></label>
        <div class="price-line"><span>Total</span><span id="total"></span></div>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">${booking ? 'Save new time' : 'Confirm booking'}</button>
      </form>`,
    onMount(sheet, close) {
      const form = sheet.querySelector('#bookForm');
      const err = sheet.querySelector('#err');
      const svc = () => services.find(s => s.id === form.service.value);
      const update = () => {
        const s = svc();
        const nights = s.perNight ? Math.max(1, Number(form.nights.value) || 1) : 1;
        sheet.querySelector('#svcDesc').textContent = s.desc;
        sheet.querySelector('#nightsField').hidden = !s.perNight;
        sheet.querySelector('#total').textContent = money(s.price * nights);
      };
      form.addEventListener('input', update);
      update();

      form.addEventListener('submit', e => {
        e.preventDefault();
        const d = formData(form);
        const s = svc();
        const pid = booking ? booking.petId : d.petId;
        if (!d.date) return (err.textContent = 'Choose a date.');
        if (parseLocal(d.date, d.time) <= new Date()) return (err.textContent = 'Choose a time in the future.');
        const clash = col('bookings').all().some(b =>
          b.id !== booking?.id && b.petId === pid && b.status === 'upcoming' && b.date === d.date && b.time === d.time);
        if (clash) return (err.textContent = `${petName(pid)} already has a booking at that time.`);
        const chosenPet = pets().find(p => p.id === pid);
        if (s.species && chosenPet && !s.species.includes(chosenPet.species)) return (err.textContent = `${s.name} is only available for ${s.species.join(' and ')}s.`);
        const nights = s.perNight ? Math.min(30, Math.max(1, Number(d.nights) || 1)) : 1;
        const data = { date: d.date, time: d.time, notes: d.notes, nights, price: s.price * nights };

        if (booking) {
          col('bookings').update(booking.id, { ...data, notified1h: false, notified24h: false });
          notify('bookings', 'Booking rescheduled', `${s.name} for ${petName(pid)} moved to ${fmtDate(d.date)}, ${fmtTime(d.time)}`, { url: '#/booking', tag: `book-${booking.id}` });
        } else {
          const created = col('bookings').add({ id: uid('b'), service: s.id, petId: pid, status: 'upcoming', createdAt: new Date().toISOString(), ...data });
          notify('bookings', 'Booking confirmed', `${s.name} for ${petName(pid)} on ${fmtDate(d.date)}, ${fmtTime(d.time)}`, { url: '#/booking', tag: `book-${created.id}` });
        }
        close();
        maybeAskForAlerts('Get a heads-up a day and an hour before each booking.');
        if (location.hash.startsWith('#/booking')) emit('refresh');
        else location.hash = '#/booking';
      });
    },
  });
}
