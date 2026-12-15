/* ============================================================
   BUMDes v24.5 — core.js
   Config · Utils · TokenStore · IDB · Store · Status · IDGen · Calc · UIState
   Root module — tidak import apa-apa.
   v24.5 PATCH 1: UIState.collapsedGroups default {}
   ============================================================ */

export const APP_VERSION = '24.5';
export const GAS_URL = 'https://script.google.com/macros/s/AKfycbw8eVy9mAH87nT0EGMnmgNixyQg1NwtiFbMq19KvVVZe7h0hjcm4BG4RJAY2NfIhjbh/exec';

export const DEVICE_ID_KEY     = 'bumdes_device_id';
export const DEVICE_UUID_KEY   = 'bumdes_device_uuid';
export const OLD_STORAGE_KEY   = 'bumdes_v24_data';
export const OLD_TOKEN_KEY     = 'bumdes_device_token';
export const OLD_MIGRATION_KEYS = ['bumdes_v23_data', 'bumdes_v22_data', 'bumdes_v21_data'];

export const REQUEST_TIMEOUT   = 8000;
export const MOBILE_BREAKPOINT = 768;
export const SAVE_DEBOUNCE_MS  = 300;

export const PRIMARY_KEY = { petugas: 'kode', nasabah: 'id', pinjaman: 'no', pembayaran: 'id' };

/* ============ CONFIG ============ */
export const CONFIG = {
  tabs: [
    { id: 'dashboard',  icon: '📊', label: 'Dashboard' },
    { id: 'petugas',    icon: '🧑‍💼', label: 'Petugas',          group: 'master' },
    { id: 'nasabah',    icon: '👥', label: 'Nasabah',           group: 'master' },
    { id: 'pinjaman',   icon: '📝', label: 'Pinjaman',          group: 'master' },
    { id: 'siklus',     icon: '📅', label: 'Tagihan Bulanan',   group: 'transaksi' },
    { id: 'pembayaran', icon: '💵', label: 'Pembayaran',        group: 'transaksi' },
    { id: 'penagihan',  icon: '📋', label: 'Kartu Penagihan',   group: 'transaksi' },
    { id: 'tunggakan',  icon: '⚠️', label: 'Tunggakan',         group: 'laporan' },
    { id: 'rekap',      icon: '📈', label: 'Rekap',             group: 'laporan' },
    { id: 'laporan',    icon: '💰', label: 'Laporan Keuangan',  group: 'laporan' },
    { id: 'lap-petugas',icon: '👨‍💼', label: 'Laporan Petugas',  group: 'laporan' },
    { id: 'setting',    icon: '⚙️', label: 'Setting',           group: 'setting' }
  ],
  groups: [
    { id: 'master',    label: 'Master Data', icon: '💼' },
    { id: 'transaksi', label: 'Transaksi',   icon: '💵' },
    { id: 'laporan',   label: 'Laporan',     icon: '📈' },
    { id: 'setting',   label: 'Pengaturan',  icon: '⚙️' }
  ]
};

export const EMPTY_DATA = () => ({
  setting: { nama: '', alamat: '' },
  petugas: [], nasabah: [], pinjaman: [], pembayaran: [],
  _lastMod: {}, _outbox: [], _idSeen: {}
});

/* ============ FORMAT ============ */
export const Fmt = {
  rp: n => 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0)),
  num: n => new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0)),
  dec: (n, digits = 2) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(Number(n) || 0),
  date: d => {
    if (!d) return '-';
    if (typeof d === 'string') d = DT.parse(d);
    if (!d || isNaN(d)) return '-';
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
  },
  dateTime: ts => {
    if (!ts) return '-';
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  },
  escape: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]))
};

export const DT = {
  parse: s => {
    if (!s) return null;
    if (s instanceof Date) return s;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  },
  today: () => { const d = new Date(); d.setHours(0,0,0,0); return d; },
  toISO: d => {
    if (!d) return '';
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },
  todayISO: () => DT.toISO(new Date()),
  addMonthsClamp: (date, months) => {
    const d = new Date(date);
    const day = d.getDate();
    const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return target;
  },
  endOfMonth: (date) => {
    const d = new Date(date);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0);
  }
};

export const MONTH_NAMES = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

