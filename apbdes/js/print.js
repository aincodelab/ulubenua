/* ============================================================
   cetak.html — baca params, render kop + konten, auto print
   ============================================================ */
import { $, esc, formatAngkaID, parseAnggaran } from './utils.js';
import { STORES, splitBySheet } from './stores.js';
import { savedResults, loadResults } from './results.js';
import { idbGet } from './idb.js';

function qs(name){
  return new URLSearchParams(location.search).get(name);
}
function numOf(v){
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const n = parseAnggaran(v);
  return n === null ? 0 : n;
}

function getKop(){
  const k = STORES.KOP && STORES.KOP.data ? STORES.KOP.data : {};
  return {
    nama_desa: k.nama_desa || 'Desa',
    alamat: k.alamat || '',
    kecamatan: k.kecamatan || '',
    kabupaten: k.kabupaten || '',
    provinsi: k.provinsi || '',
    kode_pos: k.kode_pos || '',
    nama_kades: k.nama_kades || '',
    nip_kades: k.nip_kades || '',
    nama_sekdes: k.nama_sekdes || '',
    nama_pelaksana: k.nama_pelaksana || '',
    logo_url: k.logo_url || ''
  };
}

function renderKop(){
  const kop = getKop();
  const logo = kop.logo_url
    ? `<img class="logo" src="${esc(kop.logo_url)}" alt="Logo">`
    : '';
  const alamat = [kop.alamat, kop.kecamatan, kop.kabupaten, kop.provinsi, kop.kode_pos]
    .filter(Boolean).join(', ');
  return `<div class="kop">
    ${logo}
    <div class="kop-text">
      <div class="desa">${esc(kop.nama_desa)}</div>
      <div class="alamat">${esc(alamat)}</div>
    </div>
  </div>`;
}

function renderTtd(){
  const kop = getKop();
  if (!kop.nama_kades) return '';
  return `<div style="margin-top:32px;text-align:right;font-size:12px">
    <div>Kepala Desa</div>
    <div style="height:56px"></div>
    <div style="font-weight:700;text-decoration:underline">${esc(kop.nama_kades)}</div>
    ${kop.nip_kades ? `<div>NIP. ${esc(kop.nip_kades)}</div>` : ''}
  </div>`;
}

function renderTtdRab(){
  const kop = getKop();
  return `<div style="margin-top:32px;display:flex;justify-content:space-between;font-size:12px;gap:20px">
    <div style="text-align:left;min-width:200px">
      <div>Menyetujui,</div>
      <div>Kepala Desa</div>
      <div style="height:56px"></div>
      <div style="font-weight:700;text-decoration:underline">${esc(kop.nama_kades || '...............')}</div>
    </div>
    <div style="text-align:left;min-width:200px">
      <div>Telah diverifikasi,</div>
      <div>Sekretaris Desa</div>
      <div style="height:56px"></div>
      <div style="font-weight:700;text-decoration:underline">${esc(kop.nama_sekdes || '...............')}</div>
    </div>
    <div style="text-align:left;min-width:200px">
      <div>Pelaksana Kegiatan</div>
      <div style="height:56px"></div>
      <div style="font-weight:700;text-decoration:underline">${esc(kop.nama_pelaksana || '...............')}</div>
    </div>
  </div>`;
}

