/* ============================================================
   RAB — daftar BJ + editor item/sub item
   ============================================================ */
import { $, esc, formatAngkaID, parseAnggaran, attachNumberFormat } from './utils.js';
import { savedResults, persistResults, markDirtyForEdit, markRabDirty, activeResults } from './results.js';

export let rabEditorTarget = null;
export let rabEditorDirty  = false;

export function nextRabItemId(){
  let max = 0;
  document.querySelectorAll('#rabHost .rab-item-head').forEach(tr => {
    const m = (tr.dataset.rabId || '').match(/^RAB-(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return `RAB-${max + 1}`;
}
export function nextRabSubId(itemId){
  let max = 0;
  document.querySelectorAll(`#rabHost tr[data-parent="${itemId}"]`).forEach(tr => {
    const m = (tr.dataset.rabId || '').match(/^RAB-\d+\.(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return `${itemId}.${max + 1}`;
}

export function readRabFromDOM(){
  const items = [];
  document.querySelectorAll('#rabHost tr.rab-item-head').forEach(itemEl => {
    const itemId = itemEl.dataset.rabId;
    const itemInput = itemEl.querySelector('input[data-field="uraian"]');
    const item = { id:itemId, uraian: itemInput ? itemInput.value : '', subs: [] };
    document.querySelectorAll(`#rabHost tr.rab-sub[data-parent="${itemId}"]`).forEach(subEl => {
      const subId = subEl.dataset.rabId;
      const q = f => subEl.querySelector(`[data-field="${f}"]`);
      const koef  = q('koef')  ? q('koef').value  : '';
      const nilai = q('nilai') ? q('nilai').value : '';
      const satuan = q('satuan') ? q('satuan').value : '';
      const harga = q('hargaSatuan') ? q('hargaSatuan').value : '';
      const k = parseAnggaran(koef)  ?? 0;
      const n = parseAnggaran(nilai) ?? 0;
      const h = parseAnggaran(harga) ?? 0;
      item.subs.push({
        id: subId,
        uraian: q('uraian') ? q('uraian').value : '',
        koef, nilai, satuan, hargaSatuan: harga,
        jumlah: k * n * h
      });
    });
    items.push(item);
  });
  return items;
}

export function rabTotals(items){
  let total = 0; const perItem = {};
  items.forEach(it => {
    const s = (it.subs || []).reduce((a, b) => a + (b.jumlah || 0), 0);
    perItem[it.id] = s; total += s;
  });
  return { total, perItem };
}

export function isRabValid(items){
  if (!items.length) return { ok:false, reason:'RAB belum diisi.' };
  for (const it of items){
    if (!(it.subs && it.subs.length))
      return { ok:false, reason:`Item ${it.id} belum punya sub item.` };
  }
  return { ok:true };
}

export function refreshRabTargetSelect(){
  const sel = $('rabTargetSelect'); if (!sel) return;
  const prev = sel.value;
  const items = readRabFromDOM();
  sel.innerHTML = '<option value="">— Pilih item tujuan —</option>' +
    items.map(it => `<option value="${esc(it.id)}">${esc(it.id)} — ${esc(it.uraian || '(tanpa uraian)')}</option>`).join('');
  if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
}

export function recalcRabRow(tr){
  const q = f => tr.querySelector(`[data-field="${f}"]`);
  const k = parseAnggaran(q('koef')  ? q('koef').value  : '') ?? 0;
  const n = parseAnggaran(q('nilai') ? q('nilai').value : '') ?? 0;
  const h = parseAnggaran(q('hargaSatuan') ? q('hargaSatuan').value : '') ?? 0;
  const out = q('jumlah');
  if (out) out.value = formatAngkaID(k * n * h);
  recalcRabTotals();
}

export function recalcRabTotals(){
  const items = readRabFromDOM();
  const { total, perItem } = rabTotals(items);
  items.forEach(it => {
    const cell = document.querySelector(`#rabHost tr.rab-item-head[data-rab-id="${it.id}"] .rab-item-jumlah`);
    if (cell) cell.textContent = formatAngkaID(perItem[it.id] || 0);
    const badge = document.querySelector(`#rabHost tr.rab-item-head[data-rab-id="${it.id}"] .rab-badge`);
    if (badge) badge.hidden = (it.subs && it.subs.length) ? true : false;
  });
  const totalCell = document.querySelector('#rabHost .rab-total-jumlah');
  if (totalCell) totalCell.textContent = formatAngkaID(total);

  const hint = $('rabHint');
  if (hint){
    if (!rabEditorTarget){
      hint.textContent = 'Pilih BJ-xx terlebih dahulu untuk membuat/mengubah RAB.';
      hint.style.color = 'var(--warn)';
    } else {
      const v = isRabValid(items);
      hint.textContent = v.ok ? `Total RAB: ${formatAngkaID(total)}` : `⚠ ${v.reason}`;
      hint.style.color = v.ok ? '' : 'var(--warn)';
    }
  }
}

export function buildRabSubRow(itemId, sub){
  const tr = document.createElement('tr');
  tr.className = 'rab-sub';
  tr.dataset.rabId = sub.id;
  tr.dataset.parent = itemId;
  tr.innerHTML = `
    <td><span class="rab-sub-id">${esc(sub.id)}</span></td>
    <td><input data-field="uraian" type="text" value="${esc(sub.uraian || '')}" placeholder="mis. Semen"></td>
    <td><input data-field="koef" class="anggaran-input" type="text" inputmode="decimal"
               value="${esc(sub.koef || '')}" placeholder="0"></td>
    <td><input data-field="nilai" class="anggaran-input" type="text" inputmode="decimal"
               value="${esc(sub.nilai || '')}" placeholder="0"></td>
    <td><input data-field="satuan" type="text" value="${esc(sub.satuan || '')}" placeholder="sak"></td>
    <td><input data-field="hargaSatuan" class="anggaran-input" type="text" inputmode="decimal"
               value="${esc(sub.hargaSatuan || '')}" placeholder="0"></td>
    <td class="num"><input data-field="jumlah" type="text" readonly
               value="${esc(formatAngkaID(sub.jumlah || 0))}"></td>
    <td><button class="btn sm danger" data-act="del-sub">🗑</button></td>
  `;
  tr.querySelectorAll('input.anggaran-input').forEach(inp => {
    attachNumberFormat(inp, () => recalcRabRow(tr));
  });
  return tr;
}

export function renderRab(items){
  const host = $('rabHost'); if (!host) return;
  host.innerHTML = '';

  if (!rabEditorTarget){
    host.innerHTML = `<div class="empty">RAB hanya bisa dibuat/diubah jika sudah ada hasil Belanja <b>BJ-xx</b>.
      Simpan hasil Belanja dulu di menu <b>Belanja</b>, lalu klik <b>＋ RAB</b> atau pilih BJ di daftar atas.</div>`;
    refreshRabTargetSelect(); recalcRabTotals(); return;
  }
  if (!items || !items.length){
    host.innerHTML = `<div class="empty">Belum ada item RAB untuk <b>${esc(rabEditorTarget)}</b>.
      Klik <b>＋ Tambah Item RAB</b>.</div>`;
    refreshRabTargetSelect(); recalcRabTotals(); return;
  }

  const table = document.createElement('table');
  table.className = 'rab';
  table.innerHTML = `
    <thead>
      <tr>
        <th style="width:80px">ID</th>
        <th>Uraian</th>
        <th style="width:80px">Koef.</th>
        <th style="width:80px">Nilai</th>
        <th style="width:80px">Satuan</th>
        <th style="width:120px">Harga Satuan</th>
        <th style="width:120px">Jumlah</th>
        <th style="width:90px">Aksi</th>
      </tr>
    </thead>
    <tbody></tbody>
    <tfoot>
      <tr class="rab-total">
        <td colspan="6" style="text-align:right">TOTAL RAB</td>
        <td class="num rab-total-jumlah">0</td>
        <td></td>
      </tr>
    </tfoot>`;
  const tbody = table.querySelector('tbody');

  items.forEach(item => {
    const trItem = document.createElement('tr');
    trItem.className = 'rab-item-head';
    trItem.dataset.rabId = item.id;
    trItem.innerHTML = `
      <td><span class="rab-sub-id">${esc(item.id)}</span></td>
      <td><input data-field="uraian" type="text" value="${esc(item.uraian || '')}"
                 placeholder="Nama item, mis. BAHAN"></td>
      <td colspan="4"></td>
      <td class="num rab-item-jumlah">0</td>
      <td>
        <div class="rab-actions">
          <button class="btn sm" data-act="add-sub" data-item="${esc(item.id)}">＋ Sub</button>
          <button class="btn sm danger" data-act="del-item" data-item="${esc(item.id)}">🗑</button>
        </div>
        <span class="rab-badge" hidden>belum ada sub item</span>
      </td>`;
    tbody.appendChild(trItem);
    (item.subs || []).forEach(sub => tbody.appendChild(buildRabSubRow(item.id, sub)));
  });

  host.appendChild(table);

  table.addEventListener('input', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    rabEditorDirty = true;
    if (tr.classList.contains('rab-sub')) recalcRabRow(tr);
    if (tr.classList.contains('rab-item-head')) recalcRabTotals();
  });

  table.addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const act = btn.dataset.act;
    rabEditorDirty = true;
    if (act === 'add-sub'){
      const itemId = btn.dataset.item;
      const subId = nextRabSubId(itemId);
      const sub = { id:subId, uraian:'', koef:'', nilai:'', satuan:'', hargaSatuan:'', jumlah:0 };
      const newRow = buildRabSubRow(itemId, sub);
      const anchor = [...table.querySelectorAll(`tr.rab-sub[data-parent="${itemId}"]`)].pop()
                     || table.querySelector(`tr.rab-item-head[data-rab-id="${itemId}"]`);
      anchor.insertAdjacentElement('afterend', newRow);
      recalcRabTotals(); refreshRabTargetSelect();
      const inp = newRow.querySelector('input[data-field="uraian"]'); if (inp) inp.focus();
    }
    else if (act === 'del-sub'){
      const tr = btn.closest('tr.rab-sub');
      if (tr){ tr.remove(); recalcRabTotals(); refreshRabTargetSelect(); }
    }
    else if (act === 'del-item'){
      const itemId = btn.dataset.item;
      if (!confirm('Hapus item ' + itemId + ' beserta semua sub item?')) return;
      const head = table.querySelector(`tr.rab-item-head[data-rab-id="${itemId}"]`);
      const subs = [...table.querySelectorAll(`tr.rab-sub[data-parent="${itemId}"]`)];
      if (head) head.remove();
      subs.forEach(r => r.remove());
      recalcRabTotals(); refreshRabTargetSelect();
    }
  });

  refreshRabTargetSelect();
  recalcRabTotals();
}

export function renderRabBjList(){
  const host = $('rabBjList'); if (!host) return;
  const bjList = activeResults().filter(r => r.page === 'belanja');

  if (!bjList.length){
    host.innerHTML = `<div class="empty">Belum ada hasil Belanja <b>BJ-xx</b> untuk tahun ini.
      Simpan hasil Belanja dulu di menu <b>Belanja</b> — RAB hanya bisa dibuat jika BJ sudah ada.</div>`;
    return;
  }

  const rows = bjList.map(r => {
    const hasRab = Array.isArray(r.fields?.rab) && r.fields.rab.length > 0;
    const total = r.fields?.totalRab ?? 0;
    const judul = r.fields?.judulKegiatan || '—';
    const lokasi = r.fields?.lokasi || '—';
    const actions = hasRab
      ? `<button class="btn sm" data-rab-view="${esc(r.id)}">✎ Lihat/Update</button>
         <button class="btn sm danger" data-rab-del="${esc(r.id)}">🗑 Hapus RAB</button>
         <button class="btn sm" data-rab-cetak="${esc(r.id)}">🖨 Cetak</button>`
      : `<button class="btn sm primary" data-rab-create="${esc(r.id)}">＋ RAB</button>`;
    return `<tr>
      <td><span class="result-id">${esc(r.id)}</span></td>
      <td>${esc(judul)}</td>
      <td>${esc(lokasi)}</td>
      <td class="num">${hasRab ? esc(formatAngkaID(total)) : '—'}</td>
      <td><span class="status-pill ${hasRab ? 'ok' : 'no'}">${hasRab ? '✔ ada RAB' : '○ belum ada RAB'}</span></td>
      <td><div class="bj-actions">${actions}</div></td>
    </tr>`;
  }).join('');

  host.innerHTML = `<div class="rab-wrap"><table class="bjlist">
    <thead><tr>
      <th style="width:90px">ID</th>
      <th>Judul Kegiatan</th>
      <th>Lokasi</th>
      <th class="num" style="width:130px">Total RAB</th>
      <th style="width:150px">Status</th>
      <th style="width:260px">Aksi</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

export function openRabEditor(bjId){
  const r = savedResults.find(x => x.id === bjId && x.page === 'belanja');
  if (!r){ alert('BJ tidak ditemukan: ' + bjId); return; }
  rabEditorTarget = bjId; rabEditorDirty = false;

  const tag = $('rabEditorTag'); if (tag) tag.textContent = bjId;
  const hint = $('rabEditorHint');
  if (hint){
    hint.textContent = `RAB untuk ${bjId} — ${r.fields?.judulKegiatan || '(tanpa judul)'} · ${r.fields?.lokasi || '(tanpa lokasi)'}`;
  }
  const items = Array.isArray(r.fields?.rab) ? r.fields.rab : [];
  renderRab(items);

  const btnSimpan = $('btnSimpanRab'); if (btnSimpan) btnSimpan.hidden = false;
  const btnBatal = $('btnBatalRab'); if (btnBatal) btnBatal.hidden = false;
}

export function saveRabToTarget(){
  if (!rabEditorTarget){ alert('Tidak ada BJ target.'); return; }
  const r = savedResults.find(x => x.id === rabEditorTarget && x.page === 'belanja');
  if (!r){ alert('BJ target tidak ditemukan.'); return; }
  const items = readRabFromDOM();
  const v = isRabValid(items);
  if (!v.ok){ alert('RAB belum valid: ' + v.reason); return; }
  const { total } = rabTotals(items);

  r.fields = r.fields || {};
  r.fields.rab = items;
  r.fields.totalRab = total;
  r.labels = r.labels || {};
  r.labels.nilaiRab = formatAngkaID(total);
  r.updatedAt = Date.now();
  markDirtyForEdit(r);
  persistResults();
  markRabDirty(rabEditorTarget, 'save');
  rabEditorDirty = false;

  renderRabBjList();
  document.dispatchEvent(new CustomEvent('results-changed'));

  const hint = $('rabHint');
  if (hint){
    hint.textContent = `✔ RAB untuk ${rabEditorTarget} disimpan. Total: ${formatAngkaID(total)}`;
    hint.style.color = 'var(--ok)';
  }
}

export function deleteRabOf(bjId){
  const r = savedResults.find(x => x.id === bjId && x.page === 'belanja');
  if (!r) return;
  if (!confirm('Hapus RAB dari ' + bjId + '? Hasil Belanja BJ tetap ada.')) return;
  r.fields = r.fields || {};
  delete r.fields.rab; delete r.fields.totalRab;
  r.labels = r.labels || {};
  delete r.labels.nilaiRab;
  r.updatedAt = Date.now();
  markDirtyForEdit(r);
  persistResults();
  markRabDirty(bjId, 'delete');

  if (rabEditorTarget === bjId) closeRabEditor(true);
  renderRabBjList();
  document.dispatchEvent(new CustomEvent('results-changed'));
}

export function closeRabEditor(force){
  if (!force && rabEditorDirty && !confirm('Ada perubahan RAB belum disimpan. Tutup editor?')) return;
  rabEditorTarget = null; rabEditorDirty = false;
  const tag = $('rabEditorTag'); if (tag) tag.textContent = '—';
  const hint = $('rabEditorHint'); if (hint) hint.textContent = '';
  const btnSimpan = $('btnSimpanRab'); if (btnSimpan) btnSimpan.hidden = true;
  const btnBatal = $('btnBatalRab'); if (btnBatal) btnBatal.hidden = true;
  renderRab([]);
}

export function cetakRab(bjId){
  window.open('cetak.html?type=rab&bj=' + encodeURIComponent(bjId), '_blank');
}

export function initRabPage(){
  renderRabBjList();
  renderRab([]);

  const btnTambahRab = $('btnTambahRab');
  if (btnTambahRab) btnTambahRab.addEventListener('click', () => {
    if (!rabEditorTarget){ alert('Pilih BJ-xx dulu di daftar RAB.'); return; }
    const items = readRabFromDOM();
    const id = nextRabItemId();
    items.push({ id, uraian:'', subs:[] });
    rabEditorDirty = true;
    renderRab(items);
    const inp = document.querySelector(`#rabHost tr.rab-item-head[data-rab-id="${id}"] input[data-field="uraian"]`);
    if (inp) inp.focus();
  });

  const btnTambahSub = $('btnTambahSub');
  if (btnTambahSub) btnTambahSub.addEventListener('click', () => {
    if (!rabEditorTarget){ alert('Pilih BJ-xx dulu.'); return; }
    const sel = $('rabTargetSelect'); const itemId = sel ? sel.value : '';
    if (!itemId){ alert('Pilih item tujuan dulu.'); return; }
    const items = readRabFromDOM();
    const item = items.find(it => it.id === itemId); if (!item) return;
    const subId = nextRabSubId(itemId);
    item.subs.push({ id:subId, uraian:'', koef:'', nilai:'', satuan:'', hargaSatuan:'', jumlah:0 });
    rabEditorDirty = true;
    renderRab(items);
    const inp = document.querySelector(`#rabHost tr.rab-sub[data-rab-id="${subId}"] input[data-field="uraian"]`);
    if (inp) inp.focus();
  });

  const btnSimpanRab = $('btnSimpanRab');
  if (btnSimpanRab) btnSimpanRab.addEventListener('click', saveRabToTarget);
  const btnBatalRab = $('btnBatalRab');
  if (btnBatalRab) btnBatalRab.addEventListener('click', () => closeRabEditor(false));

  const listHost = $('rabBjList');
  if (listHost) listHost.addEventListener('click', e => {
    const bCreate = e.target.closest('[data-rab-create]');
    if (bCreate){ openRabEditor(bCreate.dataset.rabCreate); return; }
    const bView = e.target.closest('[data-rab-view]');
    if (bView){ openRabEditor(bView.dataset.rabView); return; }
    const bDel = e.target.closest('[data-rab-del]');
    if (bDel){ deleteRabOf(bDel.dataset.rabDel); return; }
    const bCetak = e.target.closest('[data-rab-cetak]');
    if (bCetak){ cetakRab(bCetak.dataset.rabCetak); return; }
  });

  document.addEventListener('results-changed', () => {
    renderRabBjList();
    if (rabEditorTarget){
      const r = savedResults.find(x => x.id === rabEditorTarget);
      if (!r || !r.fields?.rab || !r.fields.rab.length){
        closeRabEditor(true);
      }
    }
  });

  document.addEventListener('open-rab', e => {
    if (e.detail) openRabEditor(e.detail);
  });
}