export function formatPeriodLabel(start, end) {
  if (!start || !end) return '-';
  const eom = DT.endOfMonth(end);
  const isStartFirst = start.getDate() === 1;
  const isEndLast = end.getDate() === eom.getDate();
  if (isStartFirst && isEndLast) {
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      return MONTH_NAMES[start.getMonth()] + ' ' + start.getFullYear();
    }
    if (start.getFullYear() === end.getFullYear()) {
      return MONTH_NAMES[start.getMonth()] + ' – ' + MONTH_NAMES[end.getMonth()] + ' ' + end.getFullYear();
    }
    return MONTH_NAMES[start.getMonth()] + ' ' + start.getFullYear() + ' – ' + MONTH_NAMES[end.getMonth()] + ' ' + end.getFullYear();
  }
  return Fmt.date(start) + ' – ' + Fmt.date(end);
}

export function formatPeriodCode(start, end) {
  if (!start || !end) return '';
  const s = start.getFullYear() + String(start.getMonth()+1).padStart(2,'0');
  const e = end.getFullYear() + String(end.getMonth()+1).padStart(2,'0');
  return s === e ? s : s + '-' + e;
}

export const trim = v => v === null || v === undefined ? '' : (typeof v === 'string' ? v.trim() : v);
export const isMobile = () => window.innerWidth <= MOBILE_BREAKPOINT;

/* ============ TOKEN STORE ============ */
export const TokenStore = {
  KEY_A: 'bumdes_dt_a',
  KEY_B: 'bumdes_dt_b',
  KEY_H: 'bumdes_dt_h',

  async sha256Hex(str) {
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {}
    let h1 = 0x12345678, h2 = 0x9abcdef0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0')) + ((h2 >>> 0).toString(16).padStart(8, '0'));
  },

  async save(token) {
    if (!token) return;
    try {
      const half = Math.ceil(token.length / 2);
      const a = btoa(token.slice(0, half));
      const b = btoa(token.slice(half));
      const h = await this.sha256Hex(token);
      localStorage.setItem(this.KEY_A, a);
      localStorage.setItem(this.KEY_B, b);
      localStorage.setItem(this.KEY_H, h);
      localStorage.removeItem(OLD_TOKEN_KEY);
    } catch (e) { console.error('TokenStore.save:', e); }
  },

  async load() {
    const a = localStorage.getItem(this.KEY_A);
    const b = localStorage.getItem(this.KEY_B);
    const h = localStorage.getItem(this.KEY_H);
    if (a && b && h) {
      try {
        const token = atob(a) + atob(b);
        const computed = await this.sha256Hex(token);
        if (computed === h) return token;
        console.warn('Token integrity check failed — clearing');
        this.clear();
        return null;
      } catch (e) {
        console.error('Token decode failed:', e);
        this.clear();
        return null;
      }
    }
    const old = localStorage.getItem(OLD_TOKEN_KEY);
    if (old) {
      await this.save(old);
      return old;
    }
    return null;
  },

  clear() {
    localStorage.removeItem(this.KEY_A);
    localStorage.removeItem(this.KEY_B);
    localStorage.removeItem(this.KEY_H);
    localStorage.removeItem(OLD_TOKEN_KEY);
  }
};

