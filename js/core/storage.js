// localStorage wrapper. Every user's data lives under its own key prefix
// (pawcare:<userId>:<name>) so accounts never see each other's data.

const PREFIX = 'pawcare:';

export const raw = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      throw new Error('Storage is full. Try removing pet photos or old records.');
    }
  },
  del(key) {
    localStorage.removeItem(PREFIX + key);
  },
};

let currentUserId = null;

export function setStorageUser(id) {
  currentUserId = id;
}

export const store = {
  get(key, fallback) {
    if (!currentUserId) return fallback;
    return raw.get(`${currentUserId}:${key}`, fallback);
  },
  set(key, value) {
    if (!currentUserId) throw new Error('Not logged in.');
    raw.set(`${currentUserId}:${key}`, value);
  },
  clearUser() {
    if (!currentUserId) return;
    const p = `${PREFIX}${currentUserId}:`;
    Object.keys(localStorage).filter(k => k.startsWith(p)).forEach(k => localStorage.removeItem(k));
  },
};

// A simple per-user collection: an array of objects with an `id`.
export function col(name) {
  return {
    all: () => store.get(name, []),
    save: list => store.set(name, list),
    get(id) { return this.all().find(x => x.id === id); },
    add(item) { const l = this.all(); l.push(item); this.save(l); return item; },
    update(id, patch) { this.save(this.all().map(x => (x.id === id ? { ...x, ...patch } : x))); },
    remove(id) { this.save(this.all().filter(x => x.id !== id)); },
    removeWhere(fn) { this.save(this.all().filter(x => !fn(x))); },
  };
}
