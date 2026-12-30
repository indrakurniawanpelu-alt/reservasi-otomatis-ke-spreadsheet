/**
 * FORM PEMESANAN KEBON TUWUH VILLA
 *
 * Pasang  : pilih fungsi ktvPasang, klik Jalankan (Run). Aman dijalankan lagi.
 * Berhenti: pilih fungsi ktvLepas, klik Jalankan. Data yang sudah masuk tidak dihapus.
 *
 * Alur:
 *   1. Tamu mengisi form            -> baris baru di tab Permintaan Masuk
 *   2. FO centang "Buat Invoice"    -> PDF invoice DP
 *   3. FO centang "DP Diterima"     -> booking tercatat di tab Reservasi, PDF nota DP dibuat
 *      atau "Catat Freestay"        -> tamu investor: booking tercatat, hak investor terpotong
 *      atau "Catat OTA"             -> tamu Booking.com dan OTA lain: booking tercatat, tanpa invoice, DP, dan nota
 *   4. FO centang "Buat Form"       -> Google Dokumen form reservasi dua halaman, sudah terisi dan masih bisa diedit.
 *      Dicetak saat tamu check-in, KTP di-scan di printer ke halaman belakangnya, lalu tamu tanda tangan.
 *   5. Tab Meja FO                 -> check-in dan check-out: jaminan, nomor HP, pelunasan, dan status masuk ke tab Reservasi
 *
 * Skrip ini hanya membuka satu spreadsheet, yaitu yang ID-nya tertulis di ID_SHEET.
 */

const KTV = {
  // File Reservasi yang dipakai. Setelah ID ini diganti, ktvPasang harus dijalankan sekali lagi.
  ID_SHEET: 'ISI_ID_SPREADSHEET',
  // Contoh kosong form reservasi. Cukup disalin sekali saat pemasangan; yang dipakai dan boleh diubah adalah salinannya.
  ID_TEMPLAT: 'ISI_ID_TEMPLAT',
  JUDUL_FORM: 'Form Pemesanan Kebon Tuwuh Villa',
  NAMA_FOLDER: 'Invoice dan Nota DP KTV',
  NAMA_FOLDER_FORM: 'Form Reservasi KTV',
  NAMA_TEMPLAT: 'Templat Form Reservasi (aturan menginap diubah di sini)',
  LINK_WA: 'https://wa.me/628179323999',

  TAB: { PERMINTAAN: 'Permintaan Masuk', INVOICE: 'Invoice DP', NOTA: 'Nota DP', RESERVASI: 'Reservasi', FREESTAY: 'Freestay Investor', MAINTENANCE: 'Maintenance Unit', UNIT: 'Daftar Unit', MEJA: 'Meja FO' },
  BARIS_JUDUL: 4,           // judul kolom ada di baris 4, data mulai baris 5
  SEL_HARGA_KASUR: 'B3',    // tab Permintaan Masuk: harga extra bed per malam
  SEL_LINK_FORM: 'I3',      // tab Permintaan Masuk: link form untuk tamu
  SEL_ID_BERIKUTNYA: 'B3',  // tab Reservasi: ID booking berikutnya
  SEL_KODE: 'D8',           // tab Invoice DP dan Nota DP: nomor yang ditampilkan
  SEL_NAMA: 'B8',           // tab yang sama: nama tamu hasil pencarian
};

// Kolom dicari lewat judulnya, jadi posisinya boleh bergeser.
const KOLOM_PERMINTAAN = {
  no: 'No. Permintaan', nama: 'Nama Tamu', status: 'Status', hp: 'No. WhatsApp', ci: 'Check-in', co: 'Check-out', malam: 'Malam',
  tipe: 'Tipe Dipesan', pax: 'Pax', kasur: 'Extra Bed (kasur)', tiba: 'Jam Tiba', catatan: 'Catatan Tamu',
  kendaraan: 'No. Kendaraan', tamuLain: 'Tamu Lain', unit: 'Unit', tarif: 'Tarif Kamar / Malam', total: 'Total Tagihan', diminta: 'DP Diminta', buat: 'Buat Invoice', invoice: 'Invoice (PDF)',
  dp: 'DP Masuk', metode: 'Metode DP', tglDp: 'Tanggal DP', terima: 'DP Diterima',
  investor: 'Investor (freestay)', freestay: 'Catat Freestay', namaOta: 'Nama OTA', ota: 'Catat OTA', id: 'ID Booking', nota: 'Nota DP (PDF)', form: 'Buat Form', formDoc: 'Form Reservasi (Doc)',
  waktu: 'Waktu Masuk', jawaban: 'ID Jawaban Form',
};
const KOLOM_RESERVASI = {
  id: 'ID Booking', tglBooking: 'Tanggal Booking', nama: 'Nama Tamu / Investor', jenis: 'Jenis Stay', akun: 'ID Akun Hak Freestay', sumber: 'Sumber Booking', kanal: 'Kelompok Kanal',
  tipe: 'Tipe Dipesan', unit: 'Unit', ci: 'Check-in', co: 'Check-out', pax: 'Pax', status: 'Status Booking', tarif: 'Tarif Kamar / Malam',
  kasur: 'Extra Bed', total: 'Total Tagihan', dp: 'DP', metode: 'Metode DP', tglDp: 'Tanggal DP', aktif: 'Flag Okupansi',
  hp: 'No. HP (opsional)', kendaraan: 'No. Kendaraan (opsional)', catatan: 'Catatan', tiba: 'Jam Tiba (perkiraan)',
  cekBentrok: 'Cek Bentrok Unit', cekId: 'Cek ID Booking', cekTipe: 'Cek Tipe Unit (otomatis)',
};
const KOLOM_FORM = {   // kolom Reservasi yang hanya dibaca untuk mengisi form reservasi
  bayar: 'Total Pembayaran', sisa: 'Sisa Tagihan', statusBayar: 'Status Pembayaran',
  upgrade: 'Upgrade Kamar', charge: 'Charge', earlyLate: 'Early CI / Late CO', dekorasi: 'Pelampung / Dekorasi', breakfast: 'Breakfast', addOn: 'Add-on Lain',
};
const TAMBAHAN = ['upgrade', 'charge', 'earlyLate', 'dekorasi', 'breakfast', 'addOn'];   // extra bed punya kotak sendiri di form
const KOLOM_MAINTENANCE = { unit: 'Unit', mulai: 'Mulai (tanggal)', siap: 'Siap dipakai lagi (tanggal)' };
const KOLOM_FREESTAY = { id: 'ID Akun Hak', nama: 'Nama Investor', unit: 'Unit / Kepemilikan', tahun: 'Tahun', basis: 'Basis Hak', sisa: 'Sisa Hak' };
const KOLOM_TEKS = ['no', 'nama', 'hp', 'tiba', 'catatan', 'kendaraan', 'tamuLain', 'jawaban'];   // disimpan sebagai teks, nol di depan tidak hilang
const TERCATAT = 'DP diterima, tercatat di Reservasi';
const JENIS = { BERBAYAR: 'Reguler Berbayar', FREESTAY: 'Investor Freestay' };
const KERJA = { buat: buatInvoice_, terima: terimaDp_, freestay: catatFreestay_, ota: catatOta_, form: buatFormReservasi_ };   // kotak centang, dikerjakan sesuai urutan ini
// Tab Meja FO: tulisan di kolom A, isian di kolom B di sebelahnya. Barisnya boleh bergeser.
const MEJA = { cari: 'Cari tamu', ket: 'Keterangan', hp: 'No. HP', jaminan: 'Jaminan', lunas: 'Pelunasan', metode: 'Metode Pelunasan', masuk: 'Check-in', keluar: 'Check-out', simpan: 'Simpan saja', form: 'Buat Form' };
const ISIAN_MEJA = ['hp', 'jaminan', 'lunas', 'metode'], CENTANG_MEJA = ['masuk', 'keluar', 'simpan', 'form'];
const KOLOM_MEJA = {   // kolom Reservasi yang dibaca dan diisi lewat tab Meja FO
  id: 'ID Booking', nama: 'Nama Tamu / Investor', unit: 'Unit', ci: 'Check-in', status: 'Status Booking', hp: 'No. HP (opsional)', jaminan: 'Keterangan Deposit',
  lunas: 'Pelunasan', metode: 'Metode Pelunasan', tglLunas: 'Tanggal Pelunasan', sisa: 'Sisa Tagihan',
};
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];


// ===== Yang dijalankan sendiri =====

