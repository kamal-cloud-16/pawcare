import { icon } from './icons.js';
import { avatar } from './ui.js';
import { esc } from '../utils/html.js';
import { activePet, cartCount } from '../core/state.js';
import { openPetSwitcher } from './petSwitcher.js';

export function renderHeader() {
  const el = document.getElementById('topbar');
  const pet = activePet();
  const count = cartCount();
  el.innerHTML = `
    <a href="#/home" class="brand"><img src="assets/icons/icon-192.png" alt=""><span>Paw<span class="brand-accent">Care</span></span></a>
    <div class="topbar-actions">
      <button class="pet-chip" id="petChip" aria-label="Switch pet, current: ${pet ? esc(pet.name) : 'none'}">${avatar(pet, 'sm')}<span>${pet ? esc(pet.name) : 'Add pet'}</span></button>
      <a href="#/emergency" class="icon-btn danger" aria-label="Emergency vet finder">${icon('alert')}</a>
      <a href="#/cart" class="icon-btn" aria-label="Cart, ${count} items">${icon('cart')}${count ? `<span class="badge">${count}</span>` : ''}</a>
    </div>`;
  el.querySelector('#petChip').addEventListener('click', openPetSwitcher);
}
