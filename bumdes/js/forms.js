/* ============================================================
   BUMDes v24.5 — forms.js
   5 modal forms · cascade 3-step (Siklus-first) · perhitungan card
   v24.5 PATCH 2: autoFillFromSiklus clear on empty
   ============================================================ */

import { Fmt, DT, Store, Calc, IDGen, trim } from './core.js';
import { Modal, fld, petugasOptions } from './ui.js';
import { pushSave } from './api.js';

/* ============ CURRENCY INPUT ============ */
export function setupCurrencyInput(el) {
  if (!el) return;
  el.setAttribute('type', 'text');
  el.setAttribute('inputmode', 'numeric');
  el.setAttribute('autocomplete', 'off');
  el.addEventListener('input', (e) => {
    const oldVal = e.target.value;
    const cursorPos = e.target.selectionStart;
    const digits = oldVal.replace(/\D/g, '');
    if (!digits) { e.target.value = ''; return; }
    const num = +digits;
    const formatted = new Intl.NumberFormat('id-ID').format(num);
    if (formatted !== oldVal) {
      e.target.value = formatted;
      const digitsBeforeCursor = oldVal.slice(0, cursorPos).replace(/\D/g, '').length;
      let newPos = 0, count = 0;
      for (let i = 0; i < formatted.length && count < digitsBeforeCursor; i++) {
        if (/\d/.test(formatted[i])) count++;
        newPos = i + 1;
      }
      try { e.target.setSelectionRange(newPos, newPos); } catch(err) {}
    }
  });
  el.addEventListener('focus', () => { if (el.value === '0') el.value = ''; });
  el.addEventListener('blur', () => { if (!el.value || el.value === '') el.value = '0'; });
}

export function readCurrency(id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  return +(el.value.replace(/\D/g, '')) || 0;
}

/* ============ FORM: PETUGAS ============ */
export function showModalFormPetugas(kode) {
  const isEdit = !!kode;
  const p = isEdit ? Store.data.petugas.find(x => x.kode === kode) : null;
  const nextKode = IDGen.petugas();
  const body = `<div class="form-grid">
    ${fld('Kode', `<input id="m_ptg_kode" value="${Fmt.escape(p ? p.kode : nextKode)}" readonly>`)}
    ${fld('Nama', `<input id="m_ptg_nama" value="${Fmt.escape(p ? p.nama : '')}">`)}
    ${fld('Wilayah', `<input id="m_ptg_wilayah" value="${Fmt.escape(p ? (p.wilayah || '') : '')}">`)}
    ${fld('No HP', `<input id="m_ptg_hp" value="${Fmt.escape(p ? (p.hp || '') : '')}">`)}
    ${fld('Status', `<select id="m_ptg_aktif"><option value="true" ${(!p || p.aktif !== false) ? 'selected' : ''}>Aktif</option><option value="false" ${(p && p.aktif === false) ? 'selected' : ''}>Nonaktif</option></select>`)}
  </div>`;
  Modal.open({
    title: isEdit ? '✏️ Edit Petugas' : '➕ Tambah Petugas', body,
    onSubmit: async () => {
      const nama = trim(document.getElementById('m_ptg_nama').value);
      if (!nama) { alert('Nama wajib diisi.'); return false; }
      const data = { kode: p ? p.kode : nextKode, nama,
        wilayah: trim(document.getElementById('m_ptg_wilayah').value),
        hp: trim(document.getElementById('m_ptg_hp').value),
        aktif: document.getElementById('m_ptg_aktif').value === 'true' };
      const res = await pushSave('petugas', data);
      return res.ok !== false || res.queued;
    }
  });
}

