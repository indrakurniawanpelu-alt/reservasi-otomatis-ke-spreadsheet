/**
 * FORM PEMESANAN KEBON TUWUH VILLA
 *
 * Pasang  : pilih fungsi ktvPasang, klik Jalankan (Run). Aman dijalankan lagi.
 * Berhenti: pilih fungsi ktvLepas, klik Jalankan. Data yang sudah masuk tidak dihapus.
 *
 * Alur:
 *   1. Tamu mengisi form          -> baris baru di tab Permintaan Masuk
 *   2. FO centang "Buat Invoice"  -> PDF invoice DP
 *   3. FO centang "DP Diterima"   -> booking tercatat di tab Reservasi, PDF nota DP dibuat
 *
 * Skrip ini hanya membuka satu spreadsheet, yaitu yang ID-nya tertulis di ID_SHEET.
 */

const KTV = {
  // File UJI COBA. Ganti dengan ID file Reservasi asli hanya kalau sudah siap dipakai.
  ID_SHEET: 'ISI_ID_SPREADSHEET',
  JUDUL_FORM: 'Form Pemesanan Kebon Tuwuh Villa',
  NAMA_FOLDER: 'Invoice dan Nota DP KTV',
  LINK_WA: 'https://wa.me/628179323999',

  TAB: { PERMINTAAN: 'Permintaan Masuk', INVOICE: 'Invoice DP', NOTA: 'Nota DP', RESERVASI: 'Reservasi', MAINTENANCE: 'Maintenance Unit', UNIT: 'Daftar Unit' },
  BARIS_JUDUL: 4,           // judul kolom ada di baris 4, data mulai baris 5
  SEL_HARGA_KASUR: 'B3',    // tab Permintaan Masuk: harga extra bed per malam
  SEL_LINK_FORM: 'I3',      // tab Permintaan Masuk: link form untuk tamu
  SEL_ID_BERIKUTNYA: 'B3',  // tab Reservasi: ID booking berikutnya
  SEL_KODE: 'D8',           // tab Invoice DP dan Nota DP: nomor yang ditampilkan
  SEL_NAMA: 'B8',           // tab Invoice DP dan Nota DP: nama tamu hasil pencarian
};

// Kolom dicari lewat judulnya, jadi posisinya boleh bergeser.
const KOLOM_PERMINTAAN = {
  no: 'No. Permintaan', nama: 'Nama Tamu', status: 'Status', hp: 'No. WhatsApp', ci: 'Check-in', co: 'Check-out', malam: 'Malam',
  tipe: 'Tipe Dipesan', pax: 'Pax', kasur: 'Extra Bed (kasur)', tiba: 'Jam Tiba', catatan: 'Catatan Tamu',
  unit: 'Unit', tarif: 'Tarif Kamar / Malam', total: 'Total Tagihan', diminta: 'DP Diminta', buat: 'Buat Invoice', invoice: 'Invoice (PDF)',
  dp: 'DP Masuk', metode: 'Metode DP', tglDp: 'Tanggal DP', terima: 'DP Diterima', id: 'ID Booking', nota: 'Nota DP (PDF)',
  waktu: 'Waktu Masuk', jawaban: 'ID Jawaban Form',
};
const KOLOM_RESERVASI = {
  id: 'ID Booking', tglBooking: 'Tanggal Booking', nama: 'Nama Tamu / Investor', jenis: 'Jenis Stay', sumber: 'Sumber Booking',
  tipe: 'Tipe Dipesan', unit: 'Unit', ci: 'Check-in', co: 'Check-out', pax: 'Pax', status: 'Status Booking', tarif: 'Tarif Kamar / Malam',
  kasur: 'Extra Bed', total: 'Total Tagihan', dp: 'DP', metode: 'Metode DP', tglDp: 'Tanggal DP', aktif: 'Flag Okupansi',
  hp: 'No. HP (opsional)', catatan: 'Catatan', tiba: 'Jam Tiba (perkiraan)',
  cekBentrok: 'Cek Bentrok Unit', cekId: 'Cek ID Booking', cekTipe: 'Cek Tipe Unit (otomatis)',
};
const KOLOM_MAINTENANCE = { unit: 'Unit', mulai: 'Mulai (tanggal)', siap: 'Siap dipakai lagi (tanggal)' };
const KOLOM_TEKS = ['no', 'nama', 'hp', 'tiba', 'catatan', 'jawaban'];   // disimpan sebagai teks, nol di depan tidak hilang
const TERCATAT = 'DP diterima, tercatat di Reservasi';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];


