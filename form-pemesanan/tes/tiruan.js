// Tiruan layanan Google Apps Script, seperlunya untuk menguji Kode.gs tanpa akun Google.
// Meniru hal yang sering menjebak: teks "0812" berubah jadi angka, teks berawalan "=" jadi rumus,
// daftar pilihan yang menolak nilai lain, dan sel rumus yang tidak boleh ditimpa.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WIB = 7 * 3600e3;
const tgl = (s) => new Date(Date.parse(s + 'T00:00:00Z') - WIB);          // 'yyyy-MM-dd' tengah malam WIB
const keTeks = (d) => new Date(d.getTime() + WIB).toISOString().slice(0, 10);

function formatTanggal(d, tz, pola) {
  if (tz !== 'Asia/Jakarta') throw new Error('zona waktu tak terduga: ' + tz);
  const w = new Date(d.getTime() + WIB).toISOString();
  const p = { yyyy: w.slice(0, 4), yy: w.slice(2, 4), MM: w.slice(5, 7), dd: w.slice(8, 10), HH: w.slice(11, 13), mm: w.slice(14, 16) };
  return pola.replace(/yyyy|yy|MM|dd|HH|mm|M|d/g, (k) => k === 'M' ? String(+p.MM) : k === 'd' ? String(+p.dd) : p[k]);
}

class Lembar {
  constructor(buku, nama, id, baris, kolom) {
    Object.assign(this, { buku, nama, id, baris, kolom, sel: new Map(), tampil: new Map(), rumus: {}, format: {}, daftar: {}, link: new Map(), timpaRumus: [], timpa: new Set() });
  }
  kunci(b, k) { return b + ',' + k; }
  ada(b, k) { if (b < 1 || k < 1 || b > this.baris || k > this.kolom) throw new Error(`di luar tab ${this.nama}: ${b},${k}`); }
  rumusAsli(b, k) { const r = this.rumus[k]; return r && b >= 5 ? r : b <= 50 && this.rumus[b + ',' + k] || null; }   // rumus satu kolom, atau satu sel di bagian atas tab
  rumusDi(b, k) {
    const s = this.kunci(b, k), isi = this.sel.get(s);
    if (isi?.rumusManual) return isi;
    return this.timpa.size && this.timpa.has(s) ? null : this.rumusAsli(b, k);
  }
  teksRumus(b, k) { const r = this.rumusDi(b, k); return !r ? '' : r.rumusManual || `=RUMUS(${this.nama};${k})`; }
  tampilan(b, k) { const t = this.tampil.get(this.kunci(b, k)), v = this.baca(b, k); return t !== undefined ? t : v instanceof Date ? keTeks(v) : String(v); }
  menimpa(b, k) { if (!this.rumusDi(b, k)) return; this.timpaRumus.push([b, k]); if (this.rumusAsli(b, k)) this.timpa.add(this.kunci(b, k)); }
  baca(b, k) {
    this.ada(b, k);
    const r = this.rumusDi(b, k);
    if (r && r.hitung) return r.hitung(b);
    if (r) return '#RUMUS';
    const v = this.sel.get(this.kunci(b, k));
    return v === undefined ? (this.kotak?.has(k) && b >= 5 ? false : '') : v;
  }
  tulis(b, k, v) {
    this.ada(b, k);
    if (this.gagalDi && this.gagalDi(b, k)) throw new Error('gangguan layanan (tiruan)');
    this.menimpa(b, k);
    let isi = v;
    if (typeof v === 'string') {
      if (v[0] === "'") isi = v.slice(1);
      else if (v[0] === '=') isi = { rumusManual: v };
      else if (this.format[k] !== '@' && this.format[this.kunci(b, k)] !== '@') {
        if (/^[+-]?\d+$/.test(v)) isi = Number(v);
        else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) isi = tgl(v);
        else if (/^\d{1,2} (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)( \d{1,2}\.\d{2})?$/.test(v)) isi = tgl('2026-01-01');
        else if (v[0] === '+') isi = { rumusManual: v };
      }
    }
    if (typeof isi === 'number' && !Number.isFinite(isi)) throw new Error('angka tidak valid');
    if (isi !== '' && this.daftar[k] && b >= 5 && !this.daftar[k].includes(isi)) throw new Error(`Data yang dimasukkan melanggar aturan validasi (${this.nama} ${b},${k}): ${isi}`);
    if (isi === '' || isi === null) this.sel.delete(this.kunci(b, k)); else this.sel.set(this.kunci(b, k), isi);
    this.link.delete(this.kunci(b, k));
  }
  deleteRow(b) {
    const geser = (m) => new Map([...m].filter(([k]) => +k.split(',')[0] !== b).map(([k, v]) => { const [x, y] = k.split(',').map(Number); return [(x > b ? x - 1 : x) + ',' + y, v]; }));
    this.sel = geser(this.sel); this.link = geser(this.link); this.timpa = new Set(geser(new Map([...this.timpa].map((x) => [x, 1]))).keys()); this.baris--;
  }
  getName() { return this.nama; }
  getSheetId() { return this.id; }
  getMaxRows() { return this.baris; }
  getLastRow() { let m = 0; for (const s of this.sel.keys()) m = Math.max(m, +s.split(',')[0]); return m; }
  getLastColumn() { let m = 0; for (const s of this.sel.keys()) m = Math.max(m, +s.split(',')[1]); return m; }
  getMaxColumns() { return this.kolom; }
  getParent() { return this.buku; }
  getRange(a, k, nb = 1, nk = 1) {
    this.buku.panggilan = (this.buku.panggilan || 0) + 1;
    if (typeof a === 'string') {
      const m = /^([A-Z]+)(\d+)$/.exec(a); if (!m) throw new Error('A1 tak didukung: ' + a);
      k = [...m[1]].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0); a = +m[2];
    }
    this.ada(a, k); this.ada(a + nb - 1, k + nk - 1);
    return new Rentang(this, a, k, nb, nk);
  }
}
class Rentang {
  constructor(l, b, k, nb, nk) { Object.assign(this, { l, b, k, nb, nk }); }
  getSheet() { return this.l; } getRow() { return this.b; } getColumn() { return this.k; }
  getNumRows() { return this.nb; } getNumColumns() { return this.nk; }
  getLastRow() { return this.b + this.nb - 1; } getLastColumn() { return this.k + this.nk - 1; }
  getValues() { return Array.from({ length: this.nb }, (_, i) => Array.from({ length: this.nk }, (_, j) => this.l.baca(this.b + i, this.k + j))); }
  getDisplayValues() { return this.getValues().map((r, i) => r.map((_, j) => this.l.tampilan(this.b + i, this.k + j))); }
  getValue() { return this.l.baca(this.b, this.k); }
  getFormulas() { return Array.from({ length: this.nb }, (_, i) => Array.from({ length: this.nk }, (_, j) => this.l.teksRumus(this.b + i, this.k + j))); }
  getFormula() { return this.getFormulas()[0][0]; }
  setValue(v) { for (let i = 0; i < this.nb; i++) for (let j = 0; j < this.nk; j++) this.l.tulis(this.b + i, this.k + j, v); return this; }
  setValues(m) {
    if (m.length !== this.nb || m.some((r) => r.length !== this.nk)) throw new Error('ukuran data tidak sama dengan rentang');
    m.forEach((r, i) => r.forEach((v, j) => this.l.tulis(this.b + i, this.k + j, v))); return this;
  }
  setNumberFormat(f) { for (let i = 0; i < this.nb; i++) for (let j = 0; j < this.nk; j++) this.l.format[this.l.kunci(this.b + i, this.k + j)] = f; return this; }
  clearContent() { for (let i = 0; i < this.nb; i++) for (let j = 0; j < this.nk; j++) { const s = this.l.kunci(this.b + i, this.k + j); this.l.menimpa(this.b + i, this.k + j); this.l.sel.delete(s); this.l.link.delete(s); } return this; }
  setFormula(f) {
    const s = this.l.kunci(this.b, this.k); this.l.timpa.delete(s); this.l.sel.delete(s);
    if (f === this.l.teksRumus(this.b, this.k)) this.l.timpaRumus = this.l.timpaRumus.filter(([b, k]) => b !== this.b || k !== this.k);
    else this.l.sel.set(s, { rumusManual: f });
    return this;
  }
  setRichTextValue(r) { this.l.tulis(this.b, this.k, r.teks); this.l.link.set(this.l.kunci(this.b, this.k), r.url); return this; }
  getRichTextValue() { const teks = this.getValue(); return typeof teks === 'string' ? { getText: () => teks, getLinkUrl: () => this.l.link.get(this.l.kunci(this.b, this.k)) || null } : null; }   // null kalau isinya bukan teks
}