function ktvPasang() {
  const ss = SpreadsheetApp.openById(KTV.ID_SHEET);
  const simpan = PropertiesService.getScriptProperties();
  const selLink = tab_(ss, KTV.TAB.PERMINTAAN).getRange(KTV.SEL_LINK_FORM), tertulis = String(selLink.getValue());
  const adaLink = tertulis.startsWith('https://forms.gle/');
  if (adaLink && !simpan.getProperty('FORM_ID')) {   // dua skrip di satu spreadsheet membuat setiap centang diproses dua kali
    throw new Error('Skrip yang lama masih aktif. Buka skrip yang lama, jalankan ktvLepas, lalu jalankan ktvPasang lagi di sini.');
  }
  gantiJudulLama_(tab_(ss, KTV.TAB.PERMINTAAN));

  const k = konteks_();
  kolomBooking_(tab_(ss, KTV.TAB.RESERVASI));
  kolom_(tab_(ss, KTV.TAB.MAINTENANCE), KOLOM_MAINTENANCE);
  kolom_(tab_(ss, KTV.TAB.FREESTAY), KOLOM_FREESTAY);
  [KTV.TAB.INVOICE, KTV.TAB.NOTA, KTV.TAB.UNIT].forEach((nama) => tab_(ss, nama));
  if (ss.getSheetByName(KTV.TAB.MEJA)) bacaMeja_(ss);
  const folder = folder_(simpan, false), folderForm = folder_(simpan, true);
  const templat = templatForm_(k, folderForm);

  const formLama = bukaForm_(simpan), form = formLama || buatForm_(simpan);
  tambahPertanyaan_(form, simpan);
  form.setPublished(true);
  form.setAcceptingResponses(true);
  const terbuka = bukaUntukUmum_(form);
  const dibagikan = [bagikanFolder_(ss, folder, false), bagikanFolder_(ss, folderForm, true)].every(Boolean);

  hapusPemicu_();
  ScriptApp.newTrigger('ktvSaatFormDikirim').forForm(form).onFormSubmit().create();
  ScriptApp.newTrigger('ktvSaatSheetDiubah').forSpreadsheet(ss).onEdit().create();

  // Google memberi link pendek baru setiap kali diminta, jadi link yang sudah tertulis dipakai terus
  const link = formLama && adaLink ? tertulis : form.shortenFormUrl(form.getPublishedUrl());
  selLink.setValue(link);

  console.log('SIAP. Link form untuk tamu: ' + link);
  console.log('Link yang sama tertulis di tab ' + KTV.TAB.PERMINTAAN + ', sel ' + KTV.SEL_LINK_FORM + '.');
  console.log('Mengubah pertanyaan form: ' + form.getEditUrl());
  console.log('Folder PDF invoice dan nota: ' + folder.getUrl());
  console.log('Folder form reservasi: ' + folderForm.getUrl());
  console.log('Mengubah aturan menginap di form reservasi: ' + templat.getUrl());
  if (!terbuka) {
    console.log('PERLU DICEK: buka link form di mode incognito. Kalau diminta login, buka ' + form.getEditUrl()
      + ' lalu Publish > Responders > Anyone with the link (Siapa saja yang memiliki link).');
  }
  if (!dibagikan) console.log('PERLU DICEK: kedua folder di atas belum bisa dibuka FO. Buka foldernya, klik Bagikan, lalu tambahkan akun FO.');
}

/** Dulu hasilnya PDF, sekarang Google Dokumen. Spreadsheet yang sudah dipakai ikut disesuaikan. */
function gantiJudulLama_(sh) {
  const i = sh.getRange(KTV.BARIS_JUDUL, 1, 1, sh.getLastColumn()).getValues()[0].indexOf('Form Reservasi (PDF)');
  if (i < 0) return;
  sh.getRange(KTV.BARIS_JUDUL, i + 1).setValue(KOLOM_PERMINTAAN.formDoc);
  SpreadsheetApp.flush();   // kolomnya langsung dicari lagi lewat judul yang baru
}

function ktvLepas() {
  hapusPemicu_();
  const form = bukaForm_(PropertiesService.getScriptProperties());
  if (form) form.setAcceptingResponses(false);
  tab_(SpreadsheetApp.openById(KTV.ID_SHEET), KTV.TAB.PERMINTAAN).getRange(KTV.SEL_LINK_FORM).setValue('Form sedang ditutup');
  console.log('Skrip dilepas dan form ditutup. Data yang sudah masuk tidak dihapus.');
}


// ===== Yang jalan otomatis =====

/** Jalan saat tamu mengirim form. Bisa juga dijalankan sendiri untuk menarik jawaban yang terlewat. */
function ktvSaatFormDikirim(e) {
  denganKunci_(() => tarikJawaban_(e && e.response));
}

/** Jalan setiap kali spreadsheet diubah. Hanya bertindak kalau salah satu kotak di KERJA dicentang. */
function ktvSaatSheetDiubah(e) {
  if (!e || !e.range) return;
  const r = e.range;
  if (r.getSheet().getName() === KTV.TAB.MEJA) return mejaDiubah_(r);
  if (r.getSheet().getName() !== KTV.TAB.PERMINTAAN || r.getLastRow() <= KTV.BARIS_JUDUL) return;

  const k = konteks_();
  const awal = Math.max(r.getRow(), KTV.BARIS_JUDUL + 1);
  const tugas = [];
  Object.keys(KERJA).forEach((jenis) => {
    if (k.kol[jenis] < r.getColumn() || k.kol[jenis] > r.getLastColumn()) return;
    k.sh.getRange(awal, k.kol[jenis], r.getLastRow() - awal + 1, 1).getValues().forEach((v, i) => {
      if (v[0] === true) tugas.push({ baris: awal + i, jenis: jenis });
    });
  });
  if (!tugas.length) return;

  try {
    denganKunci_(() => {
      tugas.forEach((t) => {
        t.no = nomorDiBaris_(k, t.baris, t.jenis);
        t.selesai = !t.no;
      });
      tugas.filter((t) => !t.selesai).forEach((t) => {
        kerjakan_(k, t.no, t.jenis);
        t.selesai = true;
      });
    });
  } catch (err) {
    console.error(err.stack || err);
    tugas.filter((t) => !t.selesai).forEach((t) => laporkan_(k, t.baris, t.jenis, { status: 'Cek: ' + err.message, batal: true }));
  }
}

function kerjakan_(k, no, jenis) {
  let hasil;
  try {
    hasil = KERJA[jenis](k, no);
  } catch (err) {
    console.error(err.stack || err);
    hasil = { status: 'Cek: ' + err.message, batal: true };
  }
  const baris = cariBaris_(k.sh, k.kol.no, no);   // dicari lagi, siapa tahu baris bergeser
  if (baris) laporkan_(k, baris, jenis, hasil);
  return hasil;
}

function laporkan_(k, baris, jenis, hasil) {
  k.sh.getRange(baris, k.kol.status).setValue(hasil.status);
  if (hasil.batal) k.sh.getRange(baris, k.kol[jenis]).setValue(false);
  SpreadsheetApp.flush();
}


// ===== 1. Jawaban form -> Permintaan Masuk =====

function tarikJawaban_(dariPemicu) {
  const k = konteks_();
  const form = bukaForm_(k.simpan);
  if (!form) throw new Error('Form belum dibuat. Jalankan ktvPasang dulu.');

  // Ambil semua jawaban setelah yang terakhir tercatat, supaya yang pemicunya terlewat ikut masuk.
  let sampai = Number(k.simpan.getProperty('SUDAH_SAMPAI') || 0);
  const daftar = form.getResponses(new Date(sampai)).filter((r) => r.getTimestamp().getTime() > sampai);
  if (dariPemicu && !daftar.some((r) => r.getId() === dariPemicu.getId())) daftar.push(dariPemicu);
  daftar.sort((a, b) => a.getTimestamp().getTime() - b.getTimestamp().getTime());

  const tercatat = nilaiKolom_(k.sh, k.kol.jawaban).map(String);
  let gagal = null;
  daftar.forEach((r) => {
    try {
      if (tercatat.indexOf(r.getId()) < 0) tulisPermintaan_(k, r);
      if (!gagal) {
        sampai = Math.max(sampai, r.getTimestamp().getTime());
        k.simpan.setProperty('SUDAH_SAMPAI', String(sampai));
      }
    } catch (err) {
      gagal = gagal || err;   // yang lain tetap dicoba; yang gagal ditarik lagi di kesempatan berikutnya
    }
  });
  if (gagal) throw gagal;
}

function tulisPermintaan_(k, jawaban) {
  const j = bacaJawaban_(k, jawaban);
  const ci = keTanggal_(k, j.ci), co = keTanggal_(k, j.co);
  const tipe = tipeVilla_(j.tipe);
  const pax = bulat_(j.pax), kasur = bulat_(j.kasur);
  const jumlah = Math.min(Math.max(bulat_(j.jumlah) || 1, 1), 18);

  let masalah = masalahTanggal_(k, ci, co, true);
  const malam = masalah ? 0 : Math.round((co.getTime() - ci.getTime()) / 864e5);
  if (malam > 30) masalah = 'menginap ' + malam + ' malam, pastikan tanggalnya benar';
  if (!masalah && !tipe) masalah = 'pilih Tipe Dipesan';
  const awal = barisPermintaan_(k, jumlah);

  const tertulis = [];
  try {
    for (let i = 0; i < jumlah; i++) {
      const catatan = [];
      if (jumlah > 1) catatan.push('Villa ' + (i + 1) + ' dari ' + jumlah + ', total ' + pax + ' tamu' + (kasur ? ' dan ' + kasur + ' extra bed' : '') + '.');
      if (!tipe && j.tipe) catatan.push('Tipe yang ditulis tamu: ' + j.tipe + '.');
      if (j.catatan) catatan.push(j.catatan);
      isiBaris_(k.sh, k.kol, awal + i, {
        no: nomorBaru_(k), nama: rapikan_(j.nama, 100), status: masalah ? 'Cek: ' + masalah : 'Baru', hp: nomorHp_(j.hp),
        ci: ci, co: co, tipe: tipe, pax: jumlah > 1 ? '' : pax || '', kasur: jumlah > 1 ? '' : kasur || '',
        tiba: jamTiba_(k, ci, j.tiba), catatan: rapikan_(catatan.join(' '), 500), kendaraan: rapikan_(j.kendaraan, 50), tamuLain: rapikan_(j.tamuLain, 300), waktu: jawaban.getTimestamp(), jawaban: jawaban.getId(),
      }, tertulis);
    }
    SpreadsheetApp.flush();
  } catch (err) {
    kosongkan_(k.sh, tertulis);
    throw err;
  }
}

