import * as auth from '../core/auth.js';
import { col } from '../core/storage.js';
import { pets, activePet, petName, emit } from '../core/state.js';
import { toast, notify, notificationsOn, notificationsSupported, askNotificationPermission } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { pageHead, empty } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc, formData } from '../utils/html.js';
import { occurrence, scheduleText, relative, WEEKDAYS, localDateTimeValue } from '../utils/date.js';
import { uid } from '../utils/id.js';
import { required } from '../utils/validate.js';

export const title = 'Reminders';

const PRESETS = ['Give medication', 'Breakfast', 'Dinner', 'Evening walk', 'Flea & tick treatment', 'Brush teeth', 'Clean litter box'];

export function render(el) {
  const now = new Date();
  const list = col('reminders').all()
    .map(r => ({ r, o: occurrence(r, now) }))
    .sort((a, b) => (a.r.active === b.r.active ? 0 : a.r.active ? -1 : 1) || (a.o.done - b.o.done) || (a.o.due - b.o.due));

  el.innerHTML = `
    ${pageHead('Reminders', 'One-time, daily or weekly care tasks', `<button class="btn sm" id="addRem">${icon('plus')} New</button>`)}
    ${notificationsSupported() && !notificationsOn() ? `
      <div class="card row" style="margin-bottom:.75rem">
        <span class="tl-icon">🔔</span>
        <p class="grow small">Turn on notifications to get alerts while PawCare is open.</p>
        <button class="btn ghost sm" id="enableNotif">Turn on</button>
      </div>` : ''}
    <div class="list">
      ${list.length ? list.map(({ r, o }) => {
        const due = r.active && !o.done && o.due <= now;
        const state = !r.active ? '<span class="pill grey">Paused</span>'
          : o.done ? '<span class="pill ok">Done</span>'
          : due ? `<span class="pill ${now - o.due > 3600e3 ? 'danger' : 'warn'}">${now - o.due > 3600e3 ? 'Overdue' : 'Due now'}</span>`
          : `<span class="pill">Next: ${relative(o.due)}</span>`;
        return `
        <article class="card reminder ${due ? 'due' : ''} ${r.active ? '' : 'paused'}">
          <span class="tl-icon" aria-hidden="true">${r.type === 'once' ? '📌' : r.type === 'daily' ? '🔁' : '📆'}</span>
          <div class="grow">
            <strong>${esc(r.title)}</strong>
            <p class="muted small">${r.petId ? esc(petName(r.petId) || 'Removed pet') + ' · ' : ''}${scheduleText(r)}</p>
            <div class="row wrap" style="margin-top:.35rem">${state}</div>
          </div>
          <div class="row">
            ${due ? `<button class="btn sm" data-done="${r.id}">${icon('check')} Done</button>` : ''}
            ${o.done ? '' : `<button class="icon-btn" data-toggle="${r.id}" aria-label="${r.active ? 'Pause' : 'Resume'} reminder">${icon(r.active ? 'pause' : 'play')}</button>`}
            <button class="icon-btn" data-del="${r.id}" aria-label="Delete reminder">${icon('trash')}</button>
          </div>
        </article>`;
      }).join('') : empty('No reminders', 'Set reminders for medicines, meals, walks and more.', '<button class="btn" id="addRem2">Create reminder</button>')}
    </div>`;

  el.querySelectorAll('#addRem, #addRem2').forEach(b => b.addEventListener('click', openReminderForm));
  el.querySelector('#enableNotif')?.addEventListener('click', async () => {
    try { await askNotificationPermission(); toast('Notifications on.', 'ok'); emit('refresh'); } catch (x) { toast(x.message, 'error'); }
  });
  el.querySelectorAll('[data-done]').forEach(b => b.addEventListener('click', () => {
    col('reminders').update(b.dataset.done, { lastDone: new Date().toISOString() });
    toast('Marked as done.', 'ok');
    emit('refresh');
  }));
  el.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
    const r = col('reminders').get(b.dataset.toggle);
    col('reminders').update(r.id, { active: !r.active });
    emit('refresh');
  }));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Delete this reminder?')) return;
    col('reminders').remove(b.dataset.del);
    emit('refresh');
  }));
}

