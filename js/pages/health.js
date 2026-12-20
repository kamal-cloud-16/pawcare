import { maybeAskForAlerts } from '../components/alertsPrompt.js';
import { col } from '../core/storage.js';
import { activePet, emit } from '../core/state.js';
import { toast } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { pageHead, needPet, empty, avatar } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc, formData } from '../utils/html.js';
import { todayISO, fmtDate, fmtShort, parseLocal } from '../utils/date.js';
import { uid } from '../utils/id.js';

export const title = 'Health';

export const HEALTH_TYPES = {
  weight: { label: 'Weight', emoji: '⚖️', valueLabel: 'Weight (kg)', number: true },
  vaccination: { label: 'Vaccination', emoji: '💉', valueLabel: 'Vaccine name', placeholder: 'e.g. Rabies, DHPP, FVRCP' },
  medication: { label: 'Medication', emoji: '💊', valueLabel: 'Medicine and dose', placeholder: 'e.g. Dewormer, 1 tablet' },
  symptom: { label: 'Symptom', emoji: '🤒', valueLabel: 'Symptom', placeholder: 'e.g. Vomiting, limping, low appetite' },
  vet_visit: { label: 'Vet visit', emoji: '🩺', valueLabel: 'Clinic or vet', placeholder: 'e.g. Annual check-up at …' },
};

