/* ============================================================
   main.js — orkestrator semua halaman
   ============================================================ */
import { $, setStatus, getTahunAnggaran, setTahunAnggaran, attachNumberFormat } from './utils.js';
import { bootData, refreshFromGAS } from './gas.js';
import { STORES, splitBySheet, buildFlatSS, rebuildKeuForPage, buildCascadeSS } from './stores.js';
import { idbDel } from './idb.js';
import { initSidebar, getActivePage } from './nav.js';
import { updateSyncBadge, updateEditUI, updateSummary, refreshResultsUI } from './ui.js';
import { initApbdesPage } from './apbdes.js';
import { initRabPage } from './rab.js';
import {
  loadResults, loadCounters, saveResult, deleteResult, editResult,
  editingId, syncAllDirty, pullAllFromCRUD, resetEditing
} from './results.js';

const page = getActivePage();
let ctrls = { bidkeg:null, keu:null, flat:{} };

function initTahunSelect(){
  const sel = $('tahunAnggaran'); if (!sel) return;
  const cur = new Date().getFullYear();
  const opts = [];
  for (let y = cur - 2; y <= cur + 3; y++) opts.push(y);
  sel.innerHTML = opts.map(y => `<option value="${y}">${y}</option>`).join('');
  sel.value = getTahunAnggaran();
  sel.addEventListener('change', () => {
    setTahunAnggaran(sel.value);
    document.dispatchEvent(new CustomEvent('tahun-changed', { detail: sel.value }));
    refreshResultsUI(page);
    updateSummary(page, ctrls);
  });
}

function initGlobalButtons(){
  const btnRefresh = $('btnRefresh');
  if (btnRefresh) btnRefresh.addEventListener('click', () => {
    refreshFromGAS(renderFromData, setStatus);
  });
  const btnClear = $('btnClear');
  if (btnClear) btnClear.addEventListener('click', async () => {
    await idbDel();
    Object.keys(STORES).forEach(k => { if (k !== 'KOP') STORES[k].rows = []; });
    setStatus('Cache IndexedDB dihapus. Klik "Refresh dari GAS" untuk memuat ulang.', 'idb');
  });
  const doSync = async () => {
    const res = await syncAllDirty();
    setStatus(res.message || 'Sinkron selesai.', res.ok ? 'ok' : 'err');
    updateSyncBadge();
  };
  const btnSync = $('btnSync'); if (btnSync) btnSync.addEventListener('click', doSync);
  const btnSyncSide = $('btnSyncSide'); if (btnSyncSide) btnSyncSide.addEventListener('click', doSync);

  const doPull = async () => {
    setStatus('⇣ Menarik data dari CRUD_GAS…', 'loading');
    try {
      const res = await pullAllFromCRUD();
      setStatus('✔ ' + res.message, 'ok');
      updateSyncBadge();
    } catch (err) {
      console.error(err);
      setStatus('✖ Gagal menarik: ' + err.message, 'err');
    }
  };
  const btnPull = $('btnPull'); if (btnPull) btnPull.addEventListener('click', doPull);
  const btnPullSide = $('btnPullSide'); if (btnPullSide) btnPullSide.addEventListener('click', doPull);
}

function renderFromData(data, sourceLabel, ts){
  splitBySheet(data);
  const total = Object.values(STORES).reduce((n,s) => n + (s.rows ? s.rows.length : 0), 0);
  if (sourceLabel === 'idb'){
    const age = ts ? Math.round((Date.now() - ts)/1000) : 0;
    setStatus(`⚡ Data dari IndexedDB (${total} baris) — disimpan ${age} dtk lalu.`, 'idb');
  } else {
    setStatus(`✔ Data baru dari GAS (${total} baris).`, 'ok');
  }
  const info = $('cacheInfo');
  if (info) info.textContent = ts ? `Disimpan: ${new Date(ts).toLocaleString()}` : '';
  updateSyncBadge();
  document.dispatchEvent(new CustomEvent('data-ready'));
}

function restoreFromResult(r, page, ctrls){
  const f = r.fields || {};
  if (page === 'belanja'){
    if ($('lokasiInput')) $('lokasiInput').value = f.lokasi || '';
    if ($('judulInput'))  $('judulInput').value  = f.judulKegiatan || '';
    if (ctrls.bidkeg && ctrls.bidkeg.restoreCodes) ctrls.bidkeg.restoreCodes(f.bidang || []);
    if (ctrls.keu    && ctrls.keu.restoreCodes)    ctrls.keu.restoreCodes(f.keuangan || []);
    if (ctrls.flat.PEJABAT && ctrls.flat.PEJABAT.setValue) ctrls.flat.PEJABAT.setValue(f.pelaksana);
    if (ctrls.flat.SUMBER    && ctrls.flat.SUMBER.setValue)    ctrls.flat.SUMBER.setValue(f.sumber);
    if (ctrls.flat.SDGS      && ctrls.flat.SDGS.setValue)      ctrls.flat.SDGS.setValue(f.sdgs);
    if (ctrls.flat.PRIORITAS && ctrls.flat.PRIORITAS.setValue) ctrls.flat.PRIORITAS.setValue(f.prioritas);
  } else {
    if (ctrls.keu && ctrls.keu.restoreCodes) ctrls.keu.restoreCodes(f.keuangan || []);
    if (ctrls.flat.SUMBER && ctrls.flat.SUMBER.setValue) ctrls.flat.SUMBER.setValue(f.sumber);
    const el = $('anggaranInput');
    if (el) el.value = f.anggaran || '';
  }
}