/* ============ INDEXEDDB ============ */
export const IDB = {
  db: null,
  DB_NAME: 'bumdes_v24_db',
  DB_VERSION: 1,
  STORES: ['setting', 'petugas', 'nasabah', 'pinjaman', 'pembayaran', 'meta'],

  async open() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB not supported'));
      const req = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('setting')) db.createObjectStore('setting');
        if (!db.objectStoreNames.contains('petugas')) db.createObjectStore('petugas', { keyPath: 'kode' });
        if (!db.objectStoreNames.contains('nasabah')) db.createObjectStore('nasabah', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('pinjaman')) db.createObjectStore('pinjaman', { keyPath: 'no' });
        if (!db.objectStoreNames.contains('pembayaran')) db.createObjectStore('pembayaran', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
      req.onerror = (e) => reject(e.target.error || new Error('IDB open error'));
      req.onblocked = () => reject(new Error('IDB blocked'));
    });
  },

  async get(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },

  async put(storeName, value, key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = key !== undefined ? store.put(value, key) : store.put(value);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async saveTable(storeName, rows) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const row of rows || []) {
        try { store.put(row); } catch (e) {}
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async clearAll() {
    for (const storeName of this.STORES) {
      await new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  },

  async loadAll() {
    const data = { setting: { nama: '', alamat: '' }, petugas: [], nasabah: [], pinjaman: [], pembayaran: [], _lastMod: {}, _outbox: [], _idSeen: {} };
    try {
      const setting = await this.get('setting', 'current');
      if (setting) data.setting = setting;
      data.petugas = await this.getAll('petugas');
      data.nasabah = await this.getAll('nasabah');
      data.pinjaman = await this.getAll('pinjaman');
      data.pembayaran = await this.getAll('pembayaran');
      const lastMod = await this.get('meta', 'lastMod');
      if (lastMod) data._lastMod = lastMod;
      const outbox = await this.get('meta', 'outbox');
      if (outbox) data._outbox = outbox;
      const idSeen = await this.get('meta', 'idSeen');
      if (idSeen) data._idSeen = idSeen;
    } catch (e) { console.error('IDB.loadAll:', e); }
    return data;
  },

  async saveAll(data) {
    await this.put('setting', data.setting || { nama: '', alamat: '' }, 'current');
    await this.put('meta', data._lastMod || {}, 'lastMod');
    await this.put('meta', data._outbox || [], 'outbox');
    await this.put('meta', data._idSeen || {}, 'idSeen');
    await this.saveTable('petugas', data.petugas || []);
    await this.saveTable('nasabah', data.nasabah || []);
    await this.saveTable('pinjaman', data.pinjaman || []);
    await this.saveTable('pembayaran', data.pembayaran || []);
  },

  async saveMeta(data) {
    await this.put('meta', data._lastMod || {}, 'lastMod');
    await this.put('meta', data._outbox || [], 'outbox');
    await this.put('meta', data._idSeen || {}, 'idSeen');
  },

  async saveSetting(data) {
    await this.put('setting', data.setting || { nama: '', alamat: '' }, 'current');
  }
};

/* ============ STORE ============ */
export const Store = {
  data: null, isOnline: false, deviceToken: null, deviceId: null, lastSyncAt: 0, bootDone: false,
  usingIDB: true,
  _dirtyTables: new Set(),
  _saveTimer: null,

  async init() {
    this.deviceToken = await TokenStore.load();
    this.deviceId = localStorage.getItem(DEVICE_ID_KEY);
    try {
      await IDB.open();
      this.usingIDB = true;
    } catch (e) {
      console.warn('IDB failed, fallback to localStorage:', e);
      this.usingIDB = false;
    }
    if (this.usingIDB) {
      const idbData = await IDB.loadAll();
      if (this._hasData(idbData)) {
        this.data = this._normalize(idbData);
        localStorage.removeItem(OLD_STORAGE_KEY);
        for (const k of OLD_MIGRATION_KEYS) localStorage.removeItem(k);
      } else {
        const migrated = this._migrateFromLocalStorage();
        if (migrated) {
          this.data = migrated;
          try { await IDB.saveAll(this.data); } catch (e) { console.error('migrate save:', e); }
          localStorage.removeItem(OLD_STORAGE_KEY);
          for (const k of OLD_MIGRATION_KEYS) localStorage.removeItem(k);
          console.log('✅ Migrasi localStorage v24.2 → IndexedDB selesai');
        } else {
          this.data = EMPTY_DATA();
        }
      }
    } else {
      this.data = this._loadFromLocalStorage() || EMPTY_DATA();
    }
  },

  _hasData(data) {
    if (!data) return false;
    if (data.petugas && data.petugas.length > 0) return true;
    if (data.nasabah && data.nasabah.length > 0) return true;
    if (data.pinjaman && data.pinjaman.length > 0) return true;
    if (data.pembayaran && data.pembayaran.length > 0) return true;
    if (data.setting && (data.setting.nama || data.setting.alamat)) return true;
    return false;
  },

  _normalize(data) {
    if (!data) return EMPTY_DATA();
    if (!data._lastMod) data._lastMod = {};
    if (!data._outbox) data._outbox = [];
    if (!data._idSeen) data._idSeen = {};
    if (!data.setting) data.setting = { nama: '', alamat: '' };
    ['petugas','nasabah','pinjaman','pembayaran'].forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
    return data;
  },

  _migrateFromLocalStorage() {
    let raw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!raw) {
      for (const key of OLD_MIGRATION_KEYS) {
        const old = localStorage.getItem(key);
        if (old) { raw = old; break; }
      }
    }
    if (!raw) return null;
    try { return this._normalize(JSON.parse(raw)); }
    catch (e) { console.error('migrate parse:', e); return null; }
  },

  _loadFromLocalStorage() {
    const raw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!raw) return null;
    try { return this._normalize(JSON.parse(raw)); }
    catch (e) { return null; }
  },

  markDirty(table) {
    this._dirtyTables.add(table);
    this.scheduleSave();
  },

  scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._flushDirty(), SAVE_DEBOUNCE_MS);
  },

  async _flushDirty() {
    const tables = Array.from(this._dirtyTables);
    this._dirtyTables.clear();
    if (tables.length === 0) return;
    try {
      if (this.usingIDB) {
        for (const table of tables) {
          if (table === 'meta') await IDB.saveMeta(this.data);
          else if (table === 'setting') await IDB.saveSetting(this.data);
          else await IDB.saveTable(table, this.data[table] || []);
        }
      } else {
        localStorage.setItem(OLD_STORAGE_KEY, JSON.stringify(this.data));
      }
    } catch (e) { console.error('_flushDirty:', e); }
  },

  async saveAllNow() {
    this._dirtyTables.clear();
    if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
    try {
      if (this.usingIDB) await IDB.saveAll(this.data);
      else localStorage.setItem(OLD_STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) { console.error('saveAllNow:', e); }
  },

  // v24.5: accept optional table
  saveLocal(table) {
    if (table) {
      this._dirtyTables.add(table);
    } else {
      ['setting','petugas','nasabah','pinjaman','pembayaran','meta']
        .forEach(t => this._dirtyTables.add(t));
    }
    this.scheduleSave();
  },

  hasBootstrap() {
    const lm = this.data._lastMod || {};
    return Object.keys(lm).length > 0;
  }
};