/* ============ FORM: NASABAH ============ */
export function showModalFormNasabah(id) {
  const isEdit = !!id;
  const n = isEdit ? Store.data.nasabah.find(x => x.id === id) : null;
  const nextId = IDGen.nasabah();
  const ptgOpts = petugasOptions(n ? n.petugasDaftar : '');
  const body = `<div class="form-grid">
    ${fld('ID', `<input id="m_ns_id" value="${Fmt.escape(n ? n.id : nextId)}" readonly>`)}
    ${fld('Nama', `<input id="m_ns_nama" value="${Fmt.escape(n ? n.nama : '')}">`)}
    ${fld('NIK', `<input id="m_ns_nik" value="${Fmt.escape(n ? (n.nik || '') : '')}">`)}
    ${fld('Kelompok', `<input id="m_ns_kelompok" value="${Fmt.escape(n ? (n.kelompok || '') : '')}">`)}
    ${fld('No HP', `<input id="m_ns_hp" value="${Fmt.escape(n ? (n.hp || '') : '')}">`)}
    ${fld('Tgl Daftar', `<input type="date" id="m_ns_tglDaftar" value="${n ? n.tglDaftar : DT.todayISO()}">`)}
    ${fld('Alamat', `<input id="m_ns_alamat" value="${Fmt.escape(n ? (n.alamat || '') : '')}">`)}
    ${fld('Petugas Daftar', `<select id="m_ns_petugasDaftar"><option value="">-- Pilih --</option>${ptgOpts}</select>`)}
  </div>`;
  Modal.open({
    title: isEdit ? '✏️ Edit Nasabah' : '➕ Tambah Nasabah', body,
    onSubmit: async () => {
      const nama = trim(document.getElementById('m_ns_nama').value);
      if (!nama) { alert('Nama wajib diisi.'); return false; }
      const petugasDaftar = document.getElementById('m_ns_petugasDaftar').value;
      if (!petugasDaftar) { alert('Petugas pendaftar wajib dipilih.'); return false; }
      const data = { id: n ? n.id : nextId, nama,
        nik: trim(document.getElementById('m_ns_nik').value),
        kelompok: trim(document.getElementById('m_ns_kelompok').value),
        hp: trim(document.getElementById('m_ns_hp').value),
        alamat: trim(document.getElementById('m_ns_alamat').value),
        tglDaftar: document.getElementById('m_ns_tglDaftar').value,
        petugasDaftar };
      const res = await pushSave('nasabah', data);
      return res.ok !== false || res.queued;
    }
  });
}

