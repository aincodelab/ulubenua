/* ============================================================
   BUMDes v24.5 — api.js
   Network · Sync · Push · Outbox · Device Token
   v24.5 PATCH 5: pushDelete guard double-delete
   ============================================================ */

import {
  GAS_URL, APP_VERSION, REQUEST_TIMEOUT, PRIMARY_KEY,
  DEVICE_ID_KEY, DEVICE_UUID_KEY, OLD_STORAGE_KEY, OLD_MIGRATION_KEYS,
  Store, Status, TokenStore, IDB, EMPTY_DATA
} from './core.js';

import { UI } from './ui.js';

/* ============ DEVICE TOKEN ============ */
export function computeFingerprint() {
  let uuid = localStorage.getItem(DEVICE_UUID_KEY);
  if (!uuid) {
    uuid = (crypto.randomUUID && crypto.randomUUID()) || 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
    localStorage.setItem(DEVICE_UUID_KEY, uuid);
  }
  return uuid + '|' + navigator.userAgent + '|' + screen.width + 'x' + screen.height + '|' +
    Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export async function registerDevice() {
  const fingerprint = computeFingerprint();
  const res = await fetch(GAS_URL, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'registerDevice', fingerprint,
      platform: navigator.platform, userAgent: navigator.userAgent,
      appVer: APP_VERSION
    })
  }).then(r => r.json());
  if (!res.ok) {
    if ((res.error || '').includes('sudah terdaftar')) throw new Error('ALREADY_REGISTERED');
    throw new Error(res.error || 'Registrasi gagal');
  }
  Store.deviceToken = res.token;
  Store.deviceId = res.deviceId;
  await TokenStore.save(res.token);
  localStorage.setItem(DEVICE_ID_KEY, res.deviceId);
  if (res.status === 'pending') throw new Error('PENDING');
  return res.token;
}

export async function ensureDeviceToken() {
  if (!Store.deviceToken) Store.deviceToken = await TokenStore.load();
  if (Store.deviceToken) return Store.deviceToken;
  return registerDevice();
}

/* ============ FETCH ============ */
export async function fetchGAS(payload, opts = {}) {
  const body = JSON.stringify({ ...payload, token: Store.deviceToken, appVer: APP_VERSION });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || REQUEST_TIMEOUT);
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body, signal: ctrl.signal
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (!json.ok && json.error) {
      const err = json.error;
      if (err.includes('pending')) { TokenStore.clear(); Store.deviceToken = null; showPendingScreen(); throw new Error('PENDING'); }
      if (err.includes('suspended')) { TokenStore.clear(); Store.deviceToken = null; showSuspendedScreen(); throw new Error('SUSPENDED'); }
      if (err.includes('Unauthorized')) { TokenStore.clear(); Store.deviceToken = null; throw new Error('UNAUTHORIZED'); }
    }
    return json;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Timeout');
    throw e;
  } finally { clearTimeout(timer); }
}

/* ============ SYNC ============ */
export async function loadAll() {
  Status.set('syncing');
  const res = await fetchGAS({ action: 'loadAll' });
  if (!res.ok) throw new Error(res.error || 'loadAll gagal');
  Store.data.setting = res.data.setting || { nama: '', alamat: '' };
  Store.data.petugas = res.data.petugas || [];
  Store.data.nasabah = res.data.nasabah || [];
  Store.data.pinjaman = res.data.pinjaman || [];
  Store.data.pembayaran = res.data.pembayaran || [];
  Store.data._lastMod = res.lastMod || {};
  Store.lastSyncAt = Date.now();
  Store.isOnline = true;
  await Store.saveAllNow();
  Status.set('synced');
}

export async function syncDelta() {
  if (!Store.hasBootstrap()) return loadAll();
  const since = Store.data._lastMod || {};
  const res = await fetchGAS({ action: 'syncDelta', since });
  if (!res.ok) throw new Error(res.error || 'syncDelta gagal');
  mergeDelta(res.data);
  const tables = ['petugas','nasabah','pinjaman','pembayaran','setting'];
  if (!Store.data._lastMod) Store.data._lastMod = {};
  for (const t of tables) Store.data._lastMod[t] = res.serverTime;
  Store.lastSyncAt = Date.now();
  Store.isOnline = true;
  Store.markDirty('meta');
  Store.markDirty('setting');
  Store.markDirty('petugas');
  Store.markDirty('nasabah');
  Store.markDirty('pinjaman');
  Store.markDirty('pembayaran');
  Status.set('synced');
}

export function mergeDelta(delta) {
  if (!delta) return;
  for (const table of ['petugas','nasabah','pinjaman','pembayaran']) {
    const d = delta[table]; if (!d) continue;
    const pk = PRIMARY_KEY[table];
    const deletedSet = new Set(d.deleted || []);
    Store.data[table] = Store.data[table].filter(r => !deletedSet.has(r[pk]));
    for (const rec of d.updated || []) {
      const idx = Store.data[table].findIndex(r => r[pk] === rec[pk]);
      if (idx >= 0) Store.data[table][idx] = rec;
      else Store.data[table].push(rec);
    }
  }
  if (delta.setting) {
    Store.data.setting = { nama: delta.setting.nama || '', alamat: delta.setting.alamat || '', updatedAt: delta.setting.updatedAt || '' };
  }
}