/** Baris kosong pertama di Permintaan Masuk yang cukup untuk sejumlah permintaan. */
function barisPermintaan_(k, jumlah) {
  const awal = barisKosong_(k.sh, ['no', 'nama', 'ci', 'jawaban', 'id'].map((n) => k.kol[n]));
  if (awal + jumlah - 1 > k.sh.getMaxRows()) throw new Error('Tab ' + KTV.TAB.PERMINTAAN + ' penuh. Kosongkan baris lama yang sudah selesai');
  return awal;
}

function bacaJawaban_(k, jawaban) {
  const idButir = JSON.parse(k.simpan.getProperty('ID_PERTANYAAN') || '{}');
  const hasil = {};
  jawaban.getItemResponses().forEach((r) => {
    const id = String(r.getItem().getId());
    const kunci = Object.keys(idButir).filter((n) => String(idButir[n]) === id)[0];
    if (kunci) hasil[kunci] = r.getResponse();
  });
  return hasil;
}


// ===== 2. Buat Invoice =====

function buatInvoice_(k, no) {
  const p = permintaan_(k, no);
  periksa_(k, p, 'buat');
  const lain = tawaranLain_(k, p);
  const url = buatPdf_(k, KTV.TAB.INVOICE, no, p.nama, 'Invoice ' + no + ' ' + p.nama);
  tautan_(k, no, k.kol.invoice, 'Buka invoice', url);
  return { status: (p.id ? TERCATAT : 'Invoice siap') + (lain ? '. Cek: ' + p.unit + ' juga ditawarkan di ' + lain : '') };
}

/** Permintaan lain yang invoicenya sudah terbit, belum DP, untuk unit dan tanggal yang sama. */
function tawaranLain_(k, p) {
  const kolom = ['no', 'unit', 'ci', 'co', 'invoice', 'id'].map((n) => nilaiKolom_(k.sh, k.kol[n]));
  const daftar = [];
  kolom[0].forEach((no, i) => {
    const [unit, ci, co, invoice, id] = kolom.slice(1).map((c) => c[i]);
    if (no !== '' && no !== p.no && unit === p.unit && invoice !== '' && id === '' && beririsan_(k, ci, co, p.ci, p.co)) daftar.push(no);
  });
  return daftar.join(', ');
}


// ===== 3. DP Diterima -> Reservasi + nota =====

function terimaDp_(k, no) {
  const p = permintaan_(k, no);
  const { id, rs, kr, baris } = catatBooking_(k, p, 'terima');

  // Nota memakai angka yang ada di Reservasi, jadi koreksi cukup dilakukan di sana.
  const nama = String(rs.getRange(baris, kr.nama).getValue());
  try {
    tautan_(k, no, k.kol.nota, 'Buka nota', buatPdf_(k, KTV.TAB.NOTA, id, nama, 'Nota DP ' + id + ' ' + nama));
  } catch (err) {
    console.error(err.stack || err);
    return { status: TERCATAT + '. Cek: nota belum jadi, centang lagi DP Diterima', batal: true };
  }
  const kurang = Number(rs.getRange(baris, kr.dp).getValue()) < Number(p.diminta);
  return { status: TERCATAT + (kurang ? '. Cek: DP di bawah yang diminta' : '') };
}

/** Baris booking permintaan ini di Reservasi. Kalau belum tercatat, diperiksa lalu ditulis dulu. */
function catatBooking_(k, p, jenis) {
  const freestay = jenis === 'freestay', ota = jenis === 'ota';
  const rs = tab_(k.ss, KTV.TAB.RESERVASI);
  const kr = kolom_(rs, KOLOM_RESERVASI);

  let id = String(p.id || bookingDariPermintaan_(rs, kr, p.no) || (ota ? bookingYangSama_(k, rs, kr, p) : ''));
  if (!id) {
    periksa_(k, p, jenis);
    id = simpanBooking_(k, rs, kr, p, freestay ? pilihHak_(k, p) : null);
  }
  const baris = cariBaris_(rs, kr.id, id);
  if (!baris) throw new Error(id + ' tidak ada di Reservasi. Kalau bookingnya memang dihapus, kosongkan ID Booking di baris ini lalu centang lagi.');
  const tercatat = rs.getRange(baris, kr.jenis).getValue();
  if ((tercatat === JENIS.FREESTAY) !== freestay) throw new Error(id + ' sudah tercatat sebagai ' + tercatat);
  if ((rs.getRange(baris, kr.kanal).getValue() === 'OTA') !== ota) throw new Error(id + ' sudah tercatat dengan sumber ' + (rs.getRange(baris, kr.sumber).getValue() || 'kosong'));

  k.sh.getRange(cariBaris_(k.sh, k.kol.no, p.no), k.kol.id).setValue(id);
  SpreadsheetApp.flush();
  return { id: id, rs: rs, kr: kr, baris: baris };
}

/** hak = akun freestay yang dipotong, kosong untuk booking berbayar. */
function simpanBooking_(k, rs, kr, p, hak) {
  const id = String(rs.getRange(KTV.SEL_ID_BERIKUTNYA).getValue()).trim();
  if (!/^KTV-\d{4}-\d{3,}$/.test(id) || cariBaris_(rs, kr.id, id)) throw new Error('ID booking berikutnya di Reservasi sel ' + KTV.SEL_ID_BERIKUTNYA + ' tidak benar (' + id + ')');

  const baris = barisKosong_(rs, [kr.id, kr.tglBooking, kr.nama, kr.unit, kr.ci, kr.co]);
  const rumus = baris > rs.getMaxRows() ? [] : rs.getRange(baris, 1, 1, rs.getLastColumn()).getFormulas()[0];
  if (!rumus[kr.total - 1]) throw new Error('tab Reservasi sudah penuh');

  const biayaKasur = p.kasur ? p.kasur * Number(k.sh.getRange(KTV.SEL_HARGA_KASUR).getValue()) * p.malam : 0;
  const total = hak ? biayaKasur : p.total;   // kamar freestay tidak ditagih, extra bed tetap
  const isi = {
    tglBooking: keTanggal_(k, hari_(k, new Date())), nama: p.nama,
    tipe: p.tipe, unit: p.unit, ci: p.ci, co: p.co, pax: p.pax, status: 'Confirmed', kasur: biayaKasur || '',
    hp: String(p.hp), kendaraan: String(p.kendaraan), tiba: String(p.tiba),
    catatan: rapikan_('Form ' + p.no + '. ' + (hak ? 'Freestay ' + hak.nama + (hak.unit ? ' (' + hak.unit + ')' : '') + '. ' : '') + p.catatan, 600),
  };
  if (hak) Object.assign(isi, { jenis: JENIS.FREESTAY, sumber: 'Lainnya', tarif: 0 });
  else if (p.namaOta) Object.assign(isi, { jenis: JENIS.BERBAYAR, sumber: p.namaOta, tarif: p.tarif });   // Pelunasan diisi FO, seperti tamu OTA selama ini
  else Object.assign(isi, { jenis: JENIS.BERBAYAR, sumber: 'WhatsApp', tarif: p.tarif, dp: p.dp, metode: p.metode, tglDp: p.tglDp });
  isi.id = id;
  Object.keys(isi).forEach((n) => {
    if (rumus[kr[n] - 1]) throw new Error('kolom ' + KOLOM_RESERVASI[n] + ' di Reservasi berisi rumus, jadi tidak saya timpa');
  });

  const tertulis = [];
  let akunDiganti = false;
  try {
    isiBaris_(rs, kr, baris, isi, tertulis);
    SpreadsheetApp.flush();
    const nilai = rs.getRange(baris, 1, 1, rs.getLastColumn()).getValues()[0];
    const ambil = (n) => nilai[kr[n] - 1];
    if (ambil('cekBentrok') !== 'AMAN') throw new Error(p.unit + ' bentrok menurut Reservasi (' + ambil('cekBentrok') + ')');
    if (ambil('cekId') !== 'OK') throw new Error('ID ' + id + ' ganda di Reservasi');
    if (ambil('cekTipe') !== 'OK') throw new Error('tipe unit di Reservasi: ' + ambil('cekTipe'));
    if (p.namaOta && ambil('kanal') !== 'OTA') throw new Error(p.namaOta + ' bukan OTA menurut Reservasi');
    if (Math.abs(Number(ambil('total')) - total) > 0.5) throw new Error('total di Reservasi (' + rupiah_(ambil('total')) + ') beda dengan hitungan di sini (' + rupiah_(total) + ')');
    // Rumus akun menunjuk pemilik unit. Kalau itu bukan akun investornya, ID akunnya ditulis langsung, sesuai aturan di tab Panduan.
    if (hak && hak.id && ambil('akun') !== hak.id) {
      akunDiganti = true;
      rs.getRange(baris, kr.akun).setValue(hak.id);
      SpreadsheetApp.flush();
    }
  } catch (err) {
    if (akunDiganti) rs.getRange(baris, kr.akun).setFormula(rumus[kr.akun - 1]);
    kosongkan_(rs, tertulis);
    throw err;
  }
  return id;
}

