/* ============================================================
   BUMDes v24.5 — app.js
   Event delegation · boot · DOMContentLoaded · resize
   v24.5 PATCH 3: save-setting null-safe
   v24.5 PATCH 4: hdrRefresh disable btnSyncNow
   ============================================================ */

import { CONFIG, DT, Store, Status, UIState } from './core.js';
import { UI, Menu, Modal, Pager, Print } from './ui.js';
import {
  ensureDeviceToken, loadAll, syncNow, pushSave, pushDelete, pushSaveSetting,
  resetDevice, showPendingScreen, showSuspendedScreen, showAlreadyRegisteredScreen
} from './api.js';
import {
  showModalFormPetugas, showModalFormNasabah, showModalFormPinjaman,
  showModalFormPembayaran, showRiwayatBulan, setupCurrencyInput, readCurrency
} from './forms.js';

/* ============ EVENT DELEGATION ============ */
function bindEvents() {
  document.getElementById('hamburger').addEventListener('click', () => Menu.toggle());
  document.getElementById('overlay').addEventListener('click', () => Menu.close());
  document.getElementById('modalClose').addEventListener('click', () => Modal.close());
  document.getElementById('modalCancel').addEventListener('click', () => Modal.close());
  document.getElementById('modalSubmit').addEventListener('click', () => Modal.submit());

  // v24.5 PATCH 4: hdrRefresh juga disable btnSyncNow
  document.getElementById('hdrRefresh').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const syncBtn = document.getElementById('btnSyncNow');
    btn.disabled = true;
    if (syncBtn) syncBtn.disabled = true;
    try {
      await syncNow();
    } finally {
      btn.disabled = false;
      if (syncBtn) syncBtn.disabled = false;
    }
  });

  document.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const tableKey = th.dataset.sort;
      const col = th.dataset.col;
      const cur = UIState.sorts[tableKey];
      if (!cur || cur.col !== col) UIState.sorts[tableKey] = { col, dir: 'asc' };
      else if (cur.dir === 'asc') UIState.sorts[tableKey] = { col, dir: 'desc' };
      else UIState.sorts[tableKey] = null;
      UI.renderActiveTab();
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action, d = el.dataset;

    if (action === 'toggle-group') {
      const groupId = d.group;
      UIState.collapsedGroups = UIState.collapsedGroups || {};
      UIState.collapsedGroups[groupId] = !UIState.collapsedGroups[groupId];
      try { localStorage.setItem('bumdes_collapsed_groups', JSON.stringify(UIState.collapsedGroups)); } catch(e) {}
      Menu.render();
      return;
    }

    if (action === 'switch-tab') {
      UIState.activeTab = d.tab;
      const tabConf = CONFIG.tabs.find(t => t.id === d.tab);
      if (tabConf && tabConf.group) {
        UIState.collapsedGroups = UIState.collapsedGroups || {};
        if (UIState.collapsedGroups[tabConf.group]) {
          UIState.collapsedGroups[tabConf.group] = false;
          try { localStorage.setItem('bumdes_collapsed_groups', JSON.stringify(UIState.collapsedGroups)); } catch(e) {}
        }
      }
      Menu.close();
      UI.render();
    }
    else if (action === 'reset-device') { resetDevice(); }
    else if (action === 'sync-now') {
      const btn = document.getElementById('btnSyncNow');
      const hdrBtn = document.getElementById('hdrRefresh');
      if (btn) btn.disabled = true;
      if (hdrBtn) hdrBtn.disabled = true;
      syncNow().finally(() => {
        if (btn) btn.disabled = false;
        if (hdrBtn) hdrBtn.disabled = false;
      });
    }
    else if (action === 'goto-page') { const st = Pager.get(d.key); st.page = +d.page; UI.renderActiveTab(); }
    else if (action === 'toggle-card') {
      UIState.expandedRows[d.key] = !UIState.expandedRows[d.key];
      const card = document.querySelector(`[data-card-key="${CSS.escape(d.key)}"]`);
      if (card) card.classList.toggle('expanded', UIState.expandedRows[d.key]);
    }
    else if (action === 'add-petugas') showModalFormPetugas();
    else if (action === 'edit-petugas') showModalFormPetugas(d.id);
    else if (action === 'del-petugas') {
      const kode = d.id;
      const hasTraces = Store.data.nasabah.some(n => n.petugasDaftar === kode) ||
                        Store.data.pinjaman.some(p => p.petugasPencairan === kode || p.petugasPJ === kode) ||
                        Store.data.pembayaran.some(p => p.petugas === kode);
      if (hasTraces) { alert('Petugas punya jejak transaksi. Nonaktifkan saja.'); return; }
      if (!confirm('Hapus petugas ' + kode + '?')) return;
      pushDelete('petugas', kode);
    }
    else if (action === 'add-nasabah') showModalFormNasabah();
    else if (action === 'edit-nasabah') showModalFormNasabah(d.id);
    else if (action === 'del-nasabah') {
      if (Store.data.pinjaman.some(p => p.idNasabah === d.id)) { alert('Nasabah punya pinjaman. Tidak bisa dihapus.'); return; }
      if (!confirm('Hapus nasabah ' + d.id + '?')) return;
      pushDelete('nasabah', d.id);
    }
    else if (action === 'add-pinjaman') showModalFormPinjaman();
    else if (action === 'edit-pinjaman') showModalFormPinjaman(d.id);
    else if (action === 'del-pinjaman') {
      if (Store.data.pembayaran.some(p => p.noPj === d.id)) { alert('Pinjaman punya pembayaran. Tidak bisa dihapus.'); return; }
      if (!confirm('Hapus pinjaman ' + d.id + '?')) return;
      pushDelete('pinjaman', d.id);
    }
    else if (action === 'add-pembayaran') showModalFormPembayaran();
    else if (action === 'edit-pembayaran') showModalFormPembayaran(d.id);
    else if (action === 'del-pembayaran') {
      if (!confirm('Hapus pembayaran?')) return;
      pushDelete('pembayaran', d.id);
    }
    // v24.5 PATCH 3: save-setting null-safe
    else if (action === 'save-setting') {
      const elNama = document.getElementById('s_nama');
      const elAlamat = document.getElementById('s_alamat');
      const nama = elNama ? (elNama.value || '').trim() : '';
      const alamat = elAlamat ? (elAlamat.value || '').trim() : '';
      pushSaveSetting({ nama, alamat });
    }
    else if (action === 'filter-penagihan') { UIState.penagihanFilter = d.filter; UI.renderActiveTab(); }
    else if (action === 'reset-penagihan-periode') {
      const year = DT.today().getFullYear();
      UIState.penagihanStart = `${year}-01-01`; UIState.penagihanEnd = `${year}-12-31`; UIState.penagihanSearch = '';
      UI.renderActiveTab();
    }
    else if (action === 'cetak-semua-penagihan') { Print.kartuMassal(); }
    else if (action === 'cetak-kartu-nasabah') { Print.kartuSatu(d.no); }
    else if (action === 'print-current') { window.print(); }
    else if (action === 'set-lapPetugasTab') { UIState.lapPetugasTab = d.tab; UI.renderActiveTab(); }
    else if (action === 'riwayat-bulan') { showRiwayatBulan(d.no, +d.siklus); }
  });

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const change = el.dataset.change;
    if (change === 'set-page-size') { const st = Pager.get(el.dataset.key); st.size = +el.value; st.page = 1; UI.renderActiveTab(); }
    else if (change === 'set-siklus') { UIState.siklusPj = el.value; UI.renderActiveTab(); }
    else if (change === 'set-penagihan-periode') {
      UIState.penagihanStart = document.getElementById('pg_start').value;
      UIState.penagihanEnd = document.getElementById('pg_end').value;
      UI.renderActiveTab();
    }
    else if (change === 'set-rekap') {
      UIState.rekapStart = document.getElementById('rk_start').value;
      UIState.rekapEnd = document.getElementById('rk_end').value;
      UI.renderActiveTab();
    }
    else if (change === 'set-laporan') {
      UIState.laporanStart = document.getElementById('lp_start').value;
      UIState.laporanEnd = document.getElementById('lp_end').value;
      UI.renderActiveTab();
    }
    else if (change === 'set-lapPetugasKode') { UIState.lapPetugasKode = el.value; UI.renderActiveTab(); }
    else if (change === 'set-lapPetugasNasabah') { UIState.lapPetugasNasabahId = el.value; UI.renderActiveTab(); }
    else if (change === 'set-lapPetugasPinjaman') { UIState.lapPetugasPinjamanNo = el.value; UI.renderActiveTab(); }
    else if (change === 'mobile-sort') {
      const tableKey = el.dataset.table;
      if (!el.value) { UIState.sorts[tableKey] = null; }
      else {
        const parts = el.value.split(':');
        UIState.sorts[tableKey] = { col: parts[0], dir: parts[1] };
      }
      UI.renderActiveTab();
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (!el) return;
    if (el.dataset.input === 'search-penagihan') {
      UIState.penagihanSearch = el.value;
      clearTimeout(window._searchTimer);
      window._searchTimer = setTimeout(() => {
        const resultsEl = document.getElementById('penagihan_results');
        if (resultsEl) resultsEl.innerHTML = UI.penagihanResults(DT.today());
      }, 300);
    }
  });

  window.addEventListener('online', () => {
    Store.isOnline = true;
    UI.updateSyncBar();
  });
  window.addEventListener('offline', () => {
    Store.isOnline = false;
    UI.updateSyncBar();
  });
  window.addEventListener('beforeunload', (e) => {
    if (Store.data && Store.data._outbox && Store.data._outbox.length > 0) {
      e.preventDefault(); e.returnValue = '';
    }
  });
}