export function render(el, params) {
  const pet = activePet();
  if (!pet) { el.innerHTML = pageHead('Health records') + needPet('health records'); return; }

  const filter = HEALTH_TYPES[params.type] ? params.type : 'all';
  const events = col('health').all().filter(h => h.petId === pet.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const shown = filter === 'all' ? events : events.filter(h => h.type === filter);
  const weights = events.filter(h => h.type === 'weight').sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const vaccines = events.filter(h => h.type === 'vaccination');
  const nextVaccine = vaccines.filter(v => v.nextDue && v.nextDue >= todayISO()).sort((a, b) => a.nextDue.localeCompare(b.nextDue))[0];

  el.innerHTML = `
    ${pageHead('Health records', `Tracking ${esc(pet.name)}`, `<button class="btn sm" id="addEvent">${icon('plus')} Add</button>`)}
    <section class="card">
      <div class="row" style="margin-bottom:.75rem">${avatar(pet)}<h2 class="grow">Weight trend</h2></div>
      <div class="stat-row">
        <div class="stat"><strong>${weights.length ? weights.at(-1).value + ' kg' : '—'}</strong><span>Latest</span></div>
        <div class="stat"><strong>${weights.length > 1 ? signed(weights.at(-1).value - weights[0].value) + ' kg' : '—'}</strong><span>Change</span></div>
        <div class="stat"><strong>${nextVaccine ? fmtShort(parseLocal(nextVaccine.nextDue)) : '—'}</strong><span>Next vaccine</span></div>
      </div>
      ${weightChart(weights)}
    </section>

    <div class="chips mt" role="tablist">
      <a class="chip ${filter === 'all' ? 'on' : ''}" href="#/health" style="text-decoration:none;color:inherit">All (${events.length})</a>
      ${Object.entries(HEALTH_TYPES).map(([k, t]) =>
        `<a class="chip ${filter === k ? 'on' : ''}" href="#/health?type=${k}" style="text-decoration:none;${filter === k ? '' : 'color:inherit'}">${t.emoji} ${t.label}</a>`).join('')}
    </div>

    <div class="timeline">
      ${shown.length ? shown.map(h => `
        <article class="card tl-item">
          <span class="tl-icon" aria-hidden="true">${HEALTH_TYPES[h.type].emoji}</span>
          <div class="grow">
            <div class="row" style="justify-content:space-between"><strong>${HEALTH_TYPES[h.type].label}</strong><span class="muted small">${fmtDate(h.date)}</span></div>
            ${h.value !== '' ? `<p>${esc(h.value)}${h.type === 'weight' ? ' kg' : ''}</p>` : ''}
            ${h.details ? `<p class="muted small">${esc(h.details)}</p>` : ''}
            ${h.nextDue ? `<p class="small"><span class="pill warn">Next due ${fmtDate(h.nextDue)}</span></p>` : ''}
          </div>
          <button class="icon-btn" data-del="${h.id}" aria-label="Delete record">${icon('trash')}</button>
        </article>`).join('')
        : empty('No records yet', `Log ${esc(pet.name)}'s weight, vaccinations, medications, symptoms or vet visits.`)}
    </div>`;

  el.querySelector('#addEvent').addEventListener('click', () => openHealthForm(pet, filter === 'all' ? 'weight' : filter));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Delete this health record?')) return;
    col('health').remove(b.dataset.del);
    emit('refresh');
  }));
}

const signed = n => (n > 0 ? '+' : '') + (Math.round(n * 10) / 10);

function weightChart(points) {
  if (points.length < 2) return '<p class="muted small">Log at least two weights to see a trend chart.</p>';
  const W = 320, H = 150, L = 34, R = 10, T = 10, B = 24;
  const xs = points.map(p => parseLocal(p.date).getTime());
  const ys = points.map(p => Number(p.value));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const pad = (y1 - y0) * 0.15; y0 -= pad; y1 += pad;
  const sx = (x, i) => x1 === x0 ? L + (i / (points.length - 1)) * (W - L - R) : L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const sy = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const pts = points.map((p, i) => [sx(xs[i], i), sy(ys[i])]);
  const line = pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
  const area = `${L},${H - B} ${line} ${pts.at(-1)[0].toFixed(1)},${H - B}`;
  const ticks = [0, 0.5, 1].map(f => y0 + f * (y1 - y0));
  return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight changed from ${ys[0]} kg to ${ys.at(-1)} kg over ${points.length} records">
      <g class="grid">${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${L - 6}" y="${sy(t) + 3}" text-anchor="end">${t.toFixed(1)}</text>`).join('')}</g>
      <polygon class="area" points="${area}"/>
      <polyline class="line" points="${line}"/>
      ${pts.map(([x, y], i) => `<circle class="dot" cx="${x}" cy="${y}" r="3.5"><title>${fmtDate(points[i].date)}: ${ys[i]} kg</title></circle>`).join('')}
      <text x="${L}" y="${H - 6}">${fmtShort(xs[0])}</text>
      <text x="${W - R}" y="${H - 6}" text-anchor="end">${fmtShort(xs.at(-1))}</text>
    </svg>`;
}

function openHealthForm(pet, type) {
  openModal({
    title: `New record for ${pet.name}`,
    body: `
      <form class="form" id="hForm" novalidate>
        <label>Type<select name="type">
          ${Object.entries(HEALTH_TYPES).map(([k, t]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${t.emoji} ${t.label}</option>`).join('')}
        </select></label>
        <label>Date<input type="date" name="date" max="${todayISO()}" value="${todayISO()}" required></label>
        <label><span id="valueLabel"></span><input name="value" id="valueInput"></label>
        <label id="nextDueField" hidden>Next dose due <span class="hint">We'll add a reminder</span><input type="date" name="nextDue" min="${todayISO()}"></label>
        <label>Details <span class="hint">Optional</span><textarea name="details" maxlength="400" placeholder="Notes, vet advice, batch number…"></textarea></label>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">Save record</button>
      </form>`,
    onMount(sheet, close) {
      const form = sheet.querySelector('#hForm');
      const err = sheet.querySelector('#err');
      const input = sheet.querySelector('#valueInput');
      const sync = () => {
        const t = HEALTH_TYPES[form.type.value];
        sheet.querySelector('#valueLabel').textContent = t.valueLabel;
        input.type = t.number ? 'number' : 'text';
        input.step = '0.1';
        input.inputMode = t.number ? 'decimal' : 'text';
        input.placeholder = t.number ? `e.g. ${pet.weight || 12}` : t.placeholder;
        sheet.querySelector('#nextDueField').hidden = form.type.value !== 'vaccination';
      };
      form.type.addEventListener('change', sync);
      sync();

      form.addEventListener('submit', e => {
        e.preventDefault();
        const d = formData(form);
        const t = HEALTH_TYPES[d.type];
        if (!d.date || d.date > todayISO()) return (err.textContent = 'Choose today or a past date.');
        if (t.number && !(Number(d.value) > 0 && Number(d.value) < 150)) return (err.textContent = 'Enter a weight between 0 and 150 kg.');
        if (!t.number && !d.value) return (err.textContent = `Enter the ${t.valueLabel.toLowerCase()}.`);
        const record = {
          id: uid('h'), petId: pet.id, type: d.type, date: d.date,
          value: t.number ? Number(d.value) : d.value, details: d.details,
          nextDue: d.type === 'vaccination' ? d.nextDue || '' : '',
          createdAt: new Date().toISOString(),
        };
        col('health').add(record);
        if (d.type === 'weight') {
          const latest = col('health').all().filter(h => h.petId === pet.id && h.type === 'weight').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
          col('pets').update(pet.id, { weight: latest.value });
        }
        if (record.nextDue) {
          col('reminders').add({
            id: uid('r'), petId: pet.id, title: `${record.value} vaccine due`, type: 'once',
            datetime: `${record.nextDue}T09:00`, active: true, createdAt: new Date().toISOString(),
          });
          toast('Record saved and vaccine reminder added.', 'ok');
          maybeAskForAlerts('Get an alert on this phone when the next vaccine is due.');
        } else {
          toast('Health record saved.', 'ok');
        }
        close();
        emit('pet');
      });
    },
  });
}