function openReminderForm() {
  const petList = pets();
  const act = activePet();
  const soon = new Date(Date.now() + 3600e3);
  soon.setMinutes(0, 0, 0);
  openModal({
    title: 'New reminder',
    body: `
      <form class="form" id="rForm" novalidate>
        <label>What to remember<input name="title" list="presets" maxlength="60" placeholder="e.g. Give medication" required></label>
        <datalist id="presets">${PRESETS.map(p => `<option value="${p}">`).join('')}</datalist>
        <label>Pet<select name="petId">
          <option value="">All pets</option>
          ${petList.map(p => `<option value="${p.id}" ${p.id === act?.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select></label>
        <div class="field">Repeat
          <div class="radio-row" role="radiogroup">
            <label><input type="radio" name="type" value="once" checked> Once</label>
            <label><input type="radio" name="type" value="daily"> Daily</label>
            <label><input type="radio" name="type" value="weekly"> Weekly</label>
          </div>
        </div>
        <label data-for="once">Date and time<input type="datetime-local" name="datetime" value="${localDateTimeValue(soon)}"></label>
        <label data-for="weekly" hidden>Day<select name="weekday">${WEEKDAYS.map((d, i) => `<option value="${i}" ${i === new Date().getDay() ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label data-for="daily weekly" hidden>Time<input type="time" name="time" value="08:00"></label>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">Save reminder</button>
      </form>`,
    onMount(sheet, close) {
      const form = sheet.querySelector('#rForm');
      const err = sheet.querySelector('#err');
      const sync = () => {
        const t = form.querySelector('[name=type]:checked').value;
        form.querySelectorAll('[data-for]').forEach(f => { f.hidden = !f.dataset.for.split(' ').includes(t); });
      };
      form.querySelectorAll('[name=type]').forEach(r => r.addEventListener('change', sync));

      form.addEventListener('submit', e => {
        e.preventDefault();
        const d = formData(form);
        if (!required(d.title)) return (err.textContent = 'Enter what to remember.');
        const rem = { id: uid('r'), title: d.title, petId: d.petId, type: d.type, active: true, createdAt: new Date().toISOString() };
        if (d.type === 'once') {
          if (!d.datetime) return (err.textContent = 'Choose a date and time.');
          if (new Date(d.datetime) <= new Date()) return (err.textContent = 'Choose a time in the future.');
          rem.datetime = d.datetime;
        } else {
          if (!d.time) return (err.textContent = 'Choose a time.');
          rem.time = d.time;
          if (d.type === 'weekly') rem.weekday = Number(d.weekday);
        }
        col('reminders').add(rem);
        toast('Reminder saved.', 'ok');
        close();
        emit('refresh');
      });
    },
  });
}

// Checks every minute for reminders that just became due and alerts once per occurrence.
export function startReminderLoop() {
  const tick = () => {
    if (!auth.current()) return;
    const c = col('reminders');
    const now = new Date();
    let changed = false;
    const list = c.all().map(r => {
      if (!r.active) return r;
      const o = occurrence(r, now);
      const key = o.due.toISOString();
      if (!o.done && o.due <= now && now - o.due < 12 * 3600e3 && r.notifiedFor !== key) {
        const who = r.petId ? petName(r.petId) : '';
        notify('PawCare reminder', who ? `${r.title} – ${who}` : r.title);
        changed = true;
        return { ...r, notifiedFor: key };
      }
      return r;
    });
    if (changed) {
      c.save(list);
      if (location.hash.startsWith('#/reminders') || location.hash.startsWith('#/home') || location.hash === '') emit('refresh');
    }
  };
  setTimeout(tick, 1500);
  setInterval(tick, 60000);
}