const OTA = ['Booking.com', 'Traveloka', 'Tiket.com', 'Agoda', 'Airbnb', 'Expedia', 'OTA Lainnya'];   // pilihan di kolom Nama OTA, semuanya masuk kelompok OTA di Reservasi

function buat({ sekarang = '2026-12-26T09:00:00+07:00', kodeGs, formTerbuka = true, izinPublikBerhasil = true, contohTerbuka = true, editor = ['pemilik@contoh.id', 'fo@contoh.id'] } = {}) {
  const opsi = arguments[0] || {};
  const dunia = { log: [], pdf: [], kunciAktif: 0, waktu: new Date(sekarang), gagalPdf: 0, ambil: [] };
  const orang = (e) => ({ getEmail: () => e });
  const buku = { id: 'FILE', getEditors: () => editor.map(orang), getOwner: () => orang(editor[0]), lembar: [], getId: () => 'FILE', getSpreadsheetTimeZone: () => 'Asia/Jakarta', getName: () => 'Uji', getUrl: () => 'https://contoh/sheet',
    getSheetByName(n) { return this.lembar.find((l) => l.nama === n) || null; } };
  const tambah = (nama, id, b, k) => { const l = new Lembar(buku, nama, id, b, k); buku.lembar.push(l); return l; };
  const judul = (l, arr) => arr.forEach((t, i) => l.sel.set(l.kunci(4, i + 1), t));

  // Daftar Unit
  const du = tambah('Daftar Unit', 1, 30, 4);
  const mezz = ['A1', 'A2', 'A3', 'A3a', 'A5', 'A7', 'A8', 'B3', 'B3a', 'B5', 'B6', 'B7', 'B8'], non = ['B1', 'B2', 'B9', 'B10', 'B11'];
  du.sel.set('1,1', 'Kode Unit'); du.sel.set('1,2', 'Tipe');
  [...mezz.map((u) => [u, 'Mezzanine']), ...non.map((u) => [u, 'Non-mezzanine'])].forEach(([u, t], i) => { du.sel.set(`${i + 2},1`, u); du.sel.set(`${i + 2},2`, t); });
  const units = [...mezz, ...non];

  // Maintenance Unit: judul kolom persis file asli
  const mt = tambah('Maintenance Unit', 8, 104, 7); judul(mt, ['Unit', 'Mulai (tanggal)', 'Siap dipakai lagi (tanggal)', 'Alasan / kerusakan', 'Dicatat oleh', 'Status (otomatis)', 'Booking yang bentrok (otomatis)']);
  mt.rumus[6] = { hitung: () => '' }; mt.rumus[7] = { hitung: () => '' };
  const sedangRusak = (unit, ci, co) => Array.from({ length: 100 }, (_, i) => i + 5).some((b) => mt.baca(b, 1) === unit && mt.baca(b, 2) !== '' && mt.baca(b, 2) < co && (mt.baca(b, 3) === '' || mt.baca(b, 3) > ci));

  // Reservasi: judul kolom persis file v5.0
  const HR = ['ID Booking', 'Tanggal Booking', 'Nama Tamu / Investor', 'Jenis Stay', 'ID Akun Hak Freestay', 'Sumber Booking', 'Nama Marketing', 'Kelompok Kanal', 'Keterangan Deposit', 'Tipe Dipesan', 'Unit', 'Check-in', 'Check-out', 'Malam', 'Pax', 'Status Booking', 'Tarif Kamar / Malam', 'Diskon Kamar', 'Pendapatan Kamar', 'Upgrade Kamar', 'Charge', 'Early CI / Late CO', 'Pelampung / Dekorasi', 'Extra Bed', 'Breakfast', 'Add-on Lain', 'Total Add-on', 'Total Tagihan', 'DP', 'Metode DP', 'Tanggal DP', 'Pelunasan', 'Metode Pelunasan', 'Tanggal Pelunasan', 'Total Pembayaran', 'Sisa Tagihan', 'Status Pembayaran', 'Flag Okupansi', 'Flag Berbayar', 'Flag Investor Freestay', 'Flag Complimentary', 'Potong Hak Freestay?', 'Freestay Terpakai (Flag)', 'Kamar / Malam', 'Add-on / Malam', 'No. HP (opsional)', 'No. Kendaraan (opsional)', 'Catatan', 'Malam Jan', 'Malam Feb', 'Malam Mar', 'Malam Apr', 'Malam Mei', 'Malam Jun', 'Malam Jul', 'Malam Agu', 'Malam Sep', 'Malam Okt', 'Malam Nov', 'Malam Des', 'Cek Bentrok Unit', 'Cek ID Booking', 'ID Referensi OTA', 'Unit Awal', 'Tipe Upgrade', 'Alasan Upgrade', 'Jam Tiba (perkiraan)', 'Access Card (no. kartu, diserahkan oleh, jam)', 'Status GuestPedia', 'Pendapatan Pembatalan', 'Warna Hari Ini (otomatis)', 'Cek Tipe Unit (otomatis)'];
  const kolomSisip = arguments[0]?.sisipKolomReservasi;           // uji: kolom baru disisipkan di tengah
  if (kolomSisip) HR.splice(kolomSisip - 1, 0, 'Kolom Baru');
  const buangJudul = arguments[0]?.buangJudul; if (buangJudul) HR[HR.indexOf(buangJudul)] = 'Diganti';
  const rs = tambah('Reservasi', 2, 502, HR.length); judul(rs, HR);
  const R = (n) => HR.indexOf(n) + 1;
  const isi = (b, n) => rs.baca(b, R(n));
  const adaId = (b) => rs.baca(b, 1) !== '';
  const aktif = (b) => adaId(b) && ['Confirmed', 'Checked-in', 'Checked-out'].includes(isi(b, 'Status Booking')) ? 1 : 0;
  const baris = Array.from({ length: 498 }, (_, i) => i + 5);
  const HF = ['ID Akun Hak', 'ID Investor', 'Nama Investor', 'Unit / Kepemilikan', 'Tahun', 'Kuota Tahunan', 'Basis Hak', 'Terpakai', 'Sisa Hak', 'Malam Aktual', 'Status Hak', 'Catatan'];
  const fi = tambah('Freestay Investor', 9, 104, HF.length); judul(fi, HF);
  const F = (n) => HF.indexOf(n) + 1;
  const tahun = (d) => +keTeks(d).slice(0, 4);
  units.forEach((u, i) => ['FS-2027-' + u.toUpperCase(), 'INV-' + u.toUpperCase(), { A1: 'Bagus Prakoso', A3a: 'Sari Ningrum' }[u] || 'Investor ' + u, u.toUpperCase(), 2027, 12, 'Malam'].forEach((v, j) => fi.sel.set(`${i + 5},${j + 1}`, v)));
  for (let b = 5 + units.length; b <= 104; b++) [2027, 12, 'Kali'].forEach((v, j) => fi.sel.set(`${b},${j + 5}`, v));
  const terpakai = (b) => baris.filter((x) => fi.baca(b, 1) === isi(x, 'ID Akun Hak Freestay') && isi(x, 'Freestay Terpakai (Flag)') === 1 && tahun(isi(x, 'Check-in')) === fi.baca(b, 5));
  fi.rumus[F('Terpakai')] = { hitung: (b) => fi.baca(b, 1) === '' ? '' : fi.baca(b, F('Basis Hak')) === 'Kali' ? terpakai(b).length : terpakai(b).reduce((s, x) => s + isi(x, 'Malam'), 0) };
  fi.rumus[F('Sisa Hak')] = { hitung: (b) => fi.baca(b, 1) === '' ? '' : fi.baca(b, F('Kuota Tahunan')) - fi.baca(b, F('Terpakai')) };
  fi.rumus[F('Malam Aktual')] = { hitung: () => '' }; fi.rumus[F('Status Hak')] = { hitung: () => '' };
  // Pemilik unit di tahun check-in. FILTER di Google Sheets tidak membedakan huruf besar dan kecil.
  const akunPemilik = (unit, th) => { for (let b = 5; b <= 99; b++) if (fi.baca(b, 1) !== '' && String(fi.baca(b, 4)).toUpperCase() === String(unit).toUpperCase() && fi.baca(b, 5) === th) return fi.baca(b, 1); return 'Tidak ada hak ' + th; };
  const investor = (b) => isi(b, 'Jenis Stay') === 'Investor Freestay', batal = (b) => ['Cancelled', 'No-show'].includes(isi(b, 'Status Booking'));
  const rumus = {
    'ID Akun Hak Freestay': (b) => !adaId(b) ? '' : !investor(b) ? '-' : isi(b, 'Check-in') === '' ? '' : akunPemilik(isi(b, 'Unit'), tahun(isi(b, 'Check-in'))), 'Kelompok Kanal': (b) => { const s = isi(b, 'Sumber Booking'); return !s ? '' : OTA.includes(s) ? 'OTA' : s === 'OTS' ? 'OTS' : ['WhatsApp', 'Telepon', 'Website', 'Instagram', 'Google Business', 'Marketing'].includes(s) ? 'Direct' : s === 'Corporate/Agent' ? 'Corporate' : 'Other'; },
    'Malam': (b) => isi(b, 'Check-in') && isi(b, 'Check-out') ? Math.max(0, (isi(b, 'Check-out') - isi(b, 'Check-in')) / 864e5) : '',
    'Pendapatan Kamar': (b) => adaId(b) ? (isi(b, 'Jenis Stay') === 'Reguler Berbayar' ? Math.max(0, (+isi(b, 'Tarif Kamar / Malam')) * (+isi(b, 'Malam')) - (+isi(b, 'Diskon Kamar'))) : 0) : '',
    'Total Add-on': (b) => adaId(b) ? ['Upgrade Kamar', 'Charge', 'Early CI / Late CO', 'Pelampung / Dekorasi', 'Extra Bed', 'Breakfast', 'Add-on Lain'].reduce((s, n) => s + (+isi(b, n)), 0) : '',
    'Total Tagihan': (b) => adaId(b) ? isi(b, 'Pendapatan Kamar') + isi(b, 'Total Add-on') : '',
    'Total Pembayaran': (b) => adaId(b) ? (+isi(b, 'DP')) + (+isi(b, 'Pelunasan')) : '',
    'Sisa Tagihan': (b) => !adaId(b) ? '' : batal(b) ? 0 : Math.max(0, isi(b, 'Total Tagihan') - isi(b, 'Total Pembayaran')),
    'Status Pembayaran': (b) => !adaId(b) ? '' : batal(b) ? 'BATAL' : isi(b, 'Sisa Tagihan') === 0 ? 'LUNAS' : isi(b, 'Total Pembayaran') > 0 ? 'DP (KURANG)' : isi(b, 'Kelompok Kanal') === 'OTA' ? 'CEK OTA' : 'BELUM BAYAR',
    'Flag Okupansi': aktif, 'Flag Berbayar': aktif, 'Flag Investor Freestay': (b) => aktif(b) && investor(b) ? 1 : 0, 'Flag Complimentary': () => 0, 'Potong Hak Freestay?': (b) => !adaId(b) ? '' : investor(b) ? 'Ya' : '-', 'Freestay Terpakai (Flag)': (b) => aktif(b) && investor(b) && isi(b, 'Potong Hak Freestay?') === 'Ya' ? 1 : 0, 'Kamar / Malam': () => 0, 'Add-on / Malam': () => 0,
    'Cek Bentrok Unit': (b) => adaId(b) && isi(b, 'Unit') ? (baris.filter((x) => isi(x, 'Unit') === isi(b, 'Unit') && isi(x, 'Check-in') < isi(b, 'Check-out') && isi(x, 'Check-out') > isi(b, 'Check-in') && aktif(x)).length > 1 ? 'BENTROK' : aktif(b) && sedangRusak(isi(b, 'Unit'), isi(b, 'Check-in'), isi(b, 'Check-out')) ? 'BENTROK MAINTENANCE' : 'AMAN') : '',
    'Cek ID Booking': (b) => adaId(b) ? (baris.filter((x) => rs.baca(x, 1) === rs.baca(b, 1)).length > 1 ? 'ID GANDA' : 'OK') : '',
    'Pendapatan Pembatalan': () => '', 'Warna Hari Ini (otomatis)': () => '',
    'Cek Tipe Unit (otomatis)': (b) => { if (!adaId(b)) return ''; const u = isi(b, 'Unit'); return (mezz.includes(u) ? 'Mezzanine' : 'Non-mezzanine') === isi(b, 'Tipe Dipesan') ? 'OK' : 'TIDAK COCOK'; },
  };
  ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].forEach((m) => { rumus['Malam ' + m] = () => ''; });
  Object.entries(rumus).forEach(([n, f]) => { if (R(n)) rs.rumus[R(n)] = { hitung: f }; });
  rs.sel.set('3,1', 'ID booking berikutnya:');
  rs.rumus['3,2'] = { hitung: () => { const aw = 'KTV-' + formatTanggal(dunia.waktu, 'Asia/Jakarta', 'yyMM') + '-'; const m = Math.max(0, ...baris.map((b) => String(rs.baca(b, 1))).filter((s) => s.startsWith(aw)).map((s) => +s.slice(-3))); return aw + String(m + 1).padStart(3, '0'); } };
  const strict = { 'Tipe Dipesan': ['Mezzanine', 'Non-mezzanine'], 'Unit': units, 'Metode DP': ['Transfer', 'QRIS', 'Cash', 'Debit/Kredit', 'OTA', 'Lainnya'], 'Metode Pelunasan': ['Transfer', 'QRIS', 'Cash', 'Debit/Kredit', 'OTA', 'Lainnya'], 'Keterangan Deposit': ['KTP', 'SIM A', 'SIM C', 'SIM BI', 'KTM', 'UANG 100RB', 'KARTU NIKAH', 'BPJS'] };
  Object.entries(strict).forEach(([n, v]) => { rs.daftar[R(n)] = v; });
  const booking = (b, o) => { Object.entries(o).forEach(([n, v]) => rs.sel.set(rs.kunci(b, R(n)), v)); };

  // Permintaan Masuk
  const HM = ['No. Permintaan', 'Nama Tamu', 'Status', 'No. WhatsApp', 'Check-in', 'Check-out', 'Malam', 'Tipe Dipesan', 'Pax', 'Extra Bed (kasur)', 'Jam Tiba', 'Catatan Tamu', 'No. Kendaraan', 'Tamu Lain', 'Unit Kosong (otomatis)', 'Unit', 'Tarif Kamar / Malam', 'Total Tagihan', 'DP Diminta', 'Buat Invoice', 'Invoice (PDF)', 'DP Masuk', 'Metode DP', 'Tanggal DP', 'DP Diterima', 'Investor (freestay)', 'Catat Freestay', 'Nama OTA', 'Catat OTA', 'ID Booking', 'Nota DP (PDF)', 'Buat Form', 'Form Reservasi (Doc)', 'Waktu Masuk', 'ID Jawaban Form'];
  const pm = tambah('Permintaan Masuk', 3, 504, HM.length); judul(pm, HM);
  const M = (n) => HM.indexOf(n) + 1; const im = (b, n) => pm.baca(b, M(n));
  if (arguments[0]?.judulLama) pm.sel.set('4,' + M('Form Reservasi (Doc)'), 'Form Reservasi (PDF)');   // spreadsheet dari masa form reservasi masih berupa PDF
  pm.sel.set('3,2', 200000); pm.sel.set('3,4', 0.5); pm.sel.set('3,6', 0);
  pm.kotak = new Set(['Buat Invoice', 'DP Diterima', 'Catat Freestay', 'Catat OTA', 'Buat Form'].map(M));
  ['No. Permintaan', 'Nama Tamu', 'Status', 'No. WhatsApp', 'Jam Tiba', 'Catatan Tamu', 'ID Booking', 'ID Jawaban Form'].forEach((n) => { pm.format[M(n)] = '@'; });
  pm.daftar[M('Tipe Dipesan')] = strict['Tipe Dipesan']; pm.daftar[M('Unit')] = units; pm.daftar[M('Metode DP')] = ['Transfer', 'QRIS', 'Cash', 'Debit/Kredit', 'Lainnya']; pm.daftar[M('Nama OTA')] = OTA;
  pm.rumus[M('Malam')] = { hitung: (b) => im(b, 'Check-in') instanceof Date && im(b, 'Check-out') instanceof Date ? (im(b, 'Check-out') - im(b, 'Check-in')) / 864e5 : '' };
  pm.rumus[M('Unit Kosong (otomatis)')] = { hitung: () => '' };
  pm.rumus[M('Total Tagihan')] = { hitung: (b) => im(b, 'Malam') === '' || im(b, 'Tarif Kamar / Malam') === '' ? '' : im(b, 'Malam') * (im(b, 'Tarif Kamar / Malam') + (+im(b, 'Extra Bed (kasur)')) * pm.baca(3, 2)) };
  pm.rumus[M('DP Diminta')] = { hitung: (b) => im(b, 'Total Tagihan') === '' || im(b, 'Nama OTA') !== '' ? '' : Math.round(im(b, 'Total Tagihan') * pm.baca(3, 4)) };

  // Meja FO: label di kolom A, isian di kolom B
  const mf = opsi.tanpaMeja ? null : tambah('Meja FO', 10, 40, 3), LABEL_MEJA = { 4: 'Cari tamu', 5: 'Keterangan', 18: 'No. HP', 19: 'Jaminan', 20: 'Pelunasan', 21: 'Metode Pelunasan', 23: 'Check-in', 24: 'Check-out', 25: 'Simpan saja', 26: 'Buat Form' };
  const barisMeja = (n) => +Object.keys(LABEL_MEJA).find((b) => LABEL_MEJA[b] === n);
  if (mf) { Object.entries(LABEL_MEJA).forEach(([b, n]) => mf.sel.set(b + ',1', n)); ['No. HP', 'Cari tamu'].forEach((n) => { mf.format[barisMeja(n) + ',2'] = '@'; }); }
  const meja = (n) => mf.baca(barisMeja(n), 2);
  const tulisMeja = (n, v) => mf.tulis(barisMeja(n), 2, v), jalanMeja = (n) => konteks.ktvSaatSheetDiubah({ range: mf.getRange(barisMeja(n), 2), source: buku });   // dipisah untuk menguji skrip yang terlambat jalan
  const isiMeja = (o) => Object.entries(o).forEach(([n, v]) => { tulisMeja(n, v); if (typeof v === 'boolean' || n === 'Cari tamu') jalanMeja(n); });

  // Templat
  const cari = (l, kol, v) => { for (let b = 5; b <= l.baris; b++) if (l.baca(b, kol) === v && v !== '') return b; return 0; };
  const inv = tambah('Invoice DP', 4, 46, 6), nota = tambah('Nota DP', 5, 35, 7);
  inv.rumus['8,2'] = { hitung: () => { const b = cari(pm, 1, inv.baca(8, 4)); return b ? im(b, 'Nama Tamu') : ''; } };
  inv.rumus['30,5'] = { hitung: () => { const b = cari(pm, 1, inv.baca(8, 4)); return b ? im(b, 'Total Tagihan') : 0; } };
  nota.rumus['8,2'] = { hitung: () => { const b = cari(rs, 1, nota.baca(8, 4)); return b ? isi(b, 'Nama Tamu / Investor') : ''; } };
  nota.rumus['24,6'] = { hitung: () => { const b = cari(rs, 1, nota.baca(8, 4)); return b ? isi(b, 'Total Tagihan') : 0; } };
  nota.rumus['25,6'] = { hitung: () => { const b = cari(rs, 1, nota.baca(8, 4)); return b ? +isi(b, 'DP') : 0; } };
  const pb = tambah('Pembayaran', 6, 996, 8); tambah('FO Hari Ini', 7, 160, 19);

  // Form
  const forms = {};
  class Butir { constructor(j, id) { this.jenis = j; this.id = id; } setTitle(t) { this.judul = t; return this; } setHelpText(t) { this.bantuan = t; return this; } setRequired(r) { this.wajib = r; return this; } setValidation(v) { this.validasi = v; return this; } setChoiceValues(v) { this.pilihan = v; return this; } getId() { return this.id; } getTitle() { return this.judul; } }
  class Formulir {
    constructor(judul, terbit) { this.id = 'FORM' + (Object.keys(forms).length + 1); this.judul = judul; this.terbit = terbit; this.butir = []; this.jawaban = []; forms[this.id] = this; }
    getId() { return this.id; } getTitle() { return this.judul; } setDescription(t) { this.deskripsi = t; return this; } setConfirmationMessage(t) { this.konfirmasi = t; return this; }
    setShowLinkToRespondAgain(b) { this.isiLagi = b; return this; } setCollectEmail(b) { this.kumpulEmail = b; return this; } setLimitOneResponsePerUser(b) { this.sekali = b; return this; }
    setAcceptingResponses(b) { if (!this.terbit) throw new Error('form belum terbit'); this.terima = b; return this; } isAcceptingResponses() { return this.terima !== false; } setPublished(b) { this.terbit = b; return this; } isPublished() { return this.terbit; }
    getPublishedUrl() { return `https://docs.google.com/forms/d/e/${this.id}/viewform`; } getEditUrl() { return `https://docs.google.com/forms/d/${this.id}/edit`; } shortenFormUrl() { this.pendek = (this.pendek || 0) + 1; return 'https://forms.gle/' + this.id + (this.pendek > 1 ? '-' + this.pendek : ''); }   // Google memberi link baru tiap kali diminta
    tambah(j) { const b = new Butir(j, 100 + this.butir.length); this.butir.push(b); return b; }
    addTextItem() { return this.tambah('teks'); } addDateItem() { return this.tambah('tanggal'); } addTimeItem() { return this.tambah('jam'); } addMultipleChoiceItem() { return this.tambah('pilihan'); } addParagraphTextItem() { return this.tambah('paragraf'); }
    getResponses(sejak) { return this.jawaban.filter((r) => !sejak || r.waktu > sejak); }
  }
  let noJawab = 0;
  const kirim = (data, waktu, paksa) => {
    const f = forms[Object.keys(forms).pop()];
    if (!paksa) {
      if (!f.isAcceptingResponses() || !f.terbit) throw new Error('FORM TUTUP');
      f.butir.forEach((b) => {
        const v = data[b.judul];
        if (b.wajib && (v === undefined || v === '')) throw new Error('WAJIB: ' + b.judul);
        if (v === undefined || v === '') return;
        if (b.pilihan && !b.pilihan.includes(v)) throw new Error('PILIHAN: ' + b.judul);
        if (b.validasi?.pola && !new RegExp('^(?:' + b.validasi.pola + ')$').test(v)) throw new Error('POLA: ' + b.judul);
        if (b.validasi?.batas && !(/^-?\d+(\.\d+)?$/.test(v) && +v >= b.validasi.batas[0] && +v <= b.validasi.batas[1])) throw new Error('ANGKA: ' + b.judul);
      });
    }
    dunia.waktu = waktu ? new Date(waktu) : new Date(dunia.waktu.getTime() + 60e3);
    const r = { id: 'JWB' + (++noJawab), waktu: dunia.waktu, getId() { return this.id; }, getTimestamp() { return this.waktu; },
      getItemResponses: () => f.butir.filter((b) => data[b.judul] !== undefined && data[b.judul] !== '').map((b) => ({ getItem: () => b, getResponse: () => data[b.judul] })) };
    Object.keys(data).forEach((j) => { if (!f.butir.some((b) => b.judul === j)) throw new Error('pertanyaan tidak ada di form: ' + j); });
    f.jawaban.push(r); return r;
  };

  const pemicu = [];
  const folders = {};
  const props = {};

  // Google Dokumen. Contoh kosongnya memuat semua {{isian}} di templat sungguhan, satu per baris, jadi isian yang terlewat ketahuan.
  const docs = {};
  const isian = [...new Set([...fs.readFileSync(path.join(__dirname, '..', 'templat-form', 'buat.py'), 'utf8').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
  class Dokumen {
    constructor(id, nama, isi) { Object.assign(this, { id, nama, isi, keterangan: null, dibuang: false }); docs[id] = this; }
    getId() { return this.id; } getName() { return this.nama; } getUrl() { return `https://docs.google.com/document/d/${this.id}/edit`; }
    isTrashed() { return this.dibuang; } setTrashed(b) { this.dibuang = b; return this; }
    getDescription() { return this.keterangan; } setDescription(t) { this.keterangan = t; return this; }
    makeCopy(nama, folder) { const b = new Dokumen('DOC' + Object.keys(docs).length, nama, this.isi); folder.berkas.push(b); return b; }
  }
  if (contohTerbuka) new Dokumen('ISI_ID_TEMPLAT', 'Contoh kosong', isian.map((n) => `${n}: {{${n}}}`).join('\n'));
  const dokumenDi = (b) => docs[/\/d\/(\w+)\//.exec(pm.link.get(b + ',' + M('Form Reservasi (Doc)')))[1]];
  const bacaForm = (b) => Object.fromEntries(dokumenDi(b).isi.split('\n').map((t) => t.split(/: (.*)/).slice(0, 2)));
  class Gumpal { constructor(isi, jenis) { this.isi = isi; this.jenis = jenis; } setName(n) { this.nama = n; return this; } getName() { return this.nama; } getContentType() { return this.jenis; } }
  const konteks = {
    console: { log: (...a) => dunia.log.push(a.join(' ')), error: (...a) => dunia.log.push('ERR ' + a.join(' ')) },
    Logger: { log: (...a) => dunia.log.push(a.join(' ')) },
    SpreadsheetApp: { openById: (id) => { (dunia.dibuka = dunia.dibuka || new Set()).add(id); return buku; }, flush: () => { dunia.flush = (dunia.flush || 0) + 1; },
      newRichTextValue: () => ({ setText(t) { this.teks = t; return this; }, setLinkUrl(u) { this.url = u; return this; }, build() { return { teks: this.teks, url: this.url }; } }) },
    Utilities: { formatDate: formatTanggal, parseDate: (s, tz, p) => { if (p !== 'yyyy-MM-dd' || tz !== 'Asia/Jakarta') throw new Error('parseDate'); return tgl(s); }, sleep: (ms) => { dunia.tidur = (dunia.tidur || 0) + ms; } },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (dunia.kunciMacet) return false; if (dunia.saatAntre) { const f = dunia.saatAntre; dunia.saatAntre = null; f(); } dunia.kunciAktif++; return true; }, releaseLock: () => { dunia.kunciAktif--; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => k in props ? props[k] : null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('properti terlalu besar'); props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
    FormApp: { create: (j, t) => new Formulir(j, t), openById: (id) => { if (!forms[id]) throw new Error('form tidak ditemukan'); return forms[id]; },
      createTextValidation: () => ({ setHelpText(t) { this.bantuan = t; return this; }, requireTextMatchesPattern(p) { this.pola = p; return this; }, requireNumberBetween(a, b) { this.batas = [a, b]; return this; }, build() { return { pola: this.pola, batas: this.batas, bantuan: this.bantuan }; } }) },
    DocumentApp: { openById: (id) => {
      if (!docs[id]) throw new Error('dokumen tidak ditemukan');
      if (dunia.gagalDoc > 0) { dunia.gagalDoc--; throw new Error('Service Documents failed (tiruan)'); }
      let isi = docs[id].isi, tertutup = false;
      const badan = { replaceText(pola, ganti) {
        if (tertutup) throw new Error('dokumen sudah ditutup');
        if (typeof pola !== 'string' || typeof ganti !== 'string') throw new Error('replaceText hanya menerima teks');
        if (/[\\$\n]/.test(ganti)) throw new Error('arti $, garis miring terbalik, dan ganti baris di teks pengganti tidak dijelaskan Google');
        isi = isi.replace(new RegExp(pola, 'g'), () => ganti); return badan;
      }, getText: () => isi };
      return { getBody: () => badan, saveAndClose: () => { docs[id].isi = isi; tertutup = true; } };   // tanpa ini perubahannya belum tersimpan
    } },
    DriveApp: { createFolder: (n) => { const f = { id: 'FOLDER' + (Object.keys(folders).length + 1), nama: n, berkas: [], pelihat: [], penyunting: [], undangan: 0,
        getOwner: () => orang(editor[0]), getEditors() { return this.penyunting.map(orang); }, getViewers() { return this.pelihat.map(orang); }, addViewer(e) { if (dunia.gagalBagikan) throw new Error('tidak boleh dibagikan'); this.undangan++; if (!this.pelihat.includes(e)) this.pelihat.push(e); return this; },
        addEditor(e) { if (dunia.gagalBagikan) throw new Error('tidak boleh dibagikan'); this.undangan++; this.pelihat = this.pelihat.filter((x) => x !== e); if (!this.penyunting.includes(e)) this.penyunting.push(e); return this; }, getId() { return this.id; }, getUrl() { return 'https://drive/' + this.id; }, isTrashed: () => false,
        createFile(g) { const b = { nama: g.getName(), isi: g.isi, getUrl: () => 'https://drive/file/' + encodeURIComponent(g.getName()) }; this.berkas.push(b); return b; },
        getFilesByName(n2) { const c = this.berkas.filter((x) => x.nama === n2); let i = 0; return { hasNext: () => i < c.length, next: () => c[i++] }; } }; folders[f.id] = f; return f; },
      getFileById: (id) => { if (docs[id]) return docs[id]; if (!forms[id]) throw new Error('tidak ditemukan'); return { isTrashed: () => !!forms[id].dibuang }; },
      getFolderById: (id) => { if (!folders[id]) throw new Error('folder tidak ditemukan'); return folders[id]; } },
    ScriptApp: { getOAuthToken: () => 'TOKEN', getProjectTriggers: () => pemicu.slice(), deleteTrigger: (t) => { pemicu.splice(pemicu.indexOf(t), 1); },
      newTrigger: (fn) => ({ forForm: (f) => ({ onFormSubmit: () => ({ create: () => pemicu.push({ fn, jenis: 'form', sumber: f.getId ? f.getId() : f, getHandlerFunction: () => fn }) }) }), forSpreadsheet: (s) => ({ onEdit: () => ({ create: () => pemicu.push({ fn, jenis: 'edit', sumber: s.getId ? s.getId() : s, getHandlerFunction: () => fn }) }) }) }) },
    UrlFetchApp: { fetch: (url, o = {}) => {
      dunia.ambil.push([url, o]);
      const jawab = (kode, isiTeks, blob) => ({ getResponseCode: () => kode, getContentText: () => isiTeks || '', getBlob: () => blob });
      if (/\/export\?/.test(url)) {
        if (dunia.gagalPdf > 0) { dunia.gagalPdf--; return jawab(500, 'x'); }
        if (o.headers?.Authorization !== 'Bearer TOKEN') return jawab(401, 'x');
        const gid = +/[?&]gid=(\d+)/.exec(url)[1]; const l = buku.lembar.find((x) => x.id === gid);
        const cetak = { tab: l.nama, kode: l.baca(8, 4), nama: l.baca(8, 2), ...{
          'Invoice DP': () => ({ total: l.baca(30, 5) }), 'Nota DP': () => ({ total: l.baca(24, 6), dp: l.baca(25, 6) }),
        }[l.nama]() };
        dunia.pdf.push(cetak); return jawab(200, '', new Gumpal(cetak, 'application/pdf'));
      }
      if (/viewform/.test(url)) return dunia.terbuka ? jawab(200, '<script>var FB_PUBLIC_LOAD_DATA_ = 1</script>') : jawab(302, '');
      if (/drive\/v3\/files\/.+\/permissions/.test(url)) { if (izinPublikBerhasil) dunia.terbuka = true; dunia.izin = JSON.parse(o.payload); return jawab(izinPublikBerhasil ? 200 : 403, '{}'); }
      throw new Error('URL tak terduga: ' + url);
    } },
  };
  dunia.terbuka = formTerbuka;
  class TanggalTiruan extends Date { constructor(...a) { if (a.length) super(...a); else super(dunia.waktu.getTime()); } static now() { return dunia.waktu.getTime(); } }
  konteks.Date = TanggalTiruan; konteks.JSON = JSON; konteks.Math = Math;
  vm.createContext(konteks);
  vm.runInContext(fs.readFileSync(kodeGs, 'utf8'), konteks, { filename: 'Kode.gs' });

  const edit = (lembar, b, k, nb = 1, nk = 1) => konteks.ktvSaatSheetDiubah({ range: lembar.getRange(b, k, nb, nk), source: buku });
  const isiPm = (b, o) => Object.entries(o).forEach(([n, v]) => pm.tulis(b, M(n), v));
  const centang = (b, n) => { pm.tulis(b, M(n), true); edit(pm, b, M(n)); };
  return { mf, meja, isiMeja, tulisMeja, jalanMeja, g: konteks, dunia, buku, rs, pm, mt, inv, nota, fi, F, pb, R, M, isi, im, booking, forms, form: () => forms[Object.keys(forms).pop()], kirim, pemicu, folders, props, docs, dokumenDi, bacaForm, edit, isiPm, centang, tgl, keTeks, HR, HM };
}
module.exports = { buat, tgl, keTeks, OTA };
