import { openModal } from './modal.js';
import { avatar } from './ui.js';
import { icon } from './icons.js';
import { esc } from '../utils/html.js';
import { pets, activePet, setActivePet } from '../core/state.js';
import { openPetForm } from '../pages/pets.js';

export function openPetSwitcher() {
  const list = pets();
  const act = activePet();
  openModal({
    title: 'Choose pet',
    body: `
      <div class="pick-list">
        ${list.map(p => `
          <button class="pick ${act?.id === p.id ? 'on' : ''}" data-id="${p.id}">
            ${avatar(p)}<span class="grow">${esc(p.name)}<br><span class="muted small">${p.species === 'cat' ? 'Cat' : 'Dog'}${p.breed ? ' · ' + esc(p.breed) : ''}</span></span>
            ${act?.id === p.id ? icon('check') : ''}
          </button>`).join('')}
      </div>
      <div class="row mt">
        <button class="btn grow" id="switchAddPet">${icon('plus')} Add pet</button>
        <a class="btn ghost grow" href="#/pets">Manage pets</a>
      </div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => {
        setActivePet(b.dataset.id);
        close();
      }));
      sheet.querySelector('#switchAddPet').addEventListener('click', () => { close(); openPetForm(null); });
      sheet.querySelector('a').addEventListener('click', close);
    },
  });
}
