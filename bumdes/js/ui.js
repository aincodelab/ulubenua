/* ============================================================
   BUMDes v24.5 — ui.js
   Menu (5 group collapsible) · Modal (async) · Pager · Tables
   UI (12 tab renderers) · Print
   ============================================================ */

import {
  CONFIG, Fmt, DT, Store, Calc, UIState,
  formatPeriodLabel, formatPeriodCode, isMobile, trim, MONTH_NAMES
} from './core.js';

/* ============ HELPERS ============ */
export const fld = (label, html) => `<div class="fld"><label>${label}</label>${html}</div>`;

export function petugasOptions(sel = '') {
  return (Store.data.petugas || []).filter(p => p.aktif !== false || p.kode === sel)
    .map(p => `<option value="${Fmt.escape(p.kode)}" ${sel === p.kode ? 'selected' : ''}>${Fmt.escape(p.kode + ' - ' + p.nama + (p.aktif === false ? ' (Nonaktif)' : ''))}</option>`).join('');
}

export function sortRows(rows, columns, sort) {
  if (!sort || !sort.col) return rows;
  const col = columns.find(c => (c.sortKey || c.label) === sort.col);
  if (!col) return rows;
  const get = col.sortValue || col.value;
  const dir = sort.dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = get(a), bv = get(b);
    if (av == null || av === '') return dir;
    if (bv == null || bv === '') return -dir;
    if (typeof av === 'string' && typeof bv === 'string')
      return av.localeCompare(bv, 'id', { numeric: true }) * dir;
    return (av < bv ? -1 : av > bv ? 1 : 0) * dir;
  });
}

/* ============ PAGER ============ */
export const Pager = {
  DEFAULT_SIZE: 10,
  get(key) { if (!UIState.pages[key]) UIState.pages[key] = { page: 1, size: this.DEFAULT_SIZE }; return UIState.pages[key]; },
  slice(key, arr) {
    const st = this.get(key);
    const total = arr.length;
    const pages = Math.max(1, Math.ceil(total / st.size));
    if (st.page > pages) st.page = pages;
    if (st.page < 1) st.page = 1;
    const start = (st.page - 1) * st.size;
    const rows = arr.slice(start, start + st.size);
    return { rows, total, pages, page: st.page, start, end: Math.min(start + rows.length, total), size: st.size };
  },
  render(key, info) {
    if (info.total === 0) return '';
    const st = this.get(key);
    const btn = (p, label, disabled, extra='') => `<button class="pg-btn${disabled?' dis':''}${extra}" ${disabled?'disabled':''} data-action="goto-page" data-key="${key}" data-page="${p}">${label}</button>`;
    let nums = '';
    let s = Math.max(1, info.page - 2), e = Math.min(info.pages, s + 4);
    s = Math.max(1, e - 4);
    for (let i = s; i <= e; i++) nums += btn(i, i, false, i === info.page ? ' active' : '');
    return `<div class="pager no-print">
      <div class="pager-info">Menampilkan <b>${info.start + 1}–${info.end}</b> dari <b>${info.total}</b> data</div>
      <div class="pager-nav">${btn(1,'«',info.page===1)}${btn(info.page-1,'‹',info.page===1)}${nums}${btn(info.page+1,'›',info.page===info.pages)}${btn(info.pages,'»',info.page===info.pages)}</div>
      <select class="pg-size" data-change="set-page-size" data-key="${key}">${[5,10,25,50].map(n => `<option value="${n}" ${st.size===n?'selected':''}>${n} / hal</option>`).join('')}</select>
    </div>`;
  }
};

/* ============ MENU (v24.5: 5 group collapsible) ============ */
export const Menu = {
  isOpen() { return document.getElementById('sidebar').classList.contains('open'); },
  open() { document.getElementById('sidebar').classList.add('open'); document.getElementById('overlay').classList.add('open'); document.getElementById('hamburger').classList.add('active'); document.getElementById('hamburger').setAttribute('aria-expanded','true'); },
  close() { document.getElementById('sidebar').classList.remove('open'); document.getElementById('overlay').classList.remove('open'); document.getElementById('hamburger').classList.remove('active'); document.getElementById('hamburger').setAttribute('aria-expanded','false'); },
  toggle() { this.isOpen() ? this.close() : this.open(); },

  render() {
    const activeTab = UIState.activeTab;
    const collapsedGroups = UIState.collapsedGroups || {};
    const standalone = CONFIG.tabs.filter(t => !t.group);
    const grouped = CONFIG.tabs.filter(t => t.group);

    let html = '';
    standalone.forEach(t => {
      html += `<button data-action="switch-tab" data-tab="${t.id}" class="${activeTab === t.id ? 'active' : ''}"><span class="icon">${t.icon}</span><span class="label">${t.label}</span></button>`;
    });

    CONFIG.groups.forEach(g => {
      const items = grouped.filter(t => t.group === g.id);
      if (items.length === 0) return;
      const isCollapsed = !!collapsedGroups[g.id];
      const hasActive = items.some(t => t.id === activeTab);
      const groupClass = 'menu-group' + (isCollapsed ? ' collapsed' : '') + (hasActive ? ' has-active' : '');

      html += `<div class="${groupClass}">`;
      html += `<button class="menu-group-header" data-action="toggle-group" data-group="${g.id}" type="button">`;
      html += `<span class="group-icon">${g.icon}</span>`;
      html += `<span class="group-label">${Fmt.escape(g.label)}</span>`;
      html += `<span class="chevron">▼</span>`;
      html += `</button>`;
      html += `<div class="menu-group-items">`;
      items.forEach(t => {
        html += `<button data-action="switch-tab" data-tab="${t.id}" class="${activeTab === t.id ? 'active' : ''}"><span class="icon">${t.icon}</span><span class="label">${t.label}</span></button>`;
      });
      html += `</div></div>`;
    });

    document.getElementById('navMenu').innerHTML = html;
  }
};