/* ============ FORM: PINJAMAN ============ */
export function showModalFormPinjaman(no) {
  const isEdit = !!no;
  const p = isEdit ? Store.data.pinjaman.find(x => x.no === no) : null;
  const nsOpts = Store.data.nasabah.map(n => `<option value="${Fmt.escape(n.id)}" ${p && p.idNasabah === n.id ? 'selected' : ''}>${Fmt.escape(n.id + ' - ' + n.nama)}</option>`).join('');
  const ptgOpts1 = petugasOptions(p ? p.petugasPencairan : '');
  const ptgOpts2 = petugasOptions(p ? p.petugasPJ : '');
  const nextNo = IDGen.pinjaman(DT.today().getFullYear());
  const body = `<div class="form-grid">
    ${fld('No Pinjaman', `<input id="m_pj_no" value="${Fmt.escape(p ? p.no : nextNo)}" readonly>`)}
    ${fld('Nasabah', `<select id="m_pj_nasabah"><option value="">-- Pilih --</option>${nsOpts}</select>`)}
    ${fld('Plafon', `<input type="text" id="m_pj_plafon" inputmode="numeric" value="${p ? Fmt.num(p.plafon) : '0'}">`)}
    ${fld('Tenor (bulan)', `<input type="number" id="m_pj_tenor" value="${p ? p.tenor : 12}" min="1">`)}
    ${fld('Bunga (%/bulan)', `<input type="number" id="m_pj_bunga" value="${p ? p.bunga : 1.5}" step="0.01" min="0">`)}
    ${fld('Denda (/bulan)', `<input type="text" id="m_pj_denda" inputmode="numeric" value="${p ? Fmt.num(p.denda) : '10.000'}">`)}
    ${fld('Tgl Pencairan', `<input type="date" id="m_pj_tglPencairan" value="${p ? p.tglPencairan : DT.todayISO()}">`)}
    ${fld('Status', `<select id="m_pj_status"><option value="Disetujui" ${(!p || p.status === 'Disetujui') ? 'selected' : ''}>Disetujui</option><option value="Lunas" ${(p && p.status === 'Lunas') ? 'selected' : ''}>Lunas</option></select>`)}
    ${fld('Petugas Pencairan', `<select id="m_pj_petugasPencairan"><option value="">-- Pilih --</option>${ptgOpts1}</select>`)}
    ${fld('Petugas PJ', `<select id="m_pj_petugasPJ"><option value="">-- Pilih --</option>${ptgOpts2}</select>`)}
  </div>`;
  Modal.open({
    title: isEdit ? '✏️ Edit Pinjaman' : '➕ Tambah Pinjaman', body,
    onSubmit: async () => {
      const idNasabah = document.getElementById('m_pj_nasabah').value;
      if (!idNasabah) { alert('Pilih nasabah.'); return false; }
      const petugasPencairan = document.getElementById('m_pj_petugasPencairan').value;
      const petugasPJ = document.getElementById('m_pj_petugasPJ').value;
      if (!petugasPencairan) { alert('Petugas pencairan wajib dipilih.'); return false; }
      if (!petugasPJ) { alert('Petugas PJ wajib dipilih.'); return false; }
      const tglPencairan = document.getElementById('m_pj_tglPencairan').value;
      if (!tglPencairan) { alert('Tgl pencairan wajib diisi.'); return false; }
      const data = {
        no: p ? p.no : IDGen.pinjaman(new Date(tglPencairan).getFullYear()),
        idNasabah,
        plafon: readCurrency('m_pj_plafon'),
        tenor: +document.getElementById('m_pj_tenor').value || 12,
        bunga: +document.getElementById('m_pj_bunga').value || 0,
        denda: readCurrency('m_pj_denda'),
        tglPencairan,
        status: document.getElementById('m_pj_status').value,
        petugasPencairan, petugasPJ
      };
      if (data.plafon <= 0) { alert('Plafon harus > 0.'); return false; }
      const res = await pushSave('pinjaman', data);
      return res.ok !== false || res.queued;
    }
  });
  setTimeout(() => {
    setupCurrencyInput(document.getElementById('m_pj_plafon'));
    setupCurrencyInput(document.getElementById('m_pj_denda'));
  }, 50);
}

/* ============ HELPERS: PEMBAYARAN ============ */
function populatePinjamanOptions(idNasabah) {
  const selPinjaman = document.getElementById('m_pb_noPj');
  const selSiklus = document.getElementById('m_pb_siklus');
  if (!selPinjaman) return;

  if (!idNasabah) {
    selPinjaman.innerHTML = '<option value="">-- Pilih Nasabah dulu --</option>';
    selPinjaman.disabled = true;
    if (selSiklus) {
      selSiklus.innerHTML = '<option value="">-- Pilih Pinjaman dulu --</option>';
      selSiklus.disabled = true;
    }
    renderPerhitunganCard(null, 0);
    return;
  }

  const pinjamans = Store.data.pinjaman.filter(p => p.idNasabah === idNasabah && p.status === 'Disetujui');
  if (pinjamans.length === 0) {
    selPinjaman.innerHTML = '<option value="">-- Tidak ada pinjaman aktif --</option>';
    selPinjaman.disabled = true;
    if (selSiklus) {
      selSiklus.innerHTML = '<option value="">-- Pilih Pinjaman dulu --</option>';
      selSiklus.disabled = true;
    }
    renderPerhitunganCard(null, 0);
    return;
  }

  selPinjaman.innerHTML = '<option value="">-- Pilih Pinjaman --</option>' +
    pinjamans.map(p => {
      const sum = Calc.summary(p, DT.today());
      return `<option value="${Fmt.escape(p.no)}">${Fmt.escape(p.no)} — Sisa Rp ${Fmt.num(sum.sisaPokok)} — ${p.tenor} bln</option>`;
    }).join('');
  selPinjaman.disabled = false;
  if (selSiklus) {
    selSiklus.innerHTML = '<option value="">-- Pilih Pinjaman dulu --</option>';
    selSiklus.disabled = true;
  }
  renderPerhitunganCard(null, 0);
}

