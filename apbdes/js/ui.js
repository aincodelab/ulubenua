/* ============================================================
   UI: badge sinkron, tombol edit, hasil list
   ============================================================ */
import { $, setStatus } from './utils.js';
import { savedResults, editingId, renderResultsList, activeResults } from './results.js';

export function updateSyncBadge(){
  const dot = $('syncDot');
  const label = $('syncLabel');
  if (!dot || !label) return;
  const dirty = savedResults.filter(r => r._crud && r._crud !== 'synced').length;
  if (dirty > 0){
    dot.classList.add('dirty');
    label.textContent = `${dirty} belum sinkron`;
  } else {
    dot.classList.remove('dirty');
    label.textContent = 'Tersinkron';
  }
}

export function updateEditUI(page){
  const btn = $('btnSaveResult');
  const cancel = $('btnCancelEdit');
  const rabBtn = $('btnBuatRab');
  const hint = $('editHint');
  if (!btn) return;

  if (editingId){
    btn.textContent = '💾 Simpan Perubahan (' + editingId + ')';
    if (cancel) cancel.hidden = false;
    if (hint) hint.textContent = 'Mode edit: ' + editingId;
  } else {
    btn.textContent = '＋ Simpan Hasil';
    if (cancel) cancel.hidden = true;
    if (hint) hint.textContent = '';
  }

  if (rabBtn){
    const isBelanja = page === 'belanja';
    rabBtn.hidden = !isBelanja;
    if (isBelanja){
      const targetId = editingId || null;
      rabBtn.disabled = !targetId;
      rabBtn.title = targetId ? 'Buat/ubah RAB untuk ' + targetId
                              : 'Simpan hasil Belanja dulu untuk membuat RAB';
      if (!targetId && hint) hint.textContent = 'Simpan hasil Belanja dulu untuk membuat RAB.';
    }
  }
}

/* Versi baru: tanpa tabel summaryTable */
export function updateSummary(page){
  const tag = $('resultStateTag');
  if (tag) tag.textContent = { pendapatan:'PD', belanja:'BJ', penerimaan:'BR', pengeluaran:'BL' }[page] || '—';
}

export function refreshResultsUI(page){
  renderResultsList(page);
  updateEditUI(page);
  updateSyncBadge();
  const hint = $('resultsHint');
  if (hint){
    const n = activeResults().filter(r => r.page === page).length;
    hint.textContent = n ? `${n} hasil untuk tahun ini` : '';
  }
}