/* ============ MODAL (v24.5: async submit) ============ */
export const Modal = {
  onSubmit: null,
  isOpen() { return document.getElementById('modalOverlay').classList.contains('open'); },
  open(opts) {
    const { title, body, submitLabel = '💾 Simpan', onSubmit } = opts;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = body;
    const sub = document.getElementById('modalSubmit');
    sub.textContent = submitLabel;
    sub.style.display = onSubmit ? '' : 'none';
    sub.disabled = false;
    this.onSubmit = onSubmit || null;
    document.getElementById('modalOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
    setTimeout(() => { const f = document.querySelector('#modalBody input:not([readonly]):not([disabled]), #modalBody select:not([disabled]), #modalBody textarea'); if (f) f.focus(); }, 60);
  },
  close() {
    document.getElementById('modalOverlay').classList.remove('open');
    document.body.style.overflow = '';
    this.onSubmit = null;
  },
  submit() {
    const onSubmit = this.onSubmit;
    if (!onSubmit) return this.close();
    const sub = document.getElementById('modalSubmit');
    const prevText = sub ? sub.textContent : '';
    if (sub) { sub.disabled = true; sub.textContent = '⏳ Menyimpan...'; }
    Promise.resolve()
      .then(() => onSubmit())
      .then(ok => {
        if (sub) { sub.disabled = false; sub.textContent = prevText; }
        if (ok !== false) this.close();
      })
      .catch(err => {
        if (sub) { sub.disabled = false; sub.textContent = prevText; }
        console.error(err);
        alert('Error: ' + err.message);
      });
  }
};

/* ============ RESPONSIVE TABLE ============ */
export function renderResponsiveTable(config) {
  if (isMobile()) return renderMobileList(config);
  return renderDesktopTable(config);
}

export function buildHeader(config) {
  const { tableKey, columns } = config;
  const sort = tableKey ? UIState.sorts[tableKey] : null;
  return columns.map(c => {
    const sortKey = c.sortKey || c.label;
    const isActive = sort && sort.col === sortKey;
    const arrow = isActive ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    const canSort = tableKey && (c.sortValue !== undefined || c.sortable !== false);
    const attrs = canSort ? ` data-sort="${tableKey}" data-col="${Fmt.escape(sortKey)}"` : '';
    const cls = (c.class || '') + (isActive ? ' sort-active' : '');
    return `<th class="${cls.trim()}"${attrs}${canSort ? ' style="cursor:pointer;user-select:none"' : ''}${c.title ? ` title="${Fmt.escape(c.title)}"` : ''}>${Fmt.escape(c.label)}${arrow}</th>`;
  }).join('');
}

export function renderDesktopTable(config) {
  const { rows, columns, actions, pagination, rowClass } = config;
  const thead = buildHeader(config);
  const hasActions = actions && actions.length > 0;
  const actionHeader = hasActions ? '<th class="aksi-col">Aksi</th>' : '';
  const tbody = rows.map(r => {
    const cls = rowClass ? rowClass(r) : '';
    const cells = columns.map(c => {
      const v = c.value(r);
      const content = c.html ? v : Fmt.escape(v);
      return `<td class="${c.class||''}">${content}</td>`;
    }).join('');
    let actionCells = '';
    if (hasActions) {
      const btns = actions.filter(a => !a.conditional || a.conditional(r)).map(a => {
        const dataAttrs = Object.entries(a.data ? a.data(r) : {}).map(([k,v]) => `data-${k}="${Fmt.escape(v)}"`).join(' ');
        const cls = a.danger ? 'btn-danger' : a.success ? 'btn-success' : 'btn-warn';
        const label = typeof a.label === 'function' ? a.label(r) : (a.label || '');
        return `<button class="btn btn-sm ${cls}" data-action="${a.action}" ${dataAttrs} title="${Fmt.escape(a.title || label)}">${a.icon}</button>`;
      }).join(' ');
      actionCells = `<td class="aksi-col">${btns}</td>`;
    }
    return `<tr class="${cls}">${cells}${actionCells}</tr>`;
  }).join('');
  return `<div class="table-wrap desktop-table"><table>
    <thead><tr>${thead}${actionHeader}</tr></thead>
    <tbody>${tbody || `<tr><td colspan="${columns.length + (hasActions?1:0)}" class="text-muted">Tidak ada data</td></tr>`}</tbody>
  </table></div>${pagination ? Pager.render(pagination.key, pagination.info) : ''}`;
}

export function renderMobileList(config) {
  const { tableKey, rows, rowKey, columns, actions, pagination, headerBadge, titleExtra, rowClass } = config;
  const sort = tableKey ? UIState.sorts[tableKey] : null;
  let sortBar = '';
  if (tableKey) {
    const sortableCols = columns.filter(c => c.sortValue !== undefined || c.sortable !== false);
    const opts = ['<option value="">Default</option>'].concat(
      sortableCols.flatMap(c => {
        const k = c.sortKey || c.label;
        const isAsc = sort && sort.col === k && sort.dir === 'asc';
        const isDesc = sort && sort.col === k && sort.dir === 'desc';
        return [
          `<option value="${Fmt.escape(k)}:asc" ${isAsc?'selected':''}>${Fmt.escape(c.label)} ↑</option>`,
          `<option value="${Fmt.escape(k)}:desc" ${isDesc?'selected':''}>${Fmt.escape(c.label)} ↓</option>`
        ];
      })
    ).join('');
    sortBar = `<div class="m-sort-bar no-print"><span>🔀 Urut:</span><select data-change="mobile-sort" data-table="${Fmt.escape(tableKey)}">${opts}</select></div>`;
  }
  const items = rows.map(r => {
    const key = rowKey(r);
    const isExpanded = !!UIState.expandedRows[key];
    const cls = rowClass ? rowClass(r) : '';
    const primaryCols = columns.filter(c => c.primary);
    const secondaryCols = columns.filter(c => !c.primary);
    const titleCol = primaryCols[0];
    const subtitleCol = primaryCols[1];
    const extraPrimaryCols = primaryCols.slice(2);
    const title = titleCol ? (titleCol.html ? titleCol.value(r) : Fmt.escape(titleCol.value(r))) : '';
    const subtitle = subtitleCol ? (subtitleCol.html ? subtitleCol.value(r) : Fmt.escape(subtitleCol.value(r))) : (titleExtra ? titleExtra(r) : '');
    const badge = headerBadge ? headerBadge(r) : '';
    const bodyRows = [...extraPrimaryCols, ...secondaryCols].map(c => {
      const v = c.value(r);
      const content = c.html ? v : Fmt.escape(v);
      return `<div class="m-row"><span class="m-label">${Fmt.escape(c.label)}</span><span class="m-value ${c.class||''}">${content}</span></div>`;
    }).join('');
    let actionButtons = '';
    if (actions && actions.length > 0) {
      const btns = actions.filter(a => !a.conditional || a.conditional(r)).map(a => {
        const dataAttrs = Object.entries(a.data ? a.data(r) : {}).map(([k,v]) => `data-${k}="${Fmt.escape(v)}"`).join(' ');
        const btnCls = a.danger ? 'btn-danger' : a.success ? 'btn-success' : a.action.startsWith('cetak') ? 'btn-warn' : '';
        const label = typeof a.label === 'function' ? a.label(r) : (a.label || '');
        return `<button class="btn ${btnCls}" data-action="${a.action}" ${dataAttrs}>${a.icon} ${Fmt.escape(label)}</button>`;
      }).join('');
      actionButtons = btns ? `<div class="m-actions">${btns}</div>` : '';
    }
    return `<div class="m-card ${cls} ${isExpanded?'expanded':''}" data-card-key="${Fmt.escape(key)}">
      <div class="m-card-header" data-action="toggle-card" data-key="${Fmt.escape(key)}">
        <div class="m-card-title">
          <div class="m-card-title-text">${title}${subtitle?`<small>${subtitle}</small>`:''}</div>
          ${badge ? `<div class="m-card-badge">${badge}</div>` : ''}
        </div>
        <div class="m-card-sub"><span class="m-card-chevron">▶</span></div>
      </div>
      <div class="m-card-body">${bodyRows}${actionButtons}</div>
    </div>`;
  }).join('');
  return `<div class="mobile-list">${sortBar}<div class="m-list">${items || '<div class="text-muted" style="padding:16px;text-align:center">Tidak ada data</div>'}</div>
    ${pagination ? Pager.render(pagination.key, pagination.info) : ''}</div>`;
}

/* ============ UI (12 tab renderers) ============ */
export const UI = {
  render() {
    this.renderHeader();
    Menu.render();
    this.renderActiveTab();
    this.updateSectionVisibility();
    this.updateSyncBar();
  },

  renderHeader() {
    const s = Store.data?.setting || { nama: '-' };
    document.getElementById('hdrNama').textContent = s.nama || 'BUMDes';
    document.getElementById('appTitle').textContent = '🏦 ' + (s.nama || 'BUMDes');
    document.getElementById('hdrInfo').textContent = '🗃️ ' + (Store.deviceId || 'DEV???');
  },

  renderMenu() { Menu.render(); },

  updateSyncBar() {
    const el = document.getElementById('syncInfo');
    if (!el) return;
    const parts = [];
    parts.push(Store.isOnline || navigator.onLine ? '🟢 Online' : '🔴 Offline');
    if (Store.lastSyncAt) {
      parts.push('Terakhir sync: ' + Fmt.dateTime(Store.lastSyncAt));
    } else {
      parts.push('Belum pernah sync');
    }
    const outbox = Store.data?._outbox?.length || 0;
    if (outbox > 0) parts.push('⚠️ ' + outbox + ' tertunda');
    el.textContent = parts.join(' · ');
  },

  renderActiveTab() {
    const today = DT.today();
    const tab = UIState.activeTab;
    const map = {
      dashboard: () => this.dashboard(today), setting: () => this.setting(),
      petugas: () => this.petugas(), nasabah: () => this.nasabah(),
      pinjaman: () => this.pinjaman(), siklus: () => this.siklus(today),
      pembayaran: () => this.pembayaran(), penagihan: () => this.penagihan(today),
      tunggakan: () => this.tunggakan(today), rekap: () => this.rekap(),
      laporan: () => this.laporan(today), 'lap-petugas': () => this.lapPetugas(today)
    };
    const fn = map[tab]; if (!fn) return;
    try { const el = document.getElementById('tab-' + tab); if (el) el.innerHTML = fn(); }
    catch (e) {
      console.error('Render error:', e);
      const el = document.getElementById('tab-' + tab);
      if (el) el.innerHTML = `<div class="card info-box danger"><b>Error:</b> ${Fmt.escape(e.message)}</div>`;
    }
  },

  updateSectionVisibility() {
    document.querySelectorAll('.section').forEach(el => el.classList.toggle('active', el.id === 'tab-' + UIState.activeTab));
  },

  dashboard(today) {
    const data = Store.data;
    const aktif = data.pinjaman.filter(p => p.status === 'Disetujui');
    const totalPinjaman = aktif.reduce((s, p) => s + p.plafon, 0);
    const totalPokokPaid = data.pembayaran.reduce((s, p) => s + (+p.pokok || 0), 0);
    const totalBungaPaid = data.pembayaran.reduce((s, p) => s + (+p.bunga || 0), 0);
    const totalDendaPaid = data.pembayaran.reduce((s, p) => s + (+p.denda || 0), 0);
    const outstanding = totalPinjaman - totalPokokPaid;
    let totBunga = 0, totDenda = 0, jumlahKena = 0;
    aktif.forEach(p => { const sum = Calc.summary(p, today); totBunga += sum.totalBungaTerutang; totDenda += sum.totalDendaAktif; if (sum.totalTagihan > 0) jumlahKena++; });
    return `<div class="card"><h2>📊 Dashboard</h2>
      <h3>Ringkasan Pinjaman</h3>
      <div class="stat-grid">
        <div class="stat"><div class="label">Total Pinjaman</div><div class="value">${Fmt.rp(totalPinjaman)}</div></div>
        <div class="stat ok"><div class="label">Pinjaman Aktif</div><div class="value">${aktif.length}</div></div>
        <div class="stat"><div class="label">Pokok Terbayar</div><div class="value">${Fmt.rp(totalPokokPaid)}</div></div>
        <div class="stat warn2"><div class="label">Outstanding Pokok</div><div class="value">${Fmt.rp(outstanding)}</div></div>
      </div>
      <h3>Penerimaan</h3>
      <div class="stat-grid">
        <div class="stat ok"><div class="label">Bunga Diterima</div><div class="value">${Fmt.rp(totalBungaPaid)}</div></div>
        <div class="stat ok"><div class="label">Denda Diterima</div><div class="value">${Fmt.rp(totalDendaPaid)}</div></div>
      </div>
      <h3>Tagihan Berjalan (grace: akhir bulan · Siklus 1 exempt denda)</h3>
      <div class="stat-grid">
        <div class="stat warn2"><div class="label">Bunga Tertunggak</div><div class="value">${Fmt.rp(totBunga)}</div></div>
        <div class="stat warn"><div class="label">Denda Tertunggak</div><div class="value">${Fmt.rp(totDenda)}</div></div>
        <div class="stat warn"><div class="label">Total Tagihan</div><div class="value">${Fmt.rp(totBunga + totDenda)}</div></div>
        <div class="stat warn"><div class="label">Pinjaman Kena</div><div class="value">${jumlahKena}</div></div>
      </div>
    </div>`;
  },

  setting() {
    const s = Store.data.setting;
    const outbox = Store.data._outbox?.length || 0;
    const lastMod = Store.data._lastMod || {};
    return `<div class="card"><h2>⚙️ Setting</h2>
      <div class="info-box">Profil BUMDes. Sync manual via tombol 🔄 di footer. Data tersimpan di IndexedDB (lokal).</div>
      <div class="form-row">
        <div><label>Nama BUMDes</label><input id="s_nama" value="${Fmt.escape(s.nama || '')}"></div>
        <div><label>Alamat</label><input id="s_alamat" value="${Fmt.escape(s.alamat || '')}"></div>
        <div><label>&nbsp;</label><button class="btn" data-action="save-setting">💾 Simpan</button></div>
      </div>
      <h3>ℹ️ Info Perangkat</h3>
      <div class="table-wrap"><table>
        <tr><td>Device ID</td><td><code>${Fmt.escape(Store.deviceId || '-')}</code></td></tr>
        <tr><td>App Version</td><td>v24.5</td></tr>
        <tr><td>Status Device</td><td><span class="badge ${Store.deviceToken ? 'b-lunas' : 'b-future'}">${Store.deviceToken ? 'Terdaftar' : 'Belum terdaftar'}</span></td></tr>
        <tr><td>Terakhir Sync</td><td>${Store.lastSyncAt ? Fmt.dateTime(Store.lastSyncAt) : '-'}</td></tr>
        <tr><td>Outbox Tertunda</td><td>${outbox > 0 ? `<b style="color:#fd7e14">${outbox} item</b>` : '0'}</td></tr>
        <tr><td>Storage</td><td>${Store.usingIDB ? '✅ IndexedDB' : '⚠️ localStorage (fallback)'}</td></tr>
        <tr><td>Mode</td><td>${isMobile() ? 'Mobile' : 'Desktop'}</td></tr>
        <tr><td>Modules</td><td>5 ES Modules (core/api/ui/forms/app)</td></tr>
      </table></div>
      <div class="info-box auto"><b>ℹ️</b> Sync: <b>manual only</b> (klik 🔄) · Load pertama: <b>auto</b> · Push: <b>auto</b> saat save/delete<br>
        <b>LastMod:</b> ${Object.keys(lastMod).length ? Object.keys(lastMod).join(', ') : '(belum sync)'}</div>
    </div>`;
  },

  petugas() {
    const columns = [
      { label: 'Kode', value: r => r.kode, primary: true },
      { label: 'Nama', value: r => r.nama, primary: true },
      { label: 'Status', value: r => r.aktif !== false ? '<span class="badge b-lunas">Aktif</span>' : '<span class="badge b-future">Nonaktif</span>', html: true, primary: true, sortValue: r => r.aktif === false ? 0 : 1 },
      { label: 'Wilayah', value: r => r.wilayah || '-' },
      { label: 'No HP', value: r => r.hp || '-' }
    ];
    const sorted = sortRows(Store.data.petugas, columns, UIState.sorts.petugas);
    const info = Pager.slice('petugas', sorted);
    return `<div class="card">
      <div class="card-head"><h2>🧑‍💼 Master Petugas</h2><button class="btn" data-action="add-petugas">➕ Tambah Petugas</button></div>
      <div class="info-box auto">Kode otomatis <b>PTG001</b>. Petugas dengan jejak tidak bisa dihapus — nonaktifkan saja.</div>
      ${renderResponsiveTable({
        tableKey: 'petugas', rows: info.rows, rowKey: r => 'petugas:' + r.kode,
        columns,
        actions: [
          { icon: '✏️', label: 'Edit', action: 'edit-petugas', data: r => ({ id: r.kode }), title: 'Edit petugas' },
          { icon: '🗑️', label: 'Hapus', action: 'del-petugas', data: r => ({ id: r.kode }), danger: true, title: 'Hapus petugas' }
        ],
        pagination: { key: 'petugas', info }
      })}
    </div>`;
  },

  nasabah() {
    const columns = [
      { label: 'ID', value: r => r.id, primary: true },
      { label: 'Nama', value: r => r.nama, primary: true },
      { label: 'Kelompok', value: r => r.kelompok || '-', primary: true },
      { label: 'NIK', value: r => r.nik || '-' },
      { label: 'Alamat', value: r => r.alamat || '-' },
      { label: 'No HP', value: r => r.hp || '-' },
      { label: 'Tgl Daftar', value: r => Fmt.date(r.tglDaftar), sortValue: r => DT.parse(r.tglDaftar)?.getTime() || 0 },
      { label: 'Petugas Daftar', value: r => { const pt = Calc.getPetugas(r.petugasDaftar); return pt ? pt.kode : '-'; } }
    ];
    const sorted = sortRows(Store.data.nasabah, columns, UIState.sorts.nasabah);
    const info = Pager.slice('nasabah', sorted);
    return `<div class="card">
      <div class="card-head"><h2>👥 Data Nasabah</h2><button class="btn" data-action="add-nasabah">➕ Tambah Nasabah</button></div>
      <div class="info-box auto">ID otomatis <b>NS001</b>. Petugas pendaftar <b>wajib</b> untuk audit trail.</div>
      ${renderResponsiveTable({
        tableKey: 'nasabah', rows: info.rows, rowKey: r => 'nasabah:' + r.id,
        columns,
        actions: [
          { icon: '✏️', label: 'Edit', action: 'edit-nasabah', data: r => ({ id: r.id }) },
          { icon: '🗑️', label: 'Hapus', action: 'del-nasabah', data: r => ({ id: r.id }), danger: true }
        ],
        pagination: { key: 'nasabah', info }
      })}
    </div>`;
  },

  pinjaman() {
    const columns = [
      { label: 'No', value: r => r.no, primary: true },
      { label: 'Nasabah', value: r => { const ns = Calc.getNasabah(r.idNasabah); return ns ? ns.nama : r.idNasabah; }, primary: true },
      { label: 'Plafon', value: r => Fmt.rp(r.plafon), primary: true, class: 'num', sortValue: r => r.plafon },
      { label: 'Sisa Pokok', value: r => Fmt.rp(Calc.sisaPokokNow(r)), primary: true, class: 'num', sortValue: r => Calc.sisaPokokNow(r) },
      { label: 'Status', value: r => { const sum = Calc.summary(r, DT.today()); const b = sum.sisaPokok === 0 && sum.totalTagihan === 0 ? 'b-lunas' : 'b-info'; return `<span class="badge ${b}">${r.status}</span>`; }, html: true, primary: true, sortValue: r => r.status },
      { label: 'Tgl Pencairan', value: r => Fmt.date(r.tglPencairan), sortValue: r => DT.parse(r.tglPencairan)?.getTime() || 0 },
      { label: 'Tenor', value: r => r.tenor + ' bulan', class: 'num', sortValue: r => r.tenor },
      { label: 'Bunga', value: r => Fmt.dec(r.bunga) + '%/bulan', class: 'num', sortValue: r => r.bunga },
      { label: 'Denda', value: r => Fmt.rp(r.denda) + '/bulan', class: 'num', sortValue: r => r.denda },
      { label: 'PJ', value: r => r.petugasPJ || '-' }
    ];
    const sorted = sortRows(Store.data.pinjaman, columns, UIState.sorts.pinjaman);
    const info = Pager.slice('pinjaman', sorted);
    return `<div class="card">
      <div class="card-head"><h2>📝 Pinjaman</h2><button class="btn" data-action="add-pinjaman">➕ Tambah Pinjaman</button></div>
      <div class="info-box auto">ID otomatis <b>PJ2026001</b>. <b>Denda Rp/bulan</b> ditentukan saat pencairan — muncul bulan berikutnya jika bunga bulan ini tidak dibayar.</div>
      ${renderResponsiveTable({
        tableKey: 'pinjaman', rows: info.rows, rowKey: r => 'pinjaman:' + r.no,
        columns,
        actions: [
          { icon: '✏️', label: 'Edit', action: 'edit-pinjaman', data: r => ({ id: r.no }) },
          { icon: '🗑️', label: 'Hapus', action: 'del-pinjaman', data: r => ({ id: r.no }), danger: true }
        ],
        pagination: { key: 'pinjaman', info }
      })}
    </div>`;
  },

  siklus(today) {
    const daftar = Store.data.pinjaman.filter(p => p.status === 'Disetujui');
    if (!UIState.siklusPj || !daftar.find(p => p.no === UIState.siklusPj)) UIState.siklusPj = daftar[0]?.no || '';
    const opts = daftar.map(p => `<option value="${Fmt.escape(p.no)}" ${p.no === UIState.siklusPj ? 'selected' : ''}>${Fmt.escape(p.no)}</option>`).join('');
    let body = '<p class="text-muted">Pilih pinjaman.</p>';
    const p = Calc.getPinjaman(UIState.siklusPj);
    if (p) {
      const perBulan = Calc.statusPerBulan(p, today);
      const ns = Calc.getNasabah(p.idNasabah);
      const sum = Calc.summary(p, today);
      const columns = [
        { label: 'Bulan', value: r => 'Bulan ke-' + r.b.siklus, primary: true, sortValue: r => r.b.siklus },
        { label: 'Tgl JT', value: r => Fmt.date(r.b.tglJT), primary: true, sortValue: r => r.b.tglJT.getTime() },
        { label: 'Wajib', value: r => Fmt.rp(r.b.wajib), class: 'num', sortValue: r => r.b.wajib },
        { label: 'Dibayar', value: r => r.b.dibayar > 0 ? Fmt.rp(r.b.dibayar) : '-', class: 'num', sortValue: r => r.b.dibayar },
        { label: 'Kurang', value: r => r.b.kurang > 0 ? Fmt.rp(r.b.kurang) : '-', class: 'num', sortValue: r => r.b.kurang },
        { label: 'Status', value: r => `<span class="badge ${Calc.statusBadge(r.b.status)}">${r.b.status}</span>`, html: true, primary: true, sortValue: r => r.b.status },
        { label: 'Info', value: r => {
          let parts = [];
          // v24.5: telatBulan (bukan telatHari)
          if (r.b.tglLunas) parts.push(r.b.telatBulan > 0 ? `Telat ${r.b.telatBulan} bulan` : `Lunas ${Fmt.date(r.b.tglLunas)}`);
          if (r.b.siklus === 1) parts.push('no denda');
          return parts.join(' · ') || (r.b.status === 'Aktif' ? 'Grace period' : '-');
        }},
        { label: 'Denda', value: r => r.b.dendaAktif > 0 ? Fmt.rp(r.b.dendaAktif) : '-', class: 'num', sortValue: r => r.b.dendaAktif },
        { label: 'Total', value: r => (r.b.bungaTerutang + r.b.dendaAktif) > 0 ? Fmt.rp(r.b.bungaTerutang + r.b.dendaAktif) : '-', class: 'num tagihan-col', primary: true, sortValue: r => r.b.bungaTerutang + r.b.dendaAktif }
      ];
      const rowsWithSt = perBulan.map(b => ({ b }));
      const sorted = sortRows(rowsWithSt, columns, UIState.sorts.siklus);
      const info = Pager.slice('siklus', sorted);
      const tableHtml = renderResponsiveTable({
        tableKey: 'siklus', rows: info.rows, rowKey: r => `siklus:${p.no}:${r.b.siklus}`,
        columns,
        actions: [{ icon: '🧾', label: 'Riwayat', action: 'riwayat-bulan', data: r => ({ no: p.no, siklus: r.b.siklus }), title: 'Riwayat pembayaran' }],
        pagination: { key: 'siklus', info },
        rowClass: r => (r.b.status === 'Belum' || r.b.status === 'Sebagian' || r.b.status === 'Telat') ? 'current-row' : ''
      });
      body = `<div class="info-box ok">
        <b>${Fmt.escape(p.no)}</b> — ${Fmt.escape(ns ? ns.nama : '-')} — Plafon ${Fmt.rp(p.plafon)} — ${p.tenor} bulan — Bunga ${Fmt.dec(p.bunga)}%/bulan — Denda ${Fmt.rp(p.denda)}/bulan
        <br>Sisa Pokok: <b>${Fmt.rp(Calc.sisaPokokNow(p))}</b>
      </div>
      ${tableHtml}
      <div class="info-box ok" style="margin-top:12px">
        <b>Total Tagihan:</b> ${Fmt.rp(sum.totalTagihan)}
        <br><small>Bunga: ${Fmt.rp(sum.totalBungaTerutang)} · Denda: ${Fmt.rp(sum.totalDendaAktif)} · Bulan bermasalah: ${sum.bulanBermasalah}</small>
      </div>`;
    }
    return `<div class="card"><h2>📅 Tagihan Bulanan</h2>
      <div class="info-box">Tgl Tagihan = <b>Tgl Pencairan + n bulan</b>. Grace = <b>akhir bulan tagihan</b>. Denda muncul bulan berikutnya jika bunga bulan X tidak dibayar. <b>Siklus 1 exempt denda</b>.</div>
      <div class="form-row"><div><label>Pinjaman</label><select data-change="set-siklus"><option value="">-- Pilih --</option>${opts}</select></div></div>
      ${body}
    </div>`;
  },

  pembayaran() {
    const columns = [
      { label: 'Tgl', value: r => Fmt.date(r.tgl), primary: true, sortValue: r => DT.parse(r.tgl)?.getTime() || 0 },
      { label: 'No PJ', value: r => r.noPj, primary: true },
      { label: 'Siklus', value: r => (+r.siklus > 0) ? `Bln ke-${r.siklus}` : 'Semua', sortValue: r => +r.siklus || 0 },
      { label: 'Total', value: r => Fmt.rp((+r.pokok||0) + (+r.bunga||0) + (+r.denda||0)), primary: true, class: 'num tagihan-col', sortValue: r => (+r.pokok||0) + (+r.bunga||0) + (+r.denda||0) },
      { label: 'Petugas', value: r => r.petugas, primary: true },
      { label: 'Pokok', value: r => r.pokok > 0 ? Fmt.rp(r.pokok) : '-', class: 'num', sortValue: r => +r.pokok || 0 },
      { label: 'Bunga', value: r => r.bunga > 0 ? Fmt.rp(r.bunga) : '-', class: 'num', sortValue: r => +r.bunga || 0 },
      { label: 'Denda', value: r => r.denda > 0 ? Fmt.rp(r.denda) : '-', class: 'num', sortValue: r => +r.denda || 0 }
    ];
    const sorted = sortRows(Store.data.pembayaran, columns, UIState.sorts.pembayaran);
    const info = Pager.slice('pembayaran', sorted);
    const tP = Store.data.pembayaran.reduce((s, p) => s + (+p.pokok || 0), 0);
    const tB = Store.data.pembayaran.reduce((s, p) => s + (+p.bunga || 0), 0);
    const tD = Store.data.pembayaran.reduce((s, p) => s + (+p.denda || 0), 0);
    return `<div class="card">
      <div class="card-head"><h2>💵 Pembayaran</h2><button class="btn btn-success" data-action="add-pembayaran">➕ Tambah Pembayaran</button></div>
      <div class="info-box warn"><b>Tambah:</b> pilih nasabah → pinjaman → siklus → perhitungan auto-fill readonly. <b>Edit:</b> semua bisa diubah kecuali No Pinjaman.</div>
      ${renderResponsiveTable({
        tableKey: 'pembayaran', rows: info.rows, rowKey: r => 'pembayaran:' + r.id,
        columns,
        actions: [
          { icon: '✏️', label: 'Edit', action: 'edit-pembayaran', data: r => ({ id: r.id }) },
          { icon: '🗑️', label: 'Hapus', action: 'del-pembayaran', data: r => ({ id: r.id }), danger: true }
        ],
        pagination: { key: 'pembayaran', info }
      })}
      <div class="info-box ok" style="margin-top:12px">
        <b>Total Penerimaan:</b> ${Fmt.rp(tP + tB + tD)}
        <br><small>Pokok: ${Fmt.rp(tP)} · Bunga: ${Fmt.rp(tB)} · Denda: ${Fmt.rp(tD)}</small>
      </div>
    </div>`;
  },

  penagihan(today) {
    const year = today.getFullYear();
    if (!UIState.penagihanStart) UIState.penagihanStart = `${year}-01-01`;
    if (!UIState.penagihanEnd) UIState.penagihanEnd = `${year}-12-31`;
    const groups = this.getPenagihanGroups(today);
    const periodLabel = formatPeriodLabel(DT.parse(UIState.penagihanStart), DT.parse(UIState.penagihanEnd));
    return `<div class="card">
      <h2>📋 Kartu Penagihan</h2>
      <div class="info-box">Cetak massal <b>4 kartu/lembar landscape</b>. Per-nasabah <b>1 kartu portrait center</b>. Isi kartu hanya siklus dalam periode terpilih.</div>
      <div class="filter-tabs">
        <button class="${UIState.penagihanFilter === 'aktif' ? 'active' : ''}" data-action="filter-penagihan" data-filter="aktif">🔥 Aktif</button>
        <button class="${UIState.penagihanFilter === 'semua' ? 'active' : ''}" data-action="filter-penagihan" data-filter="semua">Semua</button>
        <button class="${UIState.penagihanFilter === 'lunas' ? 'active' : ''}" data-action="filter-penagihan" data-filter="lunas">✅ Lunas</button>
      </div>
      <div class="form-row">
        <div><label>Periode Awal</label><input type="date" id="pg_start" value="${UIState.penagihanStart}" data-change="set-penagihan-periode"></div>
        <div><label>Periode Akhir</label><input type="date" id="pg_end" value="${UIState.penagihanEnd}" data-change="set-penagihan-periode"></div>
        <div><label>🔍 Cari No PJ / Nasabah</label><input type="text" id="penagihan_search" placeholder="Ketik..." value="${Fmt.escape(UIState.penagihanSearch)}" data-input="search-penagihan"></div>
        <div><label>&nbsp;</label><button class="btn" data-action="reset-penagihan-periode">↺ Reset</button></div>
      </div>
      <div class="mb-2" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="btn" data-action="cetak-semua-penagihan">🖨️ Cetak Semua (${groups.length} kartu)</button>
        <span class="text-muted">Periode: <b>${Fmt.escape(periodLabel)}</b> · Format: <b>4 kartu/lembar landscape</b></span>
      </div>
      <div id="penagihan_results">${this.penagihanResults(today)}</div>
    </div>`;
  },

  getPenagihanList(today) {
    const all = [];
    const pStart = UIState.penagihanStart ? DT.parse(UIState.penagihanStart) : null;
    const pEnd = UIState.penagihanEnd ? DT.parse(UIState.penagihanEnd) : null;
    Store.data.pinjaman.filter(p => p.status === 'Disetujui').forEach(p => {
      const siklusFull = Calc.buildSiklus(p);
      siklusFull.forEach(s => {
        const terbit = new Date(s.tglJT); terbit.setDate(terbit.getDate() - 7);
        if (terbit > today) return;
        if (pStart && s.tglJT < pStart) return;
        if (pEnd && s.tglJT > pEnd) return;
        const st = Calc.status(p, s, siklusFull, today);
        all.push({ p, s, terbit, st });
      });
    });
    let list = all;
    if (UIState.penagihanFilter === 'aktif') list = list.filter(x => x.st.totalTagihan > 0);
    else if (UIState.penagihanFilter === 'lunas') list = list.filter(x => x.st.statusSiklus === 'Lunas');
    const q = (UIState.penagihanSearch || '').trim().toLowerCase();
    if (q) list = list.filter(({ p }) => {
      const ns = Calc.getNasabah(p.idNasabah);
      const nm = (ns?.nama || '').toLowerCase();
      return p.no.toLowerCase().includes(q) || nm.includes(q);
    });
    list.sort((a, b) => b.s.tglJT - a.s.tglJT);
    return list;
  },

  getPenagihanGroups(today) {
    const list = this.getPenagihanList(today);
    const pStart = DT.parse(UIState.penagihanStart);
    const pEnd = DT.parse(UIState.penagihanEnd);
    const groups = new Map();
    for (const { p, s, st } of list) {
      if (!groups.has(p.no)) {
        groups.set(p.no, {
          p, ns: Calc.getNasabah(p.idNasabah),
          periodStart: pStart, periodEnd: pEnd,
          siklus: [], totalBunga: 0, totalDenda: 0, totalTagihan: 0
        });
      }
      const g = groups.get(p.no);
      g.siklus.push({ s, st });
      g.totalBunga += st.bungaTerutang;
      g.totalDenda += st.dendaAktif;
      g.totalTagihan += st.totalTagihan;
    }
    return Array.from(groups.values()).sort((a, b) => b.totalTagihan - a.totalTagihan);
  },

  penagihanResults(today) {
    const list = this.getPenagihanList(today);
    const columns = [
      { label: 'Pinjaman', value: r => r.p.no + ' · Bulan ke-' + r.s.siklus, primary: true, sortValue: r => r.p.no + ':' + String(r.s.siklus).padStart(3,'0') },
      { label: 'Nasabah', value: r => { const ns = Calc.getNasabah(r.p.idNasabah); return ns ? ns.nama : '-'; }, primary: true },
      { label: 'Total', value: r => r.st.isFuture ? '-' : Fmt.rp(r.st.totalTagihan), primary: true, class: 'num tagihan-col', sortValue: r => r.st.totalTagihan },
      { label: 'Status', value: r => `<span class="badge ${Calc.statusBadge(r.st.statusSiklus)}">${r.st.statusSiklus}</span>`, html: true, primary: true, sortValue: r => r.st.statusSiklus },
      { label: 'No Kartu', value: r => 'KP-' + Fmt.date(r.s.tglJT).replace(/\//g, '') + '-' + r.s.siklus },
      { label: 'Tgl Terbit', value: r => Fmt.date(r.terbit), sortValue: r => r.terbit.getTime() },
      { label: 'Tgl Tagihan', value: r => Fmt.date(r.s.tglJT), sortValue: r => r.s.tglJT.getTime() },
      { label: 'Bunga/Bulan', value: r => Fmt.rp(r.s.bungaSiklus), class: 'num', sortValue: r => r.s.bungaSiklus },
      { label: 'Bunga Tertunggak', value: r => r.st.isFuture ? '-' : Fmt.rp(r.st.bungaTerutang), class: 'num', sortValue: r => r.st.bungaTerutang },
      { label: 'Denda Tertunggak', value: r => (!r.st.isFuture && r.st.dendaAktif > 0) ? Fmt.rp(r.st.dendaAktif) : '-', class: 'num', sortValue: r => r.st.dendaAktif }
    ];
    const sorted = sortRows(list, columns, UIState.sorts.penagihan);
    const info = Pager.slice('penagihan', sorted);
    const pStart = DT.parse(UIState.penagihanStart), pEnd = DT.parse(UIState.penagihanEnd);
    const infoPeriode = `<div class="info-box auto" style="margin-bottom:8px">
      📅 <b>Periode:</b> ${Fmt.date(pStart)} s/d ${Fmt.date(pEnd)} · Filter: <b>${UIState.penagihanFilter}</b>
      ${UIState.penagihanSearch ? `· Cari: "<b>${Fmt.escape(UIState.penagihanSearch)}</b>"` : ''}
      · <b>${list.length}</b> tagihan</div>`;
    return `${infoPeriode}${renderResponsiveTable({
      tableKey: 'penagihan', rows: info.rows, rowKey: r => `penagihan:${r.p.no}:${r.s.siklus}`,
      columns,
      actions: [{ icon: '🖨️', label: 'Cetak Kartu', action: 'cetak-kartu-nasabah', data: r => ({ no: r.p.no }), conditional: r => !r.st.isFuture && r.st.statusSiklus !== 'Lunas' && r.st.statusSiklus !== 'Aktif' }],
      pagination: { key: 'penagihan', info },
      rowClass: r => (r.st.statusSiklus === 'Belum' || r.st.statusSiklus === 'Sebagian' || r.st.statusSiklus === 'Telat') ? 'current-row' : ''
    })}`;
  },

  tunggakan(today) {
    const columns = [
      { label: 'No PJ', value: r => r.p.no, primary: true },
      { label: 'Nasabah', value: r => Calc.getNasabah(r.p.idNasabah)?.nama || '-', primary: true },
      { label: 'Total', value: r => Fmt.rp(r.sum.totalTagihan), primary: true, class: 'num tagihan-col', sortValue: r => r.sum.totalTagihan },
      { label: 'Bulan Telat', value: r => r.sum.bulanTelat + ' bulan', primary: true, class: 'num', sortValue: r => r.sum.bulanTelat },
      { label: 'Plafon', value: r => Fmt.rp(r.p.plafon), class: 'num', sortValue: r => r.p.plafon },
      { label: 'Sisa Pokok', value: r => Fmt.rp(r.sum.sisaPokok), class: 'num', sortValue: r => r.sum.sisaPokok },
      { label: 'Bunga Tertunggak', value: r => Fmt.rp(r.sum.totalBungaTerutang), class: 'num', sortValue: r => r.sum.totalBungaTerutang },
      { label: 'Denda Tertunggak', value: r => Fmt.rp(r.sum.totalDendaAktif), class: 'num', sortValue: r => r.sum.totalDendaAktif },
      { label: 'Denda/Bulan', value: r => Fmt.rp(r.p.denda) + '/bulan', sortValue: r => r.p.denda }
    ];
    const list = [];
    Store.data.pinjaman.filter(p => p.status === 'Disetujui').forEach(p => {
      const sum = Calc.summary(p, today);
      if (sum.totalTagihan > 0) list.push({ p, sum });
    });
    const sorted = sortRows(list, columns, UIState.sorts.tunggakan);
    const info = Pager.slice('tunggakan', sorted);
    let totB = 0, totD = 0;
    list.forEach(({ sum }) => { totB += sum.totalBungaTerutang; totD += sum.totalDendaAktif; });
    return `<div class="card"><h2>⚠️ Tunggakan per Pinjaman</h2>
      <div class="stat-grid mb-2">
        <div class="stat warn2"><div class="label">Total Bunga Tertunggak</div><div class="value">${Fmt.rp(totB)}</div></div>
        <div class="stat warn"><div class="label">Total Denda Tertunggak</div><div class="value">${Fmt.rp(totD)}</div></div>
        <div class="stat warn"><div class="label">Total Tagihan</div><div class="value">${Fmt.rp(totB + totD)}</div></div>
        <div class="stat warn"><div class="label">Jumlah Pinjaman</div><div class="value">${list.length}</div></div>
      </div>
      ${renderResponsiveTable({
        tableKey: 'tunggakan', rows: info.rows, rowKey: r => 'tunggakan:' + r.p.no,
        columns, actions: [], pagination: { key: 'tunggakan', info }
      })}
    </div>`;
  },

  rekap() {
    const today = DT.today(); const year = today.getFullYear();
    if (!UIState.rekapStart) UIState.rekapStart = `${year}-01-01`;
    if (!UIState.rekapEnd) UIState.rekapEnd = `${year}-12-31`;
    const start = DT.parse(UIState.rekapStart), end = DT.parse(UIState.rekapEnd);
    let filtered = [], totP = 0, totB = 0, totD = 0, periodeInfo = '-';
    if (start && end && start <= end) {
      filtered = Store.data.pembayaran.filter(p => { const tgl = DT.parse(p.tgl); return tgl >= start && tgl <= end; });
      filtered.forEach(p => { totP += +p.pokok || 0; totB += +p.bunga || 0; totD += +p.denda || 0; });
      periodeInfo = `${Fmt.date(start)} s/d ${Fmt.date(end)}`;
    }
    const columns = [
      { label: 'Tgl', value: r => Fmt.date(r.tgl), primary: true, sortValue: r => DT.parse(r.tgl)?.getTime() || 0 },
      { label: 'No PJ', value: r => r.noPj, primary: true },
      { label: 'Total', value: r => Fmt.rp((+r.pokok||0) + (+r.bunga||0) + (+r.denda||0)), primary: true, class: 'num tagihan-col', sortValue: r => (+r.pokok||0) + (+r.bunga||0) + (+r.denda||0) },
      { label: 'Petugas', value: r => r.petugas, primary: true },
      { label: 'Siklus', value: r => (+r.siklus > 0) ? `Bln ke-${r.siklus}` : 'Semua' },
      { label: 'Nasabah', value: r => Calc.getNasabah(Calc.getPinjaman(r.noPj)?.idNasabah)?.nama || '-' },
      { label: 'Pokok', value: r => r.pokok > 0 ? Fmt.rp(r.pokok) : '-', class: 'num', sortValue: r => +r.pokok || 0 },
      { label: 'Bunga', value: r => r.bunga > 0 ? Fmt.rp(r.bunga) : '-', class: 'num', sortValue: r => +r.bunga || 0 },
      { label: 'Denda', value: r => r.denda > 0 ? Fmt.rp(r.denda) : '-', class: 'num', sortValue: r => +r.denda || 0 }
    ];
    const sorted = sortRows(filtered, columns, UIState.sorts.rekap);
    const info = Pager.slice('rekap', sorted);
    return `<div class="card"><h2>📈 Rekap Periode</h2>
      <div class="form-row no-print">
        <div><label>Tgl Mulai</label><input id="rk_start" type="date" value="${UIState.rekapStart}" data-change="set-rekap"></div>
        <div><label>Tgl Akhir</label><input id="rk_end" type="date" value="${UIState.rekapEnd}" data-change="set-rekap"></div>
        <div><label>&nbsp;</label><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
      </div>
      <div class="info-box ok"><b>Periode:</b> ${periodeInfo}<br>
        📊 ${filtered.length} transaksi · Pokok: <b>${Fmt.rp(totP)}</b> · Bunga: <b>${Fmt.rp(totB)}</b> · Denda: <b>${Fmt.rp(totD)}</b><br>
        💰 <b>Total Penerimaan: ${Fmt.rp(totP + totB + totD)}</b></div>
      ${renderResponsiveTable({
        tableKey: 'rekap', rows: info.rows, rowKey: r => 'rekap:' + r.id,
        columns, actions: [], pagination: { key: 'rekap', info }
      })}
    </div>`;
  },

  laporan(today) {
    const year = today.getFullYear();
    if (!UIState.laporanStart) UIState.laporanStart = `${year}-01-01`;
    if (!UIState.laporanEnd) UIState.laporanEnd = `${year}-12-31`;
    const start = DT.parse(UIState.laporanStart), end = DT.parse(UIState.laporanEnd);
    const data = Store.data;
    const aktif = data.pinjaman.filter(p => p.status === 'Disetujui');
    const totalPinjaman = aktif.reduce((s, p) => s + p.plafon, 0);
    let filtered = [];
    if (start && end && start <= end) filtered = data.pembayaran.filter(p => { const tgl = DT.parse(p.tgl); return tgl >= start && tgl <= end; });
    const pPokok = filtered.reduce((s, p) => s + (+p.pokok || 0), 0);
    const pBunga = filtered.reduce((s, p) => s + (+p.bunga || 0), 0);
    const pDenda = filtered.reduce((s, p) => s + (+p.denda || 0), 0);
    const allPokok = data.pembayaran.reduce((s, p) => s + (+p.pokok || 0), 0);
    const outstanding = totalPinjaman - allPokok;
    let piutangBunga = 0, piutangDenda = 0;
    aktif.forEach(p => { const sum = Calc.summary(p, today); piutangBunga += sum.totalBungaTerutang; piutangDenda += sum.totalDendaAktif; });
    return `<div class="card"><h2>💰 Laporan Keuangan</h2>
      <div class="form-row no-print">
        <div><label>Tgl Mulai</label><input id="lp_start" type="date" value="${UIState.laporanStart}" data-change="set-laporan"></div>
        <div><label>Tgl Akhir</label><input id="lp_end" type="date" value="${UIState.laporanEnd}" data-change="set-laporan"></div>
        <div><label>&nbsp;</label><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
      </div>
      <h3>Pendapatan ${Fmt.date(start)} – ${Fmt.date(end)}</h3>
      <div class="table-wrap"><table>
        <tr><td>Bunga Diterima</td><td class="num">${Fmt.rp(pBunga)}</td></tr>
        <tr><td>Denda Diterima</td><td class="num">${Fmt.rp(pDenda)}</td></tr>
        <tr style="font-weight:700;background:#e7f3ff"><td>Total Pendapatan</td><td class="num">${Fmt.rp(pBunga + pDenda)}</td></tr>
      </table></div>
      <h3>Piutang (Saat Ini)</h3>
      <div class="table-wrap"><table>
        <tr><td>Sisa Pokok</td><td class="num">${Fmt.rp(outstanding)}</td></tr>
        <tr><td>Piutang Bunga</td><td class="num">${Fmt.rp(piutangBunga)}</td></tr>
        <tr><td>Piutang Denda</td><td class="num">${Fmt.rp(piutangDenda)}</td></tr>
        <tr style="font-weight:700;background:#fff3cd"><td>Total Piutang</td><td class="num">${Fmt.rp(outstanding + piutangBunga + piutangDenda)}</td></tr>
      </table></div>
      <h3>Arus Kas ${Fmt.date(start)} – ${Fmt.date(end)}</h3>
      <div class="table-wrap"><table>
        <tr><td>Penerimaan Pokok</td><td class="num">${Fmt.rp(pPokok)}</td></tr>
        <tr><td>Penerimaan Bunga + Denda</td><td class="num">${Fmt.rp(pBunga + pDenda)}</td></tr>
        <tr style="font-weight:700;background:#d4edda"><td>Total Kas Masuk</td><td class="num">${Fmt.rp(pPokok + pBunga + pDenda)}</td></tr>
      </table></div>
    </div>`;
  },

  lapPetugas(today) {
    const subTab = UIState.lapPetugasTab || 'summary';
    const subNav = `<div class="filter-tabs no-print">
      <button class="${subTab === 'summary' ? 'active' : ''}" data-action="set-lapPetugasTab" data-tab="summary">📊 Summary</button>
      <button class="${subTab === 'detail' ? 'active' : ''}" data-action="set-lapPetugasTab" data-tab="detail">👤 Detail</button>
      <button class="${subTab === 'jejak-nasabah' ? 'active' : ''}" data-action="set-lapPetugasTab" data-tab="jejak-nasabah">🔍 Jejak Nasabah</button>
      <button class="${subTab === 'jejak-pinjaman' ? 'active' : ''}" data-action="set-lapPetugasTab" data-tab="jejak-pinjaman">🔍 Jejak Pinjaman</button>
    </div>`;
    let content = '';
    try {
      if (subTab === 'summary') content = this.lapPetugasSummary(today);
      else if (subTab === 'detail') content = this.lapPetugasDetail(today);
      else if (subTab === 'jejak-nasabah') content = this.lapPetugasJejakNasabah();
      else if (subTab === 'jejak-pinjaman') content = this.lapPetugasJejakPinjaman();
    } catch (e) { content = `<div class="info-box danger">Error: ${Fmt.escape(e.message)}</div>`; }
    return `<div class="card"><h2>👨‍💼 Laporan Petugas</h2>
      <div class="info-box">Semua aktivitas petugas tercatat: pendaftaran nasabah, pencairan dana, penerimaan pembayaran.</div>
      ${subNav}${content}</div>`;
  },

  lapPetugasSummary(today) {
    const columns = [
      { label: 'Kode', value: r => r.pt.kode, primary: true },
      { label: 'Nama', value: r => r.pt.nama, primary: true },
      { label: 'Status', value: r => `<span class="badge ${r.pt.aktif === false ? 'b-future' : 'b-lunas'}">${r.pt.aktif === false ? 'Nonaktif' : 'Aktif'}</span>`, html: true, primary: true, sortValue: r => r.pt.aktif === false ? 0 : 1 },
      { label: 'Kas Diterima', value: r => Fmt.rp(r.totalKasDiterima), class: 'num tagihan-col', primary: true, sortValue: r => r.totalKasDiterima },
      { label: 'Nasabah Didaftar', value: r => String(r.nasabahDidaftar), class: 'num', sortValue: r => r.nasabahDidaftar },
      { label: 'Pinjaman Dicairkan', value: r => String(r.jmlDicairkan), class: 'num', sortValue: r => r.jmlDicairkan },
      { label: 'Dana Dicairkan', value: r => Fmt.rp(r.totalDanaDicairkan), class: 'num pokok-col', sortValue: r => r.totalDanaDicairkan },
      { label: 'Tunggakan (PJ)', value: r => Fmt.rp(r.tunggakan), class: 'num', sortValue: r => r.tunggakan }
    ];
    const rows = Store.data.petugas.map(pt => {
      const nasabahDidaftar = Store.data.nasabah.filter(n => n.petugasDaftar === pt.kode).length;
      const pinjamanDicairkan = Store.data.pinjaman.filter(p => p.petugasPencairan === pt.kode);
      const totalDanaDicairkan = pinjamanDicairkan.reduce((s, p) => s + p.plafon, 0);
      const pembayaranDiterima = Store.data.pembayaran.filter(pp => pp.petugas === pt.kode);
      const totalKasDiterima = pembayaranDiterima.reduce((s, pp) => s + (+pp.pokok||0) + (+pp.bunga||0) + (+pp.denda||0), 0);
      const pinjamanPJ = Store.data.pinjaman.filter(p => p.petugasPJ === pt.kode && p.status === 'Disetujui');
      const tunggakan = pinjamanPJ.reduce((s, p) => { const sum = Calc.summary(p, today); return s + sum.totalTagihan; }, 0);
      return { pt, nasabahDidaftar, jmlDicairkan: pinjamanDicairkan.length, totalDanaDicairkan, jmlBayarDiterima: pembayaranDiterima.length, totalKasDiterima, tunggakan };
    });
    const sorted = sortRows(rows, columns, UIState.sorts.lapPetugasSummary);
    const totalPetugasAktif = Store.data.petugas.filter(p => p.aktif !== false).length;
    const totalNasabah = Store.data.nasabah.length;
    const totalDana = rows.reduce((s, r) => s + r.totalDanaDicairkan, 0);
    const totalKas = rows.reduce((s, r) => s + r.totalKasDiterima, 0);
    return `<div class="stat-grid mb-2">
      <div class="stat ok"><div class="label">Petugas Aktif</div><div class="value">${totalPetugasAktif}</div></div>
      <div class="stat"><div class="label">Total Nasabah</div><div class="value">${totalNasabah}</div></div>
      <div class="stat"><div class="label">Total Dana Dicairkan</div><div class="value">${Fmt.rp(totalDana)}</div></div>
      <div class="stat ok"><div class="label">Total Kas Diterima</div><div class="value">${Fmt.rp(totalKas)}</div></div>
    </div>
    <div class="mb-2 no-print"><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
    ${renderResponsiveTable({
      tableKey: 'lapPetugasSummary', rows: sorted, rowKey: r => 'lap-petugas:' + r.pt.kode,
      columns, actions: [], pagination: null
    })}`;
  },

  lapPetugasDetail(today) {
    const petugasList = Store.data.petugas;
    if (!UIState.lapPetugasKode && petugasList.length > 0) UIState.lapPetugasKode = petugasList[0].kode;
    const pt = petugasList.find(p => p.kode === UIState.lapPetugasKode);
    if (!pt) return '<p class="text-muted">Belum ada petugas.</p>';
    const optsPt = petugasList.map(p => `<option value="${Fmt.escape(p.kode)}" ${p.kode === pt.kode ? 'selected' : ''}>${Fmt.escape(p.kode + ' - ' + p.nama)}${p.aktif === false ? ' (Nonaktif)' : ''}</option>`).join('');
    const nasabahDidaftar = Store.data.nasabah.filter(n => n.petugasDaftar === pt.kode);
    const pinjamanDicairkan = Store.data.pinjaman.filter(p => p.petugasPencairan === pt.kode);
    const pembayaranDiterima = Store.data.pembayaran.filter(pp => pp.petugas === pt.kode);
    const totalDana = pinjamanDicairkan.reduce((s, p) => s + p.plafon, 0);
    const totalKas = pembayaranDiterima.reduce((s, pp) => s + (+pp.pokok||0) + (+pp.bunga||0) + (+pp.denda||0), 0);

    const colsA = [
      { label: 'ID', value: r => r.id, primary: true },
      { label: 'Nama', value: r => r.nama, primary: true },
      { label: 'Jml Pinjaman', value: r => String(Store.data.pinjaman.filter(p => p.idNasabah === r.id).length), class: 'num', primary: true, sortValue: r => Store.data.pinjaman.filter(p => p.idNasabah === r.id).length },
      { label: 'Tgl Daftar', value: r => Fmt.date(r.tglDaftar), sortValue: r => DT.parse(r.tglDaftar)?.getTime() || 0 },
      { label: 'Kelompok', value: r => r.kelompok || '-' }
    ];
    const sortedA = sortRows(nasabahDidaftar, colsA, UIState.sorts.lapPetDetailA);
    const secA = `<h3>👥 A. Nasabah Didaftarkan (${nasabahDidaftar.length})</h3>
      ${renderResponsiveTable({ tableKey: 'lapPetDetailA', rows: sortedA, rowKey: r => `lap-pet:nasabah:${r.id}`, columns: colsA, actions: [], pagination: null })}`;

    const colsB = [
      { label: 'No PJ', value: r => r.no, primary: true },
      { label: 'Nasabah', value: r => Calc.getNasabah(r.idNasabah)?.nama || '-', primary: true },
      { label: 'Nominal', value: r => Fmt.rp(r.plafon), class: 'num pokok-col', primary: true, sortValue: r => r.plafon },
      { label: 'Tgl Cair', value: r => Fmt.date(r.tglPencairan), sortValue: r => DT.parse(r.tglPencairan)?.getTime() || 0 },
      { label: 'PJ', value: r => r.petugasPJ || '-' }
    ];
    const sortedB = sortRows(pinjamanDicairkan, colsB, UIState.sorts.lapPetDetailB);
    const secB = `<h3>💸 B. Pinjaman Dicairkan (${pinjamanDicairkan.length}) — Total: ${Fmt.rp(totalDana)}</h3>
      ${renderResponsiveTable({ tableKey: 'lapPetDetailB', rows: sortedB, rowKey: r => `lap-pet:pinj:${r.no}`, columns: colsB, actions: [], pagination: null })}`;

    const colsC = [
      { label: 'Tgl', value: r => Fmt.date(r.tgl), primary: true, sortValue: r => DT.parse(r.tgl)?.getTime() || 0 },
      { label: 'No PJ', value: r => r.noPj, primary: true },
      { label: 'Total', value: r => Fmt.rp((+r.pokok||0) + (+r.bunga||0) + (+r.denda||0)), class: 'num tagihan-col', primary: true, sortValue: r => (+r.pokok||0) + (+r.bunga||0) + (+r.denda||0) },
      { label: 'Nasabah', value: r => { const pj = Calc.getPinjaman(r.noPj); return pj ? Calc.getNasabah(pj.idNasabah)?.nama || '-' : '-'; } },
      { label: 'Siklus', value: r => (+r.siklus > 0) ? `Bln ke-${r.siklus}` : 'Semua' },
      { label: 'Pokok', value: r => r.pokok > 0 ? Fmt.rp(r.pokok) : '-', class: 'num', sortValue: r => +r.pokok || 0 },
      { label: 'Bunga', value: r => r.bunga > 0 ? Fmt.rp(r.bunga) : '-', class: 'num', sortValue: r => +r.bunga || 0 },
      { label: 'Denda', value: r => r.denda > 0 ? Fmt.rp(r.denda) : '-', class: 'num', sortValue: r => +r.denda || 0 },
      { label: 'PJ', value: r => Calc.getPinjaman(r.noPj)?.petugasPJ || '-' }
    ];
    const sortedC = sortRows(pembayaranDiterima, colsC, UIState.sorts.lapPetDetailC);
    const secC = `<h3>💰 C. Pembayaran Diterima (${pembayaranDiterima.length}) — Total: ${Fmt.rp(totalKas)}</h3>
      ${renderResponsiveTable({ tableKey: 'lapPetDetailC', rows: sortedC, rowKey: r => `lap-pet:bayar:${r.id}`, columns: colsC, actions: [], pagination: null })}`;

    return `<div class="form-row no-print">
      <div><label>Pilih Petugas</label><select data-change="set-lapPetugasKode">${optsPt}</select></div>
      <div><label>&nbsp;</label><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
    </div>
    <div class="info-box ok"><b>${Fmt.escape(pt.kode)} — ${Fmt.escape(pt.nama)}</b> · ${Fmt.escape(pt.wilayah || '-')} · ${Fmt.escape(pt.hp || '-')} · <span class="badge ${pt.aktif === false ? 'b-future' : 'b-lunas'}">${pt.aktif === false ? 'Nonaktif' : 'Aktif'}</span></div>
    ${secA}${secB}${secC}`;
  },

  lapPetugasJejakNasabah() {
    const nsList = Store.data.nasabah;
    if (!UIState.lapPetugasNasabahId && nsList.length > 0) UIState.lapPetugasNasabahId = nsList[0].id;
    const ns = nsList.find(n => n.id === UIState.lapPetugasNasabahId);
    if (!ns) return '<p class="text-muted">Belum ada nasabah.</p>';
    const optsNs = nsList.map(n => `<option value="${Fmt.escape(n.id)}" ${n.id === ns.id ? 'selected' : ''}>${Fmt.escape(n.id + ' - ' + n.nama)}</option>`).join('');
    const events = [];
    const ptDaftar = Calc.getPetugas(ns.petugasDaftar);
    events.push({ tgl: ns.tglDaftar, icon: '👥', title: 'DIDAFTARKAN', body: `Oleh: <b>${ptDaftar ? Fmt.escape(ptDaftar.kode + ' - ' + ptDaftar.nama) : '(tidak tercatat)'}</b>` });
    const pinjamans = Store.data.pinjaman.filter(p => p.idNasabah === ns.id);
    pinjamans.forEach(pj => {
      const ptCair = Calc.getPetugas(pj.petugasPencairan), ptPJ = Calc.getPetugas(pj.petugasPJ);
      if (pj.tglPencairan) events.push({ tgl: pj.tglPencairan, icon: '💸', title: `PENCAIRAN ${pj.no}`, body: `Dicairkan oleh: <b>${ptCair ? Fmt.escape(ptCair.kode + ' - ' + ptCair.nama) : '(tidak tercatat)'}</b><br>Nominal: ${Fmt.rp(pj.plafon)}<br>PJ: ${ptPJ ? Fmt.escape(ptPJ.kode + ' - ' + ptPJ.nama) : '-'}` });
      Store.data.pembayaran.filter(pp => pp.noPj === pj.no).forEach(pp => {
        const ptTerima = Calc.getPetugas(pp.petugas);
        const siklusInfo = (+pp.siklus > 0) ? ` · Siklus ${pp.siklus}` : '';
        events.push({ tgl: pp.tgl, icon: '💰', title: `PEMBAYARAN ${pj.no}${siklusInfo}`, body: `Diterima oleh: <b>${ptTerima ? Fmt.escape(ptTerima.kode + ' - ' + ptTerima.nama) : '(tidak tercatat)'}</b><br>Pokok: ${Fmt.rp(pp.pokok)} · Bunga: ${Fmt.rp(pp.bunga)} · Denda: ${Fmt.rp(pp.denda)}` });
      });
    });
    events.sort((a, b) => (DT.parse(a.tgl) || 0) - (DT.parse(b.tgl) || 0));
    return `<div class="form-row no-print">
      <div><label>Pilih Nasabah</label><select data-change="set-lapPetugasNasabah">${optsNs}</select></div>
      <div><label>&nbsp;</label><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
    </div>
    <div class="info-box ok"><b>${Fmt.escape(ns.id)} — ${Fmt.escape(ns.nama)}</b> · ${Fmt.escape(ns.kelompok || '-')} · ${Fmt.escape(ns.hp || '-')}</div>
    <div class="timeline">${events.map(ev => `<div class="timeline-item">
      <div class="timeline-icon">${ev.icon}</div>
      <div class="timeline-content">
        <div class="timeline-date">${Fmt.date(ev.tgl)}</div>
        <div class="timeline-title">${Fmt.escape(ev.title)}</div>
        <div class="timeline-body">${ev.body}</div>
      </div></div>`).join('') || '<p class="text-muted">Belum ada aktivitas.</p>'}</div>`;
  },

  lapPetugasJejakPinjaman() {
    const pjList = Store.data.pinjaman;
    if (!UIState.lapPetugasPinjamanNo && pjList.length > 0) UIState.lapPetugasPinjamanNo = pjList[0].no;
    const pj = pjList.find(p => p.no === UIState.lapPetugasPinjamanNo);
    if (!pj) return '<p class="text-muted">Belum ada pinjaman.</p>';
    const optsPj = pjList.map(p => `<option value="${Fmt.escape(p.no)}" ${p.no === pj.no ? 'selected' : ''}>${Fmt.escape(p.no)}</option>`).join('');
    const ns = Calc.getNasabah(pj.idNasabah);
    const today = DT.today();
    const sum = Calc.summary(pj, today);
    const ptCair = Calc.getPetugas(pj.petugasPencairan), ptPJ = Calc.getPetugas(pj.petugasPJ);
    const pays = Store.data.pembayaran.filter(pp => pp.noPj === pj.no);
    const byPetugas = {};
    pays.forEach(pp => {
      const p = Calc.getPetugas(pp.petugas); const label = p ? p.kode + ' - ' + p.nama : '(tidak tercatat)';
      if (!byPetugas[label]) byPetugas[label] = { count: 0, total: 0 };
      byPetugas[label].count++; byPetugas[label].total += (+pp.pokok||0) + (+pp.bunga||0) + (+pp.denda||0);
    });
    const payRows = pays.map(pp => { const pt = Calc.getPetugas(pp.petugas);
      const siklusInfo = (+pp.siklus > 0) ? ` (Bln-${pp.siklus})` : '';
      return `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dotted #ddd;font-size:12px">
        <span>${Fmt.date(pp.tgl)}${siklusInfo}</span><span>${Fmt.rp((+pp.pokok||0)+(+pp.bunga||0)+(+pp.denda||0))}</span><span>${pt ? Fmt.escape(pt.kode) : '-'}</span>
      </div>`;
    }).join('');
    const mismatch = ptPJ && Object.keys(byPetugas).some(k => !k.startsWith(ptPJ.kode)) ?
      `<div class="info-box warn">⚠️ <b>Info:</b> PJ = ${Fmt.escape(ptPJ.kode)}, ada pembayaran diterima petugas lain. Valid, hanya info audit.</div>` : '';
    return `<div class="form-row no-print">
      <div><label>Pilih Pinjaman</label><select data-change="set-lapPetugasPinjaman">${optsPj}</select></div>
      <div><label>&nbsp;</label><button class="btn" data-action="print-current">🖨️ Cetak</button></div>
    </div>
    <div class="info-box ok"><b>${Fmt.escape(pj.no)}</b> — ${Fmt.escape(ns?.nama || '-')} · Plafon ${Fmt.rp(pj.plafon)} · ${pj.tenor} bulan · Bunga ${Fmt.dec(pj.bunga)}%/bulan<br>
      Status: <b>${pj.status}</b> · Sisa Pokok: <b>${Fmt.rp(sum.sisaPokok)}</b> · Total Tagihan: <b>${Fmt.rp(sum.totalTagihan)}</b></div>
    ${mismatch}
    <div class="timeline">
      <div class="timeline-item"><div class="timeline-icon">💸</div><div class="timeline-content">
        <div class="timeline-date">${Fmt.date(pj.tglPencairan)}</div>
        <div class="timeline-title">PENCAIRAN ${pj.no}</div>
        <div class="timeline-body">Dicairkan oleh: <b>${ptCair ? Fmt.escape(ptCair.kode + ' - ' + ptCair.nama) : '(tidak tercatat)'}</b><br>
          Nominal: ${Fmt.rp(pj.plafon)}<br>PJ ditunjuk: <b>${ptPJ ? Fmt.escape(ptPJ.kode + ' - ' + ptPJ.nama) : '-'}</b></div>
      </div></div>
      <div class="timeline-item"><div class="timeline-icon">💰</div><div class="timeline-content">
        <div class="timeline-date">PEMBAYARAN (${pays.length} transaksi)</div>
        <div class="timeline-title">Penerimaan Pembayaran</div>
        <div class="timeline-body">${payRows || '<em class="text-muted">Belum ada</em>'}
          <div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--border)">
            <b>Per Petugas:</b> ${Object.keys(byPetugas).length > 0 ? '<br>' + Object.keys(byPetugas).map(k => `• ${Fmt.escape(k)}: ${byPetugas[k].count} trx, ${Fmt.rp(byPetugas[k].total)}`).join('<br>') : '<br><em class="text-muted">-</em>'}
          </div>
        </div>
      </div></div>
    </div>`;
  }
};

/* ============ PRINT (kartu penagihan) ============ */
export const Print = {
  _openBlobTab(html) {
    try {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank');
      if (!w) {
        alert('Popup diblokir. Izinkan popup untuk mencetak.');
        URL.revokeObjectURL(url);
        return;
      }
      setTimeout(() => { try { w.print(); } catch(e) {} }, 600);
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch(e) {} }, 60000);
    } catch (e) {
      console.error('openBlobTab:', e);
      alert('Gagal membuka jendela cetak: ' + e.message);
    }
  },

  _kartuCSS(isSingle) {
    const base = `
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; font-family: Arial, 'Segoe UI', sans-serif; }
      .kartu { border: 1.5px dashed #1e4d8f; border-radius: 2mm; padding: 3mm; display: flex; flex-direction: column; overflow: hidden; font-size: calc(8pt * var(--scale, 1)); }
      .kh { text-align: center; margin-bottom: 2mm; }
      .kh-title { font-size: calc(10pt * var(--scale, 1)); font-weight: 700; color: #1e4d8f; letter-spacing: 0.5px; }
      .kh-sub { font-size: calc(7pt * var(--scale, 1)); color: #666; margin-top: 1mm; }
      .kh-period { font-size: calc(8pt * var(--scale, 1)); color: #333; margin-top: 1mm; }
      .kident { display: grid; grid-template-columns: auto 1fr auto 1fr; gap: 1mm 2mm; font-size: calc(7pt * var(--scale, 1)); border-top: 1px dotted #ccc; padding-top: 2mm; margin-bottom: 2mm; }
      .kident > div { display: flex; gap: 4px; }
      .kident span { color: #666; white-space: nowrap; }
      .kident b { color: #333; }
      .kident .span2 { grid-column: 1 / -1; }
      .ktbl { width: 100%; border-collapse: collapse; font-size: calc(7.5pt * var(--scale, 1)); margin-bottom: 1mm; }
      .ktbl th { background: #e7f3ff; padding: calc(1.5mm * var(--scale, 1)); border: 1px solid #1e4d8f; font-size: calc(6.5pt * var(--scale, 1)); text-transform: uppercase; text-align: center; }
      .ktbl td { padding: calc(1.5mm * var(--scale, 1)); border: 1px solid #ccc; }
      .ktbl td.num { text-align: right; font-variant-numeric: tabular-nums; }
      .ktbl tfoot td { background: #fff3cd; font-weight: 700; }
      .kpelunasan { background: #e8f5e9; padding: 2mm; border-left: 3px solid #28a745; border-radius: 1mm; margin-bottom: 1.5mm; }
      .kpelunasan-label { font-size: calc(7pt * var(--scale, 1)); color: #155724; font-weight: 700; }
      .kpelunasan-value { font-size: calc(10pt * var(--scale, 1)); font-weight: 700; color: #1e4d8f; }
      .kttd { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 2mm; font-size: calc(7pt * var(--scale, 1)); text-align: center; border-top: 1px dotted #ccc; padding-top: 2mm; margin-top: auto; }
      .kttd-line { border-bottom: 1px solid #333; margin-top: calc(6mm * var(--scale, 1)); }
      .no-print { position: fixed; top: 10px; right: 10px; z-index: 9999; display: flex; gap: 8px; }
      .no-print button { padding: 8px 16px; font-size: 13px; cursor: pointer; background: #1e4d8f; color: #fff; border: none; border-radius: 6px; font-weight: 600; }
      .no-print button.close { background: #6c757d; }
      @media print { .no-print { display: none !important; } }
    `;
    if (isSingle) {
      return base + `
        @page { size: A4 portrait; margin: 20mm; }
        body { display: flex; justify-content: center; align-items: center; min-height: 100vh; }
        @media print { body { min-height: 257mm; height: 257mm; } }
        .kartu { width: 165mm; }
      `;
    }
    return base + `
      @page { size: A4 landscape; margin: 5mm; }
      .page { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 3mm; height: 200mm; page-break-after: always; }
      .page:last-child { page-break-after: auto; }
      .kartu { min-height: 0; }
    `;
  },

  _kartuHTML(g, isSingle) {
    const scale = isSingle ? 1.25 : 1;
    const p = g.p, ns = g.ns;
    const periodLabel = formatPeriodLabel(g.periodStart, g.periodEnd);
    const periodCode = formatPeriodCode(g.periodStart, g.periodEnd);
    const sisaNow = Calc.sisaPokokNow(p);
    const pelunasan = sisaNow + g.totalTagihan;
    const dendaPaidInfo = Calc.totalDendaPaid(p.no) > 0
      ? `<div style="font-size:${6.5*scale}pt;color:#856404;font-style:italic;text-align:center">(Denda sudah ada pembayaran: Rp ${Fmt.num(Calc.totalDendaPaid(p.no))})</div>`
      : '';
    const siklusRows = g.siklus.map(({ s, st }) => `
      <tr>
        <td style="text-align:center">${Fmt.date(s.tglJT)}</td>
        <td class="num">${st.bungaTerutang > 0 ? Fmt.rp(st.bungaTerutang) : '-'}</td>
        <td class="num">${st.dendaAktif > 0 ? Fmt.rp(st.dendaAktif) : '-'}</td>
        <td class="num"><b>${Fmt.rp(st.totalTagihan)}</b></td>
      </tr>
    `).join('');
    return `
      <div class="kartu" style="--scale:${scale}">
        <div class="kh">
          <div class="kh-title">KARTU PENAGIHAN</div>
          <div class="kh-sub">${Fmt.escape(Store.data.setting.nama || 'BUMDes')}</div>
          <div class="kh-period">Periode: <b>${Fmt.escape(periodLabel)}</b></div>
        </div>
        <div class="kident">
          <div><span>No Kartu:</span><b>KP-${Fmt.escape(p.no)}-${Fmt.escape(periodCode)}</b></div>
          <div><span>Tgl Cetak:</span><b>${Fmt.date(DT.today())}</b></div>
          <div><span>Nama:</span><b>${Fmt.escape(ns?.nama || '-')}</b></div>
          <div><span>Pinjaman:</span><b>${Fmt.escape(p.no)}</b></div>
          <div class="span2"><span>Alamat:</span><b>${Fmt.escape(ns?.alamat || '-')}</b></div>
          <div><span>Plafon:</span><b>${Fmt.rp(p.plafon)}</b></div>
          <div><span>Sisa Pokok:</span><b style="color:#dc3545">${Fmt.rp(sisaNow)}</b></div>
          <div><span>Tenor:</span><b>${p.tenor} bln</b></div>
          <div><span>Bunga:</span><b>${Fmt.dec(p.bunga)}%/bln</b></div>
        </div>
        <table class="ktbl">
          <thead><tr><th>Tgl JT</th><th>Bunga</th><th>Denda</th><th>Total</th></tr></thead>
          <tbody>${siklusRows}</tbody>
          <tfoot><tr><td colspan="3" style="text-align:right">TOTAL TAGIHAN</td><td class="num">${Fmt.rp(g.totalTagihan)}</td></tr></tfoot>
        </table>
        ${dendaPaidInfo}
        <div class="kpelunasan">
          <div class="kpelunasan-label">💰 PELUNASAN (Sisa Pokok + Tagihan)</div>
          <div class="kpelunasan-value">${Fmt.rp(pelunasan)}</div>
          <div style="font-size:${6*scale}pt;color:#856404;font-style:italic">Bayar nominal ini → pinjaman LUNAS</div>
        </div>
        <div class="kttd">
          <div><div>Petugas</div><div class="kttd-line"></div></div>
          <div><div>Tgl Kunjungan</div><div class="kttd-line"></div></div>
          <div><div>TTD Nasabah</div><div class="kttd-line"></div></div>
        </div>
      </div>
    `;
  },

  kartuMassal() {
    const today = DT.today();
    const groups = UI.getPenagihanGroups(today);
    if (groups.length === 0) { alert('Tidak ada tagihan di periode ini.'); return; }
    const PAGE_SIZE = 4;
    const pages = [];
    for (let i = 0; i < groups.length; i += PAGE_SIZE) pages.push(groups.slice(i, i + PAGE_SIZE));
    const pagesHtml = pages.map(pageGroups => `<div class="page">${pageGroups.map(g => this._kartuHTML(g, false)).join('')}</div>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Kartu Penagihan Massal</title><style>${this._kartuCSS(false)}</style></head><body>
      ${pagesHtml}
      <div class="no-print">
        <button onclick="window.print()">🖨️ Cetak</button>
        <button class="close" onclick="window.close()">✕ Tutup</button>
      </div>
    </body></html>`;
    this._openBlobTab(html);
  },

  kartuSatu(noPj) {
    const today = DT.today();
    const groups = UI.getPenagihanGroups(today);
    const g = groups.find(x => x.p.no === noPj);
    if (!g) {
      alert('Pinjaman ' + noPj + ' tidak punya tagihan di periode ini.');
      return;
    }
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Kartu ${Fmt.escape(noPj)}</title><style>${this._kartuCSS(true)}</style></head><body>
      ${this._kartuHTML(g, true)}
      <div class="no-print">
        <button onclick="window.print()">🖨️ Cetak</button>
        <button class="close" onclick="window.close()">✕ Tutup</button>
      </div>
    </body></html>`;
    this._openBlobTab(html);
  }
};
