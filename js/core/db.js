// Orders database. Uses a Firestore "orders" collection when FIREBASE_CONFIG is
// set in config.js; otherwise a local "orders" collection in localStorage.

import { FIREBASE_CONFIG } from '../config.js';
import { raw } from './storage.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
let firestore = null; // null = not tried yet, false = unavailable

async function connect() {
  if (!FIREBASE_CONFIG) return false;
  if (firestore !== null) return firestore;
  try {
    const app = await import(`${SDK}/firebase-app.js`);
    const fs = await import(`${SDK}/firebase-firestore.js`);
    const instance = app.initializeApp(FIREBASE_CONFIG);
    firestore = { db: fs.getFirestore(instance), fs };
  } catch (e) {
    console.warn('Firestore unavailable, using local database.', e);
    firestore = false;
  }
  return firestore;
}

export function backendName() {
  return FIREBASE_CONFIG && firestore !== false ? 'Firebase Firestore' : 'local database (this browser)';
}

export async function addOrder(order) {
  const c = await connect();
  if (c) {
    await c.fs.addDoc(c.fs.collection(c.db, 'orders'), order);
    return order;
  }
  const orders = raw.get('db:orders', []);
  orders.push(order);
  raw.set('db:orders', orders);
  return order;
}

export async function getOrders(userId) {
  const c = await connect();
  let list;
  if (c) {
    const q = c.fs.query(c.fs.collection(c.db, 'orders'), c.fs.where('userId', '==', userId));
    const snap = await c.fs.getDocs(q);
    list = snap.docs.map(d => d.data());
  } else {
    list = raw.get('db:orders', []).filter(o => o.userId === userId);
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
