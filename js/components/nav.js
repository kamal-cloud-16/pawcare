import { icon } from './icons.js';

const TABS = [
  { id: 'home', href: '#/home', label: 'Home', icon: 'home' },
  { id: 'booking', href: '#/booking', label: 'Book', icon: 'calendar' },
  { id: 'health', href: '#/health', label: 'Health', icon: 'heart' },
  { id: 'shop', href: '#/shop', label: 'Shop', icon: 'bag' },
  { id: 'more', href: '#/more', label: 'More', icon: 'menu' },
];

export function renderNav(active) {
  document.getElementById('tabbar').innerHTML = TABS.map(t =>
    `<a href="${t.href}" class="${t.id === active ? 'on' : ''}" ${t.id === active ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`
  ).join('');
}
