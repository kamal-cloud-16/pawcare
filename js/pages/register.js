import * as auth from '../core/auth.js';
import { formData } from '../utils/html.js';
import { isEmail, required } from '../utils/validate.js';
import { toast } from '../core/notify.js';

export const title = 'Create account';

export function render(el) {
  el.innerHTML = `
    <div class="auth">
      <div class="auth-hero">
        <img src="assets/images/logo.png" alt="PawCare logo">
        <h1>Join PawCare</h1>
        <p>Bookings, health records, reminders and more.</p>
      </div>
      <form class="card form" id="regForm" novalidate>
        <h2>Create your account</h2>
        <label>Full name<input name="name" type="text" autocomplete="name" required></label>
        <label>Email<input name="email" type="email" autocomplete="email" inputmode="email" required></label>
        <label>Password <span class="hint">At least 6 characters</span><input name="password" type="password" autocomplete="new-password" minlength="6" required></label>
        <label>Confirm password<input name="confirm" type="password" autocomplete="new-password" required></label>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">Create account</button>
        <p class="center muted small">Already have an account? <a href="#/login">Log in</a></p>
      </form>
    </div>`;

  const form = el.querySelector('#regForm');
  const err = el.querySelector('#err');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = formData(form);
    if (!required(d.name)) return (err.textContent = 'Enter your name.');
    if (!isEmail(d.email)) return (err.textContent = 'Enter a valid email address.');
    if ((d.password || '').length < 6) return (err.textContent = 'Password must be at least 6 characters.');
    if (d.password !== d.confirm) return (err.textContent = 'Passwords do not match.');
    try {
      await auth.register(d);
      toast(`Welcome, ${d.name.split(' ')[0]}! Add your first pet.`, 'ok');
      location.hash = '#/pets?add=1';
    } catch (x) {
      err.textContent = x.message;
    }
  });
}