function populateSiklusOptions(noPj) {
  const sel = document.getElementById('m_pb_siklus');
  if (!sel) return;
  if (!noPj) {
    sel.innerHTML = '<option value="">-- Pilih Pinjaman dulu --</option>';
    sel.disabled = true;
    renderPerhitunganCard(null, 0);
    return;
  }
  const pj = Calc.getPinjaman(noPj);
  if (!pj) return;
  const perBulan = Calc.statusPerBulan(pj, DT.today());
  const nextUnpaid = perBulan.find(b => b.kurang > 0);

  let opts = '<option value="">-- Pilih Siklus --</option>';
  for (const b of perBulan) {
    const isLunas = b.kurang <= 0;
    const disabled = isLunas ? 'disabled' : '';
    const selected = (nextUnpaid && b.siklus === nextUnpaid.siklus) ? 'selected' : '';
    const extra = b.siklus === 1 ? ' (no denda)' : '';
    const bungaToPay = b.isFuture ? b.wajib : b.bungaTerutang;
    const dendaToPay = b.dendaAktif;
    const dendaInfo = dendaToPay > 0 ? ` + Denda ${Fmt.rp(dendaToPay)}` : '';
    const prepayTag = b.isFuture && b.kurang > 0 ? ' [prepay]' : '';
    opts += `<option value="${b.siklus}" data-bunga="${bungaToPay}" data-denda="${dendaToPay}" ${selected} ${disabled}>Bulan ke-${b.siklus} (${Fmt.date(b.tglJT)}) — ${b.status}${extra}${prepayTag} — Bunga ${Fmt.rp(bungaToPay)}${dendaInfo}</option>`;
  }
  sel.innerHTML = opts;
  sel.disabled = false;

  if (nextUnpaid) {
    autoFillFromSiklus();
    renderPerhitunganCard(noPj, nextUnpaid.siklus);
  } else {
    renderPerhitunganCard(noPj, 0);
  }
}

// v24.5 PATCH 2: clear stale values when placeholder / no selection
function autoFillFromSiklus() {
  const sel = document.getElementById('m_pb_siklus');
  if (!sel || sel.disabled) return;
  const opt = sel.options[sel.selectedIndex];
  const bungaEl = document.getElementById('m_pb_bunga');
  const dendaEl = document.getElementById('m_pb_denda');
  if (!opt || !opt.value) {
    if (bungaEl && bungaEl.readOnly) bungaEl.value = '0';
    if (dendaEl && dendaEl.readOnly) dendaEl.value = '0';
    return;
  }
  const bunga = +opt.dataset.bunga || 0;
  const denda = +opt.dataset.denda || 0;
  if (bungaEl && bungaEl.readOnly) bungaEl.value = Fmt.num(bunga);
  if (dendaEl && dendaEl.readOnly) dendaEl.value = Fmt.num(denda);
}

