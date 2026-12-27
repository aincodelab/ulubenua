/* ============================================================
   Lampiran APBDes — ringkasan klasifikasi ekonomi
   ============================================================ */
import { esc, formatAngkaID, parseAnggaran, getTahunAnggaran } from './utils.js';

const RESULTS_KEY = 'apbdes_saved_results_v1';

function qs(name){ return new URLSearchParams(location.search).get(name); }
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

function renderLampiran(tahun){
  const all = readResults().filter(r => !r._crud || r._crud !== 'delete');
  const inYear = r => String(r.fields?.tahunAnggaran ?? '') === String(tahun);

  const pendapatanRows  = all.filter(r => r.page === 'pendapatan'  && inYear(r));
  const belanjaRows     = all.filter(r => r.page === 'belanja'     && inYear(r));
  const penerimaanRows  = all.filter(r => r.page === 'penerimaan'  && inYear(r));
  const pengeluaranRows = all.filter(r => r.page === 'pengeluaran' && inYear(r));

  const sum = (rows, field) => rows.reduce((a, r) => a + numOf(r.fields?.[field]), 0);

  const pendapatan = sum(pendapatanRows, 'anggaran');
  const belanja    = sum(belanjaRows, 'totalRab');
  const penerimaan = sum(penerimaanRows, 'anggaran');
  const pengeluaran= sum(pengeluaranRows, 'anggaran');
  const surplus    = pendapatan - belanja;
  const pembNeto   = penerimaan - pengeluaran;
  const silpa      = surplus + pembNeto;

  // Kelompokkan belanja per bidang (kode level 1)
  const bidangMap = new Map();
  belanjaRows.forEach(r => {
    const kodeBidang = String((r.fields?.keuangan || [])[0] || '').trim() || '—';
    const label = r.labels?.keuangan || kodeBidang;
    const kode = kodeBidang.replace(/\.+$/, '');
    if (!bidangMap.has(kode)) bidangMap.set(kode, { kode, label, total: 0 });
    bidangMap.get(kode).total += numOf(r.fields?.totalRab);
  });

  const bidangRows = [...bidangMap.values()].sort((a, b) => a.kode.localeCompare(b.kode));

  const tr = (kode, uraian, anggaran, cls = '') => `
    <tr class="${cls}">
      <td>${esc(kode)}</td>
      <td>${esc(uraian)}</td>
      <td class="num">${anggaran === null ? '' : esc(formatAngkaID(anggaran))}</td>
    </tr>`;

  let body = '';
  body += tr('4', 'PENDAPATAN', null, 'bidang');
  body += tr('4.1', 'Pendapatan Asli Desa', null);
  body += tr('4.2', 'Pendapatan Transfer', null);
  body += tr('4.3', 'Lain-lain Pendapatan yang Sah', null);
  body += tr('', 'JUMLAH PENDAPATAN', pendapatan, 'total');

  body += tr('5', 'BELANJA', null, 'bidang');
  if (bidangRows.length){
    bidangRows.forEach(b => {
      body += tr(b.kode || '5.x', b.label || 'Bidang', null);
    });
  } else {
    body += tr('5.1', 'Bidang Penyelenggaraan Pemerintahan Desa', null);
    body += tr('5.2', 'Bidang Pelaksanaan Pembangunan Desa', null);
    body += tr('5.3', 'Bidang Pembinaan Kemasyarakatan', null);
    body += tr('5.4', 'Bidang Pemberdayaan Masyarakat', null);
    body += tr('5.5', 'Bidang Penanggulangan Bencana, Darurat, dan Mendesak', null);
  }
  body += tr('', 'JUMLAH BELANJA', belanja, 'total');
  body += tr('', 'SURPLUS / (DEFISIT)', surplus, 'total');

  body += tr('6', 'PEMBIAYAAN', null, 'bidang');
  body += tr('6.1', 'Penerimaan Pembiayaan', null);
  body += tr('6.2', 'Pengeluaran Pembiayaan', null);
  body += tr('', 'JUMLAH PENERIMAAN PEMBIAYAAN', penerimaan);
  body += tr('', 'JUMLAH PENGELUARAN PEMBIAYAAN', pengeluaran);
  body += tr('', 'PEMBIAYAAN NETTO', pembNeto, 'total');
  body += tr('', 'SISA LEBIH PEMBIAYAAN ANGGARAN', silpa, 'total');

  return `
    <div class="lampiran-head">
      <div class="line">LAMPIRAN PERATURAN DESA</div>
      <div class="line">NOMOR ... TAHUN ...</div>
      <div class="line">TENTANG</div>
      <div class="line">ANGGARAN PENDAPATAN DAN BELANJA DESA</div>
      <div class="line">TAHUN ANGGARAN ${esc(tahun)}</div>
    </div>
    <div class="lampiran-title">APB DESA</div>
    <div class="lampiran-sub">TAHUN ANGGARAN ${esc(tahun)}</div>
    <table class="lampiran">
      <colgroup>
        <col style="width:16%">
        <col style="width:56%">
        <col style="width:28%">
      </colgroup>
      <thead>
        <tr>
          <th>Kode Rekening</th>
          <th>Uraian</th>
          <th class="num">Anggaran (Rp)</th>
        </tr>
      </thead>
      <tbody>${body}</tbody>
    </table>
    <div class="ttd-wrap">
      <div class="ttd-block">
        <div>Ditetapkan di .........</div>
        <div>pada tanggal .........</div>
        <div>KEPALA DESA</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">..............................</div>
      </div>
    </div>`;
}

function init(){
  const tahun = qs('tahun') || getTahunAnggaran();
  const host = document.getElementById('lampiranRoot');
  if (host) host.innerHTML = renderLampiran(tahun);
  const hint = document.getElementById('printHint');
  if (hint) hint.textContent = 'Dokumen siap.';
  const btnPrint = document.getElementById('btnPrint');
  if (btnPrint) btnPrint.addEventListener('click', () => window.print());
  const btnClose = document.getElementById('btnClose');
  if (btnClose) btnClose.addEventListener('click', () => window.close());
  setTimeout(() => window.print(), 400);
}

init();
