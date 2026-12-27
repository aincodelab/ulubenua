import { ALL_SS, SearchableSelect } from './searchable-select.js';
import { cleanKode, normKode, getKodeUraian, $ } from './utils.js';
import { PAGE_KEU_TAG } from './config.js';

export const STORES = {
  BIDKEG:{rows:[]}, KEU:{rows:[]}, SUMBER:{rows:[]},
  SDGS:{rows:[]}, PRIORITAS:{rows:[]}, PEJABAT:{rows:[]},
  KOP:{rows:[], data:{}}
};

export function splitBySheet(data){
  Object.keys(STORES).forEach(name => {
    const v = data[name];
    if (name === 'KOP'){
      STORES.KOP.data = (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
      STORES.KOP.rows = [];
    } else {
      STORES[name].rows = Array.isArray(v) ? v : [];
    }
  });
}

export function parseSheetRows(rows, cascade){
  if (!rows || !rows.length) return [];
  const first = String(rows[0]?.[0] || '').trim().toUpperCase();
  const skip  = /^(KODE|NO|NOMOR)$/.test(first) ? 1 : 0;
  const out = [];
  for (let i = skip; i < rows.length; i++){
    const ku = getKodeUraian(rows[i]);
    if (!ku) continue;
    if (!cascade){ out.push({ kode:ku.kode, uraian:ku.uraian }); continue; }
    if (!ku.kode) continue;
    const kode = normKode(ku.kode);
    const parts  = kode.split('.').filter(Boolean);
    const level  = parts.length || 1;
    const core   = kode.replace(/\.+$/, '');
    const dot    = core.lastIndexOf('.');
    const parent = dot >= 0 ? core.slice(0, dot + 1) : null;
    out.push({ kode, uraian:ku.uraian, level, parent });
  }
  return out;
}

export function filterKeuByPage(rows, page){
  if (!rows || !rows.length) return [];
  const level1 = [];
  rows.forEach(r => {
    const k = normKode(r[0]);
    if (/^\d+\.$/.test(k)) level1.push({ kode:k, uraian:String(r[1] || '').trim() });
  });
  const cat = {};
  level1.forEach(l => {
    const u = l.uraian.toUpperCase();
    if (/\bPENDAPATAN\b/.test(u) && !/PEMBIAYAAN/.test(u)){
      if (!cat.pendapatan) cat.pendapatan = l.kode;
    }
    if (/\bBELANJA\b/.test(u)){
      if (!cat.belanja) cat.belanja = l.kode;
    }
    if (/PEMBIAYAAN/.test(u)){
      if (!cat.pembiayaan) cat.pembiayaan = l.kode;
    }
  });
  if (!cat.pendapatan && !cat.belanja && !cat.pembiayaan){
    level1.forEach(l => {
      const n = l.kode.replace(/[^\d]/g, '');
      if (n === '1' || n === '4') cat.pendapatan = cat.pendapatan || l.kode;
      if (n === '2' || n === '5') cat.belanja    = cat.belanja    || l.kode;
      if (n === '3' || n === '6') cat.pembiayaan = cat.pembiayaan || l.kode;
    });
  }
  const prefixes = [];
  if (page === 'pendapatan' && cat.pendapatan) prefixes.push(cat.pendapatan);
  else if (page === 'belanja' && cat.belanja) prefixes.push(cat.belanja);
  else if (page === 'penerimaan' && cat.pembiayaan){
    const pemb = cat.pembiayaan.replace(/\.$/, '');
    rows.forEach(r => {
      const k = normKode(r[0]);
      const u = String(r[1] || '').toUpperCase();
      if (k.startsWith(pemb + '.') && /PENERIMAAN/.test(u)) prefixes.push(k);
    });
    if (!prefixes.length) prefixes.push(cat.pembiayaan);
  }
  else if (page === 'pengeluaran' && cat.pembiayaan){
    const pemb = cat.pembiayaan.replace(/\.$/, '');
    rows.forEach(r => {
      const k = normKode(r[0]);
      const u = String(r[1] || '').toUpperCase();
      if (k.startsWith(pemb + '.') && /PENGELUARAN/.test(u)) prefixes.push(k);
    });
    if (!prefixes.length) prefixes.push(cat.pembiayaan);
  }
  if (!prefixes.length) return rows;

  const matched = new Set();
  rows.forEach(r => {
    const kode = normKode(r[0]);
    const kk = kode.replace(/\.$/, '');
    for (const p of prefixes){
      const pp = p.replace(/\.$/, '');
      if (kk === pp || kk.startsWith(pp + '.')){ matched.add(kode); break; }
    }
  });
  const allCodes = new Set(matched);
  matched.forEach(kode => {
    let k = kode.replace(/\.$/, '');
    while (true){
      const i = k.lastIndexOf('.');
      if (i < 0) break;
      allCodes.add(k.slice(0, i + 1));
      k = k.slice(0, i);
    }
  });
  return rows.filter(r => allCodes.has(normKode(r[0])));
}

export function buildCascadeSS(rows, container, labels, onChangeCb){
  for (const ss of Array.from(ALL_SS)){
    if (container.contains(ss.host)) ss.destroy();
  }
  container.innerHTML = '';
  const items = parseSheetRows(rows, true);
  if (!items.length){
    container.innerHTML = `<div class="empty">Tidak ada data untuk filter ini.</div>`;
    return { getSelected:()=>[], selectedCodes:()=>[], restoreCodes:()=>{}, setDisabled:()=>{} };
  }
  const codeSet = new Set(items.map(i => i.kode));
  items.forEach(it => {
    let p = it.parent;
    while (p && !codeSet.has(p)){
      const core = p.replace(/\.+$/, '');
      const d = core.lastIndexOf('.');
      p = d >= 0 ? core.slice(0, d + 1) : null;
    }
    it.parent = p;
  });
  const byParent = new Map();
  items.forEach(it => {
    const k = it.parent || '__root__';
    if (!byParent.has(k)) byParent.set(k, []);
    byParent.get(k).push(it);
  });
  byParent.forEach(list => list.sort((a,b) => a.kode.localeCompare(b.kode)));
  const maxLevel = Math.max(...items.map(i => i.level));
  const ssList = [];
  for (let lv = 1; lv <= maxLevel; lv++){
    const field = document.createElement('div');
    field.className = 'field';
    const label = document.createElement('label');
    label.textContent = labels[lv - 1] || `Level ${lv}`;
    const host = document.createElement('div');
    field.append(label, host);
    container.appendChild(field);
    const levelIdx = lv - 1;
    const ss = new SearchableSelect(host, {
      placeholder: 'Ketik untuk mencari…',
      onChange: item => {
        for (let i = levelIdx + 1; i < ssList.length; i++){
          ssList[i].clear({ silent:true });
          ssList[i].setOptions([]);
          ssList[i].setDisabled(true);
        }
        if (item && levelIdx + 1 < ssList.length){
          const kids = byParent.get(item.value) || [];
          if (kids.length){
            ssList[levelIdx + 1].setOptions(kids.map(k => {
              const kk = cleanKode(k.kode);
              return { value:k.kode, kode:kk, uraian:k.uraian,
                       label: kk ? `${kk} — ${k.uraian}` : k.uraian };
            }));
            ssList[levelIdx + 1].setDisabled(false);
          }
        }
        if (onChangeCb) onChangeCb();
      }
    });
    ssList.push(ss);
  }
  const roots = byParent.get('__root__') || [];
  if (roots.length){
    ssList[0].setOptions(roots.map(r => {
      const kk = cleanKode(r.kode);
      return { value:r.kode, kode:kk, uraian:r.uraian,
               label: kk ? `${kk} — ${r.uraian}` : r.uraian };
    }));
  }
  for (let i = 1; i < ssList.length; i++) ssList[i].setDisabled(true);
  return {
    getSelected(){
      const out = [];
      ssList.forEach(ss => {
        if (!ss.selected) return;
        const it = items.find(i => i.kode === ss.selected.value);
        if (it) out.push(it);
      });
      return out;
    },
    selectedCodes(){
      return ssList.map(ss => ss.selected ? ss.selected.value : null).filter(Boolean);
    },
    restoreCodes(codes){
      ssList.forEach((ss, i) => {
        ss.clear({ silent:true });
        if (i > 0){ ss.setOptions([]); ss.setDisabled(true); }
      });
      if (ssList[0] && ssList[0].items.length) ssList[0].setDisabled(false);
      if (!codes || !codes.length) return;
      for (let i = 0; i < ssList.length && i < codes.length; i++){
        const code = codes[i];
        if (!code) break;
        const it = ssList[i].items.find(x => x.value === code);
        if (!it) break;
        ssList[i].selected = it;
        ssList[i].input.value = it.label;
        ssList[i].clearBtn.hidden = false;
        if (i + 1 < ssList.length){
          const kids = byParent.get(it.value) || [];
          if (kids.length){
            ssList[i+1].setOptions(kids.map(k => {
              const kk = cleanKode(k.kode);
              return { value:k.kode, kode:kk, uraian:k.uraian,
                       label: kk ? `${kk} — ${k.uraian}` : k.uraian };
            }));
            ssList[i+1].setDisabled(false);
          }
        }
      }
    },
    setDisabled(d){
      if (d){ ssList.forEach(ss => ss.setDisabled(true)); return; }
      ssList.forEach((ss, i) => {
        if (i === 0) ss.setDisabled(false);
        else ss.setDisabled(ss.items.length === 0);
      });
    }
  };
}

/* Flat dropdown: value = KODE (fallback uraian) */
export function buildFlatSS(key, host, placeholder, onChangeCb){
  for (const ss of Array.from(ALL_SS)){
    if (host.contains(ss.host)) ss.destroy();
  }
  host.innerHTML = '';

  if (key === 'PEJABAT'){
    const items = (STORES.PEJABAT.rows || []).map(r => ({
      kode:String(r[0] ?? '').trim(),
      nama:String(r[1] ?? '').trim(),
      jabatan:String(r[2] ?? '').trim()
    })).filter(x => x.kode || x.nama);
    if (!items.length){
      host.innerHTML = `<div class="empty">Sheet <b>PEJABAT</b> kosong.</div>`;
      return { getSelected:()=>[], getValue:()=>null, setValue:()=>{}, setDisabled:()=>{} };
    }
    const valueOf = it => it.kode || it.nama;
    const ss = new SearchableSelect(host, {
      placeholder: placeholder || 'Ketik untuk mencari…',
      onChange: () => onChangeCb && onChangeCb()
    });
    ss.setOptions(items.map((it, idx) => ({
      value:String(valueOf(it) || idx),
      kode:it.kode,
      uraian:`${it.nama}${it.jabatan ? ' (' + it.jabatan + ')' : ''}`,
      label: it.kode ? `${it.kode} — ${it.nama}${it.jabatan ? ' (' + it.jabatan + ')' : ''}` : it.nama
    })));
    return {
      getSelected(){
        if (!ss.selected) return [];
        const it = items.find(x => valueOf(x) === ss.selected.value);
        return it ? [it] : [];
      },
      getValue(){ return ss.selected ? ss.selected.value : null; },
      setValue(v){ ss.setValue(v); },
      setDisabled(d){ ss.setDisabled(d); }
    };
  }

  const items = parseSheetRows(STORES[key].rows, false).filter(i => i.kode || i.uraian);
  if (!items.length){
    host.innerHTML = `<div class="empty">Sheet <b>${key}</b> kosong.</div>`;
    return { getSelected:()=>[], getValue:()=>null, setValue:()=>{}, setDisabled:()=>{} };
  }
  const valueOf = it => {
    const k = String(it.kode || '').trim();
    return k || String(it.uraian || '').trim();
  };
  const ss = new SearchableSelect(host, {
    placeholder: placeholder || 'Ketik untuk mencari…',
    onChange: () => onChangeCb && onChangeCb()
  });
  ss.setOptions(items.map((it, idx) => {
    const kk = cleanKode(it.kode);
    const val = valueOf(it);
    return {
      value:String(val || idx),
      kode:kk,
      uraian:it.uraian,
      label: kk ? `${kk} — ${it.uraian}` : it.uraian
    };
  }));
  return {
    getSelected(){
      if (!ss.selected) return [];
      const it = items.find(x => valueOf(x) === ss.selected.value);
      return it ? [it] : [];
    },
    getValue(){ return ss.selected ? ss.selected.value : null; },
    setValue(v){ ss.setValue(v); },
    setDisabled(d){ ss.setDisabled(d); }
  };
}

export function rebuildKeuForPage(page, container, onChangeCb){
  const filtered = filterKeuByPage(STORES.KEU.rows, page);
  const ctrl = buildCascadeSS(filtered, container,
    ['Kelompok','Sub Kelompok','Jenis','Rincian'], onChangeCb);
  const tag = $('keuScopeTag');
  if (tag) tag.textContent = PAGE_KEU_TAG[page] || '—';
  return ctrl;
}