/** Booking yang sudah tercatat untuk permintaan ini, kalau skrip sempat terputus sebelum menulis ID-nya. */
function bookingDariPermintaan_(rs, kr, no) {
  const awalan = 'Form ' + no;
  const catatan = nilaiKolom_(rs, kr.catatan).map(String);
  for (let i = 0; i < catatan.length; i++) {
    if (catatan[i].indexOf(awalan) === 0 && !/^\d/.test(catatan[i].slice(awalan.length))) return String(rs.getRange(KTV.BARIS_JUDUL + 1 + i, kr.id).getValue());
  }
  return '';
}

/** Booking OTA yang sudah diketik FO di Reservasi: nama tamu, tanggal, dan unitnya sama, dan belum dipakai baris lain di Permintaan Masuk. */
function bookingYangSama_(k, rs, kr, p) {
  const ringkas = (v) => rapikan_(v, 100).toLowerCase();
  const samaHari = (a, b) => adalahTanggal_(a) && adalahTanggal_(b) && hari_(k, a) === hari_(k, b);
  const [id, nama, unit, ci, co, aktif] = ['id', 'nama', 'unit', 'ci', 'co', 'aktif'].map((n) => nilaiKolom_(rs, kr[n]));
  const terpakai = nilaiKolom_(k.sh, k.kol.id).map(String);
  const sama = id.map((v, i) => i).filter((i) => Number(aktif[i]) === 1 && ringkas(nama[i]) === ringkas(p.nama)
    && samaHari(ci[i], p.ci) && samaHari(co[i], p.co) && terpakai.indexOf(String(id[i])) < 0);
  const ketemu = sama.filter((i) => unit[i] === p.unit)[0];
  if (ketemu !== undefined) return String(id[ketemu]);
  if (sama.length) throw new Error('tamu ini sudah tercatat di Reservasi, unit ' + sama.map((i) => (unit[i] || 'belum diisi') + ' (' + id[i] + ')').join(', ') + '. Samakan unitnya, lalu centang lagi');
  return '';
}


// ===== 3b. Catat Freestay -> Reservasi, tanpa invoice dan nota =====

/** Investor boleh menjual haknya. Yang tercatat nama tamu yang menginap, yang terpotong hak investornya. */
function catatFreestay_(k, no) {
  const { rs, kr, baris } = catatBooking_(k, permintaan_(k, no), 'freestay');
  const akun = rs.getRange(baris, kr.akun).getValue();
  const hak = daftarHak_(k).filter((h) => h.id === akun)[0];
  return { status: 'Freestay tercatat di Reservasi, ' + (hak ? 'sisa hak ' + hak.sisa + ' ' + hak.satuan : 'hak tidak terpotong') };
}

function daftarHak_(k) {
  const sh = tab_(k.ss, KTV.TAB.FREESTAY);
  const kf = kolom_(sh, KOLOM_FREESTAY);
  return sh.getRange(KTV.BARIS_JUDUL + 1, 1, sh.getMaxRows() - KTV.BARIS_JUDUL, sh.getLastColumn()).getValues()
    .filter((b) => b[kf.id - 1] !== '')
    .map((b) => ({
      id: b[kf.id - 1], nama: String(b[kf.nama - 1]).trim(), unit: String(b[kf.unit - 1]).trim(), tahun: Number(b[kf.tahun - 1]),
      sisa: Number(b[kf.sisa - 1]), satuan: b[kf.basis - 1] === 'Kali' ? 'kali' : 'malam',
    }));
}

/** Akun hak yang akan dipotong. ID kosong berarti hak investor ini baru dihitung mulai tahun setelahnya. */
function pilihHak_(k, p) {
  const tahun = Number(Utilities.formatDate(p.ci, k.tz, 'yyyy'));
  const milik = daftarHak_(k).filter((h) => h.nama === p.investor || h.id === p.investor);
  if (!milik.length) throw new Error('investor di baris ini tidak ada di tab ' + KTV.TAB.FREESTAY);
  if (milik.every((h) => h.tahun > tahun)) return { id: '', nama: milik[0].nama, unit: '' };

  const tahunItu = milik.filter((h) => h.tahun === tahun);
  if (!tahunItu.length) throw new Error('hak freestay ' + tahun + ' untuk investor ini belum ada di tab ' + KTV.TAB.FREESTAY);
  const unitSendiri = tahunItu.filter((h) => h.unit.toUpperCase() === p.unit.toUpperCase());
  const calon = unitSendiri.length ? unitSendiri : tahunItu;
  if (calon.length > 1) throw new Error('investor ini punya beberapa akun hak. Ganti isi kolom ' + KOLOM_PERMINTAAN.investor + ' dengan salah satu ID ini: ' + calon.map((h) => h.id).join(', '));

  const hak = calon[0];
  const perlu = hak.satuan === 'kali' ? 1 : p.malam;
  if (hak.sisa < perlu) throw new Error('sisa hak ' + hak.id + ' tinggal ' + hak.sisa + ' ' + hak.satuan + ', yang dipesan ' + perlu + ' ' + hak.satuan);
  return hak;
}


// ===== 3c. Catat OTA -> Reservasi, tanpa invoice, DP, dan nota =====

/** Kalau bookingnya sudah diketik FO di Reservasi, baris tamunya disambungkan ke booking itu. */
function catatOta_(k, no) {
  const { rs, kr, baris } = catatBooking_(k, permintaan_(k, no), 'ota');
  return { status: 'Tamu ' + rs.getRange(baris, kr.sumber).getValue() + ', tercatat di Reservasi' };
}


// ===== 4. Buat Form: depan data tamu, belakang ruang kosong untuk KTP, aturan menginap, dan tanda tangan =====

function buatFormReservasi_(k, no) {
  const p = permintaan_(k, no);
  if (!p.id) throw new Error('booking belum tercatat. Centang dulu DP Diterima, Catat Freestay, atau Catat OTA. Kalau bookingnya sudah ada di tab ' + KTV.TAB.RESERVASI + ', ketik ID Booking-nya di baris ini');
  const isi = isiForm_(k, p);
  if (!p.nama) k.sh.getRange(cariBaris_(k.sh, k.kol.no, no), k.kol.nama).setValue(isi.nama);   // baris yang diketik FO bisa cuma berisi ID Booking

  const folder = folder_(k.simpan, true);
  tautan_(k, no, k.kol.formDoc, 'Buka form', isiTemplat_(templatForm_(k, folder), folder, 'Form Reservasi ' + p.id + ' ' + isi.nama, isi));
  return { status: 'Form reservasi siap' };
}

/** Isi setiap {{tulisan}} di templat. Data booking dari Reservasi, sisanya dari Permintaan Masuk. */
function isiForm_(k, p) {
  const rs = tab_(k.ss, KTV.TAB.RESERVASI);
  const kr = kolomBooking_(rs);
  const baris = cariBaris_(rs, kr.id, p.id);
  if (!baris) throw new Error(p.id + ' tidak ada di Reservasi');
  const sel = rs.getRange(baris, 1, 1, rs.getLastColumn()), nilai = sel.getValues()[0], tampil = sel.getDisplayValues()[0];
  const v = (n) => nilai[kr[n] - 1], angka = (n) => Number(v(n)) || 0;
  const tulisan = (n) => String(tampil[kr[n] - 1]).trim();   // jam dan nomor yang diketik FO disalin persis seperti yang terlihat
  const isian = (n) => String(p[n]).trim();
  if (!adalahTanggal_(v('ci')) || !adalahTanggal_(v('co'))) throw new Error('tanggal check-in atau check-out ' + p.id + ' di Reservasi belum benar');

  const jamKhusus = angka('earlyLate') > 0 ? 'jam sesuai persetujuan' : '';
  const [pembayaran, sisa] = pembayaran_(v('statusBayar'), v('kanal'), angka('total'), angka('bayar'), angka('sisa'));
  return {
    nama: String(v('nama')).trim(), kode: p.id, unit: v('unit'),
    check_in: tanggalPanjang_(k, v('ci')), jam_masuk: jamKhusus || 'mulai 14.00',
    check_out: tanggalPanjang_(k, v('co')), jam_keluar: jamKhusus || 'paling lambat 12.00',
    malam: Math.round((v('co').getTime() - v('ci').getTime()) / 864e5) + ' malam', jam_tiba: tulisan('tiba') || isian('tiba') || '-',
    tipe: v('tipe'), jumlah_tamu: v('pax') === '' ? '-' : v('pax') + ' orang',
    extra_bed: Number(p.kasur) > 0 ? p.kasur + ' kasur' : angka('kasur') > 0 ? 'Ada' : 'Tidak ada',
    tambahan: TAMBAHAN.filter((n) => angka(n) > 0).map((n) => KOLOM_FORM[n]).join(', ') || 'Tidak ada',
    sumber: v('jenis') === JENIS.FREESTAY ? 'Investor' : v('sumber'), pembayaran: pembayaran, sisa: sisa,
    permintaan: isian('catatan') || '-',
    telepon: tulisan('hp') || isian('hp'), nomor_polisi: tulisan('kendaraan') || isian('kendaraan') || '-', tamu_lain: isian('tamuLain') || '-',
    tanggal_ttd: tanggalPanjang_(k, v('ci')),
  };
}

/** Kalau salah satunya berubah, form yang lama tidak boleh dipakai lagi. Disimpan di keterangan berkasnya, jadi tidak terpengaruh suntingan FO. */
function pokokForm_(isi) {
  return (isi.nama + ', unit ' + isi.unit + ', ' + isi.check_in + ' sampai ' + isi.check_out).replace(/\s+/g, ' ');
}