/* ============ BOOT ============ */
async function boot() {
  try {
    const stored = localStorage.getItem('bumdes_collapsed_groups');
    if (stored) UIState.collapsedGroups = JSON.parse(stored);
  } catch(e) {}
  UIState.collapsedGroups = UIState.collapsedGroups || {};

  const dashEl = document.getElementById('tab-dashboard');
  if (dashEl) {
    dashEl.innerHTML = '<div class="card"><div class="info-box">⏳ Memuat data...</div></div>';
    dashEl.classList.add('active');
  }
  Status.set('syncing');
  try {
    await Store.init();
  } catch (e) {
    console.error('Store.init failed:', e);
    Store.data = { setting: { nama: '', alamat: '' }, petugas: [], nasabah: [], pinjaman: [], pembayaran: [], _lastMod: {}, _outbox: [], _idSeen: {} };
  }
  UI.render();

  try {
    await ensureDeviceToken();
    if (!Store.hasBootstrap()) {
      await loadAll();
    } else {
      Store.isOnline = navigator.onLine;
      Status.set(Store.isOnline ? 'synced' : 'offline');
    }
    Store.bootDone = true;
    UI.render();
  } catch (e) {
    if (e.message === 'PENDING') { showPendingScreen(); return; }
    if (e.message === 'SUSPENDED') { showSuspendedScreen(); return; }
    if (e.message === 'ALREADY_REGISTERED') { showAlreadyRegisteredScreen(); return; }
    console.warn('Boot network failed:', e);
    Store.isOnline = navigator.onLine;
    Status.set(Store.isOnline ? 'synced' : 'offline');
    UI.render();
  }
}

document.addEventListener('DOMContentLoaded', () => { bindEvents(); boot(); });
window.addEventListener('resize', () => {
  clearTimeout(window._resizeTimer);
  window._resizeTimer = setTimeout(() => { if (Store.bootDone) UI.renderActiveTab(); }, 300);
});
