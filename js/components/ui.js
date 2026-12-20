import { icon } from './icons.js';
import { esc } from '../utils/html.js';
import { CURRENCY } from '../config.js';

export function avatar(pet, size = '') {
  if (!pet) return `<span class="avatar ${size}">${icon('paw')}</span>`;
  if (pet.photo) return `<img class="avatar ${size}" src="${esc(pet.photo)}" alt="">`;
  return `<span class="avatar ${size} ${pet.species === 'cat' ? 'cat' : ''}" aria-hidden="true">${pet.species === 'cat' ? '🐱' : '🐶'}</span>`;
}

export function empty(title, text, action = '') {
  return `<div class="empty">${icon('paw')}<h3>${title}</h3><p>${text}</p>${action}</div>`;
}

export function pageHead(title, sub = '', action = '') {
  return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${action}</div>`;
}

export function needPet(feature = 'this feature') {
  return empty('Add your pet first', `Create a pet profile to use ${feature}.`, '<a class="btn" href="#/pets?add=1">Add a pet</a>');
}

export function disclaimer(text = 'General guidance only. It is not a substitute for advice from your veterinarian.') {
  return `<div class="disclaimer" role="note">${icon('warn')}<span>${text}</span></div>`;
}

export function money(n) {
  return CURRENCY + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