/** Dua baris tulisan di kotak Pembayaran. */
function pembayaran_(status, kanal, total, dibayar, sisa) {
  if (status === 'BATAL') return ['BATAL', ''];
  if (!(total > 0)) return ['Tidak ada tagihan', ''];
  if (kanal === 'OTA') return ['Lewat OTA', ''];
  if (status === 'LUNAS') return ['Lunas', ''];
  return dibayar > 0 ? ['Dibayar ' + rupiah_(dibayar), 'Sisa ' + rupiah_(sisa)] : ['Belum dibayar', rupiah_(total)];
}

/** Templat milik sendiri di folder form, disalin sekali dari contoh kosong. Perubahan FO di situ ikut di semua form berikutnya. */
function templatForm_(k, folder) {
  let templat = null;
  try {
    templat = DriveApp.getFileById(k.simpan.getProperty('TEMPLAT_ID'));
  } catch (err) { /* belum pernah disalin, atau sudah dihapus */ }
  if (!templat || templat.isTrashed()) {
    let contoh;
    try {
      contoh = DriveApp.getFileById(KTV.ID_TEMPLAT);
    } catch (err) {
      throw new Error('contoh kosong form reservasi tidak bisa dibuka dari akun ini');
    }
    templat = contoh.makeCopy(KTV.NAMA_TEMPLAT, folder);
    k.simpan.setProperty('TEMPLAT_ID', templat.getId());
  }
  k.sh.getRange(KTV.BARIS_JUDUL - 1, k.kol.formDoc).setRichTextValue(teksTautan_('Ubah templat form', templat.getUrl()));
  return templat;
}

/** Menyalin templat untuk satu tamu lalu mengisinya. Mengembalikan link dokumennya. */
function isiTemplat_(templat, folder, judul, isi) {
  const berkas = templat.makeCopy(namaBaru_(folder, judul, ''), folder);
  try {
    const dok = DocumentApp.openById(berkas.getId()), badan = dok.getBody();
    Object.keys(isi).forEach((n) => badan.replaceText('\\{\\{' + n + '\\}\\}', String(isi[n]).replace(/[\\$]/g, '').replace(/\s+/g, ' ')));
    dok.saveAndClose();
    berkas.setDescription(pokokForm_(isi));
  } catch (err) {
    console.error(err.stack || err);
    berkas.setTrashed(true);   // jangan sampai form setengah jadi ikut tercetak
    throw new Error('form belum bisa dibuat. Coba centang Buat Form sebentar lagi');
  }
  return berkas.getUrl();
}


// ===== Pemeriksaan =====

function periksa_(k, p, jenis) {
  const denganDp = jenis === 'terima', freestay = jenis === 'freestay', ota = jenis === 'ota';
  if (p.investor && !freestay) throw new Error('kolom ' + KOLOM_PERMINTAAN.investor + ' terisi. Untuk freestay centang Catat Freestay. Kalau bukan freestay, kosongkan kolom itu');
  if (p.namaOta && !ota) throw new Error('kolom ' + KOLOM_PERMINTAAN.namaOta + ' terisi. Untuk tamu OTA centang Catat OTA. Kalau bukan tamu OTA, kosongkan kolom itu');
  const kurang = [];
  const wajib = (ada, n) => { if (!ada) kurang.push(KOLOM_PERMINTAAN[n]); };
  wajib(p.nama, 'nama');
  wajib(adalahTanggal_(p.ci), 'ci');
  wajib(adalahTanggal_(p.co), 'co');
  wajib(p.tipe, 'tipe');
  wajib(Number.isInteger(p.pax) && p.pax > 0, 'pax');
  wajib(p.kasur === '' || (Number.isInteger(p.kasur) && p.kasur >= 0), 'kasur');
  wajib(p.unit, 'unit');
  if (freestay) wajib(p.investor, 'investor');
  else wajib(typeof p.tarif === 'number' && p.tarif > 0, 'tarif');
  if (ota) wajib(p.namaOta, 'namaOta');
  if (denganDp) {
    wajib(typeof p.dp === 'number' && p.dp > 0, 'dp');
    wajib(p.metode, 'metode');
    wajib(adalahTanggal_(p.tglDp), 'tglDp');
  }
  if (kurang.length) throw new Error('isi dulu dengan benar: ' + kurang.join(', '));
  if (freestay && [p.tarif, p.dp].some((v) => Number(v) !== 0)) throw new Error('kamar freestay tidak ditagih, jadi kosongkan ' + KOLOM_PERMINTAAN.tarif + ' dan ' + KOLOM_PERMINTAAN.dp);
  if (ota && Number(p.dp) !== 0) throw new Error('tamu OTA dicatat tanpa DP, jadi kosongkan ' + KOLOM_PERMINTAAN.dp);

  const salah = masalahTanggal_(k, p.ci, p.co, !denganDp && !ota);
  if (salah) throw new Error(salah);
  if (ota && hari_(k, p.co) < hari_(k, new Date())) throw new Error('tanggal check-out sudah lewat');   // yang sudah datang masih boleh

  const tipe = tipeUnit_(k, p.unit);
  if (tipe !== p.tipe) throw new Error(p.unit + ' bertipe ' + (tipe || 'tidak dikenal') + ', tamu memesan ' + p.tipe);
  const lain = bentrok_(k, p);
  if (lain) throw new Error(p.unit + ' sudah terisi (' + lain + ')' + (ota ? '. Kalau itu tamu yang sama, ketik ID-nya di kolom ' + KOLOM_PERMINTAAN.id + ', lalu centang lagi' : ''));
  if (sedangMaintenance_(k, p)) throw new Error(p.unit + ' sedang maintenance di tanggal itu');
  if (!freestay && !(p.total > 0)) throw new Error('Total Tagihan belum terhitung');
  if (denganDp && p.dp > p.total) throw new Error('DP Masuk melebihi Total Tagihan');
  if (denganDp && hari_(k, p.tglDp) > hari_(k, new Date())) throw new Error('Tanggal DP tidak boleh setelah hari ini');
}

function masalahTanggal_(k, ci, co, tolakYangLewat) {
  if (!adalahTanggal_(ci) || !adalahTanggal_(co)) return 'tanggal check-in atau check-out belum benar';
  if (hari_(k, co) <= hari_(k, ci)) return 'tanggal check-out harus setelah check-in';
  if (tolakYangLewat && hari_(k, ci) < hari_(k, new Date())) return 'tanggal check-in sudah lewat';
  return '';
}

function tipeUnit_(k, unit) {
  const sh = tab_(k.ss, KTV.TAB.UNIT);
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  const ketemu = data.filter((b) => b[0] === unit)[0];
  return ketemu ? ketemu[1] : '';
}

/** ID booking lain yang memakai unit ini di tanggal yang beririsan. Aturannya sama dengan Cek Bentrok Unit. */
function bentrok_(k, p) {
  const rs = tab_(k.ss, KTV.TAB.RESERVASI);
  const kr = kolom_(rs, KOLOM_RESERVASI);
  const [id, unit, ci, co, aktif] = ['id', 'unit', 'ci', 'co', 'aktif'].map((n) => nilaiKolom_(rs, kr[n]));
  for (let i = 0; i < id.length; i++) {
    if (unit[i] === p.unit && Number(aktif[i]) === 1 && id[i] !== p.id && beririsan_(k, ci[i], co[i], p.ci, p.co)) return String(id[i]);
  }
  return '';
}

/** Unit tidak bisa dijual di tanggal itu menurut tab Maintenance Unit. Kolom Siap yang kosong berarti belum tahu kapan selesai. */
function sedangMaintenance_(k, p) {
  const mt = tab_(k.ss, KTV.TAB.MAINTENANCE);
  const km = kolom_(mt, KOLOM_MAINTENANCE);
  const [unit, mulai, siap] = ['unit', 'mulai', 'siap'].map((n) => nilaiKolom_(mt, km[n]));
  return unit.some((u, i) => u === p.unit && adalahTanggal_(mulai[i]) && hari_(k, mulai[i]) < hari_(k, p.co)
    && (!adalahTanggal_(siap[i]) || hari_(k, siap[i]) > hari_(k, p.ci)));
}

function beririsan_(k, ci1, co1, ci2, co2) {
  if (![ci1, co1, ci2, co2].every(adalahTanggal_)) return false;
  return hari_(k, ci1) < hari_(k, co2) && hari_(k, co1) > hari_(k, ci2);
}


// ===== PDF dan folder =====

function buatPdf_(k, namaTab, kode, nama, judul) {
  const sh = tab_(k.ss, namaTab);
  sh.getRange(KTV.SEL_KODE).setValue(kode);
  SpreadsheetApp.flush();
  if (String(sh.getRange(KTV.SEL_NAMA).getValue()).trim() !== String(nama).trim()) throw new Error('tab ' + namaTab + ' tidak menampilkan data ' + kode);

  const url = 'https://docs.google.com/spreadsheets/d/' + KTV.ID_SHEET + '/export?' + [
    'format=pdf', 'gid=' + sh.getSheetId(), 'size=A4', 'portrait=true', 'fitw=true', 'gridlines=false', 'sheetnames=false', 'printtitle=false',
    'pagenumbers=false', 'fzr=false', 'horizontal_alignment=CENTER', 'top_margin=0.5', 'bottom_margin=0.5', 'left_margin=0.5', 'right_margin=0.5',
  ].join('&');
  let kodeHttp;
  for (let i = 0; i < 3; i++) {
    if (i) Utilities.sleep(2000 * i);
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    kodeHttp = r.getResponseCode();
    if (kodeHttp === 200 && r.getBlob().getContentType() === 'application/pdf') {
      const folder = folder_(k.simpan, false);
      return folder.createFile(r.getBlob().setName(namaBaru_(folder, judul, '.pdf'))).getUrl();
    }
  }
  throw new Error('PDF belum bisa dibuat (kode ' + kodeHttp + '), centang lagi sebentar lagi');
}

