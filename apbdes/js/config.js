/* ============================================================
   KONFIGURASI — ganti URL deployment di sini
   ============================================================ */
export const GAS_URL  = 'https://script.google.com/macros/s/AKfycbxcRAKqq7ntjo8Zv1hpUAyNhFNgQI2iREOwsjhZyedq_EiK0hSXNbHHxMzRtCB12H5uVA/exec';
export const CRUD_GAS = 'https://script.google.com/macros/s/AKfycbwB5-addTVZguJ-AkiPjfCWzTCriKqg2QsoYGA7QFpksshjjTjIbS8SmKjqGMxzdhBGoA/exec';

export const PAGE_FIELDS = {
  pendapatan:  ['keuangan','sumber'],
  belanja:     ['lokasi','judulKegiatan','pelaksana','bidang','keuangan','sumber','sdgs','prioritas'],
  penerimaan:  ['keuangan','sumber'],
  pengeluaran: ['keuangan','sumber']
};

export const PAGE_SUMMARY = {
  pendapatan:  ['anggaran','keuangan','sumber'],
  belanja:     ['lokasi','judulKegiatan','pelaksana','bidang','keuangan','sumber','sdgs','prioritas','nilaiRab'],
  penerimaan:  ['anggaran','keuangan','sumber'],
  pengeluaran: ['anggaran','keuangan','sumber']
};

export const LABEL_MAP = {
  lokasi:        'Lokasi',
  judulKegiatan: 'Judul Kegiatan',
  pelaksana:     'Pelaksana Kegiatan',
  bidang:        'Bidang / Kegiatan',
  keuangan:      'Keuangan',
  sumber:        'Sumber Dana',
  sdgs:          'SDGs Desa',
  prioritas:     'Prioritas'
};

export const PAGE_KEU_TAG = {
  pendapatan:  'hanya PENDAPATAN',
  belanja:     'hanya BELANJA',
  penerimaan:  'Penerimaan Pembiayaan',
  pengeluaran: 'Pengeluaran Pembiayaan'
};

export const VALID_PAGES = ['apbdes','pendapatan','belanja','penerimaan','pengeluaran','rab'];
