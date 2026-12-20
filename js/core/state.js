// Shared app state: active pet and cart, plus a tiny event bus.
// Events: 'pet' (pets or active pet changed → re-render page), 'cart' (cart changed → update header).

import { store, col } from './storage.js';

const listeners = new Set();
export const on = fn => listeners.add(fn);
export const emit = type => listeners.forEach(fn => fn(type));

export const pets = () => col('pets').all();

export function activePet() {
  const list = pets();
  const id = store.get('activePet', null);
  return list.find(p => p.id === id) || list[0] || null;
}

export function setActivePet(id) {
  store.set('activePet', id);
  emit('pet');
}

export function petName(id) {
  return pets().find(p => p.id === id)?.name || '';
}

export const getCart = () => store.get('cart', []);

export function setCart(cart) {
  store.set('cart', cart.filter(i => i.qty > 0));
  emit('cart');
}

export const cartCount = () => getCart().reduce((n, i) => n + i.qty, 0);

export function addToCart(productId, qty = 1) {
  const cart = getCart();
  const line = cart.find(i => i.productId === productId);
  if (line) line.qty = Math.min(20, line.qty + qty);
  else cart.push({ productId, qty, autoRefill: false, refillDays: 30 });
  setCart(cart);
}
