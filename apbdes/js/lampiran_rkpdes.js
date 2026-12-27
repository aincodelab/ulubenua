/* ============================================================
   Lampiran RKPDes — format BPKP + SDGs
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
function firstLabel(label){
  return String(label || '').split('›')[0]?.trim() || '';
}
function lastLabel(label){
  const parts = String(label || '').split('›');
  return parts[parts.length - 1]?.trim() || '';
}

function renderLampiran(tahun){
  const all = readResults().filter(r => !r._crud || r._crud !== 'delete');
  const inYear = r => String(r.fields?.tahunAnggaran ?? '') === String(tahun);
  const rows = all.filter(r => r.page === 'belanja' && inYear(r));

  const total = rows.reduce((a, r) => a + numOf(r.fields?.totalRab), 0);

  const bodyRows = rows.map((r, i) => {
    const bidang = firstLabel(r.labels?.bidang) || '—';
    const subBidang = lastLabel(r.labels?.bidang) || '—';
    const program = r.fields?.judulKegiatan || r.labels?.judulKegiatan || '—';
    const sdgs = r.fields?.sdgs || r.labels?.sdgs || '—';
    const lokasi = r.fields?.lokasi || r.labels?.lokasi || '—';
    const volume = '1 paket';
    const penerima = r.labels?.pelaksana || '—';
    const biaya = numOf(r.fields?.totalRab);
    const sumber = r.labels?.sumber || r.fields?.sumber || '—';
    return `<tr>
      <td class="center">${i + 1}</td>
      <td>${esc(bidang)}</td>
      <td>${esc(subBidang)}</td>
      <td>${esc(program)}</td>
      <td class="center">${esc(sdgs)}</td>
      <td>${esc(lokasi)}</td>
      <td class="center">${esc(volume)}</td>
      <td>${esc(penerima)}</td>
      <td class="num">${esc(formatAngkaID(biaya))}</td>
      <td>${esc(sumber)}</td>
      <td></td>
    </tr>`;
  }).join('');

  const totalRow = `<tr class="total">
    <td colspan="8" class="num">JUMLAH TOTAL</td>
    <td class="num">${esc(formatAngkaID(total))}</td>
    <td></td>
    <td></td>
  </tr>`;

  return `
    <div class="lampiran-head">
      <div class="line">LAMPIRAN RENCANA KERJA PEMERINTAH DESA (RKP DESA)</div>
      <div class="line">TAHUN ANGGARAN ${esc(tahun)}</div>
      <div class="line">DESA ... · KECAMATAN AMONGGEDO · KABUPATEN KONAWE · PROVINSI SULAWESI TENGGARA</div>
    </div>
    <div class="lampiran-title">MATRIKS RENCANA KEGIATAN PEMERINTAH DESA</div>
    <div class="lampiran-sub">TAHUN ANGGARAN ${esc(tahun)}</div>
    <table class="rkpdes">
      <colgroup>
        <col style="width:4%">
        <col style="width:11%">
        <col style="width:10%">
        <col style="width:16%">
        <col style="width:6%">
        <col style="width:9%">
        <col style="width:8%">
        <col style="width:9%">
        <col style="width:11%">
        <col style="width:9%">
        <col style="width:7%">
      </colgroup>
      <thead>
        <tr>
          <th>No</th>
          <th>Bidang</th>
          <th>Sub Bidang</th>
          <th>Nama Program / Kegiatan</th>
          <th>Mendukung SDGs Desa Ke-</th>
          <th>Lokasi</th>
          <th>Prakiraan Volume &amp; Satuan</th>
          <th>Penerima Manfaat (L/P/RTM)</th>
          <th class="num">Prakiraan Biaya (Rp)</th>
          <th>Sumber Biaya</th>
          <th>Keterangan</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRows || `<tr><td colspan="11" class="center">Tidak ada data belanja untuk tahun ${esc(tahun)}.</td></tr>`}
        ${totalRow}
      </tbody>
    </table>
    <div class="ttd-wrap">
      <div class="ttd-block">
        <div>KEPALA DESA</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">..............................</div>
      </div>
      <div class="ttd-block">
        <div>Ketua Tim Penyusun RKP Desa</div>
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
