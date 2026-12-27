/* ============================================================
   APBDes — ringkasan & rekap 4 komponen
   ============================================================ */
import { $, esc, formatAngkaID, parseAnggaran, getTahunAnggaran } from './utils.js';

const RESULTS_KEY = 'apbdes_saved_results_v1';

function readResults(){
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch(_) { return []; }
}
function numOf(v){
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const n = parseAnggaran(v);
  return n === null ? 0 : n;
}

export function buildApbdesData(tahun){
  const all = readResults().filter(r => !r._crud || r._crud !== 'delete');
  const inYear = r => String(r.fields?.tahunAnggaran ?? '') === String(tahun);

  const pendapatanRows  = all.filter(r => r.page === 'pendapatan'  && inYear(r));
  const belanjaRows     = all.filter(r => r.page === 'belanja'     && inYear(r));
  const penerimaanRows  = all.filter(r => r.page === 'penerimaan'  && inYear(r));
  const pengeluaranRows = all.filter(r => r.page === 'pengeluaran' && inYear(r));

  const sum = (rows, field) => rows.reduce((a, r) => a + numOf(r.fields?.[field]), 0);

  const pendapatan  = sum(pendapatanRows, 'anggaran');
  const belanja     = sum(belanjaRows, 'totalRab');
  const penerimaan  = sum(penerimaanRows, 'anggaran');
  const pengeluaran = sum(pengeluaranRows, 'anggaran');
  const surplus     = pendapatan - belanja;
  const pembNeto    = penerimaan - pengeluaran;
  const silpa       = surplus + pembNeto;

  return { pendapatan, belanja, surplus, penerimaan, pengeluaran,
           pembiayaanNeto: pembNeto, silpa,
           pendapatanRows, belanjaRows, penerimaanRows, pengeluaranRows };
}

function deepestCode(codes){
  if (!Array.isArray(codes) || !codes.length) return '';
  return String(codes[codes.length - 1] || '').replace(/\.+$/, '');
}
function sumberLabel(r){
  const lbl = r.labels?.sumber;
  if (lbl) return lbl;
  const k = r.fields?.sumber;
  return k ? String(k) : '—';
}

export function renderApbdes(tahun){
  tahun = tahun || getTahunAnggaran();
  const data = buildApbdesData(tahun);

  const tahunTag = $('tahunTag'); if (tahunTag) tahunTag.textContent = tahun;
  const rekapTag = $('rekapTag'); if (rekapTag) rekapTag.textContent = tahun;

  const set = (id, n) => { const el = $(id); if (el) el.textContent = formatAngkaID(n); };
  set('sumPendapatan', data.pendapatan);
  set('sumBelanja', data.belanja);
  set('sumPembiayaanNeto', data.pembiayaanNeto);
  set('sumSilpa', data.silpa);

  set('dPendapatan', data.pendapatan);
  set('dBelanja', data.belanja);
  set('dSurplus', data.surplus);
  set('dPenerimaan', data.penerimaan);
  set('dPengeluaran', data.pengeluaran);
  set('dPembiayaanNeto', data.pembiayaanNeto);
  set('dSilpa', data.silpa);

  const host = $('apbdesRekap');
  if (!host) return;

  const row = (komponen, kode, uraian, anggaran, sumber, cls='') => `
    <tr class="${cls}">
      <td>${esc(komponen)}</td>
      <td>${esc(kode)}</td>
      <td>${esc(uraian)}</td>
      <td class="num">${esc(formatAngkaID(anggaran))}</td>
      <td>${esc(sumber)}</td>
    </tr>`;

  const rows = [];

  // PENDAPATAN
  data.pendapatanRows.forEach(r => {
    rows.push(row('Pendapatan', deepestCode(r.fields?.keuangan) || '—',
      r.fields?.judulKegiatan || r.labels?.keuangan || '—',
      numOf(r.fields?.anggaran), sumberLabel(r)));
  });

  // BELANJA
  data.belanjaRows.forEach(r => {
    rows.push(row('Belanja', deepestCode(r.fields?.bidang) || '—',
      r.fields?.judulKegiatan || '—',
      numOf(r.fields?.totalRab), sumberLabel(r)));
  });

  // PEMBIAYAAN PENERIMAAN
  data.penerimaanRows.forEach(r => {
    rows.push(row('Pembiayaan Penerimaan', deepestCode(r.fields?.keuangan) || '—',
      r.labels?.keuangan || '—',
      numOf(r.fields?.anggaran), sumberLabel(r)));
  });

  // PEMBIAYAAN PENGELUARAN
  data.pengeluaranRows.forEach(r => {
    rows.push(row('Pembiayaan Pengeluaran', deepestCode(r.fields?.keuangan) || '—',
      r.labels?.keuangan || '—',
      numOf(r.fields?.anggaran), sumberLabel(r)));
  });

  if (!rows.length){
    host.innerHTML = `<div class="empty">Belum ada hasil untuk tahun ${esc(tahun)}.
      Simpan hasil di menu Pendapatan / Belanja / Penerimaan / Pengeluaran.</div>`;
    return;
  }

  host.innerHTML = `<div class="rab-wrap"><table class="apbdes-rekap">
    <thead><tr>
      <th style="width:150px">Komponen</th>
      <th style="width:110px">Kode</th>
      <th>Uraian</th>
      <th class="num" style="width:150px">Anggaran</th>
      <th style="width:160px">Sumber Dana</th>
    </tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>`;
}

export function cetakApbdes(){
  const tahun = getTahunAnggaran();
  window.open('cetak.html?type=apbdes&tahun=' + encodeURIComponent(tahun), '_blank');
}

function openLampiran(page){
  const tahun = getTahunAnggaran();
  window.open(page + '?tahun=' + encodeURIComponent(tahun), '_blank');
}

export function initApbdesPage(){
  renderApbdes();
  document.addEventListener('tahun-changed', () => renderApbdes());
  document.addEventListener('data-ready', () => renderApbdes());
  document.addEventListener('results-changed', () => renderApbdes());

  const btnCetak = $('btnCetak');
  if (btnCetak) btnCetak.addEventListener('click', cetakApbdes);

  const btnLampiranApbdes = $('btnCetakLampiranApbdes');
  if (btnLampiranApbdes) btnLampiranApbdes.addEventListener('click',
    () => openLampiran('lampiran_apbdes.html'));

  const btnLampiranPenjabaran = $('btnCetakLampiranPenjabaran');
  if (btnLampiranPenjabaran) btnLampiranPenjabaran.addEventListener('click',
    () => openLampiran('lampiran_penjabaran_apbdes.html'));

  const btnLampiranRkpdes = $('btnCetakLampiranRkpdes');
  if (btnLampiranRkpdes) btnLampiranRkpdes.addEventListener('click',
    () => openLampiran('lampiran_rkpdes.html'));
}
