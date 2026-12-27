/* ============================================================
   GAS read + sinkron CRUD + tarik dari CRUD
   ============================================================ */
import { GAS_URL, CRUD_GAS } from './config.js';
import { STORES, splitBySheet } from './stores.js';
import { idbGet, idbSet } from './idb.js';

/* ===== READ dari GAS_URL ===== */
export async function fetchFromGAS(){
  if (!GAS_URL || GAS_URL.includes('GANTI_')){
    throw new Error('GAS_URL belum diisi.');
  }
  const res = await fetch(GAS_URL, { method:'GET', mode:'cors', redirect:'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const text = (await res.text()).trim();
  if (text.startsWith('<')){
    if (/accounts\.google\.com|Sign in/i.test(text))
      throw new Error('GAS mengembalikan halaman login. Set Who has access = "Anyone".');
    throw new Error('Response HTML, bukan JSON.');
  }
  let parsed;
  try { parsed = JSON.parse(text); }
  catch(_) { throw new Error('Response bukan JSON. Preview: ' + text.slice(0,200)); }
  if (!parsed.ok) throw new Error(parsed.error || 'GAS error');
  return parsed.data || {};
}

/* ===== Sinkron batch (lokal → CRUD_GAS) ===== */
export async function syncToCRUD(ops){
  if (!CRUD_GAS || CRUD_GAS.includes('GANTI_')){
    console.warn('CRUD_GAS belum diisi — sinkron dilewati.');
    return { skipped:true, reason:'CRUD_GAS belum diisi.' };
  }
  if (!ops || !ops.length) return { skipped:true, reason:'Tidak ada op.' };
  const payload = JSON.stringify({ action:'sync', ops });
  const body = new URLSearchParams({ payload });
  try {
    await fetch(CRUD_GAS, { method:'POST', mode:'no-cors', body });
    return { ok:true };
  } catch (err) {
    console.error('syncToCRUD error:', err);
    return { ok:false, error: err.message };
  }
}

/* ===== Tarik semua (CRUD_GAS → lokal), action=list ===== */
export async function fetchListFromCRUD(){
  if (!CRUD_GAS || CRUD_GAS.includes('GANTI_')){
    throw new Error('CRUD_GAS belum diisi.');
  }
  const url = CRUD_GAS + (CRUD_GAS.includes('?') ? '&' : '?') + 'action=list';
  const res = await fetch(url, { method:'GET', mode:'cors', redirect:'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const text = (await res.text()).trim();
  if (text.startsWith('<')){
    if (/accounts\.google\.com|Sign in/i.test(text))
      throw new Error('CRUD_GAS mengembalikan halaman login. Set Who has access = "Anyone".');
    throw new Error('Response HTML, bukan JSON.');
  }
  let parsed;
  try { parsed = JSON.parse(text); }
  catch(_) { throw new Error('Response bukan JSON. Preview: ' + text.slice(0,200)); }
  if (!parsed.ok) throw new Error(parsed.error || 'CRUD_GAS error');
  return parsed.data || { results:[], rab:[] };
}

/* ===== Boot: IndexedDB → GAS read → render ===== */
export async function bootData(renderFn, statusFn){
  statusFn('Membaca dari IndexedDB…', 'loading');
  const cached = await idbGet();
  if (cached && cached.data){
    splitBySheet(cached.data);
    renderFn(cached.data, 'idb', cached.ts);
    return;
  }
  statusFn('Belum ada di IndexedDB — mengambil dari GAS…', 'loading');
  try {
    const data = await fetchFromGAS();
    await idbSet(data);
    splitBySheet(data);
    const rec = await idbGet();
    renderFn(data, 'gas', rec?.ts);
  } catch (err) {
    console.error(err);
    statusFn('✖ Gagal memuat: ' + err.message, 'err');
  }
}

/* ===== Refresh dari GAS read ===== */
export async function refreshFromGAS(renderFn, statusFn){
  statusFn('🔄 Mengambil data terbaru dari GAS…', 'loading');
  try {
    const data = await fetchFromGAS();
    await idbSet(data);
    splitBySheet(data);
    const rec = await idbGet();
    renderFn(data, 'gas', rec?.ts);
  } catch (err) {
    console.error(err);
    statusFn('✖ Refresh gagal: ' + err.message, 'err');
  }
}