function initPageControls(){
  if ($('bidkegCascade')){
    ctrls.bidkeg = buildCascadeSS(STORES.BIDKEG.rows, $('bidkegCascade'),
      ['Bidang','Sub Bidang','Kegiatan','Sub Kegiatan'], () => updateSummary(page, ctrls));
  }
  if ($('keuCascade')){
    ctrls.keu = rebuildKeuForPage(page, $('keuCascade'), () => updateSummary(page, ctrls));
  }
  if ($('ssSumber'))    ctrls.flat.SUMBER    = buildFlatSS('SUMBER',    $('ssSumber'),    'Ketik untuk mencari…', () => updateSummary(page, ctrls));
  if ($('ssSdgs'))      ctrls.flat.SDGS      = buildFlatSS('SDGS',      $('ssSdgs'),      'Ketik untuk mencari…', () => updateSummary(page, ctrls));
  if ($('ssPrioritas')) ctrls.flat.PRIORITAS = buildFlatSS('PRIORITAS', $('ssPrioritas'), 'Ketik untuk mencari…', () => updateSummary(page, ctrls));
  if ($('ssPelaksana')) ctrls.flat.PEJABAT   = buildFlatSS('PEJABAT',   $('ssPelaksana'), 'Ketik untuk mencari…', () => updateSummary(page, ctrls));

  const anggaranEl = $('anggaranInput');
  if (anggaranEl) attachNumberFormat(anggaranEl, () => updateSummary(page, ctrls));
  ['lokasiInput','judulInput'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('input', () => updateSummary(page, ctrls));
  });

  const btnSave = $('btnSaveResult');
  if (btnSave) btnSave.addEventListener('click', () => {
    saveResult(page, ctrls);
    refreshResultsUI(page);
    updateSummary(page, ctrls);
  });
  const btnCancel = $('btnCancelEdit');
  if (btnCancel) btnCancel.addEventListener('click', () => {
    resetEditing();
    updateEditUI(page);
    updateSummary(page, ctrls);
  });
  const btnBuatRab = $('btnBuatRab');
  if (btnBuatRab) btnBuatRab.addEventListener('click', () => {
    if (page !== 'belanja') return;
    const targetId = editingId;
    if (!targetId){ alert('Simpan hasil Belanja dulu — RAB hanya bisa dibuat jika BJ-xx sudah ada.'); return; }
    location.href = 'rab.html?bj=' + encodeURIComponent(targetId);
  });

  const list = $('resultsList');
  if (list) list.addEventListener('click', e => {
    const editBtn = e.target.closest('[data-edit]');
    if (editBtn){
      const r = editResult(editBtn.dataset.edit);
      if (!r) return;
      restoreFromResult(r, page, ctrls);
      updateEditUI(page);
      updateSummary(page, ctrls);
      return;
    }
    const delBtn = e.target.closest('[data-del]');
    if (delBtn){
      if (confirm('Hapus hasil ' + delBtn.dataset.del + '?')){
        deleteResult(delBtn.dataset.del);
        refreshResultsUI(page);
      }
    }
  });

  document.addEventListener('results-changed', () => {
    refreshResultsUI(page);
    updateSummary(page, ctrls);
  });
}

initSidebar();
initTahunSelect();
initGlobalButtons();
loadResults();
loadCounters();

if (page === 'apbdes') initApbdesPage();
if (page === 'rab') initRabPage();

if (page === 'rab'){
  const bj = new URLSearchParams(location.search).get('bj');
  if (bj){
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent('open-rab', { detail: bj }));
    }, 150);
  }
}

let pageInited = false;
function ensurePageControls(){
  if (pageInited) return;
  if (['pendapatan','belanja','penerimaan','pengeluaran'].includes(page)){
    initPageControls();
    refreshResultsUI(page);
    updateSummary(page, ctrls);
    pageInited = true;
  }
}
document.addEventListener('data-ready', ensurePageControls);
setTimeout(ensurePageControls, 100);

bootData(renderFromData, setStatus);
