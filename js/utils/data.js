// Load static seed data from /data (cached after the first request).
const cache = {};

export function load(name) {
  if (!cache[name]) {
    cache[name] = fetch(`data/${name}.json`).then(r => {
      if (!r.ok) throw new Error(`Could not load ${name} data.`);
      return r.json();
    }).catch(err => { delete cache[name]; throw err; });
  }
  return cache[name];
}
