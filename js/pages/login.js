import * as auth from '../core/auth.js';
import { formData } from '../utils/html.js';
import { isEmail } from '../utils/validate.js';

export const title = 'Log in';

export function render(el) {
  el.innerHTML = `
    <div class="auth">
      <div class="auth-hero">
        <img src="assets/images/logo.png" alt="PawCare logo">
        <h1 class="sr-only">PawCare</h1>
        <p>Care for your dog or cat, all in one place.</p>
      </div>
      <form class="card form" id="loginForm" novalidate>
        <h2>Welcome back</h2>
        <label>Email<input name="email" type="email" autocomplete="email" inputmode="email" required></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn block" type="submit">Log in</button>
        <p class="center muted small">New to PawCare? <a href="#/register">Create an account</a></p>
      </form>
      <p class="fine">Prototype: accounts are stored only in this browser.</p>
    </div>`;

  const form = el.querySelector('#loginForm');
  const err = el.querySelector('#err');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = formData(form);
    if (!isEmail(d.email) || !d.password) { err.textContent = 'Enter your email and password.'; return; }
    try {
      await auth.login(d.email, d.password);
      location.hash = '#/home';
    } catch (x) {
      err.textContent = x.message;
    }
  });
}