/* ============ STATUS ============ */
export const Status = {
  current: 'syncing',
  set(status) {
    this.current = status;
    const el = document.getElementById('hdrStatus');
    if (!el) return;
    el.className = 'badge-status ' + status;
    const map = { synced: '🟢 Tersinkron', syncing: '⏳ Sinkron...', saving: '💾 Menyimpan...', unsaved: '⚠️ Belum Tersimpan', offline: '🔴 Offline', pending: '⏳ Menunggu Approval', suspended: '⛔ Suspend' };
    el.textContent = map[status] || status;
  }
};

/* ============ ID GENERATOR ============ */
export const IDGen = {
  nasabah() {
    Store.data._idSeen = Store.data._idSeen || {};
    const live = (Store.data.nasabah || []).map(n => { const m = /^NS(\d+)$/.exec(n.id); return m ? +m[1] : 0; });
    const seen = Store.data._idSeen.nasabah || 0;
    const next = Math.max(seen, ...live, 0) + 1;
    Store.data._idSeen.nasabah = next;
    Store.markDirty('meta');
    return 'NS' + String(next).padStart(3, '0');
  },
  petugas() {
    Store.data._idSeen = Store.data._idSeen || {};
    const live = (Store.data.petugas || []).map(p => { const m = /^PTG(\d+)$/.exec(p.kode); return m ? +m[1] : 0; });
    const seen = Store.data._idSeen.petugas || 0;
    const next = Math.max(seen, ...live, 0) + 1;
    Store.data._idSeen.petugas = next;
    Store.markDirty('meta');
    return 'PTG' + String(next).padStart(3, '0');
  },
  pinjaman(year) {
    Store.data._idSeen = Store.data._idSeen || {};
    const live = (Store.data.pinjaman || []).map(p => {
      const m = /^PJ(\d{4})(\d+)$/.exec(p.no);
      return m && +m[1] === year ? +m[2] : 0;
    });
    const seen = Store.data._idSeen['pinjaman_' + year] || 0;
    const next = Math.max(seen, ...live, 0) + 1;
    Store.data._idSeen['pinjaman_' + year] = next;
    Store.markDirty('meta');
    return `PJ${year}${String(next).padStart(3, '0')}`;
  },
  pembayaran() { return 'PB' + Date.now() + String(Math.floor(Math.random() * 1000)).padStart(3, '0'); }
};