// ===== Yang dijalankan sendiri =====

function ktvPasang() {
  const ss = SpreadsheetApp.openById(KTV.ID_SHEET);
  kolom_(tab_(ss, KTV.TAB.PERMINTAAN), KOLOM_PERMINTAAN);
  kolom_(tab_(ss, KTV.TAB.RESERVASI), KOLOM_RESERVASI);
  kolom_(tab_(ss, KTV.TAB.MAINTENANCE), KOLOM_MAINTENANCE);
  [KTV.TAB.INVOICE, KTV.TAB.NOTA, KTV.TAB.UNIT].forEach((nama) => tab_(ss, nama));

  const simpan = PropertiesService.getScriptProperties();
  const form = bukaForm_(simpan) || buatForm_(simpan);
  form.setPublished(true);
  form.setAcceptingResponses(true);
  const terbuka = bukaUntukUmum_(form);
  const folder = folderPdf_(simpan);

  hapusPemicu_();
  ScriptApp.newTrigger('ktvSaatFormDikirim').forForm(form).onFormSubmit().create();
  ScriptApp.newTrigger('ktvSaatSheetDiubah').forSpreadsheet(ss).onEdit().create();

  const link = form.shortenFormUrl(form.getPublishedUrl());
  tab_(ss, KTV.TAB.PERMINTAAN).getRange(KTV.SEL_LINK_FORM).setValue(link);

  console.log('SIAP. Link form untuk tamu: ' + link);
  console.log('Link yang sama tertulis di tab ' + KTV.TAB.PERMINTAAN + ', sel ' + KTV.SEL_LINK_FORM + '.');
  console.log('Mengubah pertanyaan form: ' + form.getEditUrl());
  console.log('Folder PDF invoice dan nota: ' + folder.getUrl());
  if (!terbuka) {
    console.log('PERLU DICEK: buka link form di mode incognito. Kalau diminta login, buka ' + form.getEditUrl()
      + ' lalu Publish > Responders > Anyone with the link (Siapa saja yang memiliki link).');
  }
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

/** Jalan setiap kali spreadsheet diubah. Hanya bertindak kalau kotak Buat Invoice atau DP Diterima dicentang. */
function ktvSaatSheetDiubah(e) {
  if (!e || !e.range) return;
  const r = e.range;
  if (r.getSheet().getName() !== KTV.TAB.PERMINTAAN || r.getLastRow() <= KTV.BARIS_JUDUL) return;

  const k = konteks_();
  const awal = Math.max(r.getRow(), KTV.BARIS_JUDUL + 1);
  const tugas = [];
  ['buat', 'terima'].forEach((jenis) => {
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
    hasil = jenis === 'buat' ? buatInvoice_(k, no) : terimaDp_(k, no);
  } catch (err) {
    console.error(err.stack || err);
    hasil = { status: 'Cek: ' + err.message, batal: true };
  }
  const baris = cariBaris_(k.sh, k.kol.no, no);   // dicari lagi, siapa tahu baris bergeser
  if (baris) laporkan_(k, baris, jenis, hasil);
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
  const awal = barisKosong_(k.sh, [k.kol.no, k.kol.nama, k.kol.ci, k.kol.jawaban]);
  if (awal + jumlah - 1 > k.sh.getMaxRows()) throw new Error('Tab ' + KTV.TAB.PERMINTAAN + ' penuh. Kosongkan baris lama yang sudah selesai.');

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
        tiba: jamTiba_(k, ci, j.tiba), catatan: rapikan_(catatan.join(' '), 500), waktu: jawaban.getTimestamp(), jawaban: jawaban.getId(),
      }, tertulis);
    }
    SpreadsheetApp.flush();
  } catch (err) {
    kosongkan_(k.sh, tertulis);
    throw err;
  }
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
  periksa_(k, p, false);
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
  const rs = tab_(k.ss, KTV.TAB.RESERVASI);
  const kr = kolom_(rs, KOLOM_RESERVASI);

  let id = String(p.id || bookingDariPermintaan_(rs, kr, no));
  if (!id) {
    periksa_(k, p, true);
    id = simpanBooking_(k, rs, kr, p);
  }
  const baris = cariBaris_(rs, kr.id, id);
  if (!baris) throw new Error(id + ' tidak ada di Reservasi. Kalau bookingnya memang dihapus, kosongkan ID Booking di baris ini lalu centang lagi.');
  k.sh.getRange(cariBaris_(k.sh, k.kol.no, no), k.kol.id).setValue(id);
  SpreadsheetApp.flush();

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

