export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const cleanKode = k => String(k || '').replace(/\.+$/, '');
export const normKode  = k => {
  const s = String(k || '').trim();
  if (!s) return '';
  return s.endsWith('.') ? s : s + '.';
};

export function getKodeUraian(row){
  const c0 = String(row[0] ?? '').trim();
  const c1 = String(row[1] ?? '').trim();
  if (!c0 && !c1) return null;
  if (!c1) return { kode:'', uraian:c0 };
  return { kode:c0, uraian:c1 };
}
export function fmtItem(it){
  const k = cleanKode(it.kode);
  return k ? `${k} — ${it.uraian}` : it.uraian;
}
export function setStatus(text, cls){
  const el = $('status');
  if (!el) return;
  el.textContent = text;
  el.className = 'status ' + cls;
}
export function getAnggaranFormattedSafe(){
  const el = $('anggaranInput');
  return el ? el.value : '';
}
/* ===== Format & parse angka Indonesia ===== */
export function formatAnggaranInput(raw){
  let s = String(raw ?? '').replace(/[^\d,]/g, '');
  if (!s) return '';
  const firstComma = s.indexOf(',');
  let intPart = firstComma >= 0 ? s.slice(0, firstComma) : s;
  let decPart = firstComma >= 0 ? s.slice(firstComma + 1).replace(/,/g, '') : null;
  intPart = intPart.replace(/^0+(?=\d)/, '');
  if (intPart === '' && decPart !== null) intPart = '0';
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart !== null ? `${grouped},${decPart}` : grouped;
}
export function parseAnggaran(formatted){
  const s = String(formatted || '').replace(/\./g, '').replace(',', '.');
  if (!/\d/.test(s)) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
export function formatAngkaID(n){
  if (n === null || n === undefined || !isFinite(n)) return '';
  const neg = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const [intRaw, decRaw] = String(abs).split('.');
  const intPart = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  let decPart = decRaw || '';
  decPart = decPart.replace(/0+$/, '');
  return neg + intPart + (decPart ? ',' + decPart : '');
}
export function attachNumberFormat(input, onChange){
  if (!input) return;
  input.addEventListener('input', () => {
    const before = input.value;
    const caret = input.selectionStart ?? before.length;
    const sigBefore = (before.slice(0, caret).match(/[\d,]/g) || []).length;
    const formatted = formatAnggaranInput(before);
    input.value = formatted;
    let pos = 0, count = 0;
    while (pos < formatted.length && count < sigBefore){
      if (/[\d,]/.test(formatted[pos])) count++;
      pos++;
    }
    try { input.setSelectionRange(pos, pos); } catch(_) {}
    if (onChange) onChange();
  });
  input.addEventListener('blur', () => {
    let v = input.value;
    if (v.endsWith(',')) v = v.slice(0, -1);
    input.value = formatAnggaranInput(v);
    if (onChange) onChange();
  });
}

/* ===== Tahun anggaran global ===== */
const TAHUN_KEY = 'apbdes_tahun_anggaran';
export function getTahunAnggaran(){
  const stored = localStorage.getItem(TAHUN_KEY);
  if (stored) return stored;
  return String(new Date().getFullYear());
}
export function setTahunAnggaran(t){
  localStorage.setItem(TAHUN_KEY, String(t));
}
