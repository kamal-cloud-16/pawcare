export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = n => String(n).padStart(2, '0');

// Local date as YYYY-MM-DD (not UTC).
export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function localDateTimeValue(d = new Date()) {
  return `${todayISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseLocal(date, time = '00:00') {
  return new Date(`${date}T${time}`);
}

export function fmtDate(d) {
  const date = typeof d === 'string' && d.length === 10 ? parseLocal(d) : new Date(d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtShort(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function fmtTime(t) {
  const [h, m] = t.split(':').map(Number);
  const d = new Date(); d.setHours(h, m);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function fmtDateTime(d) {
  const date = new Date(d);
  return `${fmtDate(date)}, ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

export function relative(d, now = new Date()) {
  const date = new Date(d);
  const day = 86400000;
  const startOf = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(date) - startOf(now)) / day);
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Tomorrow, ${time}`;
  if (diff === -1) return `Yesterday, ${time}`;
  return fmtDateTime(date);
}

export function age(dob) {
  const b = parseLocal(dob), n = new Date();
  let months = (n.getFullYear() - b.getFullYear()) * 12 + (n.getMonth() - b.getMonth());
  if (n.getDate() < b.getDate()) months--;
  if (months < 0) return '';
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12);
  return `${y} yr${y > 1 ? 's' : ''}`;
}

export function addDays(d, days) {
  const x = new Date(d); x.setDate(x.getDate() + days); return x;
}

/**
 * Work out a reminder's current occurrence.
 * - once:   due at reminder.datetime; done once lastDone is set.
 * - daily:  every day at reminder.time.
 * - weekly: every reminder.weekday (0 = Sunday) at reminder.time.
 * For repeating reminders, the most recent occurrence counts as "due" until it is
 * marked done; after that the next occurrence is returned.
 */
export function occurrence(rem, now = new Date()) {
  if (rem.type === 'once') {
    return { due: new Date(rem.datetime), done: !!rem.lastDone };
  }
  const [h, m] = rem.time.split(':').map(Number);
  const last = new Date(now);
  last.setHours(h, m, 0, 0);
  const step = rem.type === 'daily' ? 1 : 7;
  if (rem.type === 'weekly') {
    const back = (last.getDay() - Number(rem.weekday) + 7) % 7;
    last.setDate(last.getDate() - back);
  }
  if (last > now) last.setDate(last.getDate() - step);

  const created = new Date(rem.createdAt);
  const lastDone = rem.lastDone ? new Date(rem.lastDone) : null;
  const pending = last >= created && !(lastDone && lastDone >= last);
  if (pending) return { due: last, done: false };
  return { due: addDays(last, step), done: false };
}

export function scheduleText(rem) {
  if (rem.type === 'once') return `Once · ${fmtDateTime(rem.datetime)}`;
  if (rem.type === 'daily') return `Every day · ${fmtTime(rem.time)}`;
  return `Every ${WEEKDAYS[rem.weekday]} · ${fmtTime(rem.time)}`;
}
