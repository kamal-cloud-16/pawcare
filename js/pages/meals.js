import { activePet } from '../core/state.js';
import { pageHead, disclaimer } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc } from '../utils/html.js';
import { load } from '../utils/data.js';

export const title = 'Meal planner';

export async function render(el, params) {
  const [meals, foods] = await Promise.all([load('meals'), load('foods')]);
  const pet = activePet();
  const species = params.species === 'cat' || params.species === 'dog' ? params.species : pet?.species || 'dog';
  const view = params.view === 'foods' ? 'foods' : 'plan';
  const plans = meals[species];
  const goal = plans[params.goal] ? params.goal : Object.keys(plans)[0];
  const plan = plans[goal];
  const link = patch => '#/meals?' + new URLSearchParams({ species, view, goal, ...patch }).toString();

  el.innerHTML = `
    ${pageHead('Meal planner', pet ? `Suggestions for ${esc(pet.name)}` : 'Suggestions for dogs and cats')}
    <div class="radio-row" style="margin-bottom:.25rem">
      <a class="chip ${species === 'dog' ? 'on' : ''}" href="${link({ species: 'dog', goal: '' })}" style="text-decoration:none;${species === 'dog' ? '' : 'color:inherit'}">🐶 Dog</a>
      <a class="chip ${species === 'cat' ? 'on' : ''}" href="${link({ species: 'cat', goal: '' })}" style="text-decoration:none;${species === 'cat' ? '' : 'color:inherit'}">🐱 Cat</a>
    </div>
    <div class="seg" role="tablist">
      <a href="${link({ view: 'plan' })}" class="${view === 'plan' ? 'on' : ''}" role="tab">Daily plan</a>
      <a href="${link({ view: 'foods' })}" class="${view === 'foods' ? 'on' : ''}" role="tab">Safe &amp; unsafe foods</a>
    </div>
    ${view === 'plan' ? planView(plans, goal, plan, link) : foodsView(foods[species], species)}
    ${disclaimer('These are general suggestions, not a diet prescription. Portions depend on weight, age and health. Check any change with your vet, especially for pets with medical conditions.')}`;

  const search = el.querySelector('#foodSearch');
  search?.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    el.querySelectorAll('.food-list li').forEach(li => { li.hidden = q && !li.textContent.toLowerCase().includes(q); });
  });
}

function planView(plans, goal, plan, link) {
  const slot = (emoji, name, items) => `
    <article class="card meal">
      <span class="tl-icon" aria-hidden="true">${emoji}</span>
      <div class="grow"><h3>${name}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
    </article>`;
  return `
    <div class="chips" role="tablist" aria-label="Goal">
      ${Object.entries(plans).map(([k, p]) => `<a class="chip ${k === goal ? 'on' : ''}" href="${link({ goal: k })}" style="text-decoration:none;${k === goal ? '' : 'color:inherit'}">${esc(p.label)}</a>`).join('')}
    </div>
    <div class="list">
      ${slot('🌅', 'Morning', plan.morning)}
      ${slot('☀️', 'Afternoon', plan.afternoon)}
      ${slot('🌙', 'Dinner', plan.dinner)}
    </div>
    <p class="tip">${icon('info')} ${esc(plan.tip)}</p>`;
}

function foodsView(lists, species) {
  const list = (items, kind) => `<ul class="food-list">${items.map(f => `
    <li><span class="mark" aria-hidden="true">${kind === 'safe' ? '✓' : '✕'}</span><span><strong>${esc(f.name)}</strong><span class="muted small">${esc(f.note)}</span></span></li>`).join('')}</ul>`;
  return `
    <div class="search">${icon('search')}<input type="search" id="foodSearch" placeholder="Search foods, e.g. grapes" aria-label="Search foods"></div>
    <div class="food-cols">
      <section class="card unsafe"><h3>✕ Unsafe for ${species === 'cat' ? 'cats' : 'dogs'}</h3>${list(lists.unsafe, 'unsafe')}</section>
      <section class="card safe"><h3>✓ Safe in small amounts</h3>${list(lists.safe, 'safe')}</section>
    </div>
    <div class="card mt row"><span class="tl-icon">🚨</span><p class="grow small">Ate something on the unsafe list? Don't wait for symptoms.</p><a class="btn danger sm" href="#/emergency">Find a vet</a></div>`;
}