/** Nama yang belum dipakai di folder itu, supaya berkas lama tetap bisa dibedakan. */
function namaBaru_(folder, judul, akhiran) {
  const dasar = judul.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  let nama = dasar + akhiran;
  for (let i = 2; folder.getFilesByName(nama).hasNext(); i++) nama = dasar + ' (' + i + ')' + akhiran;
  return nama;
}

/** Form reservasi punya folder sendiri, terpisah dari invoice dan nota. */
function folder_(simpan, untukForm) {
  const kunci = untukForm ? 'FOLDER_FORM_ID' : 'FOLDER_ID';
  const id = simpan.getProperty(kunci);
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (err) { /* sudah dihapus, buat yang baru */ }
  }
  const baru = DriveApp.createFolder(untukForm ? KTV.NAMA_FOLDER_FORM : KTV.NAMA_FOLDER);
  simpan.setProperty(kunci, baru.getId());
  return baru;
}

/** Akun yang bisa mengedit spreadsheet ini bisa membuka isi foldernya juga, atau mengeditnya. Mengembalikan false kalau gagal dibagikan. */
function bagikanFolder_(ss, folder, bolehEdit) {
  const email = (u) => (u ? u.getEmail() : '');
  try {
    const sudah = [folder.getOwner()].concat(folder.getEditors(), bolehEdit ? [] : folder.getViewers()).map(email);
    [ss.getOwner()].concat(ss.getEditors()).map(email).filter((e, i, semua) => e && sudah.indexOf(e) < 0 && semua.indexOf(e) === i)
      .forEach((e) => (bolehEdit ? folder.addEditor(e) : folder.addViewer(e)));
    return true;
  } catch (err) {
    console.error(err.stack || err);
    return false;
  }
}


// ===== Google Form =====

function buatForm_(simpan) {
  const form = FormApp.create(KTV.JUDUL_FORM, true);
  form.setDescription('Sugeng rawuh. Silakan isi data pemesanan Anda.\n\n'
    + 'Setelah form terkirim, kami mengecek unit yang tersedia, lalu mengirim rincian dan invoice DP lewat WhatsApp. '
    + 'Pemesanan terkonfirmasi setelah DP kami terima.\n\n'
    + 'Check-in mulai pukul 14.00, check-out paling lambat pukul 12.00.');
  form.setConfirmationMessage('Terima kasih, data pemesanan Anda sudah kami terima. Kabari kami lewat WhatsApp supaya bisa langsung kami cek: ' + KTV.LINK_WA);
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setShowLinkToRespondAgain(false);
  simpan.setProperty('ID_PERTANYAAN', '{}');
  simpan.setProperty('SUDAH_SAMPAI', '0');
  simpan.setProperty('FORM_ID', form.getId());
  return form;
}

/** Menambahkan pertanyaan yang belum pernah dibuat. Pertanyaan yang sengaja dihapus di Google Form tidak dimunculkan lagi. */
function tambahPertanyaan_(form, simpan) {
  const angka = (dari, sampai, pesan) => FormApp.createTextValidation().setHelpText(pesan).requireNumberBetween(dari, sampai).build();
  const nomor = FormApp.createTextValidation().setHelpText('Isi nomor yang aktif, contoh 0812 3456 7890.')
    .requireTextMatchesPattern('^[+]?[0-9][0-9 ().-]{8,18}$').build();
  const pertanyaan = {
    nama: () => form.addTextItem().setTitle('Nama lengkap').setHelpText('Nama ini tercantum di invoice.').setRequired(true),
    hp: () => form.addTextItem().setTitle('Nomor WhatsApp').setHelpText('Contoh: 0812 3456 7890').setRequired(true).setValidation(nomor),
    ci: () => form.addDateItem().setTitle('Tanggal check-in').setRequired(true),
    co: () => form.addDateItem().setTitle('Tanggal check-out').setRequired(true),
    tipe: () => form.addMultipleChoiceItem().setTitle('Tipe villa').setHelpText('Setiap villa punya kolam renang pribadi.').setChoiceValues(['Mezzanine', 'Non-mezzanine']).setRequired(true),
    jumlah: () => form.addTextItem().setTitle('Jumlah villa').setHelpText('Isi angka, misalnya 1.').setRequired(true).setValidation(angka(1, 18, 'Isi angka 1 sampai 18.')),
    pax: () => form.addTextItem().setTitle('Jumlah tamu').setHelpText('Isi angka, termasuk anak-anak.').setRequired(true).setValidation(angka(1, 200, 'Isi dengan angka.')),
    kasur: () => form.addTextItem().setTitle('Extra bed').setHelpText('Jumlah kasur tambahan. Kosongkan kalau tidak perlu.').setValidation(angka(0, 50, 'Isi dengan angka.')),
    tiba: () => form.addTimeItem().setTitle('Perkiraan jam tiba').setHelpText('Boleh dikosongkan.'),
    catatan: () => form.addParagraphTextItem().setTitle('Permintaan khusus').setHelpText('Boleh dikosongkan.'),
    kendaraan: () => form.addTextItem().setTitle('Nomor polisi kendaraan').setHelpText('Boleh dikosongkan.'),
    tamuLain: () => form.addParagraphTextItem().setTitle('Nama tamu lain yang menginap').setHelpText('Boleh dikosongkan.'),
  };

  // Pertanyaan dikenali dari ID-nya, jadi kalimatnya boleh diubah kapan saja di Google Form.
  const idButir = JSON.parse(simpan.getProperty('ID_PERTANYAAN') || '{}');
  Object.keys(pertanyaan).filter((n) => !(n in idButir)).forEach((n) => {
    idButir[n] = pertanyaan[n]().getId();
    simpan.setProperty('ID_PERTANYAAN', JSON.stringify(idButir));
  });
}

function bukaForm_(simpan) {
  const id = simpan.getProperty('FORM_ID');
  if (!id) return null;
  try {
    return DriveApp.getFileById(id).isTrashed() ? null : FormApp.openById(id);
  } catch (err) {
    return null;   // sudah dihapus
  }
}

/** Memastikan tamu bisa membuka form tanpa login. Mengembalikan false kalau belum bisa dipastikan. */
function bukaUntukUmum_(form) {
  const terbuka = () => {
    const r = UrlFetchApp.fetch(form.getPublishedUrl(), { followRedirects: false, muteHttpExceptions: true });
    return r.getResponseCode() === 200 && r.getContentText().indexOf('FB_PUBLIC_LOAD_DATA_') >= 0;
  };
  if (terbuka()) return true;
  UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + form.getId() + '/permissions', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ type: 'anyone', role: 'reader', view: 'published' }),
  });
  Utilities.sleep(2000);
  return terbuka();
}

function hapusPemicu_() {
  ScriptApp.getProjectTriggers()
    .filter((t) => ['ktvSaatFormDikirim', 'ktvSaatSheetDiubah'].indexOf(t.getHandlerFunction()) >= 0)
    .forEach((t) => ScriptApp.deleteTrigger(t));
}


// ===== Baca dan tulis sheet =====

function konteks_() {
  const ss = SpreadsheetApp.openById(KTV.ID_SHEET);
  const sh = tab_(ss, KTV.TAB.PERMINTAAN);
  return { ss: ss, sh: sh, kol: kolom_(sh, KOLOM_PERMINTAAN), tz: ss.getSpreadsheetTimeZone(), simpan: PropertiesService.getScriptProperties() };
}

function denganKunci_(kerja) {
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(30000)) throw new Error('sedang ada proses lain, coba lagi sebentar lagi');
  try {
    return kerja();
  } finally {
    kunci.releaseLock();
  }
}

function tab_(ss, nama) {
  const sh = ss.getSheetByName(nama);
  if (!sh) throw new Error('tab ' + nama + ' tidak ditemukan');
  return sh;
}

function kolom_(sh, daftar) {
  const judul = sh.getRange(KTV.BARIS_JUDUL, 1, 1, sh.getLastColumn()).getValues()[0].map((v) => String(v).replace(/\s+/g, ' ').trim());
  const hasil = {}, hilang = [];
  Object.keys(daftar).forEach((n) => {
    const i = judul.indexOf(daftar[n]);
    if (i < 0) hilang.push(daftar[n]); else hasil[n] = i + 1;
  });
  if (hilang.length) throw new Error('kolom ' + hilang.join(', ') + ' tidak ditemukan di tab ' + sh.getName());
  return hasil;
}

/** Kolom Reservasi lengkap dengan yang hanya dibutuhkan form reservasi. */
function kolomBooking_(rs) {
  return kolom_(rs, Object.assign({}, KOLOM_RESERVASI, KOLOM_FORM));
}

function nilaiKolom_(sh, kolom) {
  return sh.getRange(KTV.BARIS_JUDUL + 1, kolom, sh.getMaxRows() - KTV.BARIS_JUDUL, 1).getValues().map((v) => v[0]);
}

