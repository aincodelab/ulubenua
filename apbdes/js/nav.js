/* ============================================================
   Navigasi: sidebar auto-hide + pin/unpin
   ============================================================ */
import { $ } from './utils.js';

const PIN_KEY = 'apbdes_sidebar_pinned';

export function initSidebar(){
  if (localStorage.getItem(PIN_KEY) === '1') {
    document.body.classList.add('sidebar-pinned');
  }
  const btn = $('btnSidebar');
  if (btn){
    btn.addEventListener('click', () => {
      const pinned = document.body.classList.toggle('sidebar-pinned');
      localStorage.setItem(PIN_KEY, pinned ? '1' : '0');
      btn.title = pinned ? 'Unpin sidebar' : 'Pin sidebar';
    });
    btn.title = document.body.classList.contains('sidebar-pinned')
      ? 'Unpin sidebar' : 'Pin sidebar';
  }
  const brand = document.querySelector('.sidebar .brand');
  if (brand){
    brand.style.cursor = 'pointer';
    brand.title = 'Klik untuk pin/unpin sidebar';
    brand.addEventListener('click', () => {
      const pinned = document.body.classList.toggle('sidebar-pinned');
      localStorage.setItem(PIN_KEY, pinned ? '1' : '0');
    });
  }
}

export function getActivePage(){
  return document.body.dataset.page || 'belanja';
}

export function markActiveMenu(page){
  document.querySelectorAll('.sidebar nav a').forEach(a => {
    a.classList.toggle('active', a.dataset.menu === page);
  });
}