function renderPerhitunganCard(noPj, siklusNo) {
  const container = document.getElementById('m_pb_perhitungan');
  if (!container) return;

  if (!noPj) { container.innerHTML = ''; return; }

  const pj = Calc.getPinjaman(noPj);
  if (!pj) { container.innerHTML = ''; return; }

  const ns = Calc.getNasabah(pj.idNasabah);
  const sum = Calc.summary(pj, DT.today());
  const sisaPokokNow = Calc.sisaPokokNow(pj);
  const pelunasan = sisaPokokNow + sum.totalTagihan;

  let siklusHtml = '';
  if (siklusNo) {
    const perBulan = Calc.statusPerBulan(pj, DT.today());
    const b = perBulan.find(x => x.siklus === siklusNo);
    if (b) {
      const bungaToPay = b.isFuture ? b.wajib : b.bungaTerutang;
      const dendaToPay = b.dendaAktif;
      const totalToPay = bungaToPay + dendaToPay;

      siklusHtml = `
        <hr style="border:none;border-top:1px dotted #ccc;margin:8px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <b style="color:#1e4d8f;font-size:13px">📋 Bulan ke-${b.siklus}</b>
          <span class="badge ${Calc.statusBadge(b.status)}">${b.status}</span>
        </div>
        <div class="info-row"><span>JT</span><b>${Fmt.date(b.tglJT)}</b></div>
        <div class="info-row"><span>Grace sampai</span><b>${Fmt.date(b.endOfMonth)}</b></div>
        ${b.telatBulan > 0 ? `<div class="info-row"><span>Telat</span><b style="color:#dc3545">${b.telatBulan} bulan</b></div>` : ''}
        <div class="info-row"><span>Wajib Bunga</span><b>${Fmt.rp(b.wajib)}</b></div>
        <div class="info-row"><span>Dibayar</span><b>${Fmt.rp(b.dibayar)}</b></div>
        <div class="info-row"><span>Kurang</span><b>${Fmt.rp(b.kurang)}</b></div>
        <div class="info-row"><span>Denda Aktif</span><b style="color:#dc3545">${Fmt.rp(b.dendaAktif)}</b></div>
        ${b.isFuture && b.kurang > 0 ? '<div style="background:#fff8e1;padding:6px 8px;border-radius:4px;font-size:11px;margin:6px 0">💡 <b>Prepay</b> — belum JT, denda = 0</div>' : ''}
        <div class="info-row" style="background:#fff3cd;padding:6px 8px;margin:6px -8px;border-radius:4px;font-weight:700">
          <span>TOTAL DIBAYAR</span><b>${Fmt.rp(totalToPay)}</b>
        </div>
      `;
    }
  }

  container.innerHTML = `
    <div style="background:#f0f8ff;border-left:4px solid #1e4d8f;border-radius:8px;padding:12px;font-size:12px;margin:12px 0">
      <div style="font-weight:700;color:#1e4d8f;margin-bottom:6px;font-size:13px">📋 PERHITUNGAN</div>
      <div class="info-row"><span>Nasabah</span><b>${Fmt.escape(ns?.nama || '-')} (${pj.idNasabah})</b></div>
      <div class="info-row"><span>Pinjaman</span><b>${Fmt.escape(pj.no)}</b></div>
      <div class="info-row"><span>Plafon</span><b>${Fmt.rp(pj.plafon)}</b></div>
      <div class="info-row"><span>Tenor</span><b>${pj.tenor} bln</b></div>
      <div class="info-row"><span>Bunga</span><b>${Fmt.dec(pj.bunga)}%/bln</b></div>
      <div class="info-row"><span>Denda</span><b>${Fmt.rp(pj.denda)}/bln</b></div>
      ${siklusHtml}
      <hr style="border:none;border-top:1px dotted #ccc;margin:8px 0">
      <div class="info-row"><span>Sisa Pokok saat ini</span><b>${Fmt.rp(sisaPokokNow)}</b></div>
      <div class="info-row"><span>Total Tagihan (semua siklus)</span><b>${Fmt.rp(sum.totalTagihan)}</b></div>
      <div class="info-row" style="background:#e8f5e9;padding:6px 8px;margin:6px -8px;border-radius:4px;font-weight:700">
        <span>💰 PELUNASAN</span><b style="color:#28a745;font-size:13px">${Fmt.rp(pelunasan)}</b>
      </div>
    </div>
  `;
}