/* ============ SYNC NOW (v24.5: _syncInFlight lock) ============ */
let _syncInFlight = false;
export async function syncNow() {
  if (_syncInFlight) return;
  if (!navigator.onLine) { Status.set('offline'); UI.updateSyncBar(); return; }
  _syncInFlight = true;
  try {
    Status.set('syncing');
    UI.updateSyncBar();
    if (Store.data._outbox.length > 0) await flushOutbox();
    await syncDelta();
    UI.renderActiveTab();
    UI.renderHeader();
    UI.updateSyncBar();
  } catch (e) {
    if (e.message === 'PENDING' || e.message === 'SUSPENDED') return;
    console.warn('syncNow failed:', e);
    Store.isOnline = false;
    Status.set('offline');
    UI.updateSyncBar();
  } finally {
    _syncInFlight = false;
  }
}

/* ============ PUSH ============ */
export async function pushSave(table, record) {
  const action = 'save' + table.charAt(0).toUpperCase() + table.slice(1);
  const pk = PRIMARY_KEY[table];
  const optimistic = { ...record, updatedAt: new Date().toISOString(), deletedAt: '' };
  const idx = Store.data[table].findIndex(r => r[pk] === record[pk]);
  if (idx >= 0) Store.data[table][idx] = optimistic;
  else Store.data[table].push(optimistic);
  Store.markDirty(table);

  if (!navigator.onLine) {
    Store.data._outbox.push({ action, table, data: record });
    Store.markDirty('meta');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
  try {
    Status.set('saving');
    const res = await fetchGAS({ action, data: record });
    if (!res.ok) throw new Error(res.error);
    for (const r of res.records || []) {
      const i = Store.data[table].findIndex(x => x[pk] === r[pk]);
      if (i >= 0) Store.data[table][i] = r;
      else Store.data[table].push(r);
    }
    Store.data._lastMod = Store.data._lastMod || {};
    Store.data._lastMod[table] = res.serverTime;
    Store.lastSyncAt = Date.now();
    Store.markDirty(table);
    Store.markDirty('meta');
    Status.set('synced');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: true };
  } catch (e) {
    if (e.message === 'PENDING' || e.message === 'SUSPENDED' || e.message === 'UNAUTHORIZED') return { ok: false };
    Store.data._outbox.push({ action, table, data: record });
    Store.markDirty('meta');
    Store.isOnline = false; Status.set('offline');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
}

export async function pushDelete(table, pkValue) {
  const action = 'delete' + table.charAt(0).toUpperCase() + table.slice(1);
  const pk = PRIMARY_KEY[table];
  const oldItem = Store.data[table].find(r => r[pk] === pkValue);
  // v24.5 PATCH 5: guard double-delete — kalau sudah tidak ada, skip
  if (!oldItem) return { ok: true, noop: true };
  Store.data[table] = Store.data[table].filter(r => r[pk] !== pkValue);
  Store.markDirty(table);

  if (!navigator.onLine) {
    Store.data._outbox.push({ action, table, data: { [pk]: pkValue } });
    Store.markDirty('meta');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
  try {
    Status.set('saving');
    const res = await fetchGAS({ action, data: { [pk]: pkValue } });
    if (!res.ok) throw new Error(res.error);
    Store.data._lastMod = Store.data._lastMod || {};
    Store.data._lastMod[table] = res.serverTime;
    Store.lastSyncAt = Date.now();
    Store.markDirty('meta');
    Status.set('synced');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: true };
  } catch (e) {
    if (e.message === 'PENDING' || e.message === 'SUSPENDED' || e.message === 'UNAUTHORIZED') return { ok: false };
    if (oldItem) Store.data[table].push(oldItem);
    Store.data._outbox.push({ action, table, data: { [pk]: pkValue } });
    Store.markDirty('meta');
    Store.markDirty(table);
    Store.isOnline = false; Status.set('offline');
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
}

export async function pushSaveSetting(data) {
  Store.data.setting = { ...Store.data.setting, nama: data.nama, alamat: data.alamat, updatedAt: new Date().toISOString() };
  Store.markDirty('setting');

  if (!navigator.onLine) {
    Store.data._outbox.push({ action: 'saveSetting', table: 'setting', data });
    Store.markDirty('meta');
    UI.renderHeader();
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
  try {
    Status.set('saving');
    const res = await fetchGAS({ action: 'saveSetting', data });
    if (!res.ok) throw new Error(res.error);
    Store.data.setting = res.setting;
    Store.data._lastMod = Store.data._lastMod || {};
    Store.data._lastMod.setting = res.serverTime;
    Store.lastSyncAt = Date.now();
    Store.markDirty('setting');
    Store.markDirty('meta');
    Status.set('synced');
    UI.renderHeader();
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: true };
  } catch (e) {
    if (e.message === 'PENDING' || e.message === 'SUSPENDED' || e.message === 'UNAUTHORIZED') return { ok: false };
    Store.data._outbox.push({ action: 'saveSetting', table: 'setting', data });
    Store.markDirty('meta');
    Store.isOnline = false; Status.set('offline');
    UI.renderHeader();
    UI.renderActiveTab();
    UI.updateSyncBar();
    return { ok: false, queued: true };
  }
}

/* ============ OUTBOX ============ */
export async function flushOutbox() {
  if (!Store.data._outbox.length) return 0;
  let flushed = 0;
  const queue = [...Store.data._outbox];
  for (const entry of queue) {
    try {
      const res = await fetchGAS({ action: entry.action, data: entry.data });
      if (!res.ok) throw new Error(res.error);
      if (entry.table === 'setting') Store.data.setting = res.setting;
      else if (entry.table) {
        const pk = PRIMARY_KEY[entry.table];
        if (!entry.action.startsWith('delete')) {
          for (const r of res.records || []) {
            const i = Store.data[entry.table].findIndex(x => x[pk] === r[pk]);
            if (i >= 0) Store.data[entry.table][i] = r;
            else Store.data[entry.table].push(r);
          }
        }
        Store.data._lastMod = Store.data._lastMod || {};
        Store.data._lastMod[entry.table] = res.serverTime;
        Store.markDirty(entry.table);
      }
      const idx = Store.data._outbox.indexOf(entry);
      if (idx >= 0) Store.data._outbox.splice(idx, 1);
      Store.markDirty('meta');
      flushed++;
    } catch (e) { break; }
  }
  UI.updateSyncBar(); UI.renderActiveTab();
  return flushed;
}

/* ============ SCREENS ============ */
export function showPendingScreen() {
  Status.set('pending');
  document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;background:#f0f2f5">
    <div class="card" style="max-width:500px;padding:30px">
      <div style="font-size:48px">⏳</div>
      <h2 style="margin:8px 0">Menunggu Persetujuan Admin</h2>
      <p>Perangkat ini sudah terdaftar tapi belum disetujui.</p>
      <p>Beri tahu admin deviceId berikut:</p>
      <div style="background:#f0f4f8;padding:12px;border-radius:8px;font-family:monospace;font-size:16px;font-weight:700;margin:16px 0;user-select:all">${String(Store.deviceId || '-').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]))}</div>
      <p class="text-muted">Admin membuka spreadsheet LOG → sheet <code>devices</code> → ubah kolom <b>status</b> menjadi <code>active</code>.</p>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="btn" onclick="location.reload()">🔄 Coba Lagi</button>
        <button class="btn btn-danger" onclick="resetDevice()">🗑️ Reset Perangkat</button>
      </div>
    </div></div>`;
}

export function showSuspendedScreen() {
  Status.set('suspended');
  document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;background:#f0f2f5">
    <div class="card" style="max-width:500px;padding:30px">
      <div style="font-size:48px">⛔</div>
      <h2>Akses Perangkat Ditangguhkan</h2>
      <p>Perangkat ini di-suspend oleh admin.</p>
      <div style="background:#f0f4f8;padding:12px;border-radius:8px;font-family:monospace;font-size:14px;margin:16px 0">${String(Store.deviceId || '-').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]))}</div>
      <button class="btn" onclick="location.reload()">🔄 Coba Lagi</button>
    </div></div>`;
}

export function showAlreadyRegisteredScreen() {
  document.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;background:#f0f2f5">
    <div class="card" style="max-width:500px;padding:30px">
      <div style="font-size:48px">⚠️</div>
      <h2>Perangkat Sudah Terdaftar</h2>
      <p>Perangkat ini sebelumnya sudah terdaftar, tapi token tidak ditemukan.</p>
      <div style="margin-top:16px"><button class="btn" onclick="resetDevice()">🔄 Reset Perangkat</button></div>
    </div></div>`;
}

/* ============ RESET DEVICE ============ */
export async function resetDevice() {
  if (!confirm('Reset perangkat? Anda perlu registrasi ulang.\n\nData lokal akan dihapus, tapi data dari server akan disinkron ulang.')) return;
  TokenStore.clear();
  localStorage.removeItem(DEVICE_ID_KEY);
  localStorage.removeItem(DEVICE_UUID_KEY);
  localStorage.removeItem(OLD_STORAGE_KEY);
  for (const k of OLD_MIGRATION_KEYS) localStorage.removeItem(k);
  try { if (IDB.db) await IDB.clearAll(); } catch (e) {}
  location.reload();
}

if (typeof window !== 'undefined') {
  window.resetDevice = resetDevice;
}