/* ============ CALC (v24.5: denda Opsi C + telatBulan) ============ */
export const Calc = {
  getPinjaman(no) { return Store.data.pinjaman.find(p => p.no === no); },
  getNasabah(id) { return Store.data.nasabah.find(n => n.id === id); },
  getPetugas(k) { return Store.data.petugas.find(p => p.kode === k); },

  sisaPokokNow(p) {
    if (!p) return 0;
    const paid = Store.data.pembayaran.filter(pp => pp.noPj === p.no).reduce((s, pp) => s + (+pp.pokok || 0), 0);
    return Math.max(0, p.plafon - paid);
  },

  sisaPokokAt(p, date) {
    if (!p) return 0;
    const paid = Store.data.pembayaran
      .filter(pp => pp.noPj === p.no && DT.parse(pp.tgl) < date)
      .reduce((s, pp) => s + (+pp.pokok || 0), 0);
    return Math.max(0, p.plafon - paid);
  },

  totalBungaPaid(noPj) { return Store.data.pembayaran.filter(pp => pp.noPj === noPj).reduce((s, pp) => s + (+pp.bunga || 0), 0); },
  totalDendaPaid(noPj) { return Store.data.pembayaran.filter(pp => pp.noPj === noPj).reduce((s, pp) => s + (+pp.denda || 0), 0); },

  buildSiklus(p) {
    if (!p || !p.tglPencairan || !p.tenor) return [];
    const pencairan = DT.parse(p.tglPencairan);
    if (!pencairan) return [];
    const rows = [];
    for (let i = 1; i <= p.tenor; i++) {
      const tglJT = DT.addMonthsClamp(pencairan, i);
      const sisaPokok = this.sisaPokokAt(p, tglJT);
      const bungaSiklus = Math.round(sisaPokok * p.bunga / 100);
      rows.push({ siklus: i, tglJT, sisaPokok, bungaSiklus });
    }
    return rows;
  },

  alokasiBunga(p) {
    const siklus = this.buildSiklus(p);
    if (!siklus.length) return [];
    const payments = Store.data.pembayaran
      .filter(pp => pp.noPj === p.no && (+pp.bunga || 0) > 0)
      .map(pp => ({ tgl: DT.parse(pp.tgl), bunga: +pp.bunga || 0, petugas: pp.petugas, id: pp.id, siklus: +(pp.siklus) || 0 }))
      .filter(pp => pp.tgl).sort((a, b) => a.tgl - b.tgl);
    const result = siklus.map(s => ({ siklus: s.siklus, tglJT: s.tglJT, sisaPokok: s.sisaPokok,
      wajib: s.bungaSiklus, dibayar: 0, kurang: s.bungaSiklus, tglLunas: null, payments: [] }));
    for (const pay of payments) {
      let remaining = pay.bunga;
      if (pay.siklus > 0 && pay.siklus <= result.length) {
        const r = result[pay.siklus - 1];
        if (r.kurang > 0) {
          const alloc = Math.min(remaining, r.kurang);
          r.dibayar += alloc; r.kurang -= alloc; remaining -= alloc;
          r.payments.push({ tgl: pay.tgl, nominal: alloc, petugas: pay.petugas, id: pay.id, direct: true });
          if (r.kurang === 0 && !r.tglLunas) r.tglLunas = pay.tgl;
        }
      }
      if (remaining > 0) {
        for (const r of result) {
          if (remaining <= 0) break;
          if (r.kurang <= 0) continue;
          const alloc = Math.min(remaining, r.kurang);
          r.dibayar += alloc; r.kurang -= alloc; remaining -= alloc;
          r.payments.push({ tgl: pay.tgl, nominal: alloc, petugas: pay.petugas, id: pay.id });
          if (r.kurang === 0 && !r.tglLunas) r.tglLunas = pay.tgl;
        }
      }
    }
    return result;
  },

  statusPerBulan(p, today) {
    const alokasi = this.alokasiBunga(p);
    const dendaPaidTotal = this.totalDendaPaid(p.no);

    // Pass 1: status dasar
    const result = alokasi.map(a => {
      const endOfM = DT.endOfMonth(a.tglJT);
      const isFuture = today < a.tglJT;
      const inGrace = !isFuture && today <= endOfM;
      const pastGrace = today > endOfM;
      let status, telatBulan = 0;
      if (isFuture) status = 'Belum JT';
      else if (a.kurang === 0 && a.tglLunas) {
        if (a.tglLunas <= endOfM) status = 'Lunas';
        else {
          status = 'Telat';
          telatBulan = (a.tglLunas.getFullYear() - endOfM.getFullYear()) * 12
                     + (a.tglLunas.getMonth() - endOfM.getMonth());
          if (telatBulan < 1) telatBulan = 1;
        }
      } else if (inGrace) status = 'Aktif';
      else if (pastGrace) { status = a.dibayar > 0 ? 'Sebagian' : 'Belum'; }
      else status = 'Belum JT';
      return {
        siklus: a.siklus, tglJT: a.tglJT, endOfMonth: endOfM, sisaPokok: a.sisaPokok,
        wajib: a.wajib, dibayar: a.dibayar, kurang: a.kurang, tglLunas: a.tglLunas,
        status, telatBulan, dendaAktif: 0,
        bungaTerutang: isFuture ? 0 : a.kurang,
        isFuture, inGrace, pastGrace, payments: a.payments
      };
    });

    // Pass 2: propagasi denda Opsi C
    for (let i = 1; i < result.length; i++) {
      const prev = result[i - 1];
      const curr = result[i];
      if (curr.isFuture) continue;
      const prevNunggakAtEOM = !prev.tglLunas || prev.tglLunas > prev.endOfMonth;
      if (prevNunggakAtEOM && curr.kurang > 0) {
        curr.dendaAktif = p.denda;
      }
    }

    // Pass 3: potong dendaPaid FIFO
    let dendaPaidRemaining = dendaPaidTotal;
    for (const b of result) {
      if (b.dendaAktif > 0 && dendaPaidRemaining > 0) {
        const deduct = Math.min(b.dendaAktif, dendaPaidRemaining);
        b.dendaAktif -= deduct; dendaPaidRemaining -= deduct;
      }
    }
    return result;
  },

  summary(p, today) {
    const perBulan = this.statusPerBulan(p, today);
    let totalBungaTerutang = 0, totalDendaAktif = 0, bulanBermasalah = 0;
    for (const b of perBulan) {
      totalBungaTerutang += b.bungaTerutang;
      totalDendaAktif += b.dendaAktif;
      if (b.status === 'Telat' || b.status === 'Sebagian' || b.status === 'Belum') bulanBermasalah++;
    }
    return { totalBungaTerutang, totalDendaAktif, totalTagihan: totalBungaTerutang + totalDendaAktif,
      sisaPokok: this.sisaPokokNow(p), bulanTelat: bulanBermasalah, bulanBermasalah,
      overdueCount: bulanBermasalah, perBulan };
  },

  status(p, row, all, today) {
    const perBulan = this.statusPerBulan(p, today);
    const b = perBulan.find(x => x.siklus === row.siklus);
    if (!b) return { bungaTerutang: 0, dendaAktif: 0, totalTagihan: 0, bulanTelat: 0, firstUnpaid: null, isFuture: true, statusSiklus: 'Belum JT', overdueCount: 0 };
    const firstUnpaid = perBulan.find(x => x.dendaAktif > 0 || x.bungaTerutang > 0) || null;
    return { bungaTerutang: b.bungaTerutang, dendaAktif: b.dendaAktif, totalTagihan: b.bungaTerutang + b.dendaAktif,
      bulanTelat: perBulan.filter(x => x.dendaAktif > 0).length, firstUnpaid, isFuture: b.isFuture,
      statusSiklus: b.status, overdueCount: perBulan.filter(x => x.dendaAktif > 0).length };
  },

  statusBadge(s) {
    return { 'Lunas':'b-lunas','Telat':'b-warn','Aktif':'b-info','Sebagian':'b-sebagian','Belum':'b-belum','Belum JT':'b-future' }[s] || 'b-info';
  }
};

/* ============ UI STATE (v24.5 PATCH 1: collapsedGroups) ============ */
export const UIState = {
  activeTab: 'dashboard',
  penagihanFilter: 'aktif', penagihanSearch: '',
  penagihanStart: null, penagihanEnd: null,
  siklusPj: null,
  rekapStart: null, rekapEnd: null,
  laporanStart: null, laporanEnd: null,
  lapPetugasTab: 'summary',
  lapPetugasKode: null, lapPetugasNasabahId: null, lapPetugasPinjamanNo: null,
  pages: {}, expandedRows: {},
  sorts: {},
  collapsedGroups: {}   // ← v24.5 PATCH 1
};