function renderApbdes(tahun){
  const all = savedResults.filter(r => (!r._crud || r._crud !== 'delete'));
  const inYear = r => String(r.fields?.tahunAnggaran ?? '') === String(tahun);
  const sum = (page, field) => all.filter(r => r.page === page && inYear(r))
    .reduce((a, r) => a + numOf(r.fields?.[field]), 0);

  const pendapatan = sum('pendapatan','anggaran');
  const belanja = sum('belanja','totalRab');
  const penerimaan = sum('penerimaan','anggaran');
  const pengeluaran = sum('pengeluaran','anggaran');
  const surplus = pendapatan - belanja;
  const pembiayaanNeto = penerimaan - pengeluaran;
  const silpa = surplus + pembiayaanNeto;

  const belanjaRows = all.filter(r => r.page === 'belanja' && inYear(r));

  const rekap = belanjaRows.map(r => {
    const kb = (r.fields?.bidang || []).slice(-1)[0]?.replace(/\.+$/,'') || '—';
    const kk = (r.fields?.keuangan || []).slice(-1)[0]?.replace(/\.+$/,'') || '—';
    return `<tr>
      <td>${esc(kb)}</td>
      <td>${esc(kk)}</td>
      <td>${esc(r.fields?.judulKegiatan || '—')}</td>
      <td style="text-align:right">${esc(formatAngkaID(numOf(r.fields?.totalRab)))}</td>
      <td>${esc(r.labels?.sumber || r.fields?.sumber || '—')}</td>
    </tr>`;
  }).join('');

  return `
    <div class="print-title">APBDes TAHUN ANGGARAN ${esc(tahun)}</div>
    <table class="apbdes-detail" style="width:100%;border-collapse:collapse;margin-bottom:14px">
      <tr><td>Pendapatan</td><td style="text-align:right">${esc(formatAngkaID(pendapatan))}</td></tr>
      <tr><td>Belanja</td><td style="text-align:right">${esc(formatAngkaID(belanja))}</td></tr>
      <tr><td>Surplus / Defisit</td><td style="text-align:right">${esc(formatAngkaID(surplus))}</td></tr>
      <tr><td>Penerimaan Pembiayaan</td><td style="text-align:right">${esc(formatAngkaID(penerimaan))}</td></tr>
      <tr><td>Pengeluaran Pembiayaan</td><td style="text-align:right">${esc(formatAngkaID(pengeluaran))}</td></tr>
      <tr><td>Pembiayaan Neto</td><td style="text-align:right">${esc(formatAngkaID(pembiayaanNeto))}</td></tr>
      <tr style="font-weight:800"><td>SiLPA</td><td style="text-align:right">${esc(formatAngkaID(silpa))}</td></tr>
    </table>
    <table class="apbdes-rekap" style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th style="width:100px">Kode BidKeg</th>
        <th style="width:100px">Kode KEU</th>
        <th>Uraian</th>
        <th style="width:140px">Anggaran</th>
        <th style="width:160px">Sumber Dana</th>
      </tr></thead>
      <tbody>${rekap || `<tr><td colspan="5" style="text-align:center">Tidak ada data belanja.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="3" style="text-align:right;font-weight:800">Total Belanja</td>
        <td style="text-align:right;font-weight:800">${esc(formatAngkaID(belanja))}</td><td></td></tr></tfoot>
    </table>
    ${renderTtd()}`;
}

function renderRab(bjId){
  const r = savedResults.find(x => x.id === bjId);
  if (!r) return `<div class="empty">BJ tidak ditemukan: ${esc(bjId)}</div>`;
  const rab = r.fields?.rab || [];
  let rows = '';
  rab.forEach(it => {
    const itemSum = (it.subs || []).reduce((a,b) => a + (b.jumlah || 0), 0);
    rows += `<tr class="rab-item-head"><td>${esc(it.id)}</td>
      <td colspan="3">${esc(it.uraian || '')}</td>
      <td style="text-align:right">${esc(formatAngkaID(itemSum))}</td></tr>`;
    (it.subs || []).forEach(s => {
      rows += `<tr><td>${esc(s.id)}</td><td>${esc(s.uraian || '')}</td>
        <td>${esc(s.koef || '')} × ${esc(s.nilai || '')} ${esc(s.satuan || '')}</td>
        <td>${esc(s.hargaSatuan || '')}</td>
        <td style="text-align:right">${esc(formatAngkaID(s.jumlah || 0))}</td></tr>`;
    });
  });
  const total = rab.reduce((a, it) => a + (it.subs || []).reduce((x,y) => x + (y.jumlah || 0), 0), 0);
  return `
    <div class="print-title">RAB KEGIATAN — ${esc(r.id)}</div>
    <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:12px">
      <tr><td style="width:130px">Judul Kegiatan</td><td>: ${esc(r.fields?.judulKegiatan || '—')}</td></tr>
      <tr><td>Lokasi</td><td>: ${esc(r.fields?.lokasi || '—')}</td></tr>
      <tr><td>Pelaksana</td><td>: ${esc(r.labels?.pelaksana || '—')}</td></tr>
      <tr><td>Tahun Anggaran</td><td>: ${esc(r.fields?.tahunAnggaran || '—')}</td></tr>
    </table>
    <table class="rab" style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th>ID</th><th>Uraian</th><th>Koef × Nilai</th><th>Harga Satuan</th><th style="text-align:right">Jumlah</th>
      </tr></thead>
      <tbody>${rows || `<tr><td colspan="5" style="text-align:center">Belum ada item RAB.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="4" style="text-align:right;font-weight:800">TOTAL RAB</td>
        <td style="text-align:right;font-weight:800">${esc(formatAngkaID(total))}</td></tr></tfoot>
    </table>
    ${renderTtdRab()}`;
}

export async function initPrintPage(){
  loadResults();
  try {
    const cached = await idbGet();
    if (cached && cached.data) splitBySheet(cached.data);
  } catch(_) {}

  const type = qs('type') || 'apbdes';
  const tahun = qs('tahun') || String(new Date().getFullYear());
  const bj = qs('bj') || '';

  const host = $('printRoot');
  if (!host) return;

  const kop = renderKop();
  let body = '';
  if (type === 'rab') body = renderRab(bj);
  else body = renderApbdes(tahun);

  host.innerHTML = `${kop}${body}`;

  const hint = $('printHint');
  if (hint) hint.textContent = 'Dokumen siap.';

  const btnPrint = $('btnPrint');
  if (btnPrint) btnPrint.addEventListener('click', () => window.print());
  const btnClose = $('btnClose');
  if (btnClose) btnClose.addEventListener('click', () => window.close());

  setTimeout(() => window.print(), 400);
}

initPrintPage();