/* ============ FORM: PEMBAYARAN (cascade 3-step) ============ */
export function showModalFormPembayaran(id) {
  const isEdit = !!id;
  const pb = isEdit ? Store.data.pembayaran.find(x => x.id === id) : null;

  const nasabahOpts = Store.data.nasabah.map(n =>
    `<option value="${Fmt.escape(n.id)}">${Fmt.escape(n.id + ' - ' + n.nama)}</option>`
  ).join('');
  const ptgOpts = petugasOptions(pb ? pb.petugas : '');

  const bungaReadonly = !isEdit;
  const bungaStyle = isEdit ? '' : 'background:#f5f5f5;cursor:not-allowed;color:#1e4d8f;font-weight:700;';
  const dendaStyle = isEdit ? '' : 'background:#f5f5f5;cursor:not-allowed;color:#dc3545;font-weight:700;';

  let cascadeHtml;
  if (isEdit) {
    const pj = Calc.getPinjaman(pb.noPj);
    const ns = pj ? Calc.getNasabah(pj.idNasabah) : null;
    const siklusDisplay = pb.siklus > 0 ? `Bulan ke-${pb.siklus}` : 'Semua (FIFO)';
    cascadeHtml = `<div class="form-grid">
      ${fld('Nasabah', `<input value="${Fmt.escape(ns ? ns.id + ' - ' + ns.nama : '-')}" readonly>`)}
      ${fld('Pinjaman', `<input value="${Fmt.escape(pb.noPj)}" readonly>`)}
      ${fld('Siklus', `<input value="${siklusDisplay}" readonly>`)}
    </div>`;
  } else {
    cascadeHtml = `<div class="form-grid" style="grid-template-columns:1fr">
      <div class="fld"><label>1. 👤 Pilih Nasabah</label><select id="m_pb_nasabah"><option value="">-- Pilih Nasabah --</option>${nasabahOpts}</select></div>
      <div class="fld"><label>2. 📝 Pilih Pinjaman</label><select id="m_pb_noPj" disabled><option value="">-- Pilih Nasabah dulu --</option></select></div>
      <div class="fld"><label>3. 📅 Pilih Siklus</label><select id="m_pb_siklus" disabled><option value="">-- Pilih Pinjaman dulu --</option></select></div>
    </div>`;
  }

  const body = `
    ${cascadeHtml}
    <div id="m_pb_perhitungan"></div>
    <div class="form-grid">
      ${fld('Tanggal', `<input type="date" id="m_pb_tgl" value="${pb ? pb.tgl : DT.todayISO()}">`)}
      ${fld('Petugas', `<select id="m_pb_petugas"><option value="">-- Pilih --</option>${ptgOpts}</select>`)}
      ${fld('Pokok', `<input type="text" id="m_pb_pokok" inputmode="numeric" value="${pb ? Fmt.num(pb.pokok) : '0'}">`)}
      ${fld('Bunga', `<input type="text" id="m_pb_bunga" inputmode="numeric" ${bungaReadonly ? 'readonly' : ''} style="${bungaStyle}" value="${pb ? Fmt.num(pb.bunga) : '0'}">`)}
      ${fld('Denda', `<input type="text" id="m_pb_denda" inputmode="numeric" ${bungaReadonly ? 'readonly' : ''} style="${dendaStyle}" value="${pb ? Fmt.num(pb.denda) : '0'}">`)}
    </div>
  `;

  Modal.open({
    title: isEdit ? '✏️ Edit Pembayaran' : '➕ Tambah Pembayaran', body,
    onSubmit: async () => {
      const noPj = isEdit ? pb.noPj : document.getElementById('m_pb_noPj').value;
      if (!noPj) { alert('Pilih pinjaman.'); return false; }
      const tgl = document.getElementById('m_pb_tgl').value;
      if (!tgl) { alert('Tanggal wajib diisi.'); return false; }
      const petugas = document.getElementById('m_pb_petugas').value;
      if (!petugas) { alert('Pilih petugas.'); return false; }

      let siklusVal;
      if (isEdit) {
        siklusVal = +pb.siklus || 0;
      } else {
        siklusVal = +document.getElementById('m_pb_siklus').value || 0;
        if (siklusVal === 0) { alert('Pilih siklus dulu.'); return false; }
      }

      const data = {
        id: pb ? pb.id : IDGen.pembayaran(),
        noPj, tgl, petugas,
        pokok: readCurrency('m_pb_pokok'),
        bunga: readCurrency('m_pb_bunga'),
        denda: readCurrency('m_pb_denda'),
        siklus: siklusVal
      };
      if (data.pokok + data.bunga + data.denda <= 0) { alert('Total pembayaran harus > 0.'); return false; }
      const res = await pushSave('pembayaran', data);
      return res.ok !== false || res.queued;
    }
  });

  setTimeout(() => {
    setupCurrencyInput(document.getElementById('m_pb_pokok'));
    if (isEdit) {
      setupCurrencyInput(document.getElementById('m_pb_bunga'));
      setupCurrencyInput(document.getElementById('m_pb_denda'));
      renderPerhitunganCard(pb.noPj, +pb.siklus || 0);
    } else {
      const selNasabah = document.getElementById('m_pb_nasabah');
      const selPinjaman = document.getElementById('m_pb_noPj');
      const selSiklus = document.getElementById('m_pb_siklus');

      if (selNasabah) {
        selNasabah.addEventListener('change', () => {
          populatePinjamanOptions(selNasabah.value);
        });
      }
      if (selPinjaman) {
        selPinjaman.addEventListener('change', () => {
          populateSiklusOptions(selPinjaman.value);
        });
      }
      if (selSiklus) {
        selSiklus.addEventListener('change', () => {
          autoFillFromSiklus();
          const noPj = selPinjaman ? selPinjaman.value : '';
          const siklusNo = +selSiklus.value || 0;
          renderPerhitunganCard(noPj, siklusNo);
        });
      }
    }
  }, 50);
}

