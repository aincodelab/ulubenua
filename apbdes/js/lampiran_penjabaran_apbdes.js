/* ============================================================
   Lampiran Penjabaran APBDes — 2 kolom kode + Sumber Dana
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
function lastCode(arr){
  if (!Array.isArray(arr) || !arr.length) return '';
  return String(arr[arr.length - 1] || '').replace(/\.+$/, '');
}
function kodeAt(arr, i){
  if (!Array.isArray(arr) || !arr[i]) return '';
  return String(arr[i] || '').replace(/\.+$/, '');
}
function sumberLabel(r){
  const lbl = r.labels?.sumber;
  if (lbl) return lbl;
  const k = r.fields?.sumber;
  return k ? String(k) : '—';
}

function renderLampiran(tahun){
  const all = readResults().filter(r => !r._crud || r._crud !== 'delete');
  const inYear = r => String(r.fields?.tahunAnggaran ?? '') === String(tahun);
  const belanjaRows = all.filter(r => r.page === 'belanja' && inYear(r));

  const total = belanjaRows.reduce((a, r) => a + numOf(r.fields?.totalRab), 0);

  // Kelompokkan per Bidang (kode level 1 dari bidang) dan per Keuangan (kode level 1)
  const groups = new Map();
  belanjaRows.forEach(r => {
    const kodeBidang = kodeAt(r.fields?.bidang, 0) || '1';
    const labelBidang = (r.labels?.bidang || '').split('›')[0]?.trim() || kodeBidang;
    const kodeKeu = kodeAt(r.fields?.keuangan, 0) || '5';
    const key = `${kodeBidang}|${labelBidang}`;
    if (!groups.has(key)) groups.set(key, { kode: kodeBidang, label: labelBidang, items: [] });
    groups.get(key).items.push({
      kodeBidang,
      kodeKeu,
      kodeKeg: lastCode(r.fields?.bidang),
      kodeEkonomi: lastCode(r.fields?.keuangan),
      uraian: r.fields?.judulKegiatan || r.labels?.judulKegiatan || '—',
      anggaran: numOf(r.fields?.totalRab),
      sumber: sumberLabel(r)
    });
  });

  const sorted = [...groups.values()].sort((a, b) => a.kode.localeCompare(b.kode));

  const rowsHtml = [];
  let grandTotal = 0;

  sorted.forEach(g => {
    rowsHtml.push(`<tr class="bidang">
      <td>${esc(g.kode)}</td>
      <td></td>
      <td>${esc(g.label || 'Bidang')}</td>
      <td class="num"></td>
      <td></td>
    </tr>`);
    let sub = 0;
    g.items
      .sort((a, b) => (a.kodeKeu + '.' + a.kodeEkonomi).localeCompare(b.kodeKeu + '.' + b.kodeEkonomi))
      .forEach(it => {
        sub += it.anggaran;
        rowsHtml.push(`<tr class="kegiatan">
          <td>${esc(it.kodeBidang)}</td>
          <td>${esc(it.kodeKeu)}</td>
          <td>${esc(it.kodeKeg ? it.kodeKeg + ' — ' : '')}${esc(it.uraian)}</td>
          <td class="num">${esc(formatAngkaID(it.anggaran))}</td>
          <td>${esc(it.sumber)}</td>
        </tr>`);
      });
    rowsHtml.push(`<tr class="total">
      <td></td><td></td>
      <td>JUMLAH BIDANG ${esc(g.kode)}</td>
      <td class="num">${esc(formatAngkaID(sub))}</td>
      <td></td>
    </tr>`);
    grandTotal += sub;
  });

  rowsHtml.push(`<tr class="total">
    <td></td><td></td>
    <td>TOTAL BELANJA</td>
    <td class="num">${esc(formatAngkaID(grandTotal))}</td>
    <td></td>
  </tr>`);

  return `
    <div class="lampiran-head">
      <div class="line">LAMPIRAN PERATURAN DESA</div>
      <div class="line">NOMOR ... TAHUN ...</div>
      <div class="line">TENTANG</div>
      <div class="line">ANGGARAN PENDAPATAN DAN BELANJA DESA</div>
      <div class="line">TAHUN ANGGARAN ${esc(tahun)}</div>
    </div>
    <div class="lampiran-title">PENJABARAN APB DESA</div>
    <div class="lampiran-sub">TAHUN ANGGARAN ${esc(tahun)}</div>
    <table class="penjabaran">
      <colgroup>
        <col style="width:9%">
        <col style="width:9%">
        <col style="width:52%">
        <col style="width:17%">
        <col style="width:13%">
      </colgroup>
      <thead>
        <tr>
          <th>Kode 1<br>(Bidang)</th>
          <th>Kode 2<br>(Ekonomi)</th>
          <th>Uraian</th>
          <th class="num">Anggaran (Rp)</th>
          <th>Sumber Dana</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml.join('') || `<tr><td colspan="5" style="text-align:center">Tidak ada data belanja untuk tahun ${esc(tahun)}.</td></tr>`}
      </tbody>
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