function cariBaris_(sh, kolom, nilai) {
  const i = nilaiKolom_(sh, kolom).map(String).indexOf(String(nilai));
  return i < 0 ? 0 : KTV.BARIS_JUDUL + 1 + i;
}

/** Baris tepat setelah baris terakhir yang berisi. */
function barisKosong_(sh, kolomPenanda) {
  let terakhir = KTV.BARIS_JUDUL;
  kolomPenanda.forEach((kolom) => nilaiKolom_(sh, kolom).forEach((v, i) => {
    if (v !== '') terakhir = Math.max(terakhir, KTV.BARIS_JUDUL + 1 + i);
  }));
  return terakhir + 1;
}

function permintaan_(k, no) {
  const baris = cariBaris_(k.sh, k.kol.no, no);
  if (!baris) throw new Error('permintaan ' + no + ' tidak ditemukan');
  const nilai = k.sh.getRange(baris, 1, 1, k.sh.getLastColumn()).getValues()[0];
  const p = {};
  Object.keys(k.kol).forEach((n) => { p[n] = nilai[k.kol[n] - 1]; });
  ['nama', 'investor', 'id'].forEach((n) => { p[n] = String(p[n]).trim(); });
  return p;
}

/** Nomor permintaan di baris yang dicentang. Hasil kosong berarti baris itu tidak dikerjakan. */
function nomorDiBaris_(k, baris, jenis) {
  const isi = k.sh.getRange(baris, 1, 1, k.sh.getLastColumn()).getValues()[0];
  const nilai = (n) => isi[k.kol[n] - 1];
  if (['no', 'nama', 'ci', 'co', 'id'].every((n) => nilai(n) === '')) {   // baris kosong tercentang tidak sengaja
    k.sh.getRange(baris, k.kol[jenis]).setValue(false);
    return '';
  }
  // Baris hasil salin-tempel bisa membawa nomor milik tamu lain.
  const ganda = ['no', 'id'].filter((n) => nilai(n) !== '' && nilaiKolom_(k.sh, k.kol[n]).filter((v) => v === nilai(n)).length > 1)[0];
  if (ganda) {
    laporkan_(k, baris, jenis, { status: 'Cek: ' + nilai(ganda) + ' dipakai dua baris. Kosongkan ' + KOLOM_PERMINTAAN[ganda] + ' di baris salinannya, lalu centang lagi', batal: true });
    return '';
  }
  if (nilai('no') !== '') return String(nilai('no'));
  const no = nomorBaru_(k);   // baris yang diketik FO sendiri
  k.sh.getRange(baris, k.kol.no).setNumberFormat('@').setValue(no);
  return no;
}

function nomorBaru_(k) {
  const awalan = 'P-' + Utilities.formatDate(new Date(), k.tz, 'yyMM') + '-';
  const urutan = (no) => (String(no).indexOf(awalan) === 0 ? Number(String(no).slice(awalan.length)) || 0 : 0);
  const terakhir = nilaiKolom_(k.sh, k.kol.no).map(urutan).concat(urutan(k.simpan.getProperty('NOMOR_TERAKHIR')));
  const no = awalan + String(Math.max.apply(null, terakhir) + 1).padStart(3, '0');
  k.simpan.setProperty('NOMOR_TERAKHIR', no);   // nomor yang barisnya dihapus tidak dipakai lagi
  return no;
}

function isiBaris_(sh, kol, baris, isi, tertulis) {
  Object.keys(isi).forEach((n) => {
    if (isi[n] === '' || isi[n] === null || isi[n] === undefined) return;
    const sel = sh.getRange(baris, kol[n]);
    tertulis.push([baris, kol[n]]);
    if (KOLOM_TEKS.indexOf(n) >= 0) sel.setNumberFormat('@');
    sel.setValue(isi[n]);
  });
}

function kosongkan_(sh, daftarSel) {
  daftarSel.forEach((s) => sh.getRange(s[0], s[1]).clearContent());
  SpreadsheetApp.flush();
}

function tautan_(k, no, kolom, teks, url) {
  k.sh.getRange(cariBaris_(k.sh, k.kol.no, no), kolom).setRichTextValue(teksTautan_(teks, url));
}

function teksTautan_(teks, url) {
  return SpreadsheetApp.newRichTextValue().setText(teks).setLinkUrl(url).build();
}


// ===== Tab Meja FO =====

/** Tab Meja FO: tamu dipilih di kotak Cari tamu, atau salah satu centangnya diklik. */
function mejaDiubah_(r) {
  if (r.getColumn() > 2 || r.getLastColumn() < 2) return;
  const ss = SpreadsheetApp.openById(KTV.ID_SHEET);
  const [sel, isi] = bacaMeja_(ss);   // dibaca sekaligus sebelum antre, jadi isiannya pasti milik tamu yang tertulis saat itu
  const kena = (n) => sel[n].getRow() >= r.getRow() && sel[n].getRow() <= r.getLastRow();
  const tanda = CENTANG_MEJA.filter((n) => kena(n) && isi[n] === true)[0];
  if (!tanda && !kena('cari')) return;

  try {
    if (kena('cari')) return tamuDipilih_(ss, sel, isi);
    const id = idBooking_(isi.cari);
    if (gantiTamu_(sel, isi, id)) throw new Error('tamunya baru saja diganti. Periksa isiannya, lalu centang lagi');
    denganKunci_(() => {
      if (sel[tanda].getValue() !== true) return;   // sudah dikerjakan oleh centang sebelumnya
      let pesan = catatMeja_({ ss: ss, tz: ss.getSpreadsheetTimeZone() }, id, isi, tanda);
      if (idBooking_(sel.cari.getValue()) === id) kosongkanIsian_(sel, isi);   // kalau tamunya sudah diganti, isian yang ada milik tamu berikutnya
      if (tanda === 'masuk' || tanda === 'form') {
        sel.ket.setValue(pesan + '. Form reservasi sedang dibuat, tunggu sebentar');
        SpreadsheetApp.flush();
        const hasil = formMeja_(id, tanda === 'form');
        pesan = hasil.batal ? hasil.status + '. ' + pesan : pesan + '. ' + hasil.status + ', klik Buka form';
      }
      sel.ket.setValue(pesan);
      sel[tanda].setValue(false);
    });
  } catch (err) {
    console.error(err.stack || err);
    sel.ket.setValue('Cek: ' + err.message);
    if (tanda) sel[tanda].setValue(false);
  }
}

function bacaMeja_(ss) {
  const sh = tab_(ss, KTV.TAB.MEJA), semua = sh.getRange(1, 1, sh.getMaxRows(), 2).getValues();
  const sel = {}, isi = {};
  Object.keys(MEJA).forEach((n) => {
    const i = semua.findIndex((v) => String(v[0]).trim() === MEJA[n]);
    if (i < 0) throw new Error('tulisan ' + MEJA[n] + ' tidak ditemukan di kolom A tab ' + KTV.TAB.MEJA);
    sel[n] = sh.getRange(i + 1, 2);
    isi[n] = semua[i][1];
  });
  return [sel, isi];
}

function tamuDipilih_(ss, sel, isi) {
  const tamu = cariTamu_(ss, String(isi.cari).trim());
  if (sel.cari.getValue() !== isi.cari) return;   // sudah diganti lagi, diurus skrip berikutnya
  if (tamu.teks) sel.cari.setValue(tamu.teks);
  const ganti = gantiTamu_(sel, isi, tamu.id), dibuang = ganti && ISIAN_MEJA.some((n) => isi[n] !== '');
  if (tamu.masalah) sel.ket.setValue('Cek: ' + tamu.masalah);
  else if (dibuang) sel.ket.setValue('Isian sebelumnya dikosongkan karena tamunya diganti');
  else if (ganti && sel.ket.getValue() === isi.ket) sel.ket.clearContent();   // pesan yang baru saja ditulis centang lain dibiarkan
}

/** Mencatat siapa yang sedang dilayani. Isian yang tertinggal dari tamu sebelumnya dikosongkan, supaya tidak masuk ke tamu yang salah. */
function gantiTamu_(sel, isi, id) {
  const simpan = PropertiesService.getScriptProperties(), kini = id || '-';
  if (simpan.getProperty('MEJA_TAMU') === kini) return false;
  simpan.setProperty('MEJA_TAMU', kini);
  kosongkanIsian_(sel, isi);
  return true;
}

/** Yang dikosongkan hanya isian yang sudah terbaca. Yang diketik FO sesudahnya dibiarkan. */
function kosongkanIsian_(sel, isi) {
  ISIAN_MEJA.filter((n) => isi[n] !== '' && sel[n].getValue() === isi[n]).forEach((n) => sel[n].clearContent());
}

function idBooking_(teks) {
  return (/^KTV-\d{4}-\d+/.exec(String(teks).trim()) || [''])[0];
}

/** Tamu dari kotak Cari tamu: pilihan dari daftar, atau ketikan FO. Aturannya sama dengan kotak Cari ID booking di Permintaan Masuk. */
function cariTamu_(ss, tulisan) {
  const tertulis = idBooking_(tulisan), q = tulisan.toLowerCase();
  if (tertulis || !q) return { id: tertulis };
  const rs = tab_(ss, KTV.TAB.RESERVASI), kr = kolom_(rs, KOLOM_MEJA);
  const [id, nama, unit, status] = ['id', 'nama', 'unit', 'status'].map((n) => nilaiKolom_(rs, kr[n]));
  const angka = /^\d{1,4}$/.test(q), teks = (i) => id[i] + ' · ' + nama[i] + ' · ' + unit[i];
  const cocok = Object.keys(id).filter((i) => id[i] !== '' && (angka ? Number(String(id[i]).split('-').pop()) === Number(q) : (id[i] + ' ' + nama[i]).toLowerCase().includes(q)));
  const jalan = cocok.filter((i) => status[i] === 'Confirmed' || status[i] === 'Checked-in'), pilih = jalan.length ? jalan : cocok;
  if (pilih.length === 1) return { id: id[pilih[0]], teks: teks(pilih[0]) };
  return { id: '', masalah: pilih.length ? pilih.length + ' booking cocok: ' + pilih.slice(0, 4).map(teks).join(', ') + '. Pilih dari daftar' : 'tidak ada booking yang cocok. Cek lagi ID atau namanya' };
}

