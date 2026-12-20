// Simulated authentication. Accounts are kept in this browser's localStorage
// with salted SHA-256 password hashes. A real deployment needs server-side auth.

import { raw, setStorageUser } from './storage.js';
import { uid } from '../utils/id.js';

async function hash(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback for non-secure contexts (e.g. opened over plain http on a LAN IP).
  let h = 0;
  for (const b of data) h = (h * 31 + b) | 0;
  return `weak${h}`;
}

const users = () => raw.get('users', []);

export async function register({ name, email, password }) {
  email = email.trim().toLowerCase();
  const list = users();
  if (list.some(u => u.email === email)) throw new Error('An account with this email already exists.');
  const salt = uid('s');
  const user = {
    id: uid('u'),
    name: name.trim(),
    email,
    salt,
    passwordHash: await hash(password, salt),
    createdAt: new Date().toISOString(),
  };
  list.push(user);
  raw.set('users', list);
  raw.set('session', user.id);
  setStorageUser(user.id);
  return user;
}

export async function login(email, password) {
  email = email.trim().toLowerCase();
  const user = users().find(u => u.email === email);
  if (!user || user.passwordHash !== (await hash(password, user.salt))) {
    throw new Error('Incorrect email or password.');
  }
  raw.set('session', user.id);
  setStorageUser(user.id);
  return user;
}

export function current() {
  const id = raw.get('session', null);
  if (!id) return null;
  const user = users().find(u => u.id === id) || null;
  if (user) setStorageUser(user.id);
  return user;
}

export function logout() {
  raw.del('session');
  setStorageUser(null);
}

export function deleteAccount(id) {
  raw.set('users', users().filter(u => u.id !== id));
  logout();
}
