import { $, getAnggaranFormattedSafe } from './utils.js';

export const PAGE_STATE = {
  pendapatan:  { id:'PD', keuangan:[], sumber:null, anggaran:'' },
  belanja:     { id:'BJ', lokasi:'', judulKegiatan:'', pelaksana:null, bidang:[], keuangan:[],
                 sumber:null, sdgs:null, prioritas:null },
  penerimaan:  { id:'BR', keuangan:[], sumber:null, anggaran:'' },
  pengeluaran: { id:'BL', keuangan:[], sumber:null, anggaran:'' }
};

export function clearPageStates(){
  PAGE_STATE.pendapatan  = { id:'PD', keuangan:[], sumber:null, anggaran:'' };
  PAGE_STATE.belanja     = { id:'BJ', lokasi:'', judulKegiatan:'', pelaksana:null, bidang:[], keuangan:[],
                             sumber:null, sdgs:null, prioritas:null };
  PAGE_STATE.penerimaan  = { id:'BR', keuangan:[], sumber:null, anggaran:'' };
  PAGE_STATE.pengeluaran = { id:'BL', keuangan:[], sumber:null, anggaran:'' };
}

export function savePageState(page, ctrls){
  const st = PAGE_STATE[page]; if (!st) return;
  const { bidkeg, keu, flat } = ctrls || {};
  if (page === 'belanja'){
    st.lokasi        = $('lokasiInput') ? $('lokasiInput').value : '';
    st.judulKegiatan = $('judulInput')  ? $('judulInput').value  : '';
    st.pelaksana     = flat && flat.PEJABAT ? flat.PEJABAT.getValue() : null;
    st.bidang        = bidkeg ? bidkeg.selectedCodes() : [];
    st.keuangan      = keu    ? keu.selectedCodes()    : [];
    st.sumber        = flat && flat.SUMBER    ? flat.SUMBER.getValue()    : null;
    st.sdgs          = flat && flat.SDGS      ? flat.SDGS.getValue()      : null;
    st.prioritas     = flat && flat.PRIORITAS ? flat.PRIORITAS.getValue() : null;
  } else {
    st.keuangan = keu ? keu.selectedCodes() : [];
    st.sumber   = flat && flat.SUMBER ? flat.SUMBER.getValue() : null;
    st.anggaran = getAnggaranFormattedSafe();
  }
}

export function restorePageState(page, ctrls){
  const st = PAGE_STATE[page]; if (!st) return;
  const { bidkeg, keu, flat } = ctrls || {};
  if (page === 'belanja'){
    if ($('lokasiInput')) $('lokasiInput').value = st.lokasi || '';
    if ($('judulInput'))  $('judulInput').value  = st.judulKegiatan || '';
    if (bidkeg && bidkeg.restoreCodes) bidkeg.restoreCodes(st.bidang || []);
    if (keu    && keu.restoreCodes)    keu.restoreCodes(st.keuangan || []);
    if (flat && flat.PEJABAT && flat.PEJABAT.setValue) flat.PEJABAT.setValue(st.pelaksana);
    if (flat && flat.SUMBER    && flat.SUMBER.setValue)    flat.SUMBER.setValue(st.sumber);
    if (flat && flat.SDGS      && flat.SDGS.setValue)      flat.SDGS.setValue(st.sdgs);
    if (flat && flat.PRIORITAS && flat.PRIORITAS.setValue) flat.PRIORITAS.setValue(st.prioritas);
  } else {
    if (keu && keu.restoreCodes) keu.restoreCodes(st.keuangan || []);
    if (flat && flat.SUMBER && flat.SUMBER.setValue) flat.SUMBER.setValue(st.sumber);
    const el = $('anggaranInput');
    if (el) el.value = st.anggaran || '';
  }
}
