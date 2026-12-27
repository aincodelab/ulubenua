/* ============================================================
   Hasil tersimpan + _crud + RAB + sinkron dua arah
   ============================================================ */
import { $, esc, formatAngkaID, getTahunAnggaran } from './utils.js';
import { PAGE_SUMMARY, LABEL_MAP } from './config.js';
import { syncToCRUD, fetchListFromCRUD } from './gas.js';

const RESULTS_KEY = 'apbdes_saved_results_v1';
const COUNTER_KEY = 'apbdes_result_counters_v1';

export let savedResults = [];
export let resultCounters = {};
export let editingId = null;
export let pendingEdit = null;

/* ===== Load / persist ===== */
export function loadResults(){
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    savedResults = Array.isArray(arr) ? arr : [];
  } catch(_) { savedResults = []; }
}
export function persistResults(){
  try { localStorage.setItem(RESULTS_KEY, JSON.stringify(savedResults)); } catch(_) {}
}
export function loadCounters(){
  try {
    const raw = localStorage.getItem(COUNTER_KEY);
    resultCounters = raw ? (JSON.parse(raw) || {}) : {};
  } catch(_) { resultCounters = {}; }
}
export function persistCounters(){
  try { localStorage.setItem(COUNTER_KEY, JSON.stringify(resultCounters)); } catch(_) {}
}
export function nextResultId(prefix){
  let max = Number(resultCounters[prefix] || 0);
  savedResults.forEach(r => {
    if (r.prefix === prefix){
      const m = String(r.id).match(/-(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
  });
  const n = max + 1;
  resultCounters[prefix] = n;
  persistCounters();
  return `${prefix}-${n}`;
}

/* ===== Hasil tahun aktif ===== */
export function activeResults(){
  const tahun = getTahunAnggaran();
  return savedResults.filter(r =>
    (!r._crud || r._crud !== 'delete') &&
    String(r.fields?.tahunAnggaran ?? '') === String(tahun)
  );
}
export function visibleResultsForPage(page){
  return activeResults().filter(r => r.page === page);
}

/* ===== Penanda CRUD ===== */
export function markCrud(result, crud){
  result._crud = crud;
  result._dirty = crud !== 'synced';
  if (crud === 'synced') result._syncedAt = Date.now();
}
export function markDirtyForEdit(result){
  if (result._crud === 'synced' || !result._crud) markCrud(result, 'update');
}
export function markRabDirty(bjId, action){
  const r = savedResults.find(x => x.id === bjId && x.page === 'belanja');
  if (!r) return;
  r._rabCrud = action;
  r._dirty = true;
  persistResults();
}
export function resetEditing(){
  editingId = null;
  pendingEdit = null;
}

/* ===== Helper format ===== */
function fmtItem(it){
  const k = String(it.kode || '').replace(/\.+$/, '');
  return k ? `${k} — ${it.uraian}` : it.uraian;
}
function fmtPelaksana(it){
  const k = it.kode || '';
  const nama = it.nama || '';
  const jab = it.jabatan ? ` (${it.jabatan})` : '';
  return k ? `${k} — ${nama}${jab}` : `${nama}${jab}`;
}
function getAnggaranFormattedSafe(){
  const el = $('anggaranInput');
  return el ? el.value : '';
}

/* ===== Kumpulkan fields & labels ===== */
export function collectResultFields(page, ctrls){
  const { bidkeg, keu, flat } = ctrls || {};
  const fields = {}, labels = {};
  const tahun = getTahunAnggaran();
  fields.tahunAnggaran = tahun;

  if (page === 'belanja'){
    fields.lokasi        = $('lokasiInput') ? $('lokasiInput').value : '';
    fields.judulKegiatan = $('judulInput')  ? $('judulInput').value  : '';
    fields.pelaksana     = flat && flat.PEJABAT ? flat.PEJABAT.getValue() : null;
    fields.bidang        = bidkeg ? bidkeg.selectedCodes() : [];
    fields.keuangan      = keu    ? keu.selectedCodes()    : [];
    fields.sumber        = flat && flat.SUMBER    ? flat.SUMBER.getValue()    : null;
    fields.sdgs          = flat && flat.SDGS      ? flat.SDGS.getValue()      : null;
    fields.prioritas     = flat && flat.PRIORITAS ? flat.PRIORITAS.getValue() : null;

    labels.lokasi        = fields.lokasi || '';
    labels.judulKegiatan = fields.judulKegiatan || '';
    labels.pelaksana     = flat && flat.PEJABAT
      ? flat.PEJABAT.getSelected().map(fmtPelaksana).join(' › ') : '';
    labels.bidang        = bidkeg ? bidkeg.getSelected().map(fmtItem).join(' › ') : '';
    labels.keuangan      = keu    ? keu.getSelected().map(fmtItem).join(' › ')    : '';
    labels.sumber        = flat && flat.SUMBER    ? flat.SUMBER.getSelected().map(fmtItem).join(' › ')    : '';
    labels.sdgs          = flat && flat.SDGS      ? flat.SDGS.getSelected().map(fmtItem).join(' › ')      : '';
    labels.prioritas     = flat && flat.PRIORITAS ? flat.PRIORITAS.getSelected().map(fmtItem).join(' › ') : '';
  } else {
    fields.anggaran = getAnggaranFormattedSafe();
    fields.keuangan = keu ? keu.selectedCodes() : [];
    fields.sumber   = flat && flat.SUMBER ? flat.SUMBER.getValue() : null;

    labels.anggaran = fields.anggaran || '';
    labels.keuangan = keu ? keu.getSelected().map(fmtItem).join(' › ') : '';
    labels.sumber   = flat && flat.SUMBER ? flat.SUMBER.getSelected().map(fmtItem).join(' › ') : '';
  }
  return { fields, labels };
}

/* ===== Simpan / hapus / edit ===== */
export function saveResult(page, ctrls){
  const { fields, labels } = collectResultFields(page, ctrls);
  const prefix = { pendapatan:'PD', belanja:'BJ', penerimaan:'BR', pengeluaran:'BL' }[page] || 'XX';
  const now = Date.now();

  if (editingId){
    const r = savedResults.find(x => x.id === editingId);
    if (r){
      r.page = page; r.prefix = prefix;
      r.fields = fields; r.labels = labels;
      r.updatedAt = now;
      markDirtyForEdit(r);
    }
    editingId = null; pendingEdit = null;
  } else {
    const r = {
      id: nextResultId(prefix),
      page, prefix, fields, labels,
      createdAt: now, updatedAt: now
    };
    markCrud(r, 'create');
    savedResults.push(r);
  }
  persistResults();
  document.dispatchEvent(new CustomEvent('results-changed'));
}

export function deleteResult(id){
  const r = savedResults.find(x => x.id === id);
  if (!r) return;
  if (r._crud === 'create'){
    savedResults = savedResults.filter(x => x.id !== id);
  } else {
    markCrud(r, 'delete');
    if (r.page === 'belanja' && r.fields && Array.isArray(r.fields.rab) && r.fields.rab.length){
      r._rabCrud = 'delete';
    }
  }
  if (editingId === id){ editingId = null; pendingEdit = null; }
  persistResults();
  document.dispatchEvent(new CustomEvent('results-changed'));
}

export function editResult(id){
  const r = savedResults.find(x => x.id === id);
  if (!r) return null;
  pendingEdit = id; editingId = id;
  return r;
}

/* ===== Badge sinkron ===== */
function badgeSync(r){
  const c = r._crud || 'synced';
  const map = { synced:'tersinkron', create:'baru', update:'diubah', delete:'akan dihapus' };
  return `<span class="badge-sync ${c}">${map[c] || c}</span>`;
}

/* ===== Tabel RAB ringkas ===== */
export function buildResultRabTable(rab){
  if (!rab || !rab.length) return '';
  let rows = '';
  rab.forEach(it => {
    const itemSum = (it.subs || []).reduce((a,b) => a + (b.jumlah || 0), 0);
    rows += `<tr class="rab-item-head">
      <td>${esc(it.id)}</td>
      <td colspan="3">${esc(it.uraian || '')}</td>
      <td class="num">${esc(formatAngkaID(itemSum))}</td>
    </tr>`;
    (it.subs || []).forEach(s => {
      rows += `<tr>
        <td>${esc(s.id)}</td>
        <td>${esc(s.uraian || '')}</td>
        <td>${esc(s.koef || '')} × ${esc(s.nilai || '')} ${esc(s.satuan || '')}</td>
        <td>${esc(s.hargaSatuan || '')}</td>
        <td class="num">${esc(formatAngkaID(s.jumlah || 0))}</td>
      </tr>`;
    });
  });
  return `<table class="result-rab">
    <thead><tr>
      <th style="width:70px">ID</th>
      <th>Uraian</th>
      <th style="width:150px">Koef × Nilai</th>
      <th style="width:110px">Harga Satuan</th>
      <th class="num" style="width:110px">Jumlah</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/* ===== Render daftar hasil (collapsible) ===== */
const CHEVRON_SVG = `<svg class="chevron" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
  <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function bindResultToggles(host){
  if (host._toggleBound) return;
  host._toggleBound = true;
  host.addEventListener('click', e => {
    const head = e.target.closest('.result-head[data-toggle]');
    if (!head) return;
    const id = head.dataset.toggle;
    const detail = document.getElementById('detail-' + id);
    if (!detail) return;
    const willOpen = detail.hidden;
    detail.hidden = !willOpen;
    head.setAttribute('aria-expanded', String(willOpen));
    head.classList.toggle('is-open', willOpen);
  });
  host.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const head = e.target.closest('.result-head[data-toggle]');
    if (!head) return;
    e.preventDefault();
    head.click();
  });
}

export function renderResultsList(page){
  const host = $('resultsList');
  const hint = $('resultsHint');
  if (!host) return;

  const list = visibleResultsForPage(page);
  if (hint) hint.textContent = list.length ? `${list.length} hasil untuk tahun ${getTahunAnggaran()}` : '';

  if (!list.length){
    host.innerHTML = `<div class="empty">Belum ada hasil tersimpan untuk menu ini pada tahun ${esc(getTahunAnggaran())}.</div>`;
    return;
  }

  host.innerHTML = list.map(r => {
    const rows = (PAGE_SUMMARY[r.page] || []).map(key => {
      if (key === 'nilaiRab'){
        const v = r.labels?.nilaiRab || '';
        return `<tr><td>Nilai RAB</td><td>${v ? esc(v) : '—'}</td></tr>`;
      }
      if (key === 'anggaran'){
        const v = r.labels?.anggaran || '';
        return `<tr><td>Nilai Anggaran</td><td>${v ? esc(v) : '—'}</td></tr>`;
      }
      const lbl = LABEL_MAP[key] || key;
      const val = r.labels?.[key] || '';
      return `<tr><td>${esc(lbl)}</td><td>${val ? esc(val) : '—'}</td></tr>`;
    }).join('');

    const ts = new Date(r.updatedAt || r.createdAt).toLocaleString();
    const edited = r.updatedAt && r.createdAt && r.updatedAt !== r.createdAt;
    const pageLabel = r.page ? r.page.charAt(0).toUpperCase() + r.page.slice(1) : '';
    const hasRab = r.page === 'belanja' && Array.isArray(r.fields?.rab) && r.fields.rab.length;
    const rabTable = hasRab ? buildResultRabTable(r.fields.rab) : '';

    return `<div class="result-item" data-id="${esc(r.id)}">
      <div class="result-head" data-toggle="${esc(r.id)}" role="button" tabindex="0"
           aria-expanded="false" aria-controls="detail-${esc(r.id)}">
        <span class="result-id">${esc(r.id)}</span>
        <span class="result-page">${esc(pageLabel)}</span>
        ${badgeSync(r)}
        <span class="result-time">${esc(ts)}${edited ? ' · diubah' : ''}</span>
        <span class="result-toggle">${CHEVRON_SVG}</span>
      </div>
      <div class="result-detail" id="detail-${esc(r.id)}" hidden>
        <table class="sum">${rows}</table>
        ${rabTable}
        <div class="result-actions">
          <button class="btn sm" data-edit="${esc(r.id)}">✎ Edit</button>
          <button class="btn sm danger" data-del="${esc(r.id)}">🗑 Hapus</button>
        </div>
      </div>
    </div>`;
  }).join('');

  bindResultToggles(host);
}

/* ===== Sinkron batch (lokal → CRUD_GAS) ===== */
export async function syncAllDirty(){
  const dirty = savedResults.filter(r => r._crud && r._crud !== 'synced');
  const rabDirty = savedResults.filter(r => r._rabCrud);
  if (!dirty.length && !rabDirty.length){
    return { ok:true, count:0, message:'Tidak ada data belum sinkron.' };
  }

  const ops = [];
  dirty.forEach(r => ops.push({
    op: r._crud, sheet: r.page, id: r.id,
    fields: r.fields, labels: r.labels
  }));
  rabDirty.forEach(r => {
    if (r._rabCrud === 'save'){
      ops.push({
        op:'saveRab', sheet:'belanja', id: r.id,
        rabData: {
          tahunAnggaran: r.fields?.tahunAnggaran || '',
          judulKegiatan: r.fields?.judulKegiatan || '',
          lokasi:        r.fields?.lokasi || '',
          pelaksana:     r.labels?.pelaksana || '',
          rab:           r.fields?.rab || [],
          totalRab:      r.fields?.totalRab || 0
        }
      });
    } else if (r._rabCrud === 'delete'){
      ops.push({ op:'deleteRab', sheet:'belanja', id: r.id });
    }
  });

  const res = await syncToCRUD(ops);
  if (res.ok || res.skipped){
    dirty.forEach(r => {
      if (r._crud !== 'delete') markCrud(r, 'synced');
    });
    rabDirty.forEach(r => { delete r._rabCrud; });
    if (!res.skipped){
      savedResults = savedResults.filter(r => r._crud !== 'delete');
    }
    persistResults();
    document.dispatchEvent(new CustomEvent('results-changed'));
    return { ok:true, count:ops.length, message:`${ops.length} op terkirim.` };
  }
  return { ok:false, count:ops.length, message: res.reason || 'Gagal sinkron.' };
}

/* ===== Tarik semua (CRUD_GAS → lokal) ===== */
export async function pullAllFromCRUD(){
  const data = await fetchListFromCRUD();
  const remoteResults = Array.isArray(data.results) ? data.results : [];
  const remoteRab     = Array.isArray(data.rab)     ? data.rab     : [];

  const rabMap = {};
  remoteRab.forEach(x => { rabMap[x.id] = x; });

  let pulled = 0, updated = 0, added = 0, rabAttached = 0;

  remoteResults.forEach(rr => {
    const local = savedResults.find(x => x.id === rr.id && x.page === rr.page);
    const remoteTs = rr.updatedAt || rr.createdAt || 0;
    const localTs  = local ? (local.updatedAt || local.createdAt || 0) : -1;

    if (!local){
      const nr = {
        id: rr.id, page: rr.page,
        prefix: rr.id.split('-')[0],
        fields: rr.fields || {},
        labels: rr.labels || {},
        createdAt: rr.createdAt || Date.now(),
        updatedAt: rr.updatedAt || Date.now(),
        _crud: 'synced', _dirty: false, _syncedAt: Date.now()
      };
      savedResults.push(nr);
      added++;
    } else if (remoteTs > localTs && (!local._crud || local._crud === 'synced')){
      local.fields = rr.fields || local.fields;
      local.labels = rr.labels || local.labels;
      local.updatedAt = rr.updatedAt || local.updatedAt;
      local._crud = 'synced'; local._dirty = false; local._syncedAt = Date.now();
      updated++;
    }
    pulled++;
  });

  Object.keys(rabMap).forEach(bjId => {
    const r = savedResults.find(x => x.id === bjId && x.page === 'belanja');
    if (!r) return;
    const rr = rabMap[bjId];
    const remoteTs = rr.updatedAt || rr.createdAt || 0;
    const localTs  = r.updatedAt || r.createdAt || 0;
    if (remoteTs >= localTs && !r._rabCrud){
      r.fields = r.fields || {};
      r.fields.rab = rr.rab || [];
      r.fields.totalRab = rr.totalRab || 0;
      r.labels = r.labels || {};
      r.labels.nilaiRab = formatAngkaID(rr.totalRab || 0);
      r.updatedAt = Math.max(r.updatedAt || 0, remoteTs);
      rabAttached++;
    }
  });

  persistResults();
  document.dispatchEvent(new CustomEvent('results-changed'));

  return {
    ok:true,
    pulled, added, updated, rabAttached,
    message:`Ditarik ${pulled} hasil (${added} baru, ${updated} diperbarui), ${rabAttached} RAB ditempel.`
  };
}