function simpanBooking_(k, rs, kr, p) {
  const id = String(rs.getRange(KTV.SEL_ID_BERIKUTNYA).getValue()).trim();
  if (!/^KTV-\d{4}-\d{3,}$/.test(id) || cariBaris_(rs, kr.id, id)) throw new Error('ID booking berikutnya di Reservasi sel ' + KTV.SEL_ID_BERIKUTNYA + ' tidak benar (' + id + ')');

  const baris = barisKosong_(rs, [kr.id, kr.tglBooking, kr.nama, kr.unit, kr.ci, kr.co]);
  const rumus = baris > rs.getMaxRows() ? [] : rs.getRange(baris, 1, 1, rs.getLastColumn()).getFormulas()[0];
  if (!rumus[kr.total - 1]) throw new Error('tab Reservasi sudah penuh');

  const hargaKasur = Number(k.sh.getRange(KTV.SEL_HARGA_KASUR).getValue());
  const isi = {
    tglBooking: keTanggal_(k, hari_(k, new Date())), nama: p.nama, jenis: 'Reguler Berbayar', sumber: 'WhatsApp',
    tipe: p.tipe, unit: p.unit, ci: p.ci, co: p.co, pax: p.pax, status: 'Confirmed', tarif: p.tarif,
    kasur: p.kasur ? p.kasur * hargaKasur * p.malam : '', dp: p.dp, metode: p.metode, tglDp: p.tglDp,
    hp: String(p.hp), tiba: String(p.tiba), catatan: rapikan_('Form ' + p.no + '. ' + p.catatan, 600), id: id,
  };
  Object.keys(isi).forEach((n) => {
    if (rumus[kr[n] - 1]) throw new Error('kolom ' + KOLOM_RESERVASI[n] + ' di Reservasi berisi rumus, jadi tidak saya timpa');
  });

  const tertulis = [];
  try {
    isiBaris_(rs, kr, baris, isi, tertulis);
    SpreadsheetApp.flush();
    const nilai = rs.getRange(baris, 1, 1, rs.getLastColumn()).getValues()[0];
    const ambil = (n) => nilai[kr[n] - 1];
    if (ambil('cekBentrok') !== 'AMAN') throw new Error(p.unit + ' bentrok menurut Reservasi (' + ambil('cekBentrok') + ')');
    if (ambil('cekId') !== 'OK') throw new Error('ID ' + id + ' ganda di Reservasi');
    if (ambil('cekTipe') !== 'OK') throw new Error('tipe unit di Reservasi: ' + ambil('cekTipe'));
    if (Math.abs(Number(ambil('total')) - p.total) > 0.5) throw new Error('total di Reservasi (' + rupiah_(ambil('total')) + ') beda dengan invoice (' + rupiah_(p.total) + ')');
  } catch (err) {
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


// ===== Pemeriksaan =====

function periksa_(k, p, denganDp) {
  const kurang = [];
  const wajib = (ada, n) => { if (!ada) kurang.push(KOLOM_PERMINTAAN[n]); };
  wajib(p.nama, 'nama');
  wajib(adalahTanggal_(p.ci), 'ci');
  wajib(adalahTanggal_(p.co), 'co');
  wajib(p.tipe, 'tipe');
  wajib(Number.isInteger(p.pax) && p.pax > 0, 'pax');
  wajib(p.kasur === '' || (Number.isInteger(p.kasur) && p.kasur >= 0), 'kasur');
  wajib(p.unit, 'unit');
  wajib(typeof p.tarif === 'number' && p.tarif > 0, 'tarif');
  if (denganDp) {
    wajib(typeof p.dp === 'number' && p.dp > 0, 'dp');
    wajib(p.metode, 'metode');
    wajib(adalahTanggal_(p.tglDp), 'tglDp');
  }
  if (kurang.length) throw new Error('isi dulu dengan benar: ' + kurang.join(', '));

  const salah = masalahTanggal_(k, p.ci, p.co, !denganDp);
  if (salah) throw new Error(salah);

  const tipe = tipeUnit_(k, p.unit);
  if (tipe !== p.tipe) throw new Error(p.unit + ' bertipe ' + (tipe || 'tidak dikenal') + ', tamu memesan ' + p.tipe);
  const lain = bentrok_(k, p);
  if (lain) throw new Error(p.unit + ' sudah terisi (' + lain + ')');
  if (sedangMaintenance_(k, p)) throw new Error(p.unit + ' sedang maintenance di tanggal itu');
  if (!(p.total > 0)) throw new Error('Total Tagihan belum terhitung');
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


// ===== PDF =====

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
    if (kodeHttp === 200 && r.getBlob().getContentType() === 'application/pdf') return simpanBerkas_(k, r.getBlob(), judul);
  }
  throw new Error('PDF belum bisa dibuat (kode ' + kodeHttp + '), centang lagi sebentar lagi');
}

function simpanBerkas_(k, blob, judul) {
  const folder = folderPdf_(k.simpan);
  const dasar = judul.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  let nama = dasar + '.pdf';
  for (let i = 2; folder.getFilesByName(nama).hasNext(); i++) nama = dasar + ' (' + i + ').pdf';   // yang lama tidak ditimpa
  return folder.createFile(blob.setName(nama)).getUrl();
}

function folderPdf_(simpan) {
  const id = simpan.getProperty('FOLDER_ID');
  if (id) {
    try {
      const folder = DriveApp.getFolderById(id);
      if (!folder.isTrashed()) return folder;
    } catch (err) { /* sudah dihapus, buat yang baru */ }
  }
  const baru = DriveApp.createFolder(KTV.NAMA_FOLDER);
  simpan.setProperty('FOLDER_ID', baru.getId());
  return baru;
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

  const angka = (dari, sampai, pesan) => FormApp.createTextValidation().setHelpText(pesan).requireNumberBetween(dari, sampai).build();
  const nomor = FormApp.createTextValidation().setHelpText('Isi nomor yang aktif, contoh 0812 3456 7890.')
    .requireTextMatchesPattern('^[+]?[0-9][0-9 ().-]{8,18}$').build();
  const butir = {
    nama: form.addTextItem().setTitle('Nama lengkap').setHelpText('Nama ini tercantum di invoice.').setRequired(true),
    hp: form.addTextItem().setTitle('Nomor WhatsApp').setHelpText('Contoh: 0812 3456 7890').setRequired(true).setValidation(nomor),
    ci: form.addDateItem().setTitle('Tanggal check-in').setRequired(true),
    co: form.addDateItem().setTitle('Tanggal check-out').setRequired(true),
    tipe: form.addMultipleChoiceItem().setTitle('Tipe villa').setHelpText('Setiap villa punya kolam renang pribadi.').setChoiceValues(['Mezzanine', 'Non-mezzanine']).setRequired(true),
    jumlah: form.addTextItem().setTitle('Jumlah villa').setHelpText('Isi angka, misalnya 1.').setRequired(true).setValidation(angka(1, 18, 'Isi angka 1 sampai 18.')),
    pax: form.addTextItem().setTitle('Jumlah tamu').setHelpText('Isi angka, termasuk anak-anak.').setRequired(true).setValidation(angka(1, 200, 'Isi dengan angka.')),
    kasur: form.addTextItem().setTitle('Extra bed').setHelpText('Jumlah kasur tambahan. Kosongkan kalau tidak perlu.').setValidation(angka(0, 50, 'Isi dengan angka.')),
    tiba: form.addTimeItem().setTitle('Perkiraan jam tiba').setHelpText('Boleh dikosongkan.'),
    catatan: form.addParagraphTextItem().setTitle('Permintaan khusus').setHelpText('Boleh dikosongkan.'),
  };

  // Pertanyaan dikenali dari ID-nya, jadi kalimatnya boleh diubah kapan saja di Google Form.
  const idButir = {};
  Object.keys(butir).forEach((n) => { idButir[n] = butir[n].getId(); });
  simpan.setProperty('ID_PERTANYAAN', JSON.stringify(idButir));
  simpan.setProperty('SUDAH_SAMPAI', '0');
  simpan.setProperty('FORM_ID', form.getId());
  return form;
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
  p.nama = String(p.nama).trim();
  return p;
}

/** Nomor permintaan di baris yang dicentang. Hasil kosong berarti baris itu tidak dikerjakan. */
function nomorDiBaris_(k, baris, jenis) {
  const isi = k.sh.getRange(baris, 1, 1, k.sh.getLastColumn()).getValues()[0];
  const nilai = (n) => isi[k.kol[n] - 1];
  if (['no', 'nama', 'ci', 'co'].every((n) => nilai(n) === '')) {   // baris kosong tercentang tidak sengaja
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
  const isi = SpreadsheetApp.newRichTextValue().setText(teks).setLinkUrl(url).build();
  k.sh.getRange(cariBaris_(k.sh, k.kol.no, no), kolom).setRichTextValue(isi);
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
