import { maybeAskForAlerts } from '../components/alertsPrompt.js';
import { col } from '../core/storage.js';
import { pets, activePet, setActivePet, emit } from '../core/state.js';
import { toast } from '../core/notify.js';
import { openModal } from '../components/modal.js';
import { avatar, empty, pageHead } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { esc, formData } from '../utils/html.js';
import { age, todayISO } from '../utils/date.js';
import { uid } from '../utils/id.js';
import { resizeImage } from '../utils/image.js';
import { required } from '../utils/validate.js';

export const title = 'My pets';

export function render(el, params) {
  const list = pets();
  const act = activePet();

  el.innerHTML = pageHead('My pets', 'Profiles for each of your dogs and cats',
    `<button class="btn sm" id="addPet">${icon('plus')} Add</button>`) +
    (list.length
      ? `<div class="list">${list.map(p => `
          <article class="card pet-card ${act?.id === p.id ? 'active' : ''}">
            ${avatar(p, 'lg')}
            <div class="grow">
              <h3>${esc(p.name)}</h3>
              <p class="muted small">${p.species === 'cat' ? 'Cat' : 'Dog'}${p.breed ? ' · ' + esc(p.breed) : ''}${p.sex ? ' · ' + esc(p.sex) : ''}</p>
              <p class="muted small">${[p.dob && age(p.dob), p.weight && p.weight + ' kg'].filter(Boolean).join(' · ')}</p>
              ${p.notes ? `<p class="small mt">${esc(p.notes)}</p>` : ''}
            </div>
            <div class="col-actions">
              ${act?.id === p.id ? '<span class="pill ok">Active</span>' : `<button class="btn ghost sm" data-act="${p.id}">Set active</button>`}
              <div class="row-actions">
                <button class="icon-btn" data-edit="${p.id}" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button>
                <button class="icon-btn" data-del="${p.id}" aria-label="Delete ${esc(p.name)}">${icon('trash')}</button>
              </div>
            </div>
          </article>`).join('')}</div>`
      : empty('No pets yet', 'Add your dog or cat to start tracking their care.', '<button class="btn" id="addPet2">Add a pet</button>'));

  el.querySelectorAll('#addPet, #addPet2').forEach(b => b.addEventListener('click', () => openPetForm(null)));
  el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => setActivePet(b.dataset.act)));
  el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openPetForm(col('pets').get(b.dataset.edit))));
  el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => deletePet(b.dataset.del)));

  if (params.add) {
    history.replaceState(null, '', '#/pets');
    openPetForm(null);
  }
}

function deletePet(id) {
  const pet = col('pets').get(id);
  if (!pet || !confirm(`Delete ${pet.name} and all of their bookings, health records and reminders?`)) return;
  col('pets').remove(id);
  ['bookings', 'health', 'reminders'].forEach(name => col(name).removeWhere(x => x.petId === id));
  toast(`${pet.name} was removed.`);
  emit('pet');
}

export function openPetForm(pet) {
  let photo = pet?.photo || '';
  const v = k => esc(pet?.[k] ?? '');
  openModal({
    title: pet ? `Edit ${pet.name}` : 'Add a pet',
    body: `
      <form class="form" id="petForm" novalidate>
        <div class="photo-pick">
          <span id="photoPreview">${avatar(pet ? { ...pet } : null, 'xl')}</span>
          <label class="btn ghost sm" for="photoInput">${icon('plus')} Photo</label>
          <input type="file" id="photoInput" accept="image/*">
          <button type="button" class="btn outline sm" id="photoClear" ${photo ? '' : 'hidden'}>Remove</button>
        </div>
        <label>Name<input name="name" type="text" required value="${v('name')}" maxlength="40"></label>
        <div class="field">Species
          <div class="radio-row" role="radiogroup">
            <label><input type="radio" name="species" value="dog" ${pet?.species !== 'cat' ? 'checked' : ''}> 🐶 Dog</label>
            <label><input type="radio" name="species" value="cat" ${pet?.species === 'cat' ? 'checked' : ''}> 🐱 Cat</label>
          </div>
        </div>
        <div class="grid-2">
          <label>Breed<input name="breed" type="text" value="${v('breed')}" maxlength="40"></label>
          <label>Sex<select name="sex">
            ${['', 'Male', 'Female'].map(s => `<option value="${s}" ${pet?.sex === s ? 'selected' : ''}>${s || '—'}</option>`).join('')}
          </select></label>
        </div>
        <div class="grid-2">
          <label>Date of birth<input name="dob" type="date" max="${todayISO()}" value="${v('dob')}"></label>
          <label>Weight (kg)<input name="weight" type="number" step="0.1" min="0.1" max="120" inputmode="decimal" value="${v('weight')}"></label>
        </div>
        <label>Notes <span class="hint">Allergies, conditions, temperament</span><textarea name="notes" maxlength="300">${v('notes')}</textarea></label>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">${pet ? 'Save changes' : 'Add pet'}</button>
      </form>`,
    onMount(sheet, close) {
      const form = sheet.querySelector('#petForm');
      const err = sheet.querySelector('#err');
      const preview = sheet.querySelector('#photoPreview');
      const clearBtn = sheet.querySelector('#photoClear');
      const species = () => form.querySelector('[name=species]:checked').value;
      const refreshPreview = () => {
        preview.innerHTML = avatar({ species: species(), photo }, 'xl');
        clearBtn.hidden = !photo;
      };
      form.querySelectorAll('[name=species]').forEach(r => r.addEventListener('change', refreshPreview));
      sheet.querySelector('#photoInput').addEventListener('change', async e => {
        const file = e.target.files[0];
        if (!file) return;
        try { photo = await resizeImage(file); refreshPreview(); } catch (x) { err.textContent = x.message; }
      });
      clearBtn.addEventListener('click', () => { photo = ''; refreshPreview(); });

      form.addEventListener('submit', e => {
        e.preventDefault();
        const d = formData(form);
        if (!required(d.name)) return (err.textContent = 'Enter your pet\'s name.');
        if (d.weight && !(Number(d.weight) > 0)) return (err.textContent = 'Weight must be a positive number.');
        const data = {
          name: d.name, species: d.species, breed: d.breed, sex: d.sex, dob: d.dob,
          weight: d.weight ? Number(d.weight) : '', notes: d.notes, photo,
        };
        try {
          if (pet) {
            col('pets').update(pet.id, data);
            toast('Pet profile updated.', 'ok');
            close();
            emit('pet');
          } else {
            const created = col('pets').add({ id: uid('pet'), ...data, createdAt: new Date().toISOString() });
            if (data.weight) {
              col('health').add({ id: uid('h'), petId: created.id, type: 'weight', date: todayISO(), value: data.weight, details: 'Starting weight', createdAt: new Date().toISOString() });
            }
            toast(`${created.name} added!`, 'ok');
            close();
            setActivePet(created.id);
            if (pets().length === 1) maybeAskForAlerts(`Get reminders and booking alerts for ${created.name}.`);
          }
        } catch (x) {
          err.textContent = x.message;
        }
      });
    },
  });
}