/* ============ RIWAYAT BULAN ============ */
export function showRiwayatBulan(noPj, siklusNo) {
  const p = Calc.getPinjaman(noPj); if (!p) return;
  const perBulan = Calc.statusPerBulan(p, DT.today());
  const b = perBulan.find(x => x.siklus === siklusNo); if (!b) return;
  const payRows = (b.payments || []).map(pay => {
    const pt = Calc.getPetugas(pay.petugas);
    const directTag = pay.direct ? ' <span class="badge b-info">direct</span>' : '';
    return `<tr><td>${Fmt.date(pay.tgl)}</td><td class="num">${Fmt.rp(pay.nominal)}</td><td>${Fmt.escape(pt ? (pt.kode + ' - ' + pt.nama) : (pay.petugas || '-'))}${directTag}</td></tr>`;
  }).join('');
  const body = `<div class="info-box"><b>${Fmt.escape(noPj)} — Bulan ke-${siklusNo}</b>${siklusNo === 1 ? ' <span class="badge b-info">no denda</span>' : ''}<br>
    Tgl JT: <b>${Fmt.date(b.tglJT)}</b> · Grace period sampai: <b>${Fmt.date(b.endOfMonth)}</b><br>
    Wajib: <b>${Fmt.rp(b.wajib)}</b> · Dibayar: <b>${Fmt.rp(b.dibayar)}</b> · Kurang: <b>${Fmt.rp(b.kurang)}</b><br>
    Status: <span class="badge ${Calc.statusBadge(b.status)}">${b.status}</span>
    ${b.tglLunas ? ` · Lunas: ${Fmt.date(b.tglLunas)}${b.telatBulan > 0 ? ` (telat ${b.telatBulan} bulan)` : ''}` : ''}
    ${b.dendaAktif > 0 ? ` · Denda: ${Fmt.rp(b.dendaAktif)}` : ''}</div>
    ${payRows ? `<table style="width:100%;border-collapse:collapse;font-size:12px">
      <thead><tr><th>Tgl</th><th class="num">Nominal Bunga</th><th>Petugas</th></tr></thead>
      <tbody>${payRows}</tbody></table>` : '<p class="text-muted">Belum ada pembayaran bunga untuk bulan ini.</p>'}`;
  Modal.open({ title: '🧾 Riwayat Pembayaran Bulan', body, onSubmit: null });
}