/** Form reservasi dari tab Meja FO. Booking yang hanya dicatat di tab Reservasi dibuatkan barisnya di Permintaan Masuk. */
function formMeja_(id, buatLagi) {
  try {
    const k = konteks_(), adaDi = cariBaris_(k.sh, k.kol.id, id);
    const selLama = adaDi && k.sh.getRange(adaDi, k.kol.formDoc), diganti = selLama && !buatLagi && selLama.getValue() !== '';
    if (diganti && formMasihCocok_(k, adaDi, selLama)) return { status: 'Form reservasi sudah dibuat sebelumnya' };
    if (diganti) selLama.clearContent();   // kalau yang baru gagal dibuat, form dengan data lama tidak bisa ikut tercetak
    const baris = adaDi || barisPermintaan_(k, 1);
    if (!adaDi) k.sh.getRange(baris, k.kol.id).setNumberFormat('@').setValue(id);
    k.sh.getRange(baris, k.kol.form).setValue(true);
    const no = nomorDiBaris_(k, baris, 'form');
    const hasil = no ? kerjakan_(k, no, 'form') : { status: k.sh.getRange(baris, k.kol.status).getValue(), batal: true };
    return diganti && !hasil.batal ? { status: 'Form reservasi lama sudah diganti yang baru' } : hasil;
  } catch (err) {   // check-in-nya sudah tercatat, jadi tidak dibatalkan
    console.error(err.stack || err);
    return { status: 'Cek: ' + err.message, batal: true };
  }
}

/** Form yang sudah ada dipakai terus selama nama, unit, dan tanggalnya masih sama, supaya yang sudah diedit FO tidak hilang. */
function formMasihCocok_(k, baris, sel) {
  try {
    const berkas = DriveApp.getFileById(/\/d\/([\w-]+)/.exec(sel.getRichTextValue().getLinkUrl())[1]), asal = berkas.getDescription();
    if (berkas.isTrashed()) return false;
    const isi = isiForm_(k, permintaan_(k, k.sh.getRange(baris, k.kol.no).getValue()));
    if (asal) return asal === pokokForm_(isi);
    const rapi = (t) => ' ' + String(t).replace(/\s+/g, ' ').trim() + ' ';   // form dari skrip versi lama tidak punya keterangan, jadi tulisannya yang dicocokkan
    const tulisan = rapi(DocumentApp.openById(berkas.getId()).getBody().getText());
    return [isi.nama, isi.unit, isi.check_in, isi.check_out].every((t) => tulisan.includes(rapi(t)));
  } catch (err) {   // link-nya hilang, berkasnya sudah dihapus, atau datanya tidak bisa dibaca
    console.error(err.stack || err);
    return false;
  }
}

function catatMeja_(k, id, isi, tanda) {
  if (!id) throw new Error('pilih tamunya dari daftar yang muncul di kotak ' + MEJA.cari);
  const rs = tab_(k.ss, KTV.TAB.RESERVASI), kr = kolom_(rs, KOLOM_MEJA), baris = cariBaris_(rs, kr.id, id);
  if (!baris) throw new Error(id + ' tidak ada di tab ' + KTV.TAB.RESERVASI);
  const baca = (n) => rs.getRange(baris, kr[n]).getValue();
  const status = baca('status'), sisa = Number(baca('sisa')) || 0, lunas = isi.lunas, hp = nomorHp_(isi.hp);

  if (tanda === 'masuk' && status !== 'Confirmed') throw new Error('booking ini statusnya ' + status + ', jadi tidak bisa check-in');
  if (tanda === 'masuk' && !adalahTanggal_(baca('ci'))) throw new Error('tanggal check-in ' + id + ' di tab ' + KTV.TAB.RESERVASI + ' belum benar');
  if (tanda === 'masuk' && hari_(k, baca('ci')) > hari_(k, new Date())) throw new Error('booking ini baru check-in ' + tanggalPanjang_(k, baca('ci')));
  if (tanda === 'keluar' && status !== 'Checked-in') throw new Error('booking ini statusnya ' + status + ', jadi tidak bisa check-out');
  if (tanda === 'simpan' && ISIAN_MEJA.every((n) => isi[n] === '')) throw new Error('belum ada yang diisi');
  if (isi.hp !== '' && !/^\+?\d{8,15}$/.test(hp)) throw new Error('No. HP belum benar');
  if (lunas === '' && isi.metode !== '') throw new Error('Pelunasan belum diisi');
  if (lunas !== '') {
    if (typeof lunas !== 'number' || lunas <= 0) throw new Error('Pelunasan harus angka');
    if (isi.metode === '') throw new Error('Metode Pelunasan belum dipilih');
    if (baca('lunas')) throw new Error('Pelunasan booking ini sudah terisi ' + rupiah_(baca('lunas')) + '. Kalau perlu diubah, betulkan di tab ' + KTV.TAB.RESERVASI);
    if (lunas > sisa) throw new Error('Pelunasan lebih besar dari sisa tagihan ' + rupiah_(sisa));
  }
  const sisaBaru = sisa - (Number(lunas) || 0);
  if (tanda === 'keluar' && sisaBaru > 0) throw new Error('sisa tagihan masih ' + rupiah_(sisaBaru));

  const baru = { hp: hp, jaminan: isi.jaminan, lunas: lunas, metode: isi.metode, tglLunas: lunas === '' ? '' : keTanggal_(k, new Date()), status: { masuk: 'Checked-in', keluar: 'Checked-out' }[tanda] || '' };
  const lama = [];
  try {
    Object.keys(baru).filter((n) => baru[n] !== '').forEach((n) => {
      const sel = rs.getRange(baris, kr[n]);
      lama.push([sel, sel.getValue()]);
      if (n === 'hp') sel.setNumberFormat('@');
      sel.setValue(baru[n]);
    });
    SpreadsheetApp.flush();
  } catch (err) {
    lama.forEach((x) => { if (x[1] === '') x[0].clearContent(); else x[0].setValue(x[1]); });
    throw err;
  }

  if (tanda === 'form') return baca('nama') + ', ' + id;
  const jaminan = baca('jaminan'), siapa = ': ' + baca('nama') + ', ' + id;
  if (tanda === 'simpan') return 'Tersimpan' + siapa;
  if (tanda === 'keluar') return 'Check-out tercatat' + siapa + (jaminan === '' ? '' : '. Kembalikan jaminan: ' + jaminan);
  const belum = [jaminan === '' ? 'jaminan' : '', baca('hp') === '' ? 'nomor HP' : ''].filter(String);
  return 'Check-in tercatat' + siapa + (belum.length ? '. Belum ada: ' + belum.join(', ') : '') + (sisaBaru > 0 ? '. Sisa tagihan ' + rupiah_(sisaBaru) : '');
}


// ===== Merapikan isian =====

function rapikan_(teks, maks) {
  // Tanda = dan + di depan dibuang supaya isian tamu tidak pernah dibaca sebagai rumus.
  return String(teks === undefined || teks === null ? '' : teks).replace(/\s+/g, ' ').replace(/^[\s=+]+/, '').trim().slice(0, maks);
}

function nomorHp_(teks) {
  return String(teks || '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').replace(/^\+?620?/, '0');
}

function bulat_(teks) {
  const n = Number(teks);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function tipeVilla_(teks) {
  const t = String(teks || '').toLowerCase();
  if (t.indexOf('mezzanine') < 0) return '';
  return /non/.test(t) ? 'Non-mezzanine' : 'Mezzanine';
}

function adalahTanggal_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

function hari_(k, tanggal) {
  return Utilities.formatDate(tanggal, k.tz, 'yyyy-MM-dd');
}

/** Rabu, 30 Desember 2026 */
function tanggalPanjang_(k, tanggal) {
  const [tahun, bulan, tgl] = hari_(k, tanggal).split('-').map(Number);
  return HARI[new Date(Date.UTC(tahun, bulan - 1, tgl)).getUTCDay()] + ', ' + tgl + ' ' + BULAN_PANJANG[bulan - 1] + ' ' + tahun;
}

function keTanggal_(k, teks) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(adalahTanggal_(teks) ? hari_(k, teks) : String(teks || ''));
  return m ? Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3], k.tz, 'yyyy-MM-dd') : null;
}

function jamTiba_(k, checkIn, jam) {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(jam || ''));
  if (!m) return '';
  const pukul = m[1].padStart(2, '0') + '.' + m[2];
  if (!adalahTanggal_(checkIn)) return pukul;
  const [bulan, tanggal] = Utilities.formatDate(checkIn, k.tz, 'M d').split(' ');
  return tanggal + ' ' + BULAN[Number(bulan) - 1] + ' ' + pukul;
}

function rupiah_(n) {
  return 'Rp' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+$)/g, '.');
}
