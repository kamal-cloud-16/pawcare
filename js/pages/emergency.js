import { pageHead } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc } from '../utils/html.js';
import { load } from '../utils/data.js';
import { getPosition, haversine, fmtKm } from '../utils/geo.js';

export const title = 'Emergency';

export async function render(el) {
  const data = await load('clinics');

  el.innerHTML = `
    <section class="card emergency-hero">
      <h1>Emergency vet finder</h1>
      <p>Find the nearest pet clinics, sorted by distance, and call them directly.</p>
      <button class="btn danger block" id="locate">${icon('pin')} Use my location</button>
      <div class="row mt">
        <select id="city" aria-label="Or choose a city">
          <option value="">Or choose a city…</option>
          ${data.cities.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('')}
        </select>
        <button class="btn outline" id="cityGo">Search</button>
      </div>
      <p class="small mt" id="status" role="status"></p>
    </section>
    <div id="results"></div>
    <section class="card section">
      <h2 class="section-title">While you get help</h2>
      <ul class="small stack" style="gap:.35rem">
        <li>Keep your pet calm, warm and as still as possible.</li>
        <li>Call the clinic before you leave so they can prepare.</li>
        <li>Don't give human medicines unless a vet tells you to.</li>
        <li>If they swallowed something, bring the packaging or a photo of it.</li>
        <li>For bleeding, press gently with a clean cloth.</li>
      </ul>
    </section>
    <p class="fine">Clinic listings are sample data for this prototype and are not verified. In a real emergency, use the live map search to find open clinics.</p>`;

  const status = el.querySelector('#status');
  const results = el.querySelector('#results');
  const locateBtn = el.querySelector('#locate');

  const show = (lat, lng, label) => {
    const list = data.clinics
      .map(c => ({ ...c, km: haversine(lat, lng, c.lat, c.lng) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 8);
    results.innerHTML = `
      <section class="section">
        <h2 class="section-title">Nearest to ${esc(label)}</h2>
        <a class="btn ghost block" style="margin-bottom:.75rem" target="_blank" rel="noopener"
           href="https://www.google.com/maps/search/veterinary+clinic/@${lat},${lng},14z">${icon('search')} Search live map for vets nearby</a>
        <div class="list">
          ${list.map(c => `
            <article class="card clinic">
              <div class="top">
                <div><h3>${esc(c.name)}</h3><p class="muted small">${esc(c.area)}, ${esc(c.city)}</p></div>
                <span class="km">${fmtKm(c.km)}</span>
              </div>
              <div class="row wrap">
                ${c.open24 ? '<span class="pill ok">Open 24 hours</span>' : `<span class="pill grey">${esc(c.hours)}</span>`}
                ${c.services.map(s => `<span class="pill">${esc(s)}</span>`).join('')}
              </div>
              <div class="actions">
                <a class="btn danger sm" href="tel:${esc(c.phone.replace(/\s/g, ''))}">${icon('phone')} Call</a>
                <a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}">${icon('nav')} Directions</a>
              </div>
            </article>`).join('')}
        </div>
      </section>`;
  };

  locateBtn.addEventListener('click', async () => {
    locateBtn.disabled = true;
    status.textContent = 'Finding your location…';
    try {
      const { lat, lng } = await getPosition();
      status.textContent = '';
      show(lat, lng, 'your location');
    } catch (x) {
      status.textContent = x.message;
    } finally {
      locateBtn.disabled = false;
    }
  });

  el.querySelector('#cityGo').addEventListener('click', () => {
    const c = data.cities[el.querySelector('#city').value];
    if (!c) { status.textContent = 'Choose a city first.'; return; }
    status.textContent = '';
    show(c.lat, c.lng, c.name);
  });
}
