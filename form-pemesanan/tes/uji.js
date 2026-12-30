'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { buat, tgl, keTeks, OTA } = require('./tiruan.js');
const kodeGs = process.env.KODE || path.join(__dirname, '..', 'Kode.gs');
const baru = (o = {}) => buat({ kodeGs, ...o });
const siap = (o = {}) => { const d = baru(o); d.g.ktvPasang(); return d; };
const isiForm = (o = {}) => ({ 'Nama lengkap': 'Rina Wijaya', 'Nomor WhatsApp': '081234567890', 'Tanggal check-in': '2026-12-31', 'Tanggal check-out': '2027-01-02', 'Tipe villa': 'Mezzanine', 'Jumlah villa': '1', 'Jumlah tamu': '6', 'Extra bed': '2', 'Perkiraan jam tiba': '15:00', 'Permintaan khusus': 'Minta lantai bawah', ...o });
const kirim = (d, o, waktu) => { const r = d.kirim(isiForm(o), waktu); d.g.ktvSaatFormDikirim({ response: r }); return r; };
const teksStatus = (d, b) => d.im(b, 'Status');
const lengkapi = (d, b, o = {}) => d.isiPm(b, { Unit: 'B5', 'Tarif Kamar / Malam': 2000000, ...o });
const bayar = (d, b, o = {}) => d.isiPm(b, { 'DP Masuk': 2400000, 'Metode DP': 'Transfer', 'Tanggal DP': tgl('2026-12-26'), ...o });
const barisReservasi = (d) => Array.from({ length: 498 }, (_, i) => i + 5).filter((b) => d.rs.baca(b, 1) !== '');
const bersih = (d) => { assert.deepEqual(d.pm.timpaRumus, [], 'rumus di Permintaan Masuk tertimpa'); assert.deepEqual(d.rs.timpaRumus, [], 'rumus di Reservasi tertimpa'); assert.equal(d.dunia.kunciAktif, 0, 'kunci tidak dilepas'); };

// ---------- A. PASANG ----------
test('pasang: form terbit, link tertulis, folder dan dua pemicu dibuat', () => {
  const d = siap(); const f = d.form();
  assert.equal(Object.keys(d.forms).length, 1);
  assert.equal(f.terbit, true); assert.equal(f.isAcceptingResponses(), true); assert.equal(f.kumpulEmail, false);
  assert.deepEqual(f.butir.map((b) => b.judul), ['Nama lengkap', 'Nomor WhatsApp', 'Tanggal check-in', 'Tanggal check-out', 'Tipe villa', 'Jumlah villa', 'Jumlah tamu', 'Extra bed', 'Perkiraan jam tiba', 'Permintaan khusus', 'Nomor polisi kendaraan', 'Nama tamu lain yang menginap']);
  assert.deepEqual(f.butir.filter((b) => b.wajib).map((b) => b.judul), ['Nama lengkap', 'Nomor WhatsApp', 'Tanggal check-in', 'Tanggal check-out', 'Tipe villa', 'Jumlah villa', 'Jumlah tamu']);
  assert.deepEqual([...f.butir[4].pilihan], ['Mezzanine', 'Non-mezzanine']);
  assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM1');
  assert.equal(Object.keys(d.folders).length, 2);
  assert.deepEqual(d.pemicu.map((p) => p.fn).sort(), ['ktvSaatFormDikirim', 'ktvSaatSheetDiubah']);
  assert.match(d.dunia.log.join('\n'), /SIAP/);
});
test('pasang dua kali: tidak ada form, folder, atau pemicu ganda', () => {
  const d = siap(); d.g.ktvPasang();
  assert.equal(Object.keys(d.forms).length, 1); assert.equal(Object.keys(d.folders).length, 2); assert.equal(d.pemicu.length, 2); assert.equal(d.form().butir.length, 12);
});
test('pasang lagi: link form yang sudah dibagikan tidak berganti', () => {
  const d = siap(); d.dunia.log.length = 0; d.g.ktvPasang();
  assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM1'); assert.match(d.dunia.log.join('\n'), /SIAP\. Link form untuk tamu: https:\/\/forms\.gle\/FORM1$/m);
});
test('form yang ditutup lalu dibuka lagi: link-nya tertulis lagi', () => {
  const d = siap(); d.g.ktvLepas(); assert.equal(d.pm.baca(3, 9), 'Form sedang ditutup');
  d.g.ktvPasang(); assert.match(d.pm.baca(3, 9), /^https:\/\/forms\.gle\/FORM1/);
});
test('pasang: kalimat di form tidak pakai tanda seru, kata mewah, atau minta KTP', () => {
  const f = siap().form(); const semua = [f.judul, f.deskripsi, f.konfirmasi, ...f.butir.flatMap((b) => [b.judul, b.bantuan || '', b.validasi?.bantuan || ''])].join(' ');
  assert.doesNotMatch(semua, /!|mewah|KTP|NIK/i); assert.match(f.deskripsi, /Sugeng rawuh/);
});
test('pasang: form yang masih minta login dicoba dibuka untuk umum', () => {
  const d = siap({ formTerbuka: false });
  assert.deepEqual(d.dunia.izin, { type: 'anyone', role: 'reader', view: 'published' });
  assert.match(d.dunia.log.join('\n'), /SIAP/); assert.doesNotMatch(d.dunia.log.join('\n'), /PERLU/);
});
test('pasang: kalau tidak bisa dibuka otomatis, log memberi tahu langkah manual', () => {
  const d = siap({ formTerbuka: false, izinPublikBerhasil: false });
  assert.match(d.dunia.log.join('\n'), /PERLU.*login/s); assert.match(d.dunia.log.join('\n'), /FORM1\/edit/);
  assert.equal(d.pemicu.length, 2);
});
test('pasang: tab atau kolom yang hilang ketahuan sebelum form dibuat', () => {
  const d = baru({ buangJudul: 'Metode DP' });
  assert.throws(() => d.g.ktvPasang(), /Metode DP/); assert.equal(Object.keys(d.forms).length, 0); assert.equal(d.pemicu.length, 0);
  const e = baru(); e.buku.lembar = e.buku.lembar.filter((l) => l.nama !== 'Nota DP');
  assert.throws(() => e.g.ktvPasang(), /Nota DP/); assert.equal(Object.keys(e.forms).length, 0);
});
test('lepas: pemicu milik skrip ini hilang, form ditutup, pemicu lain dibiarkan; pasang lagi membuka form yang sama', () => {
  const d = siap(); d.pemicu.push({ fn: 'pemicuLain', getHandlerFunction: () => 'pemicuLain' });
  d.g.ktvLepas();
  assert.deepEqual(d.pemicu.map((p) => p.fn), ['pemicuLain']); assert.equal(d.form().isAcceptingResponses(), false);
  d.g.ktvPasang();
  assert.equal(Object.keys(d.forms).length, 1); assert.equal(d.form().isAcceptingResponses(), true); assert.equal(d.pemicu.length, 3);
});
// Skrip yang dipasang di akun lain tidak mengenal simpanan dan pemicu akun lama, tapi spreadsheet-nya sama
const akunLain = (d) => { Object.keys(d.props).forEach((n) => delete d.props[n]); d.pemicu.length = 0; d.dunia.log.length = 0; return d; };
test('pasang di akun lain ditolak selama skrip lama masih aktif, supaya centang tidak diproses dua kali', () => {
  const d = akunLain(siap()); const folder = Object.keys(d.folders).length;
  assert.throws(() => d.g.ktvPasang(), /skrip yang lama.*ktvLepas/i);
  assert.equal(Object.keys(d.forms).length, 1); assert.equal(Object.keys(d.folders).length, folder); assert.equal(d.pemicu.length, 0); assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM1');
});
test('pasang di akun lain setelah skrip lama dilepas: form, link, dan pemicunya baru, baris tamu tetap ada', () => {
  const d = siap(); kirim(d, {}); const nama = d.im(5, 'Nama Tamu'); assert.ok(nama); d.g.ktvLepas(); akunLain(d).g.ktvPasang();
  assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM2'); assert.equal(d.forms.FORM1.isAcceptingResponses(), false); assert.equal(d.forms.FORM2.isAcceptingResponses(), true);
  assert.equal(d.pemicu.length, 2); assert.equal(d.im(5, 'Nama Tamu'), nama); assert.equal(d.im(6, 'Nama Tamu'), '');
});
// Proyek skripnya sama, spreadsheet-nya diganti: dari file uji coba ke file yang dipakai sehari-hari
test('pindah ke spreadsheet lain: link form tetap, pemicunya ikut pindah, jawaban lama tidak tertarik lagi', () => {
  const d = siap(); kirim(d, {}); assert.equal(d.im(5, 'No. Permintaan'), 'P-2612-001');
  const asli = baru(); d.buku.lembar = asli.buku.lembar; d.buku.getId = () => 'FILE ASLI';
  asli.pm.tulis(3, 9, d.pm.baca(3, 9)); d.g.ktvPasang();
  assert.equal(asli.pm.baca(3, 9), 'https://forms.gle/FORM1'); assert.equal(asli.pm.baca(3, asli.M('Form Reservasi (Doc)')), 'Ubah templat form');
  assert.deepEqual(d.pemicu.map((p) => p.sumber).sort(), ['FILE ASLI', 'FORM1']); assert.equal(Object.keys(d.forms).length, 1); assert.equal(Object.keys(d.folders).length, 2);
  kirim(d, { 'Nama lengkap': 'Sari Ningrum' });
  assert.deepEqual([5, 6].map((b) => asli.im(b, 'Nama Tamu')), ['Sari Ningrum', '']); assert.equal(asli.im(5, 'No. Permintaan'), 'P-2612-002', 'nomor di file uji coba tidak dipakai lagi');
  assert.deepEqual([5, 6].map((b) => d.im(b, 'Nama Tamu')), ['Rina Wijaya', '']);
});
test('pasang: pemilik spreadsheet yang bukan pemasang juga bisa membuka kedua folder, diundang sekali saja', () => {
  for (const ikutEditor of [false, true]) {   // Google bisa memasukkan pemilik ke daftar editor, bisa juga tidak
    const d = baru(), bos = { getEmail: () => 'bos@contoh.id' }, editor = d.buku.getEditors();
    d.buku.getOwner = () => bos; if (ikutEditor) d.buku.getEditors = () => [...editor, bos]; d.g.ktvPasang();
    Object.values(d.folders).forEach((x) => { assert.deepEqual([...x.pelihat, ...x.penyunting].sort(), ['bos@contoh.id', 'fo@contoh.id']); assert.equal(x.undangan, 2); });
  }
});
test('form yang sudah dihapus dibuatkan lagi, bukan gagal', () => {
  const d = siap(); delete d.forms.FORM1; d.forms.LAMA = {}; d.g.ktvPasang();
  assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM2');
});

// ---------- B. JAWABAN FORM ----------
test('jawaban form masuk ke baris kosong berikutnya dengan data yang benar', () => {
  const d = siap(); d.isiPm(5, { 'No. Permintaan': 'P-2612-001', 'Nama Tamu': 'CONTOH' });
  const r = kirim(d);
  assert.equal(d.im(6, 'No. Permintaan'), 'P-2612-002'); assert.equal(d.im(6, 'Nama Tamu'), 'Rina Wijaya'); assert.equal(teksStatus(d, 6), 'Baru');
  assert.equal(d.im(6, 'No. WhatsApp'), '081234567890');
  assert.equal(keTeks(d.im(6, 'Check-in')), '2026-12-31'); assert.equal(keTeks(d.im(6, 'Check-out')), '2027-01-02'); assert.equal(d.im(6, 'Malam'), 2);
  assert.equal(d.im(6, 'Tipe Dipesan'), 'Mezzanine'); assert.equal(d.im(6, 'Pax'), 6); assert.equal(d.im(6, 'Extra Bed (kasur)'), 2);
  assert.equal(d.im(6, 'Jam Tiba'), '31 Des 15.00'); assert.equal(d.im(6, 'Catatan Tamu'), 'Minta lantai bawah');
  assert.equal(d.im(6, 'ID Jawaban Form'), r.id); assert.equal(+d.im(6, 'Waktu Masuk'), +r.waktu); bersih(d);
});
test('isian opsional boleh kosong', () => {
  const d = siap(); kirim(d, { 'Extra bed': '', 'Perkiraan jam tiba': '', 'Permintaan khusus': '' });
  assert.equal(teksStatus(d, 5), 'Baru'); assert.equal(d.im(5, 'Extra Bed (kasur)'), ''); assert.equal(d.im(5, 'Jam Tiba'), ''); assert.equal(d.im(5, 'Catatan Tamu'), '');
});
test('nomor WhatsApp dirapikan: +62 dan 62 jadi 0, spasi dan strip dibuang, nomor luar negeri tetap', () => {
  const d = siap();
  kirim(d, { 'Nomor WhatsApp': '+62 812-3456-7890' }); kirim(d, { 'Nomor WhatsApp': '6281234567890' }); kirim(d, { 'Nomor WhatsApp': '+65 9123 4567' }); kirim(d, { 'Nomor WhatsApp': '0812 3456 7890' });
  assert.deepEqual([5, 6, 7, 8].map((b) => d.im(b, 'No. WhatsApp')), ['081234567890', '081234567890', '+6591234567', '081234567890']);
});
test('form menolak nomor WhatsApp yang bukan nomor dan jumlah yang tidak masuk akal', () => {
  const d = siap();
  assert.throws(() => d.kirim(isiForm({ 'Nomor WhatsApp': 'nanti saya kabari' })), /POLA/); assert.throws(() => d.kirim(isiForm({ 'Nomor WhatsApp': '0812' })), /POLA/);
  assert.throws(() => d.kirim(isiForm({ 'Jumlah villa': '0' })), /ANGKA/); assert.throws(() => d.kirim(isiForm({ 'Jumlah villa': '19' })), /ANGKA/); assert.throws(() => d.kirim(isiForm({ 'Jumlah tamu': '0' })), /ANGKA/);
});
test('teks berawalan = atau + dari tamu tidak pernah jadi rumus', () => {
  const d = siap(); kirim(d, { 'Nama lengkap': '=IMPORTXML("http://x";"//a")', 'Permintaan khusus': '+HYPERLINK("http://x")' });
  assert.equal(d.im(5, 'Nama Tamu'), 'IMPORTXML("http://x";"//a")'); assert.equal(d.im(5, 'Catatan Tamu'), 'HYPERLINK("http://x")');
  for (const v of d.pm.sel.values()) assert.ok(!(v && v.rumusManual), 'ada rumus dari tamu');
});
test('teks kepanjangan dan baris baru dirapikan', () => {
  const d = siap(); kirim(d, { 'Nama lengkap': '  Rina   Wijaya \n', 'Permintaan khusus': 'a'.repeat(5000) });
  assert.equal(d.im(5, 'Nama Tamu'), 'Rina Wijaya'); assert.ok(d.im(5, 'Catatan Tamu').length <= 500);
});
test('tanggal yang janggal ditandai di Status', () => {
  const d = siap();
  kirim(d, { 'Tanggal check-in': '2027-01-02', 'Tanggal check-out': '2026-12-31' }); kirim(d, { 'Tanggal check-in': '2026-12-31', 'Tanggal check-out': '2026-12-31' });
  kirim(d, { 'Tanggal check-in': '2026-12-20', 'Tanggal check-out': '2026-12-22' }); kirim(d, { 'Tanggal check-in': '2026-12-26', 'Tanggal check-out': '2026-12-27' });
  assert.match(teksStatus(d, 5), /Cek:.*check-out/); assert.match(teksStatus(d, 6), /Cek:.*check-out/); assert.match(teksStatus(d, 7), /Cek:.*lewat/); assert.equal(teksStatus(d, 8), 'Baru');
});
test('dua villa jadi dua baris; jumlah tamu dan extra bed dibagi FO', () => {
  const d = siap(); const r = kirim(d, { 'Jumlah villa': '2', 'Jumlah tamu': '12', 'Extra bed': '3' });
  assert.deepEqual([5, 6].map((b) => d.im(b, 'No. Permintaan')), ['P-2612-001', 'P-2612-002']);
  for (const b of [5, 6]) { assert.equal(d.im(b, 'Pax'), ''); assert.equal(d.im(b, 'Extra Bed (kasur)'), ''); assert.equal(d.im(b, 'ID Jawaban Form'), r.id); assert.match(d.im(b, 'Catatan Tamu'), new RegExp(`Villa ${b - 4} dari 2.*12 tamu.*3 extra bed`)); }
  assert.equal(d.im(7, 'No. Permintaan'), '');
});
test('pemicu yang jalan dua kali tidak menggandakan', () => {
  const d = siap(); const r = kirim(d); d.g.ktvSaatFormDikirim({ response: r }); d.g.ktvSaatFormDikirim();
  assert.equal(d.im(6, 'No. Permintaan'), '');
});
test('jawaban yang pemicunya terlewat ikut masuk, urut waktu', () => {
  const d = siap(); d.kirim(isiForm({ 'Nama lengkap': 'Satu' })); d.kirim(isiForm({ 'Nama lengkap': 'Dua' })); kirim(d, { 'Nama lengkap': 'Tiga' });
  assert.deepEqual([5, 6, 7].map((b) => d.im(b, 'Nama Tamu')), ['Satu', 'Dua', 'Tiga']);
});
test('menarik jawaban secara manual tanpa pemicu juga bisa', () => { const d = siap(); d.kirim(isiForm()); d.g.ktvSaatFormDikirim(); assert.equal(d.im(5, 'Nama Tamu'), 'Rina Wijaya'); });
test('baris yang sudah dihapus FO tidak muncul lagi', () => {
  const d = siap(); kirim(d, { 'Nama lengkap': 'Dihapus' }); d.pm.deleteRow(5); kirim(d, { 'Nama lengkap': 'Baru' });
  assert.equal(d.im(5, 'Nama Tamu'), 'Baru'); assert.equal(d.im(6, 'Nama Tamu'), '');
});
test('jawaban yang datang terlambat tetap masuk lewat pemicunya', () => {
  const d = siap(); const telat = d.kirim(isiForm({ 'Nama lengkap': 'Telat' }), '2026-12-26T10:00:00+07:00'); const f = d.form(); f.jawaban = [];
  kirim(d, { 'Nama lengkap': 'Duluan' }, '2026-12-26T10:00:05+07:00'); d.g.ktvSaatFormDikirim({ response: telat });
  assert.deepEqual([5, 6].map((b) => d.im(b, 'Nama Tamu')), ['Duluan', 'Telat']);
});
test('judul pertanyaan boleh diubah di Google Form tanpa merusak sambungan', () => {
  const d = siap(); d.form().butir[0].judul = 'Nama pemesan'; const data = isiForm({ 'Nama pemesan': 'Sari' }); delete data['Nama lengkap'];
  d.g.ktvSaatFormDikirim({ response: d.kirim(data) }); assert.equal(d.im(5, 'Nama Tamu'), 'Sari');
});
test('nomor permintaan lanjut dari yang terbesar dan mulai lagi tiap bulan', () => {
  const d = siap(); d.isiPm(5, { 'No. Permintaan': 'P-2612-007', 'Nama Tamu': 'X' }); kirim(d); assert.equal(d.im(6, 'No. Permintaan'), 'P-2612-008');
  kirim(d, { 'Tanggal check-in': '2027-01-10', 'Tanggal check-out': '2027-01-12' }, '2027-01-01T00:10:00+07:00'); assert.equal(d.im(7, 'No. Permintaan'), 'P-2701-001');
});
test('nomor tidak dipakai ulang walau baris terakhir dihapus', () => {
  const d = siap(); kirim(d); kirim(d); d.pm.deleteRow(6); kirim(d); assert.equal(d.im(6, 'No. Permintaan'), 'P-2612-003');
});
test('tab penuh: gagal dengan jelas, jawaban tidak hilang', () => {
  const d = siap(); for (let b = 5; b <= 504; b++) d.isiPm(b, { 'No. Permintaan': 'P-2611-' + String(b).padStart(3, '0'), 'Nama Tamu': 'Lama' });
  assert.throws(() => kirim(d), /penuh/); for (let b = 503; b <= 504; b++) d.isiPm(b, { 'No. Permintaan': '', 'Nama Tamu': '' });
  kirim(d, { 'Nama lengkap': 'Kedua' }); assert.deepEqual([503, 504].map((b) => d.im(b, 'Nama Tamu')), ['Rina Wijaya', 'Kedua']);
});
test('sistem sibuk: gagal dengan jelas, jawaban masuk di kesempatan berikutnya', () => {
  const d = siap(); d.dunia.kunciMacet = true; assert.throws(() => kirim(d), /proses lain/); d.dunia.kunciMacet = false; kirim(d, { 'Nama lengkap': 'Kedua' });
  assert.deepEqual([5, 6].map((b) => d.im(b, 'Nama Tamu')), ['Rina Wijaya', 'Kedua']);
});
test('gagal di tengah: baris setengah jadi dibersihkan, lalu masuk utuh', () => {
  const d = siap(); let n = 0; d.pm.gagalDi = (b, k) => b === 5 && k === d.M('Tipe Dipesan') && n++ === 0;
  assert.throws(() => kirim(d)); assert.equal(d.im(5, 'Nama Tamu'), ''); d.g.ktvSaatFormDikirim(); assert.equal(d.im(5, 'Nama Tamu'), 'Rina Wijaya'); assert.equal(d.im(5, 'Tipe Dipesan'), 'Mezzanine'); assert.equal(d.im(6, 'Nama Tamu'), ''); bersih(d);
});

// ---------- C. BUAT INVOICE ----------
test('Buat Invoice: PDF dari tab Invoice DP, link dan status terisi, centang tetap', () => {
  const d = siap(); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice');
  assert.deepEqual(d.dunia.pdf, [{ tab: 'Invoice DP', kode: 'P-2612-001', nama: 'Rina Wijaya', total: 4800000 }]);
  assert.equal(d.im(5, 'Status'), 'Invoice siap'); assert.equal(d.im(5, 'Buat Invoice'), true); assert.equal(d.im(5, 'Invoice (PDF)'), 'Buka invoice');
  assert.match(d.pm.link.get('5,' + d.M('Invoice (PDF)')), /drive\/file\/Invoice/);
  assert.deepEqual(d.folders.FOLDER1.berkas.map((x) => x.nama), ['Invoice P-2612-001 Rina Wijaya.pdf']); assert.equal(barisReservasi(d).length, 0); bersih(d);
});
for (const [n, o, pola] of [['unit kosong', { Unit: '' }, /Unit/], ['tarif kosong', { 'Tarif Kamar / Malam': '' }, /Tarif/], ['tarif nol', { 'Tarif Kamar / Malam': 0 }, /Tarif/], ['pax kosong', { Pax: '' }, /Pax/], ['nama kosong', { 'Nama Tamu': '' }, /Nama/], ['tipe kosong', { 'Tipe Dipesan': '' }, /Tipe/], ['check-in kosong', { 'Check-in': '' }, /Check-in/], ['check-out sebelum check-in', { 'Check-out': tgl('2026-12-30') }, /check-out/i], ['check-in sudah lewat', { 'Check-in': tgl('2026-12-25') }, /lewat/], ['unit beda tipe', { Unit: 'B1' }, /B1.*Non-mezzanine/], ['extra bed bukan angka', { 'Extra Bed (kasur)': 'dua' }, /Extra Bed/], ['pax pecahan', { Pax: 2.5 }, /Pax/]]) {
  test('Buat Invoice ditolak: ' + n, () => {
    const d = siap(); kirim(d); lengkapi(d, 5, o); d.centang(5, 'Buat Invoice');
    assert.match(teksStatus(d, 5), /^Cek: /); assert.match(teksStatus(d, 5), pola); assert.equal(d.im(5, 'Buat Invoice'), false); assert.equal(d.dunia.pdf.length, 0); bersih(d);
  });
}
const terisi = (d, b, o) => d.booking(b, { 'ID Booking': 'KTV-2612-013', 'Nama Tamu / Investor': 'Lain', Unit: 'B5', 'Check-in': tgl('2026-12-30'), 'Check-out': tgl('2027-01-01'), 'Status Booking': 'Confirmed', ...o });
test('unit yang sudah terisi ditolak dan disebut kode bookingnya', () => { const d = siap(); terisi(d, 5); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); assert.match(teksStatus(d, 5), /Cek: B5 sudah terisi \(KTV-2612-013\)/); assert.equal(d.dunia.pdf.length, 0); });
test('check-out di hari yang sama dengan check-in tamu berikut bukan bentrok', () => { const d = siap(); terisi(d, 5, { 'Check-out': tgl('2026-12-31') }); terisi(d, 6, { 'ID Booking': 'KTV-2612-014', 'Check-in': tgl('2027-01-02'), 'Check-out': tgl('2027-01-05') }); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); assert.equal(teksStatus(d, 5), 'Invoice siap'); });
test('booking batal atau tentatif tidak menghalangi', () => { const d = siap(); terisi(d, 5, { 'Status Booking': 'Cancelled' }); terisi(d, 6, { 'ID Booking': 'KTV-2612-014', 'Status Booking': 'Tentative' }); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); assert.equal(teksStatus(d, 5), 'Invoice siap'); });
test('unit yang sedang ditawarkan ke tamu lain: invoice jadi, FO diingatkan', () => {
  const d = siap(); kirim(d); kirim(d, { 'Nama lengkap': 'Kedua' }); kirim(d, { 'Nama lengkap': 'Beda tanggal', 'Tanggal check-in': '2027-02-01', 'Tanggal check-out': '2027-02-02' });
  [5, 6, 7].forEach((b) => { lengkapi(d, b); d.centang(b, 'Buat Invoice'); });
  assert.equal(teksStatus(d, 5), 'Invoice siap'); assert.match(teksStatus(d, 6), /^Invoice siap\. Cek: B5 juga ditawarkan di P-2612-001/); assert.equal(teksStatus(d, 7), 'Invoice siap'); assert.equal(d.dunia.pdf.length, 3);
});
test('PDF gagal sekali dicoba lagi; gagal terus diberi tahu', () => {
  const d = siap(); kirim(d); lengkapi(d, 5); d.dunia.gagalPdf = 1; d.centang(5, 'Buat Invoice'); assert.equal(teksStatus(d, 5), 'Invoice siap');
  const e = siap(); kirim(e); lengkapi(e, 5); e.dunia.gagalPdf = 99; e.centang(5, 'Buat Invoice'); assert.match(teksStatus(e, 5), /Cek:.*PDF/); assert.equal(e.im(5, 'Buat Invoice'), false); bersih(e);
});
test('mencabut centang atau mengubah sel lain tidak memicu apa pun', () => {
  const d = siap(); kirim(d); lengkapi(d, 5); d.pm.tulis(5, d.M('Buat Invoice'), false); d.edit(d.pm, 5, d.M('Buat Invoice')); d.edit(d.pm, 5, d.M('Unit')); d.pm.tulis(3, 2, 250000); d.edit(d.pm, 3, 2); d.edit(d.rs, 5, d.M('Buat Invoice')); d.g.ktvSaatSheetDiubah(); d.g.ktvSaatSheetDiubah({});
  assert.equal(d.dunia.pdf.length, 0); assert.equal(teksStatus(d, 5), 'Baru');
});
test('mengubah Unit saat Buat Invoice sudah tercentang tidak menerbitkan ulang', () => { const d = siap(); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); d.edit(d.pm, 5, d.M('Unit')); d.edit(d.rs, 5, d.M('Buat Invoice')); assert.equal(d.dunia.pdf.length, 1); });
test('beberapa baris dicentang sekaligus diproses satu-satu', () => {
  const d = siap(); kirim(d); kirim(d, { 'Nama lengkap': 'Kedua' }); lengkapi(d, 5); lengkapi(d, 6, { Unit: 'B6' }); d.isiPm(5, { 'Buat Invoice': true }); d.isiPm(6, { 'Buat Invoice': true }); d.edit(d.pm, 5, d.M('Buat Invoice'), 2, 1);
  assert.deepEqual(d.dunia.pdf.map((p) => p.nama), ['Rina Wijaya', 'Kedua']);
});
test('baris yang diketik FO sendiri dapat nomor otomatis', () => {
  const d = siap(); d.isiPm(5, { 'Nama Tamu': 'Lewat Telepon', 'Check-in': tgl('2026-12-31'), 'Check-out': tgl('2027-01-01'), 'Tipe Dipesan': 'Mezzanine', Pax: 4 }); lengkapi(d, 5); d.centang(5, 'Buat Invoice');
  assert.equal(d.im(5, 'No. Permintaan'), 'P-2612-001'); assert.equal(d.dunia.pdf[0].kode, 'P-2612-001'); assert.equal(teksStatus(d, 5), 'Invoice siap');
});
test('invoice diterbitkan ulang: berkas baru, yang lama tidak dihapus, link ke yang terbaru', () => {
  const d = siap(); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); d.isiPm(5, { 'Tarif Kamar / Malam': 1800000 }); d.centang(5, 'Buat Invoice');
  assert.deepEqual(d.folders.FOLDER1.berkas.map((x) => x.nama), ['Invoice P-2612-001 Rina Wijaya.pdf', 'Invoice P-2612-001 Rina Wijaya (2).pdf']); assert.equal(d.dunia.pdf[1].total, 4400000); assert.match(decodeURIComponent(d.pm.link.get('5,' + d.M('Invoice (PDF)'))), /\(2\)\.pdf$/);
});
test('garis miring dan tanda aneh di nama tidak merusak nama berkas', () => { const d = siap(); kirim(d, { 'Nama lengkap': 'Budi/Sari: "Keluarga"' }); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); assert.equal(d.folders.FOLDER1.berkas[0].nama, 'Invoice P-2612-001 Budi Sari Keluarga.pdf'); });
test('templat yang tidak menampilkan tamu yang benar tidak ikut tercetak', () => { const d = siap(); kirim(d); lengkapi(d, 5); d.inv.rumus['8,2'] = { hitung: () => '' }; d.centang(5, 'Buat Invoice'); assert.match(teksStatus(d, 5), /Cek:.*Invoice DP/); assert.equal(d.dunia.pdf.length, 0); });

// ---------- D. DP DITERIMA ----------
const sampaiInvoice = (o = {}, f = {}) => { const d = siap(o); kirim(d, f); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); return d; };
test('DP Diterima: booking tercatat lengkap di Reservasi dan nota dibuat', () => {
  const d = sampaiInvoice(); d.booking(5, { 'ID Booking': 'KTV-2612-026' }); bayar(d, 5); d.centang(5, 'DP Diterima');
  assert.deepEqual(barisReservasi(d), [5, 6]); const v = (n) => d.isi(6, n);
  assert.equal(v('ID Booking'), 'KTV-2612-027'); assert.equal(keTeks(v('Tanggal Booking')), '2026-12-26'); assert.equal(v('Nama Tamu / Investor'), 'Rina Wijaya'); assert.equal(v('Jenis Stay'), 'Reguler Berbayar'); assert.equal(v('Sumber Booking'), 'WhatsApp');
  assert.equal(v('Tipe Dipesan'), 'Mezzanine'); assert.equal(v('Unit'), 'B5'); assert.equal(keTeks(v('Check-in')), '2026-12-31'); assert.equal(keTeks(v('Check-out')), '2027-01-02'); assert.equal(v('Pax'), 6); assert.equal(v('Status Booking'), 'Confirmed');
  assert.equal(v('Tarif Kamar / Malam'), 2000000); assert.equal(v('Extra Bed'), 800000); assert.equal(v('DP'), 2400000); assert.equal(v('Metode DP'), 'Transfer'); assert.equal(keTeks(v('Tanggal DP')), '2026-12-26');
  assert.equal(v('No. HP (opsional)'), '081234567890'); assert.equal(v('Jam Tiba (perkiraan)'), '31 Des 15.00'); assert.equal(v('Catatan'), 'Form P-2612-001. Minta lantai bawah'); assert.equal(v('Keterangan Deposit'), ''); assert.equal(v('Pelunasan'), '');
  assert.equal(v('Total Tagihan'), 4800000); assert.equal(v('Sisa Tagihan'), 2400000); assert.equal(v('Cek Bentrok Unit'), 'AMAN'); assert.equal(v('Cek ID Booking'), 'OK'); assert.equal(v('Cek Tipe Unit (otomatis)'), 'OK');
  assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-027'); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); assert.equal(d.im(5, 'DP Diterima'), true);
  assert.deepEqual(d.dunia.pdf[1], { tab: 'Nota DP', kode: 'KTV-2612-027', nama: 'Rina Wijaya', total: 4800000, dp: 2400000 }); assert.equal(d.im(5, 'Nota DP (PDF)'), 'Buka nota');
  assert.equal(d.folders.FOLDER1.berkas[1].nama, 'Nota DP KTV-2612-027 Rina Wijaya.pdf'); assert.equal(d.pb.sel.size, 0, 'tab Pembayaran tidak boleh diisi'); bersih(d);
});
for (const [n, o, pola] of [['DP kosong', { 'DP Masuk': '' }, /DP Masuk/], ['DP nol', { 'DP Masuk': 0 }, /DP Masuk/], ['DP minus', { 'DP Masuk': -5 }, /DP Masuk/], ['DP melebihi total', { 'DP Masuk': 4800001 }, /melebihi/], ['metode kosong', { 'Metode DP': '' }, /Metode DP/], ['tanggal kosong', { 'Tanggal DP': '' }, /Tanggal DP/], ['tanggal besok', { 'Tanggal DP': tgl('2026-12-27') }, /Tanggal DP/], ['tanggal berupa teks', { 'Tanggal DP': 'kemarin' }, /Tanggal DP/], ['unit dihapus', { Unit: '' }, /Unit/], ['tarif dihapus', { 'Tarif Kamar / Malam': '' }, /Tarif/]]) {
  test('DP Diterima ditolak: ' + n, () => { const d = sampaiInvoice(); bayar(d, 5, o); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /^Cek: /); assert.match(teksStatus(d, 5), pola); assert.equal(d.im(5, 'DP Diterima'), false); assert.equal(barisReservasi(d).length, 0); assert.equal(d.im(5, 'ID Booking'), ''); bersih(d); });
}
test('unit keburu diambil tamu lain saat DP masuk: ditolak, tidak ada yang tertulis', () => { const d = sampaiInvoice(); terisi(d, 5); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /B5 sudah terisi \(KTV-2612-013\)/); assert.deepEqual(barisReservasi(d), [5]); });
test('DP penuh dan DP tanpa invoice lebih dulu tetap bisa', () => { const d = siap(); kirim(d); lengkapi(d, 5); bayar(d, 5, { 'DP Masuk': 4800000 }); d.centang(5, 'DP Diterima'); assert.equal(d.isi(5, 'Sisa Tagihan'), 0); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); });
test('DP di bawah yang diminta tetap dicatat tapi FO diingatkan', () => { const d = sampaiInvoice(); bayar(d, 5, { 'DP Masuk': 240000 }); d.centang(5, 'DP Diterima'); assert.equal(barisReservasi(d).length, 1); assert.match(teksStatus(d, 5), /tercatat di Reservasi\. Cek: DP di bawah/); });
test('DP yang dicatat setelah tamu check-in tetap bisa', () => { const d = sampaiInvoice(); d.dunia.waktu = new Date('2027-01-01T08:00:00+07:00'); bayar(d, 5, { 'Tanggal DP': tgl('2026-12-31') }); d.centang(5, 'DP Diterima'); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); });
test('dicentang ulang: tidak ada booking kedua, nota dibuat dari angka terbaru di Reservasi', () => {
  const d = sampaiInvoice(); bayar(d, 5, { 'DP Masuk': 240000 }); d.centang(5, 'DP Diterima'); d.rs.tulis(5, d.R('DP'), 2400000); d.centang(5, 'DP Diterima');
  assert.equal(barisReservasi(d).length, 1); assert.equal(d.dunia.pdf[2].dp, 2400000); assert.equal(d.folders.FOLDER1.berkas.length, 3); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi');
});
test('kalau skrip terputus setelah menulis Reservasi, centang ulang memakai booking yang sudah ada', () => { const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); d.isiPm(5, { 'ID Booking': '', Status: '', 'Nota DP (PDF)': '' }); d.centang(5, 'DP Diterima'); assert.equal(barisReservasi(d).length, 1); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); });
test('permintaan nomor 1 tidak tertukar dengan nomor 10 atau 0012', () => { const d = sampaiInvoice(); d.booking(5, { 'ID Booking': 'KTV-2612-001', Catatan: 'Form P-2612-0012. x', Unit: 'A1' }); d.booking(6, { 'ID Booking': 'KTV-2612-002', Catatan: 'Lihat Form P-2612-001 juga', Unit: 'A2' }); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-003'); });
test('ID booking yang sudah dihapus dari Reservasi: FO diberi tahu', () => { const d = sampaiInvoice(); bayar(d, 5); d.isiPm(5, { 'ID Booking': 'KTV-2612-099' }); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek: KTV-2612-099 tidak ada di Reservasi/); assert.equal(barisReservasi(d).length, 0); });
test('booking baru ditulis setelah baris terakhir, baris setengah isi tidak ditimpa', () => { const d = sampaiInvoice(); terisi(d, 5, { Unit: 'A1' }); d.booking(8, { 'ID Booking': 'KTV-2612-026' }); d.booking(9, { 'Nama Tamu / Investor': 'Sedang diketik FO' }); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(d.isi(10, 'ID Booking'), 'KTV-2612-027'); assert.equal(d.isi(9, 'Nama Tamu / Investor'), 'Sedang diketik FO'); assert.equal(d.rs.baca(9, 1), ''); });
test('kolom Reservasi yang bergeser tetap terisi di kolom yang benar', () => { const d = siap({ sisipKolomReservasi: 9 }); kirim(d); lengkapi(d, 5); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(d.isi(5, 'Unit'), 'B5'); assert.equal(d.isi(5, 'DP'), 2400000); assert.equal(d.rs.baca(5, 9), ''); bersih(d); });
test('judul kolom Reservasi yang diganti belakangan: berhenti dan sebut kolomnya', () => { const d = sampaiInvoice(); d.rs.sel.set('4,' + d.R('Metode DP'), 'Cara bayar'); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*Metode DP.*Reservasi/); assert.equal(barisReservasi(d).length, 0); });
test('gagal di tengah penulisan: Reservasi kembali bersih', () => { const d = sampaiInvoice(); const awal = d.rs.sel.size; bayar(d, 5); let n = 0; d.rs.gagalDi = (b, k) => k === d.R('Metode DP') && n++ === 0; d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /^Cek: /); assert.equal(d.rs.sel.size, awal); assert.equal(d.im(5, 'DP Diterima'), false); d.centang(5, 'DP Diterima'); assert.equal(barisReservasi(d).length, 1); bersih(d); });
test('sel yang ternyata berisi rumus tidak ditimpa', () => { const d = sampaiInvoice(); d.rs.rumus[d.R('Extra Bed')] = { hitung: () => 0 }; bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*Extra Bed.*rumus/); assert.equal(barisReservasi(d).length, 0); assert.deepEqual(d.rs.timpaRumus, []); });
test('ID berikutnya rusak: berhenti', () => { const d = sampaiInvoice(); d.rs.rumus['3,2'] = { hitung: () => '#REF!' }; bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*B3/); assert.equal(barisReservasi(d).length, 0); });
test('total di Reservasi beda dengan invoice: dibatalkan', () => { const d = sampaiInvoice(); const asli = d.rs.rumus[d.R('Total Tagihan')].hitung; d.rs.rumus[d.R('Total Tagihan')] = { hitung: (b) => asli(b) === '' ? '' : asli(b) + 1 }; bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*[Tt]otal/); assert.equal(barisReservasi(d).length, 0); });
test('Reservasi penuh: berhenti', () => { const d = sampaiInvoice(); terisi(d, 502, { Unit: 'A1' }); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*Reservasi.*penuh/); });
test('nota gagal dibuat: booking tetap tercatat, centang lagi hanya membuat nota', () => { const d = sampaiInvoice(); bayar(d, 5); d.dunia.gagalPdf = 99; d.centang(5, 'DP Diterima'); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); assert.match(teksStatus(d, 5), /tercatat di Reservasi\. Cek:.*nota/i); assert.equal(d.im(5, 'DP Diterima'), false); d.dunia.gagalPdf = 0; d.centang(5, 'DP Diterima'); assert.equal(barisReservasi(d).length, 1); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); assert.equal(d.im(5, 'Nota DP (PDF)'), 'Buka nota'); });
test('tanpa extra bed: kolomnya dibiarkan kosong', () => { const d = siap(); kirim(d, { 'Extra bed': '0' }); lengkapi(d, 5); bayar(d, 5, { 'DP Masuk': 2000000 }); d.centang(5, 'DP Diterima'); assert.equal(d.isi(5, 'Extra Bed'), ''); assert.equal(d.isi(5, 'Total Tagihan'), 4000000); });
test('sistem sibuk saat dicentang: FO diminta mencoba lagi', () => { const d = sampaiInvoice(); bayar(d, 5); d.dunia.kunciMacet = true; d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), /Cek:.*lagi/); assert.equal(d.im(5, 'DP Diterima'), false); assert.equal(barisReservasi(d).length, 0); });
test('dua permintaan untuk unit dan tanggal yang sama: hanya yang DP duluan yang tercatat', () => { const d = siap(); kirim(d); kirim(d, { 'Nama lengkap': 'Kedua' }); [5, 6].forEach((b) => { lengkapi(d, b); bayar(d, b); }); d.isiPm(5, { 'DP Diterima': true }); d.isiPm(6, { 'DP Diterima': true }); d.edit(d.pm, 5, d.M('DP Diterima'), 2, 1); assert.equal(barisReservasi(d).length, 1); assert.match(teksStatus(d, 6), /B5 sudah terisi \(KTV-2612-001\)/); });
test('baris bergeser saat PDF dibuat: hasil tetap ditulis ke tamu yang benar', () => { const d = siap(); kirim(d, { 'Nama lengkap': 'Atas' }); kirim(d, { 'Nama lengkap': 'Bawah' }); lengkapi(d, 6); const asli = d.g.UrlFetchApp.fetch; d.g.UrlFetchApp.fetch = (u, o) => { if (/export/.test(u)) d.pm.deleteRow(5); return asli(u, o); }; d.centang(6, 'Buat Invoice'); assert.equal(d.im(5, 'Nama Tamu'), 'Bawah'); assert.equal(teksStatus(d, 5), 'Invoice siap'); assert.equal(teksStatus(d, 6), ''); });
test('skrip hanya membuka file yang tertulis di pengaturan', () => { const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); const id = require('fs').readFileSync(kodeGs, 'utf8').match(/ID_SHEET: '([^']+)'/)[1]; assert.deepEqual([...d.dunia.dibuka], [id]); });
test('fungsi yang tampil di pilihan Jalankan cuma empat, ktvPasang paling atas', () => { const isi = require('fs').readFileSync(kodeGs, 'utf8'); const f = [...isi.matchAll(/^function (\w+)/gm)].map((m) => m[1]).filter((n) => !n.endsWith('_')); assert.deepEqual(f, ['ktvPasang', 'ktvLepas', 'ktvSaatFormDikirim', 'ktvSaatSheetDiubah']); });

// ---------- E. KASUS TAMBAHAN ----------
test('nomor "+62 0812" tidak jadi dobel nol', () => { const d = siap(); kirim(d, { 'Nomor WhatsApp': '+62 0812 3456 7890' }); assert.equal(d.im(5, 'No. WhatsApp'), '081234567890'); });
test('pilihan tipe yang kalimatnya diubah di Google Form tetap dikenali; yang asing ditandai', () => {
  const d = siap(); d.form().butir[4].pilihan = ['Mezzanine (2 lantai)', 'Non Mezzanine', 'Bebas'];
  kirim(d, { 'Tipe villa': 'Mezzanine (2 lantai)' }); kirim(d, { 'Tipe villa': 'Non Mezzanine' }); kirim(d, { 'Tipe villa': 'Bebas' });
  assert.deepEqual([5, 6, 7].map((b) => d.im(b, 'Tipe Dipesan')), ['Mezzanine', 'Non-mezzanine', '']); assert.match(teksStatus(d, 7), /Cek:.*Tipe/); assert.match(d.im(7, 'Catatan Tamu'), /Bebas/);
});
test('satu jawaban rusak tidak menahan jawaban lain, dan kegagalannya tetap dilaporkan', () => {
  const d = siap(); const r = d.kirim(isiForm({ 'Nama lengkap': 'Rusak' })); const asli = r.getItemResponses; r.getItemResponses = () => { throw new Error('gangguan'); };
  assert.throws(() => kirim(d, { 'Nama lengkap': 'Sehat' }), /gangguan/); assert.equal(d.im(5, 'Nama Tamu'), 'Sehat');
  r.getItemResponses = asli; kirim(d, { 'Nama lengkap': 'Ketiga' }); assert.deepEqual([5, 6, 7, 8].map((b) => d.im(b, 'Nama Tamu')), ['Sehat', 'Rusak', 'Ketiga', '']);
});
test('menginap lebih dari 30 malam ditandai, kemungkinan salah tahun', () => { const d = siap(); kirim(d, { 'Tanggal check-out': '2027-12-31' }); assert.match(teksStatus(d, 5), /Cek:.*365 malam/); });
test('form yang ada di tempat sampah tidak dipakai lagi', () => { const d = siap(); d.forms.FORM1.dibuang = true; d.g.ktvPasang(); assert.equal(d.pm.baca(3, 9), 'https://forms.gle/FORM2'); });
test('mencentang baris kosong: centang dilepas, tidak ada nomor, jawaban berikutnya tidak loncat', () => {
  const d = siap(); d.centang(300, 'Buat Invoice'); assert.equal(d.im(300, 'Buat Invoice'), false); assert.equal(d.im(300, 'No. Permintaan'), ''); assert.equal(d.dunia.pdf.length, 0); kirim(d); assert.equal(d.im(5, 'Nama Tamu'), 'Rina Wijaya');
});
test('baris hasil salin-tempel dengan nomor yang sama ditolak, bukan salah cetak tamu lain', () => {
  const d = sampaiInvoice(); for (const n of ['No. Permintaan', 'Nama Tamu', 'Check-in', 'Check-out', 'Tipe Dipesan', 'Pax']) d.isiPm(6, { [n]: d.im(5, n) }); lengkapi(d, 6, { Unit: 'B6' }); d.centang(6, 'Buat Invoice');
  assert.match(teksStatus(d, 6), /Cek:.*P-2612-001.*dua baris/); assert.equal(d.im(6, 'Buat Invoice'), false); assert.equal(teksStatus(d, 5), 'Invoice siap'); assert.equal(d.dunia.pdf.length, 1);
  d.isiPm(6, { 'No. Permintaan': '' }); d.centang(6, 'Buat Invoice'); assert.equal(d.im(6, 'No. Permintaan'), 'P-2612-002'); assert.equal(teksStatus(d, 6), 'Invoice siap');
});
test('ID Booking yang ikut tersalin ke baris lain ditolak', () => {
  const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); for (const n of ['Nama Tamu', 'Check-in', 'Check-out', 'Tipe Dipesan', 'Pax', 'ID Booking']) d.isiPm(6, { [n]: d.im(5, n) }); lengkapi(d, 6, { Unit: 'B6' }); bayar(d, 6); d.centang(6, 'DP Diterima');
  assert.match(teksStatus(d, 6), /Cek:.*KTV-2612-001.*dua baris/); assert.equal(barisReservasi(d).length, 1); assert.equal(d.dunia.pdf.length, 2);
});
test('invoice diterbitkan ulang setelah DP tercatat: status booking tidak hilang dan unitnya sendiri tidak dianggap bentrok', () => { const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); d.centang(5, 'Buat Invoice'); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); assert.equal(d.dunia.pdf.length, 3); });
test('satu baris bermasalah tidak menggagalkan baris lain yang dicentang bersamaan', () => {
  const d = siap(); kirim(d); kirim(d, { 'Nama lengkap': 'Kedua' }); lengkapi(d, 6, { Unit: 'B6' }); d.isiPm(5, { 'Buat Invoice': true }); d.isiPm(6, { 'Buat Invoice': true }); d.isiPm(7, { 'Buat Invoice': true }); d.edit(d.pm, 5, d.M('Buat Invoice'), 3, 1);
  assert.match(teksStatus(d, 5), /^Cek: /); assert.equal(teksStatus(d, 6), 'Invoice siap'); assert.equal(d.im(7, 'Buat Invoice'), false); bersih(d);
});
test('catatan log tidak memuat nama atau nomor tamu', () => { const d = sampaiInvoice(); bayar(d, 5, { 'DP Masuk': '' }); d.centang(5, 'DP Diterima'); assert.doesNotMatch(d.dunia.log.join('\n'), /Rina|0812/); });
for (const [n, nilai, pola] of [['Cek Bentrok Unit', 'BENTROK', /bentrok/], ['Cek Bentrok Unit', 'BENTROK MAINTENANCE', /BENTROK MAINTENANCE/], ['Cek ID Booking', 'ID GANDA', /ganda/], ['Cek Tipe Unit (otomatis)', 'TIDAK COCOK', /TIDAK COCOK/]]) {
  test('pemeriksaan bawaan Reservasi dihormati: ' + n, () => { const d = sampaiInvoice(); d.rs.rumus[d.R(n)] = { hitung: (b) => (d.rs.baca(b, 1) === '' ? '' : nilai) }; bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(teksStatus(d, 5), pola); assert.equal(barisReservasi(d).length, 0); assert.equal(d.im(5, 'ID Booking'), ''); });
}
test('folder PDF yang dibuang ke tempat sampah dibuatkan lagi', () => { const d = sampaiInvoice(); d.folders.FOLDER1.isTrashed = () => true; d.centang(5, 'Buat Invoice'); assert.equal(d.folders.FOLDER3.berkas.length, 1); });
test('gangguan di tengah beberapa centang: yang sudah selesai tidak ikut dibatalkan', () => {
  const d = siap(); kirim(d); kirim(d, { 'Nama lengkap': 'Kedua' }); lengkapi(d, 5); lengkapi(d, 6, { Unit: 'B6' }); d.isiPm(5, { 'Buat Invoice': true }); d.isiPm(6, { 'Buat Invoice': true });
  let n = 0; d.pm.gagalDi = (b, k) => b === 6 && k === d.M('Status') && n++ === 0; d.edit(d.pm, 5, d.M('Buat Invoice'), 2, 1);
  assert.equal(teksStatus(d, 5), 'Invoice siap'); assert.equal(d.im(5, 'Buat Invoice'), true); assert.match(teksStatus(d, 6), /^Cek: /); assert.equal(d.im(6, 'Buat Invoice'), false);
});
test('hemat panggilan ke sheet: satu alur invoice dan DP di bawah 150 kali', () => { const d = siap(); kirim(d); lengkapi(d, 5); bayar(d, 5); d.buku.panggilan = 0; d.centang(5, 'Buat Invoice'); d.centang(5, 'DP Diterima'); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi'); assert.ok(d.buku.panggilan < 150, 'panggilan: ' + d.buku.panggilan); });

// ---------- MAINTENANCE ----------
const rusak = (d, b, unit, mulai, siapLagi) => { d.mt.sel.set(b + ',1', unit); if (mulai) d.mt.sel.set(b + ',2', tgl(mulai)); if (siapLagi) d.mt.sel.set(b + ',3', tgl(siapLagi)); };
const cobaInvoice = (d) => { kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); return teksStatus(d, 5); };   // B5, 31 Des sampai 2 Jan
test('unit yang sedang maintenance ditolak dan alasannya jelas', () => { const d = siap(); rusak(d, 5, 'B5', '2026-12-30', '2027-01-01'); assert.equal(cobaInvoice(d), 'Cek: B5 sedang maintenance di tanggal itu'); assert.equal(d.im(5, 'Buat Invoice'), false); assert.equal(d.dunia.pdf.length, 0); bersih(d); });
test('maintenance yang belum tahu kapan selesai menutup unit seterusnya', () => { const d = siap(); rusak(d, 5, 'B5', '2026-12-20'); assert.match(cobaInvoice(d), /B5 sedang maintenance/); });
test('maintenance yang baru mulai di tengah masa menginap tetap menghalangi', () => { const d = siap(); rusak(d, 5, 'B5', '2027-01-01', '2027-01-05'); assert.match(cobaInvoice(d), /B5 sedang maintenance/); });
test('unit siap lagi tepat di hari check-in, atau baru rusak di hari check-out: boleh dipakai', () => { const d = siap(); rusak(d, 5, 'B5', '2026-12-20', '2026-12-31'); rusak(d, 6, 'B5', '2027-01-02'); assert.equal(cobaInvoice(d), 'Invoice siap'); });
test('maintenance unit lain, atau baris tanpa tanggal mulai, tidak menghalangi', () => { const d = siap(); rusak(d, 5, 'B6', '2026-12-20'); rusak(d, 6, 'B5', null, '2027-01-05'); assert.equal(cobaInvoice(d), 'Invoice siap'); });
test('unit masuk maintenance setelah invoice terbit: DP tidak dicatat di unit itu', () => { const d = sampaiInvoice(); rusak(d, 5, 'B5', '2026-12-31', '2027-01-01'); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(teksStatus(d, 5), 'Cek: B5 sedang maintenance di tanggal itu'); assert.equal(d.im(5, 'DP Diterima'), false); assert.deepEqual(barisReservasi(d), []); bersih(d); });
test('pasang: tab Maintenance Unit atau kolomnya yang hilang ketahuan sebelum form dibuat', () => {
  const d = baru(); d.buku.lembar = d.buku.lembar.filter((l) => l !== d.mt); assert.throws(() => d.g.ktvPasang(), /Maintenance Unit/); assert.equal(Object.keys(d.forms).length, 0);
  const e = baru(); e.mt.sel.set('4,3', 'Selesai'); assert.throws(() => e.g.ktvPasang(), /Siap dipakai lagi/); assert.equal(Object.keys(e.forms).length, 0);
});

// ---------- PASANG: FORM RESERVASI DAN FREESTAY ----------
test('pasang: tab Freestay Investor atau kolomnya yang hilang ketahuan sebelum form dibuat', () => {
  const d = baru(); d.buku.lembar = d.buku.lembar.filter((l) => l !== d.fi); assert.throws(() => d.g.ktvPasang(), /tab Freestay Investor/); assert.equal(Object.keys(d.forms).length, 0);
  const e = baru(); e.fi.sel.set('4,9', 'Sisa'); assert.throws(() => e.g.ktvPasang(), /Sisa Hak/); assert.equal(Object.keys(e.forms).length, 0);
});
test('pasang: folder form reservasi terpisah dan bisa diedit, folder invoice dan nota cukup bisa dibuka', () => {
  const d = siap(); const f = Object.values(d.folders);
  assert.deepEqual(f.map((x) => x.nama), ['Invoice dan Nota DP KTV', 'Form Reservasi KTV']);
  assert.deepEqual(f.map((x) => x.pelihat), [['fo@contoh.id'], []]); assert.deepEqual(f.map((x) => x.penyunting), [[], ['fo@contoh.id']]);
  d.g.ktvPasang(); assert.deepEqual(f.map((x) => x.undangan), [1, 1], 'undangan yang sama tidak dikirim dua kali');
});
test('pasang: akun yang tadinya hanya bisa membuka folder form dinaikkan jadi bisa mengedit', () => {
  const d = siap(); const f = d.folders.FOLDER2; f.penyunting = []; f.pelihat = ['fo@contoh.id']; d.g.ktvPasang(); assert.deepEqual([f.pelihat, f.penyunting], [[], ['fo@contoh.id']]);
});
const selTemplat = (d) => '3,' + d.M('Form Reservasi (Doc)');
test('pasang: contoh kosong disalin sekali jadi templat milik sendiri, link-nya tertulis di atas kolom form', () => {
  const d = siap(); const berkas = d.folders.FOLDER2.berkas;
  assert.equal(berkas.length, 1); assert.match(berkas[0].nama, /^Templat Form Reservasi/); assert.equal(berkas[0].isi, d.docs.ISI_ID_TEMPLAT.isi);
  assert.equal(d.pm.sel.get(selTemplat(d)), 'Ubah templat form'); assert.equal(d.pm.link.get(selTemplat(d)), berkas[0].getUrl()); assert.ok(d.dunia.log.some((t) => t.includes(berkas[0].getUrl())));
  d.g.ktvPasang(); assert.equal(berkas.length, 1);
});
test('pasang: contoh kosong yang tidak bisa dibuka ketahuan sebelum form pemesanan dibuat', () => {
  const d = baru({ contohTerbuka: false }); assert.throws(() => d.g.ktvPasang(), /contoh kosong form reservasi/); assert.equal(Object.keys(d.forms).length, 0); assert.equal(d.pemicu.length, 0);
});
test('pasang lagi tetap bisa walau contoh kosongnya sudah tidak ada', () => { const d = siap(); delete d.docs.ISI_ID_TEMPLAT; d.pemicu.length = 0; d.g.ktvPasang(); assert.equal(d.pemicu.length, 2); });
test('pasang: judul kolom dari masa form masih PDF ikut diganti', () => {
  const d = baru({ judulLama: true }); assert.equal(d.pm.baca(4, d.M('Form Reservasi (Doc)')), 'Form Reservasi (PDF)');
  d.g.ktvPasang(); assert.equal(d.pm.baca(4, d.M('Form Reservasi (Doc)')), 'Form Reservasi (Doc)'); d.g.ktvPasang(); assert.equal(d.pemicu.length, 2);
});
test('pasang yang ditolak karena skrip lama masih aktif tidak mengganti judul kolom, supaya skrip lama tetap jalan', () => {
  const d = baru({ judulLama: true }); d.pm.sel.set('3,9', 'https://forms.gle/LAMA'); assert.throws(() => d.g.ktvPasang(), /ktvLepas/); assert.equal(d.pm.baca(4, d.M('Form Reservasi (Doc)')), 'Form Reservasi (PDF)');
});
test('pasang: folder yang gagal dibagikan tidak menghentikan pemasangan, log memberi tahu', () => {
  const d = baru(); d.dunia.gagalBagikan = true; d.g.ktvPasang();
  assert.equal(d.pemicu.length, 2); assert.match(d.dunia.log.join('\n'), /PERLU DICEK: .*folder/); assert.match(d.dunia.log.join('\n'), /SIAP/);
});
test('pasang: form lama dapat pertanyaan baru sekali saja, pertanyaan yang sengaja dihapus tidak dimunculkan lagi', () => {
  const d = siap(); const f = d.form(); f.butir.splice(10); const id = JSON.parse(d.props.ID_PERTANYAAN); delete id.kendaraan; delete id.tamuLain; d.props.ID_PERTANYAAN = JSON.stringify(id);
  d.g.ktvPasang(); assert.deepEqual(f.butir.slice(10).map((b) => b.judul), ['Nomor polisi kendaraan', 'Nama tamu lain yang menginap']); d.g.ktvPasang(); assert.equal(f.butir.length, 12);
  f.butir.splice(8, 1); d.g.ktvPasang(); assert.equal(f.butir.length, 11); assert.equal(Object.keys(d.forms).length, 1);
  d.g.ktvSaatFormDikirim({ response: d.kirim((({ 'Perkiraan jam tiba': _, ...x }) => x)(isiForm({ 'Nomor polisi kendaraan': 'AB 1 CD' }))) }); assert.equal(d.im(5, 'No. Kendaraan'), 'AB 1 CD');
});
test('nomor polisi dan nama tamu lain masuk ke kolomnya sebagai teks', () => {
  const d = siap(); kirim(d, { 'Nomor polisi kendaraan': ' AB  1234 XY ', 'Nama tamu lain yang menginap': 'Dimas,\nLaras' }); kirim(d, { 'Nomor polisi kendaraan': '0123', 'Nama tamu lain yang menginap': '=1+1' });
  assert.equal(d.im(5, 'No. Kendaraan'), 'AB 1234 XY'); assert.equal(d.im(5, 'Tamu Lain'), 'Dimas, Laras'); assert.equal(d.im(6, 'No. Kendaraan'), '0123'); assert.equal(d.im(6, 'Tamu Lain'), '1+1'); bersih(d);
});
test('nomor polisi ikut tercatat di Reservasi', () => { const d = sampaiInvoice({}, { 'Nomor polisi kendaraan': 'AB 1234 XY' }); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(d.isi(5, 'No. Kendaraan (opsional)'), 'AB 1234 XY'); });

// ---------- CATAT FREESTAY ----------
const freestay = (d, b, o = {}) => { d.isiPm(b, { Unit: 'A1', 'Investor (freestay)': 'Bagus Prakoso', ...o }); d.centang(b, 'Catat Freestay'); return teksStatus(d, b); };
const januari = (o = {}) => ({ 'Tanggal check-in': '2027-01-20', 'Tanggal check-out': '2027-01-22', 'Extra bed': '', ...o });
const hak = (d, id) => { for (let b = 5; b <= 104; b++) if (d.fi.baca(b, 1) === id) return [d.fi.baca(b, d.F('Terpakai')), d.fi.baca(b, d.F('Sisa Hak'))]; };
const tambahAkun = (d, ...isi) => isi.forEach((v, i) => d.fi.sel.set(`23,${i + 1}`, v));
const kolomAkun = (d) => d.R('ID Akun Hak Freestay');
test('Catat Freestay: yang tercatat nama tamu yang menginap, yang terpotong hak investornya', () => {
  const d = siap(); kirim(d, januari({ 'Nomor polisi kendaraan': 'AB 1234 XY' })); const status = freestay(d, 5); const v = (n) => d.isi(5, n);
  assert.equal(v('ID Booking'), 'KTV-2612-001'); assert.equal(v('Nama Tamu / Investor'), 'Rina Wijaya'); assert.equal(v('Jenis Stay'), 'Investor Freestay'); assert.equal(v('ID Akun Hak Freestay'), 'FS-2027-A1'); assert.equal(v('Sumber Booking'), 'Lainnya');
  assert.equal(v('Tipe Dipesan'), 'Mezzanine'); assert.equal(v('Unit'), 'A1'); assert.equal(keTeks(v('Check-in')), '2027-01-20'); assert.equal(keTeks(v('Check-out')), '2027-01-22'); assert.equal(v('Pax'), 6); assert.equal(v('Status Booking'), 'Confirmed');
  assert.equal(v('Tarif Kamar / Malam'), 0); assert.equal(v('Total Tagihan'), 0); assert.deepEqual(['DP', 'Metode DP', 'Tanggal DP', 'Extra Bed'].map(v), ['', '', '', '']);
  assert.equal(v('No. HP (opsional)'), '081234567890'); assert.equal(v('No. Kendaraan (opsional)'), 'AB 1234 XY'); assert.equal(v('Catatan'), 'Form P-2612-001. Freestay Bagus Prakoso (A1). Minta lantai bawah');
  assert.deepEqual(hak(d, 'FS-2027-A1'), [2, 10]); assert.equal(status, 'Freestay tercatat di Reservasi, sisa hak 10 malam');
  assert.equal(d.im(5, 'Catat Freestay'), true); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); assert.equal(d.dunia.pdf.length, 0, 'tidak ada invoice atau nota'); bersih(d);
});
test('freestay: extra bed tetap ditagihkan', () => { const d = siap(); kirim(d, januari({ 'Extra bed': '2' })); freestay(d, 5); assert.equal(d.isi(5, 'Extra Bed'), 800000); assert.equal(d.isi(5, 'Total Tagihan'), 800000); assert.equal(d.isi(5, 'Sisa Tagihan'), 800000); });
test('freestay sebelum hak mulai dihitung: tercatat tanpa memotong hak', () => { const d = siap(); kirim(d); assert.equal(freestay(d, 5), 'Freestay tercatat di Reservasi, hak tidak terpotong'); assert.equal(d.isi(5, 'ID Akun Hak Freestay'), 'Tidak ada hak 2026'); assert.equal(d.isi(5, 'Catatan'), 'Form P-2612-001. Freestay Bagus Prakoso. Minta lantai bawah'); assert.deepEqual(hak(d, 'FS-2027-A1'), [0, 12]); bersih(d); });
test('freestay di unit orang lain: yang terpotong hak investor itu, bukan hak pemilik unit', () => {
  const d = siap(); kirim(d, januari()); assert.equal(freestay(d, 5, { Unit: 'B5' }), 'Freestay tercatat di Reservasi, sisa hak 10 malam');
  assert.equal(d.isi(5, 'ID Akun Hak Freestay'), 'FS-2027-A1'); assert.deepEqual([hak(d, 'FS-2027-A1'), hak(d, 'FS-2027-B5')], [[2, 10], [0, 12]]); assert.match(d.isi(5, 'Catatan'), /Freestay Bagus Prakoso \(A1\)/); assert.deepEqual(d.rs.timpaRumus, [[5, kolomAkun(d)]]);
});
test('freestay di unit sendiri tidak menimpa rumus akun, walau huruf besar kecil unitnya beda', () => { const d = siap(); kirim(d, januari()); freestay(d, 5, { Unit: 'A3a', 'Investor (freestay)': 'Sari Ningrum' }); assert.equal(d.isi(5, 'ID Akun Hak Freestay'), 'FS-2027-A3A'); assert.deepEqual(hak(d, 'FS-2027-A3A'), [2, 10]); bersih(d); });
test('satu unit milik dua investor: yang terpotong hak investor yang dipilih', () => { const d = siap(); tambahAkun(d, 'FS-2027-A1B', 'INV-A1B', 'Investor Kedua', 'A1', 2027, 6, 'Malam'); kirim(d, januari()); assert.match(freestay(d, 5, { 'Investor (freestay)': 'Investor Kedua' }), /sisa hak 4 malam/); assert.deepEqual([hak(d, 'FS-2027-A1'), hak(d, 'FS-2027-A1B')], [[0, 12], [2, 4]]); });
test('investor dengan dua akun: unitnya sendiri dikenali, unit lain minta ID akunnya', () => {
  const d = siap(); tambahAkun(d, 'FS-2027-B3A-2', 'INV-B3A-2', 'Bagus Prakoso', 'B3A', 2027, 12, 'Malam'); kirim(d, januari()); kirim(d, januari());
  assert.match(freestay(d, 5, { Unit: 'B3a' }), /sisa hak 10 malam/); assert.deepEqual(hak(d, 'FS-2027-B3A-2'), [2, 10]);
  assert.match(freestay(d, 6, { Unit: 'B5' }), /Cek:.*FS-2027-A1, FS-2027-B3A-2/); assert.equal(barisReservasi(d).length, 1);
  assert.match(freestay(d, 6, { Unit: 'B5', 'Investor (freestay)': 'FS-2027-A1' }), /sisa hak 10 malam/); assert.match(d.isi(6, 'Catatan'), /Freestay Bagus Prakoso \(A1\)/);
});
for (const [n, o, pola] of [['investor kosong', { 'Investor (freestay)': '' }, /isi dulu.*Investor/], ['investor tidak dikenal', { 'Investor (freestay)': 'Orang Lain' }, /tidak ada di tab Freestay Investor/], ['tarif terisi', { 'Tarif Kamar / Malam': 1000000 }, /kosongkan Tarif/], ['DP terisi', { 'DP Masuk': 500000 }, /kosongkan.*DP Masuk/], ['unit kosong', { Unit: '' }, /isi dulu.*Unit/], ['nama tamu kosong', { 'Nama Tamu': '' }, /isi dulu.*Nama Tamu/], ['check-in sudah lewat', { 'Check-in': tgl('2026-12-25') }, /lewat/], ['unit beda tipe', { Unit: 'B1' }, /B1.*Non-mezzanine/], ['hak tahun itu belum dibuat', { 'Check-in': tgl('2028-01-20'), 'Check-out': tgl('2028-01-22') }, /hak freestay 2028.*Freestay Investor/], ['malam melebihi sisa hak', { 'Check-out': tgl('2027-02-02') }, /sisa hak.*12 malam.*13 malam/]]) {
  test('Catat Freestay ditolak: ' + n, () => { const d = siap(); kirim(d, januari()); assert.match(freestay(d, 5, o), /^Cek: /); assert.match(teksStatus(d, 5), pola); assert.equal(d.im(5, 'Catat Freestay'), false); assert.equal(d.im(5, 'ID Booking'), ''); assert.deepEqual(barisReservasi(d), []); assert.doesNotMatch(d.dunia.log.join('\n'), /Bagus|Orang Lain|Rina/); bersih(d); });
}
test('freestay: tarif 0 boleh diketik, hak boleh dipakai sampai habis, setelah itu ditolak', () => {
  const d = siap(); kirim(d, januari({ 'Tanggal check-out': '2027-02-01' })); kirim(d, januari({ 'Tanggal check-in': '2027-03-01', 'Tanggal check-out': '2027-03-02' }));
  assert.equal(freestay(d, 5, { 'Tarif Kamar / Malam': 0 }), 'Freestay tercatat di Reservasi, sisa hak 0 malam'); assert.match(freestay(d, 6), /Cek: sisa hak.*0 malam.*1 malam/); assert.equal(barisReservasi(d).length, 1);
});
test('hak yang dihitung per kali: lama menginap tidak dihitung', () => {
  const d = siap(); d.fi.sel.set('5,6', 1); d.fi.sel.set('5,7', 'Kali'); kirim(d, januari({ 'Tanggal check-out': '2027-01-25' })); kirim(d, januari({ 'Tanggal check-in': '2027-03-01', 'Tanggal check-out': '2027-03-02' }));
  assert.equal(freestay(d, 5), 'Freestay tercatat di Reservasi, sisa hak 0 kali'); assert.match(freestay(d, 6), /Cek: sisa hak.*0 kali/);
});
test('freestay ditolak kalau unit sudah terisi atau sedang maintenance', () => {
  const d = siap(); terisi(d, 5, { Unit: 'A1', 'Check-in': tgl('2027-01-19'), 'Check-out': tgl('2027-01-21') }); kirim(d, januari()); assert.match(freestay(d, 5), /A1 sudah terisi \(KTV-2612-013\)/);
  const e = siap(); rusak(e, 5, 'A1', '2027-01-21'); kirim(e, januari()); assert.match(freestay(e, 5), /A1 sedang maintenance/); assert.deepEqual(barisReservasi(e), []);
});
test('Catat Freestay dicentang ulang atau sempat terputus: tidak ada booking kedua, hak tidak terpotong dua kali', () => {
  const d = siap(); kirim(d, januari({ 'Tanggal check-out': '2027-02-01' })); const pertama = freestay(d, 5); assert.equal(freestay(d, 5), pertama); d.isiPm(5, { 'ID Booking': '', Status: '' }); assert.equal(freestay(d, 5), pertama);
  assert.equal(barisReservasi(d).length, 1); assert.deepEqual(hak(d, 'FS-2027-A1'), [12, 0]); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); bersih(d);
});
test('Buat Invoice dan DP Diterima menolak baris investor dan menunjuk Catat Freestay', () => {
  for (const kotak of ['Buat Invoice', 'DP Diterima']) { const d = siap(); kirim(d); lengkapi(d, 5, { 'Investor (freestay)': 'Bagus Prakoso' }); bayar(d, 5); d.centang(5, kotak); assert.match(teksStatus(d, 5), /^Cek: .*Catat Freestay/); assert.equal(d.im(5, kotak), false); assert.equal(d.dunia.pdf.length, 0); assert.deepEqual(barisReservasi(d), []); }
});
test('booking berbayar tidak bisa dicatat ulang sebagai freestay, dan sebaliknya', () => {
  const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(freestay(d, 5, { 'Tarif Kamar / Malam': '', 'DP Masuk': '' }), /Cek: KTV-2612-001 sudah tercatat sebagai Reguler Berbayar/); assert.equal(d.isi(5, 'Jenis Stay'), 'Reguler Berbayar');
  const e = siap(); kirim(e, januari()); freestay(e, 5); e.isiPm(5, { 'Investor (freestay)': '' }); e.centang(5, 'DP Diterima'); assert.match(teksStatus(e, 5), /Cek: KTV-2612-001 sudah tercatat sebagai Investor Freestay/); assert.equal(e.dunia.pdf.length, 0);
});
test('freestay gagal setelah ID akun ditulis: Reservasi kembali bersih dan rumus akunnya pulih', () => {
  const d = siap(); kirim(d, januari()); const awal = d.rs.sel.size, flush = d.g.SpreadsheetApp.flush; let sekali = 0; d.g.SpreadsheetApp.flush = () => { if (d.rs.timpa.size && !sekali++) throw new Error('gangguan'); flush(); };
  assert.match(freestay(d, 5, { Unit: 'B5' }), /^Cek: gangguan/); assert.equal(sekali, 1); assert.equal(d.rs.sel.size, awal); assert.notEqual(d.rs.teksRumus(5, kolomAkun(d)), ''); bersih(d); assert.match(freestay(d, 5, { Unit: 'B5' }), /sisa hak 10 malam/);
});

// ---------- CATAT OTA ----------
const ota = (d, b, o = {}) => { lengkapi(d, b, { 'Nama OTA': 'Booking.com', ...o }); d.centang(b, 'Catat OTA'); return teksStatus(d, b); };
const TERCATAT_OTA = 'Tamu Booking.com, tercatat di Reservasi';
// Booking yang sudah diketik FO di Reservasi begitu pesanannya masuk dari OTA
const diReservasi = (d, b, o = {}) => terisi(d, b, { 'ID Booking': 'KTV-2612-036', 'Nama Tamu / Investor': 'Rina Wijaya', 'Check-in': tgl('2026-12-31'), 'Check-out': tgl('2027-01-02'), 'Jenis Stay': 'Reguler Berbayar', 'Sumber Booking': 'Booking.com', ...o });
test('Catat OTA: booking tercatat lengkap di Reservasi, tanpa invoice, DP, dan nota', () => {
  const d = siap(); kirim(d, { 'Nomor polisi kendaraan': 'AB 1234 XY' }); const status = ota(d, 5); const v = (n) => d.isi(5, n);
  assert.equal(v('ID Booking'), 'KTV-2612-001'); assert.equal(keTeks(v('Tanggal Booking')), '2026-12-26'); assert.equal(v('Nama Tamu / Investor'), 'Rina Wijaya'); assert.equal(v('Jenis Stay'), 'Reguler Berbayar'); assert.equal(v('Sumber Booking'), 'Booking.com');
  assert.equal(v('Tipe Dipesan'), 'Mezzanine'); assert.equal(v('Unit'), 'B5'); assert.equal(keTeks(v('Check-in')), '2026-12-31'); assert.equal(keTeks(v('Check-out')), '2027-01-02'); assert.equal(v('Pax'), 6); assert.equal(v('Status Booking'), 'Confirmed');
  assert.equal(v('Tarif Kamar / Malam'), 2000000); assert.equal(v('Extra Bed'), 800000); assert.equal(v('Total Tagihan'), 4800000); assert.deepEqual(['DP', 'Metode DP', 'Tanggal DP', 'Pelunasan'].map(v), ['', '', '', '']); assert.equal(v('Status Pembayaran'), 'CEK OTA');
  assert.equal(v('No. HP (opsional)'), '081234567890'); assert.equal(v('No. Kendaraan (opsional)'), 'AB 1234 XY'); assert.equal(v('Jam Tiba (perkiraan)'), '31 Des 15.00'); assert.equal(v('Catatan'), 'Form P-2612-001. Minta lantai bawah');
  assert.equal(status, TERCATAT_OTA); assert.equal(d.im(5, 'Catat OTA'), true); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); assert.equal(d.im(5, 'DP Diminta'), ''); assert.equal(d.dunia.pdf.length, 0, 'tidak ada invoice atau nota'); bersih(d);
});
test('Catat OTA di baris yang diketik FO: tamunya tidak perlu mengisi form', () => {
  const d = siap(); d.isiPm(5, { 'Nama Tamu': 'Tio Mahendra', 'No. WhatsApp': '081200000000', 'Check-in': tgl('2026-12-26'), 'Check-out': tgl('2026-12-27'), 'Tipe Dipesan': 'Non-mezzanine', Pax: 3 });
  assert.equal(ota(d, 5, { Unit: 'B9', 'Tarif Kamar / Malam': 650000, 'Nama OTA': 'Traveloka' }), 'Tamu Traveloka, tercatat di Reservasi');
  assert.deepEqual(['ID Booking', 'Nama Tamu / Investor', 'Sumber Booking', 'Unit', 'Total Tagihan', 'No. HP (opsional)'].map((n) => d.isi(5, n)), ['KTV-2612-001', 'Tio Mahendra', 'Traveloka', 'B9', 650000, '081200000000']);
  assert.equal(d.im(5, 'No. Permintaan'), 'P-2612-001'); bersih(d);
});
test('semua pilihan di kolom Nama OTA diterima', () => {
  const d = siap(); OTA.forEach((nama, i) => { kirim(d, { 'Nama lengkap': 'Tamu ' + (i + 1) }); assert.equal(ota(d, 5 + i, { Unit: d.HM && ['A1', 'A2', 'A3', 'A3a', 'A5', 'A7', 'A8'][i], 'Nama OTA': nama }), `Tamu ${nama}, tercatat di Reservasi`); });
  assert.deepEqual(barisReservasi(d).map((b) => d.isi(b, 'Kelompok Kanal')), OTA.map(() => 'OTA'));
});
for (const [n, o, pola] of [['Nama OTA kosong', { 'Nama OTA': '' }, /isi dulu.*Nama OTA/], ['tarif kosong', { 'Tarif Kamar / Malam': '' }, /isi dulu.*Tarif/], ['unit kosong', { Unit: '' }, /isi dulu.*Unit/], ['nama tamu kosong', { 'Nama Tamu': '' }, /isi dulu.*Nama Tamu/], ['check-in kosong', { 'Check-in': '' }, /isi dulu.*Check-in/], ['DP terisi', { 'DP Masuk': 500000 }, /kosongkan DP Masuk/], ['investor terisi', { 'Investor (freestay)': 'Bagus Prakoso' }, /Investor \(freestay\).*Catat Freestay/], ['unit beda tipe', { Unit: 'B1' }, /B1.*Non-mezzanine/], ['tamunya sudah pulang', { 'Check-in': tgl('2026-12-24'), 'Check-out': tgl('2026-12-25') }, /check-out sudah lewat/], ['check-out sebelum check-in', { 'Check-out': tgl('2026-12-30') }, /setelah check-in/]]) {
  test('Catat OTA ditolak: ' + n, () => { const d = siap(); terisi(d, 5, { Unit: 'A1' }); kirim(d); assert.match(ota(d, 5, o), /^Cek: /); assert.match(teksStatus(d, 5), pola); assert.equal(d.im(5, 'Catat OTA'), false); assert.equal(d.im(5, 'ID Booking'), ''); assert.deepEqual(barisReservasi(d), [5]); assert.doesNotMatch(d.dunia.log.join('\n'), /Bagus|Rina/); bersih(d); });
}
test('tamu OTA yang baru dicatat setelah datang tetap bisa, selama belum lewat hari check-out', () => { const d = siap(); kirim(d); assert.equal(ota(d, 5, { 'Check-in': tgl('2026-12-25'), 'Check-out': tgl('2026-12-26') }), TERCATAT_OTA); assert.equal(keTeks(d.isi(5, 'Check-in')), '2026-12-25'); });
test('Catat OTA ditolak kalau unit sudah terisi tamu lain atau sedang maintenance', () => {
  const d = siap(); terisi(d, 5); kirim(d); assert.match(ota(d, 5), /B5 sudah terisi \(KTV-2612-013\)/); assert.deepEqual(barisReservasi(d), [5]);
  const e = siap(); rusak(e, 5, 'B5', '2027-01-01'); kirim(e); assert.match(ota(e, 5), /B5 sedang maintenance/); assert.deepEqual(barisReservasi(e), []);
});
test('Catat OTA dicentang ulang atau sempat terputus: tidak ada booking kedua', () => {
  const d = siap(); kirim(d); ota(d, 5); assert.equal(ota(d, 5), TERCATAT_OTA); d.isiPm(5, { 'ID Booking': '', Status: '' }); assert.equal(ota(d, 5), TERCATAT_OTA);
  assert.equal(barisReservasi(d).length, 1); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); bersih(d);
});
test('booking OTA yang sudah diketik di Reservasi: disambungkan ke baris tamunya, tidak dicatat dua kali', () => {
  const d = siap(); diReservasi(d, 5, { 'Nama Tamu / Investor': ' rina  wijaya', 'Status Booking': 'Checked-in' }); const awal = new Map(d.rs.sel); kirim(d);
  assert.equal(ota(d, 5), TERCATAT_OTA); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-036'); assert.deepEqual([...d.rs.sel], [...awal], 'Reservasi tidak berubah');
  d.centang(5, 'Buat Form'); assert.equal(d.bacaForm(5).kode, 'KTV-2612-036'); bersih(d);
});
test('tamu OTA yang sudah check-out, hari ini atau kemarin, tetap tersambung ke bookingnya', () => {
  for (const co of ['2026-12-26', '2026-12-25']) {
    const tanggal = { 'Check-in': tgl('2026-12-24'), 'Check-out': tgl(co) }, d = siap(); diReservasi(d, 5, { ...tanggal, 'Status Booking': 'Checked-out' }); const awal = new Map(d.rs.sel); kirim(d);
    assert.equal(ota(d, 5, tanggal), TERCATAT_OTA); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-036'); assert.deepEqual([...d.rs.sel], [...awal], 'Reservasi tidak berubah'); bersih(d);
  }
});
test('booking OTA yang sudah ada di Reservasi cukup dicentang, tanpa memilih Nama OTA dan tarif', () => {
  const d = siap(); diReservasi(d, 5, { 'Sumber Booking': 'Traveloka' }); kirim(d); assert.equal(ota(d, 5, { 'Nama OTA': '', 'Tarif Kamar / Malam': '' }), 'Tamu Traveloka, tercatat di Reservasi'); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-036'); assert.deepEqual(barisReservasi(d), [5]);
});
test('tanggal belum diisi: yang diminta tanggalnya, walaupun tamu itu sudah ada di Reservasi', () => {
  for (const n of ['Check-in', 'Check-out']) { const d = siap(); diReservasi(d, 5); kirim(d); assert.equal(ota(d, 5, { [n]: '' }), 'Cek: isi dulu dengan benar: ' + n); }
});
test('unitnya terisi atas nama yang ditulis beda: diberi tahu cara menyambungkannya', () => {
  const d = siap(); diReservasi(d, 5, { 'Nama Tamu / Investor': 'Rina W.' }); kirim(d);
  assert.match(ota(d, 5), /^Cek: B5 sudah terisi \(KTV-2612-036\)\. Kalau itu tamu yang sama, ketik ID-nya di kolom ID Booking, lalu centang lagi$/);
  d.isiPm(5, { 'ID Booking': 'KTV-2612-036' }); assert.equal(ota(d, 5), TERCATAT_OTA); assert.deepEqual(barisReservasi(d), [5]);
});
test('tamu OTA sudah tercatat di unit lain: ditolak dan disebut unitnya, supaya tidak ada dua booking', () => {
  const d = siap(); diReservasi(d, 5, { Unit: 'A1' }); kirim(d); assert.match(ota(d, 5), /^Cek: tamu ini sudah tercatat di Reservasi, unit A1 \(KTV-2612-036\)/); assert.deepEqual(barisReservasi(d), [5]); assert.equal(d.im(5, 'ID Booking'), '');
  assert.equal(ota(d, 5, { Unit: 'A1' }), TERCATAT_OTA); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-036');
  const e = siap(); diReservasi(e, 5, { Unit: '' }); kirim(e); assert.match(ota(e, 5), /unit belum diisi \(KTV-2612-036\)/);
});
test('booking lama dengan nama atau tanggal lain, atau yang batal, tidak dianggap booking yang sama', () => {
  for (const o of [{ 'Nama Tamu / Investor': 'Rina', Unit: 'A1' }, { 'Check-in': tgl('2026-12-30'), Unit: 'A1' }, { 'Check-out': tgl('2027-01-03'), Unit: 'A1' }, { 'Check-in': '31 Des', Unit: 'A1' }, { 'Status Booking': 'Cancelled' }]) {
    const d = siap(); diReservasi(d, 5, o); kirim(d); assert.equal(ota(d, 5), TERCATAT_OTA); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-037'); assert.deepEqual(barisReservasi(d), [5, 6]);
  }
});
test('satu tamu OTA dengan dua villa: masing-masing punya booking sendiri', () => {
  const d = siap(); kirim(d); kirim(d); ota(d, 5); assert.equal(ota(d, 6, { Unit: 'B6' }), TERCATAT_OTA); assert.deepEqual([5, 6].map((b) => [d.im(b, 'ID Booking'), d.isi(b, 'Unit')]), [['KTV-2612-001', 'B5'], ['KTV-2612-002', 'B6']]);
  const e = siap(); diReservasi(e, 5, { Unit: 'B6' }); diReservasi(e, 6, { 'ID Booking': 'KTV-2612-037' }); kirim(e); kirim(e); ota(e, 5); ota(e, 6, { Unit: 'B6' }); assert.deepEqual([5, 6].map((b) => e.im(b, 'ID Booking')), ['KTV-2612-037', 'KTV-2612-036']); assert.deepEqual(barisReservasi(e), [5, 6]);
});
test('Buat Invoice, DP Diterima, dan Catat Freestay menolak baris OTA dan menunjuk Catat OTA', () => {
  for (const kotak of ['Buat Invoice', 'DP Diterima', 'Catat Freestay']) { const d = siap(); kirim(d); lengkapi(d, 5, { 'Nama OTA': 'Agoda' }); bayar(d, 5); d.centang(5, kotak); assert.match(teksStatus(d, 5), /^Cek: .*Nama OTA.*Catat OTA/); assert.equal(d.im(5, kotak), false); assert.equal(d.dunia.pdf.length, 0); assert.deepEqual(barisReservasi(d), []); }
});
test('DP Diterima tidak menyambung sendiri ke booking yang diketik FO, karena DP-nya belum tentu tercatat di sana', () => {
  const d = siap(); diReservasi(d, 5, { 'Sumber Booking': 'WhatsApp' }); kirim(d); lengkapi(d, 5); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(teksStatus(d, 5), 'Cek: B5 sudah terisi (KTV-2612-036)'); assert.equal(d.im(5, 'ID Booking'), '');
});
test('booking lewat WhatsApp tidak bisa dicatat ulang sebagai OTA, dan tamu OTA tidak dibuatkan nota DP', () => {
  const d = sampaiInvoice(); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.match(ota(d, 5), /^Cek: KTV-2612-001 sudah tercatat dengan sumber WhatsApp/); assert.equal(d.im(5, 'Catat OTA'), false); assert.equal(barisReservasi(d).length, 1);
  const e = siap(); diReservasi(e, 5); e.isiPm(5, { 'ID Booking': 'KTV-2612-036' }); e.centang(5, 'DP Diterima'); assert.match(teksStatus(e, 5), /^Cek: KTV-2612-036 sudah tercatat dengan sumber Booking\.com/); assert.equal(e.dunia.pdf.length, 0);
  const f = siap(); diReservasi(f, 5, { 'Sumber Booking': '' }); kirim(f); assert.match(ota(f, 5), /^Cek: KTV-2612-036 sudah tercatat dengan sumber kosong/); assert.equal(f.im(5, 'ID Booking'), '');
});
test('nama OTA yang tidak dikenal Reservasi: dibatalkan, Reservasi kembali bersih', () => {
  const d = siap(); delete d.pm.daftar[d.M('Nama OTA')]; kirim(d); const awal = d.rs.sel.size; assert.match(ota(d, 5, { 'Nama OTA': 'Telepon' }), /^Cek: Telepon bukan OTA menurut Reservasi/); assert.equal(d.rs.sel.size, awal); assert.equal(d.im(5, 'ID Booking'), ''); bersih(d);
});
test('Catat OTA dan Buat Form dicentang bersamaan: booking dicatat dulu, baru formnya dibuat', () => {
  const d = siap(); kirim(d); lengkapi(d, 5, { 'Nama OTA': 'Booking.com', 'Catat OTA': true, 'Buat Form': true }); d.edit(d.pm, 5, d.M('Catat OTA'), 1, d.M('Buat Form') - d.M('Catat OTA') + 1); const isi = d.bacaForm(5);
  assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.deepEqual([isi.nama, isi.kode, isi.unit, isi.sumber, isi.pembayaran, isi.telepon], ['Rina Wijaya', 'KTV-2612-001', 'B5', 'Booking.com', 'Lewat OTA', '081234567890']);
});

// ---------- BUAT FORM ----------
const sampaiDp = (o = {}, f = {}) => { const d = sampaiInvoice(o, f); bayar(d, 5); d.centang(5, 'DP Diterima'); return d; };
test('KTP cukup di-scan di printer saat check-in: tidak ada pertanyaan, folder, log, atau status yang meminta KTP', () => {
  const d = sampaiDp(); d.centang(5, 'Buat Form'); const f = d.form();
  const tulisan = [f.deskripsi, f.konfirmasi, ...f.butir.flatMap((b) => [b.judul, b.bantuan]), ...Object.values(d.folders).map((x) => x.nama), ...d.dunia.log, teksStatus(d, 5)];
  assert.deepEqual(tulisan.filter((t) => /ktp|foto|identitas/i.test(t || '')), []);
});
const formJadi = (d) => d.folders.FOLDER2.berkas.filter((x) => !x.dibuang && !/^Templat/.test(x.nama)).map((x) => x.nama);
test('Buat Form: Google Dokumen terisi dari templat, masuk folder form, link dan status terisi', () => {
  const d = sampaiDp(); d.centang(5, 'Buat Form');
  assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.equal(d.im(5, 'Buat Form'), true); assert.equal(d.im(5, 'Form Reservasi (Doc)'), 'Buka form');
  assert.deepEqual(formJadi(d), ['Form Reservasi KTV-2612-001 Rina Wijaya']); assert.equal(d.dokumenDi(5).nama, 'Form Reservasi KTV-2612-001 Rina Wijaya'); assert.equal(d.folders.FOLDER1.berkas.length, 2);
  assert.deepEqual(d.bacaForm(5), {
    nama: 'Rina Wijaya', kode: 'KTV-2612-001', unit: 'B5', check_in: 'Kamis, 31 Desember 2026', jam_masuk: 'mulai 14.00', check_out: 'Sabtu, 2 Januari 2027', jam_keluar: 'paling lambat 12.00',
    malam: '2 malam', jam_tiba: '31 Des 15.00', tipe: 'Mezzanine', jumlah_tamu: '6 orang', extra_bed: '2 kasur', tambahan: 'Tidak ada', sumber: 'WhatsApp', pembayaran: 'Dibayar Rp2.400.000', sisa: 'Sisa Rp2.400.000',
    permintaan: 'Minta lantai bawah', telepon: '081234567890', nomor_polisi: '-', tamu_lain: '-', tanggal_ttd: 'Kamis, 31 Desember 2026',
  });
  bersih(d);
});
test('Buat Form untuk freestay memakai nama tamu yang menginap', () => {
  const d = siap(); kirim(d, januari()); freestay(d, 5); d.centang(5, 'Buat Form'); const isi = d.bacaForm(5);
  assert.deepEqual([isi.nama, isi.kode, isi.unit, isi.sumber, isi.pembayaran], ['Rina Wijaya', 'KTV-2612-001', 'A1', 'Investor', 'Tidak ada tagihan']); assert.equal(d.dunia.pdf.length, 0);
});
test('Buat Form sebelum booking tercatat: ditolak dan diberi tahu urutannya', () => { const d = sampaiInvoice(); d.centang(5, 'Buat Form'); assert.match(teksStatus(d, 5), /^Cek: .*DP Diterima.*Catat Freestay.*Catat OTA.*ID Booking/); assert.equal(d.im(5, 'Buat Form'), false); assert.deepEqual(formJadi(d), []); });

// Booking yang sudah ada di Reservasi, misalnya tamu OTA: cukup ID Booking di Permintaan Masuk
const formDari = (booking = {}, permintaan = {}) => { const d = siap(); terisi(d, 5, booking); d.isiPm(5, { 'ID Booking': 'KTV-2612-013', ...permintaan }); d.centang(5, 'Buat Form'); return d; };
test('tamu OTA atau datang langsung: cukup ID Booking', () => {
  const d = formDari({}, { 'ID Booking': ' KTV-2612-013 ' }); const isi = d.bacaForm(5);
  assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.deepEqual([isi.nama, isi.kode, isi.unit], ['Lain', 'KTV-2612-013', 'B5']); assert.equal(d.im(5, 'Nama Tamu'), 'Lain'); assert.equal(d.im(5, 'No. Permintaan'), 'P-2612-001'); bersih(d);
});
const berbayar = { 'Jenis Stay': 'Reguler Berbayar', 'Sumber Booking': 'WhatsApp', 'Tarif Kamar / Malam': 1000000 };
for (const [nama, booking, permintaan, harus] of [
  ['yang kosong diberi tanda, tidak dibiarkan membingungkan', {}, {}, { jam_masuk: 'mulai 14.00', jam_tiba: '-', jumlah_tamu: '-', extra_bed: 'Tidak ada', tambahan: 'Tidak ada', permintaan: '-', telepon: '', nomor_polisi: '-', tamu_lain: '-' }],
  ['early check-in atau late check-out mengikuti persetujuan', { 'Early CI / Late CO': 50000 }, {}, { jam_masuk: 'jam sesuai persetujuan', jam_keluar: 'jam sesuai persetujuan', tambahan: 'Early CI / Late CO' }],
  ['semua tambahan disebut, extra bed punya kotaknya sendiri', { 'Upgrade Kamar': 1, Charge: 1, 'Pelampung / Dekorasi': 1, 'Extra Bed': 200000, Breakfast: 1, 'Add-on Lain': 1 }, {}, { tambahan: 'Upgrade Kamar, Charge, Pelampung / Dekorasi, Breakfast, Add-on Lain', extra_bed: 'Ada' }],
  ['jumlah extra bed diambil dari permintaan tamu', { 'Extra Bed': 400000 }, { 'Extra Bed (kasur)': 2 }, { extra_bed: '2 kasur' }],
  ['investor', { 'Jenis Stay': 'Investor Freestay', 'Sumber Booking': 'Lainnya' }, {}, { sumber: 'Investor', pembayaran: 'Tidak ada tagihan', sisa: '' }],
  ['OTA', { ...berbayar, 'Sumber Booking': 'Agoda' }, {}, { sumber: 'Agoda', pembayaran: 'Lewat OTA', sisa: '' }],
  ['lunas', { ...berbayar, DP: 500000, Pelunasan: 1500000 }, {}, { pembayaran: 'Lunas', sisa: '' }],
  ['baru dibayar sebagian', { ...berbayar, DP: 500000 }, {}, { pembayaran: 'Dibayar Rp500.000', sisa: 'Sisa Rp1.500.000' }],
  ['belum dibayar', berbayar, {}, { pembayaran: 'Belum dibayar', sisa: 'Rp2.000.000' }],
  ['batal', { ...berbayar, DP: 500000, 'Status Booking': 'Cancelled' }, {}, { pembayaran: 'BATAL', sisa: '' }],
  ['nomor polisi di Reservasi didahulukan', { 'No. Kendaraan (opsional)': 'AB 1 X' }, { 'No. Kendaraan': 'B 2 Y' }, { nomor_polisi: 'AB 1 X' }],
  ['nomor polisi dari permintaan', {}, { 'No. Kendaraan': 'B 2 Y' }, { nomor_polisi: 'B 2 Y' }],
  ['nomor HP dan jam tiba yang kosong di Reservasi diambil dari permintaan', {}, { 'No. WhatsApp': '081234567890', 'Jam Tiba': '31 Des 15.00' }, { telepon: '081234567890', jam_tiba: '31 Des 15.00' }],
  ['nomor HP dan jam tiba di Reservasi didahulukan', { 'No. HP (opsional)': '081200000000', 'Jam Tiba (perkiraan)': '16.00' }, { 'No. WhatsApp': '081234567890', 'Jam Tiba': '31 Des 15.00' }, { telepon: '081200000000', jam_tiba: '16.00' }],
  ['tamu lain dan permintaan khusus', {}, { 'Tamu Lain': 'Sari Ningrum', 'Catatan Tamu': 'Kamar tenang' }, { tamu_lain: 'Sari Ningrum', permintaan: 'Kamar tenang' }],
  ['tanda $, garis miring terbalik, dan baris baru tidak merusak pengisian', {}, { 'Catatan Tamu': 'Harga $1\\2\nlantai bawah' }, { permintaan: 'Harga 12 lantai bawah' }],
]) test('isi form: ' + nama, () => { const isi = formDari(booking, permintaan).bacaForm(5); assert.deepEqual(Object.fromEntries(Object.keys(harus).map((n) => [n, isi[n]])), harus); });
test('isi form: jam tiba dan nomor HP yang diketik FO tampil persis seperti di sel', () => {
  const d = siap(); terisi(d, 5, { 'Jam Tiba (perkiraan)': new Date('1899-12-30T06:52:48Z'), 'No. HP (opsional)': 81234567890 });
  d.rs.tampil.set('5,' + d.R('Jam Tiba (perkiraan)'), '14.00'); d.rs.tampil.set('5,' + d.R('No. HP (opsional)'), '081234567890');
  d.isiPm(5, { 'ID Booking': 'KTV-2612-013' }); d.centang(5, 'Buat Form'); const isi = d.bacaForm(5); assert.deepEqual([isi.jam_tiba, isi.telepon], ['14.00', '081234567890']);
});
test('Buat Form: tanggal di Reservasi yang bukan tanggal ditolak dengan jelas', () => { const d = formDari({ 'Check-in': '30 Des' }); assert.match(teksStatus(d, 5), /^Cek: tanggal .*KTV-2612-013.* di Reservasi/); assert.deepEqual(formJadi(d), []); });
test('Buat Form dengan ID Booking yang tidak ada di Reservasi: ditolak', () => { const d = siap(); d.isiPm(5, { 'ID Booking': 'KTV-2612-099' }); d.centang(5, 'Buat Form'); assert.match(teksStatus(d, 5), /Cek: KTV-2612-099 tidak ada di Reservasi/); assert.equal(d.im(5, 'Buat Form'), false); assert.deepEqual(formJadi(d), []); });
test('jawaban form baru tidak masuk ke baris yang sudah berisi ID Booking tamu lain', () => { const d = siap(); d.isiPm(5, { 'ID Booking': 'KTV-2612-013' }); kirim(d); assert.deepEqual([5, 6].map((b) => d.im(b, 'Nama Tamu')), ['', 'Rina Wijaya']); });
test('form dibuat ulang: dokumen baru, yang sudah diedit FO tidak ditimpa', () => {
  const d = sampaiDp(); d.centang(5, 'Buat Form'); const lama = d.dokumenDi(5); lama.isi = 'sudah diedit FO'; d.centang(5, 'Buat Form');
  assert.deepEqual(formJadi(d), ['Form Reservasi KTV-2612-001 Rina Wijaya', 'Form Reservasi KTV-2612-001 Rina Wijaya (2)']); assert.equal(lama.isi, 'sudah diedit FO'); assert.equal(d.bacaForm(5).kode, 'KTV-2612-001'); assert.equal(teksStatus(d, 5), 'Form reservasi siap');
});
test('templat yang aturannya sudah diubah ikut terpakai, templat dan contoh kosongnya sendiri tidak ikut terisi', () => {
  const d = sampaiDp(); const templat = d.folders.FOLDER2.berkas[0], contoh = d.docs.ISI_ID_TEMPLAT.isi; templat.isi += '\naturan: Kolam tutup pukul 22.00';
  d.centang(5, 'Buat Form'); assert.equal(d.bacaForm(5).aturan, 'Kolam tutup pukul 22.00'); assert.match(templat.isi, /\{\{nama\}\}/); assert.equal(d.docs.ISI_ID_TEMPLAT.isi, contoh);
});
test('templat yang terbuang ke tempat sampah dibuatkan lagi saat dibutuhkan, link-nya ikut diperbarui', () => {
  const d = sampaiDp(); const lama = d.folders.FOLDER2.berkas[0]; lama.setTrashed(true); d.centang(5, 'Buat Form'); const kini = d.folders.FOLDER2.berkas[1];
  assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.match(kini.nama, /^Templat/); assert.equal(d.pm.link.get(selTemplat(d)), kini.getUrl()); d.centang(5, 'Buat Form'); assert.equal(d.folders.FOLDER2.berkas.filter((x) => /^Templat/.test(x.nama)).length, 2);
});
test('Google Dokumen gangguan saat diisi: salinan setengah jadi dibuang, FO diminta mencoba lagi', () => {
  const d = sampaiDp(); d.dunia.gagalDoc = 1; d.centang(5, 'Buat Form');
  assert.match(teksStatus(d, 5), /^Cek: form belum bisa dibuat\. Coba centang Buat Form/); assert.equal(d.im(5, 'Buat Form'), false); assert.equal(d.im(5, 'Form Reservasi (Doc)'), ''); assert.deepEqual(formJadi(d), []);
  assert.ok(d.dunia.log.some((t) => /Service Documents failed/.test(t)), 'penyebab aslinya tercatat di log'); d.centang(5, 'Buat Form'); assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.equal(formJadi(d).length, 1);
});
test('kolom yang hanya dipakai form diganti judulnya: DP tetap bisa dicatat, Buat Form menyebut kolomnya', () => {
  const d = sampaiInvoice(); d.rs.sel.set('4,' + d.R('Breakfast'), 'Sarapan'); bayar(d, 5); d.centang(5, 'DP Diterima'); assert.equal(teksStatus(d, 5), 'DP diterima, tercatat di Reservasi');
  d.centang(5, 'Buat Form'); assert.match(teksStatus(d, 5), /^Cek: kolom Breakfast tidak ditemukan/);
  const e = baru({ buangJudul: 'Breakfast' }); assert.throws(() => e.g.ktvPasang(), /Breakfast/); assert.equal(Object.keys(e.forms).length, 0);
});
test('DP Diterima dan Buat Form dicentang bersamaan: booking dicatat dulu, baru formnya dibuat', () => {
  const d = sampaiInvoice(); bayar(d, 5); d.isiPm(5, { 'DP Diterima': true, 'Buat Form': true }); d.edit(d.pm, 5, d.M('DP Diterima'), 1, d.M('Buat Form') - d.M('DP Diterima') + 1);
  assert.deepEqual(d.dunia.pdf.map((x) => x.tab), ['Invoice DP', 'Nota DP']); assert.equal(d.bacaForm(5).kode, 'KTV-2612-001'); assert.equal(teksStatus(d, 5), 'Form reservasi siap');
});

// ---------- RUMUS DI rumus-cari.md: KOTAK CARI ID BOOKING DAN KOLOM FORM DI FO HARI INI ----------
const RUMUS = () => require('fs').readFileSync(path.join(__dirname, '..', 'rumus-cari.md'), 'utf8').match(/^=.*$/gm);
const huruf = (n) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);
const kolomPm = (r) => [...new Set([...r.matchAll(/(?<!Reservasi!)\$([A-Z]+)\$5:\$\1\$504/g)].map((m) => m[1]))].sort();

test('kotak Cari ID booking: huruf kolom di rumusnya cocok dengan judul kolom kedua tab', () => {
  const d = baru(); const kr = (n) => huruf(d.R(n)), km = (n) => huruf(d.M(n));
  const [tombol, keterangan] = RUMUS();
  assert.deepEqual([...keterangan.matchAll(/;(r\w+);Reservasi!\$([A-Z]+)\$5:\$([A-Z]+)\$502/g)].map((m) => m.slice(1)),
    [['rid', 'ID Booking'], ['rn', 'Nama Tamu / Investor'], ['ru', 'Unit'], ['rc', 'Check-in'], ['rs', 'Status Booking']].map(([v, n]) => [v, kr(n), kr(n)]));
  assert.deepEqual(kolomPm(keterangan), ['No. Permintaan', 'Nama Tamu', 'ID Booking', 'Form Reservasi (Doc)'].map(km).sort());
  assert.deepEqual(kolomPm(tombol), ['ID Booking', 'Form Reservasi (Doc)'].map(km).sort());
  assert.ok(keterangan.includes('Ketik ID-nya di kotak ' + km('ID Booking') + '"&'), 'kotak untuk mengetik ID');
  assert.ok(keterangan.includes('Centang Buat Form di kotak ' + km('Buat Form') + '"&'), 'kotak centang Buat Form');
  const pola = new RegExp(tombol.match(/"(kotak [^"]+)"/)[1]);
  assert.deepEqual([km('ID Booking'), km('Buat Form')].map((k) => pola.exec('di kotak ' + k + '6')?.[1]), [km('ID Booking') + '6', km('Buat Form') + '6']);
});

test('kolom Form Reservasi di FO Hari Ini: huruf kolom di rumusnya cocok dengan judul kolom Permintaan Masuk', () => {
  const d = baru(); const km = (n) => huruf(d.M(n));
  const semua = RUMUS();
  assert.equal(semua.length, 3, 'rumus ketiga di rumus-cari.md: kolom Form Reservasi');
  const r = semua[2], kolom = (awalan) => [...r.matchAll(new RegExp(awalan + "'Permintaan Masuk'!\\$([A-Z]+)\\$5:", 'g'))].map((m) => m[1]);
  assert.deepEqual(kolom('MATCH\\(\\$B5;'), [km('ID Booking')], 'ID dicari di kolom ID Booking');
  assert.deepEqual(kolom('INDEX\\('), [km('Form Reservasi (Doc)'), km('Form Reservasi (Doc)')], 'link diambil dari kolom Form Reservasi');
  assert.deepEqual(kolomPm(r), ['No. Permintaan', 'Nama Tamu', 'ID Booking', 'Form Reservasi (Doc)'].map(km).sort());
  assert.deepEqual([...r.matchAll(/&range=([A-Z]+)"&/g)].map((m) => m[1]), [km('ID Booking'), km('Buat Form')], 'kotak yang terbuka saat Belum dibuat diklik');
});

// ---------- RUMUS DI rumus-meja.md ----------
test('Meja FO: huruf kolom di rumus-meja.md cocok dengan judul kolom kedua tab, nomor barisnya cocok dengan tabnya', () => {
  const d = baru(); const kr = (n) => huruf(d.R(n)), km = (n) => huruf(d.M(n));
  const isi = require('fs').readFileSync(path.join(__dirname, '..', 'rumus-meja.md'), 'utf8'), rumus = isi.match(/^=.*$/gm);
  const pakai = (r, tab, akhir) => [...new Set([...r.matchAll(new RegExp(tab + '!\\$([A-Z]+)\\$5:\\$\\1\\$' + akhir, 'g'))].map((m) => m[1]))].sort();
  assert.equal(rumus.length, 4, 'baris tamu, daftar pilihan, pola isi, link form');
  assert.deepEqual(pakai(rumus[0], 'Reservasi', 502), [kr('ID Booking')]);
  assert.deepEqual(pakai(rumus[1], 'Reservasi', 502), ['ID Booking', 'Nama Tamu / Investor', 'Unit', 'Check-in', 'Status Booking'].map(kr).sort());
  assert.deepEqual(pakai(rumus[3], 'Reservasi', 502), ['ID Booking', 'Status Booking'].map(kr).sort());
  assert.deepEqual(pakai(rumus[3], "'Permintaan Masuk'", 504), ['ID Booking', 'Form Reservasi (Doc)'].map(km).sort());
  const tabel = [...isi.matchAll(/^\| ([BC])(\d+) \| ([^|]+) \| ([A-Z]+) \| ([^|]+) \|$/gm)].map((m) => m.slice(1));
  assert.equal(tabel.length, 13); tabel.forEach(([, , , k, judul]) => assert.equal(k, kr(judul), judul));
  tabel.filter(([kolom]) => kolom === 'C').forEach(([, b, label]) => assert.equal(d.mf.sel.get(b + ',1'), label));
});

// ---------- MEJA FO ----------
const tamuMeja = (o = {}, opsi = {}) => { const d = siap(opsi); d.booking(5, { 'ID Booking': 'KTV-2612-001', 'Nama Tamu / Investor': 'Rina Wijaya', 'Jenis Stay': 'Reguler Berbayar', 'Sumber Booking': 'WhatsApp', 'Tipe Dipesan': 'Mezzanine', Unit: 'A1', 'Check-in': tgl('2026-12-26'), 'Check-out': tgl('2026-12-27'), 'Status Booking': 'Confirmed', 'Tarif Kamar / Malam': 2000000, DP: 1000000, ...o }); return d; };
const CARI = 'KTV-2612-001 · Rina Wijaya · A1';
const MASUK = { 'Cari tamu': CARI, 'No. HP': '0812 3456 7890', Jaminan: 'KTP', Pelunasan: 1000000, 'Metode Pelunasan': 'Cash' };
const kosongMeja = (d) => ['No. HP', 'Jaminan', 'Pelunasan', 'Metode Pelunasan'].every((n) => d.meja(n) === '');
test('Meja FO, check-in: semua isian pindah ke Reservasi sekali centang', () => {
  const d = tamuMeja(); d.isiMeja({ ...MASUK, 'Check-in': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.isi(5, 'No. HP (opsional)'), '081234567890'); assert.equal(d.isi(5, 'Keterangan Deposit'), 'KTP');
  assert.equal(d.isi(5, 'Pelunasan'), 1000000); assert.equal(d.isi(5, 'Metode Pelunasan'), 'Cash'); assert.equal(keTeks(d.isi(5, 'Tanggal Pelunasan')), '2026-12-26'); assert.equal(d.isi(5, 'Status Pembayaran'), 'LUNAS');
  assert.equal(d.meja('Keterangan'), 'Check-in tercatat: Rina Wijaya, KTV-2612-001. Form reservasi siap, klik Buka form'); assert.ok(kosongMeja(d)); assert.equal(d.meja('Check-in'), false); assert.equal(d.meja('Cari tamu'), CARI); bersih(d);
});
test('Meja FO, check-in tanpa jaminan dan pelunasan: tercatat, yang belum ada disebutkan', () => {
  const d = tamuMeja(); d.isiMeja({ 'Cari tamu': CARI, 'Check-in': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.meja('Keterangan'), 'Check-in tercatat: Rina Wijaya, KTV-2612-001. Belum ada: jaminan, nomor HP. Sisa tagihan Rp1.000.000. Form reservasi siap, klik Buka form'); assert.equal(d.isi(5, 'Pelunasan'), ''); assert.equal(d.isi(5, 'Tanggal Pelunasan'), '');
});
test('Meja FO, check-out: status berubah, isian yang sudah ada tidak hilang', () => {
  const d = tamuMeja({ 'Status Booking': 'Checked-in', 'Keterangan Deposit': 'SIM A', 'No. HP (opsional)': '0811' }); d.isiMeja({ 'Cari tamu': 'KTV-2612-001', Pelunasan: 1000000, 'Metode Pelunasan': 'QRIS', 'Check-out': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-out'); assert.equal(d.isi(5, 'Keterangan Deposit'), 'SIM A'); assert.equal(d.isi(5, 'No. HP (opsional)'), '0811'); assert.equal(d.meja('Keterangan'), 'Check-out tercatat: Rina Wijaya, KTV-2612-001. Kembalikan jaminan: SIM A'); bersih(d);
});
test('Meja FO, simpan saja: status tidak berubah', () => {
  const d = tamuMeja(); d.isiMeja({ 'Cari tamu': CARI, 'No. HP': '081234567890', 'Simpan saja': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Confirmed'); assert.equal(d.isi(5, 'No. HP (opsional)'), '081234567890'); assert.equal(d.meja('Keterangan'), 'Tersimpan: Rina Wijaya, KTV-2612-001'); assert.equal(d.meja('Simpan saja'), false);
});
for (const [n, booking, isian, tanda, pola] of [
  ['ID tidak ada', {}, { 'Cari tamu': 'KTV-2612-999' }, 'Check-in', /tidak ada di tab Reservasi/],
  ['tanggal check-in bukan tanggal', { 'Check-in': 'besok' }, {}, 'Check-in', /tanggal check-in.*belum benar/],
  ['pelunasan ditulis saat Buat Form, tanpa metode', {}, { Pelunasan: 1000000 }, 'Buat Form', /Metode Pelunasan/],
  ['sudah check-in', { 'Status Booking': 'Checked-in' }, {}, 'Check-in', /statusnya Checked-in/],
  ['booking batal', { 'Status Booking': 'Cancelled' }, {}, 'Check-in', /statusnya Cancelled/],
  ['belum tanggalnya', { 'Check-in': tgl('2026-12-27'), 'Check-out': tgl('2026-12-28') }, {}, 'Check-in', /baru check-in Minggu, 27 Desember 2026/],
  ['check-out sebelum check-in', { DP: 2000000 }, {}, 'Check-out', /statusnya Confirmed/],
  ['check-out masih ada sisa', { 'Status Booking': 'Checked-in' }, {}, 'Check-out', /sisa tagihan masih Rp1\.000\.000/],
  ['check-out dibayar sebagian', { 'Status Booking': 'Checked-in' }, { Pelunasan: 400000, 'Metode Pelunasan': 'Cash' }, 'Check-out', /sisa tagihan masih Rp600\.000/],
  ['pelunasan tanpa metode', {}, { Pelunasan: 1000000 }, 'Check-in', /Metode Pelunasan/],
  ['metode tanpa pelunasan', {}, { 'Metode Pelunasan': 'Cash' }, 'Check-in', /Pelunasan belum diisi/],
  ['pelunasan lebih dari sisa', {}, { Pelunasan: 10000000, 'Metode Pelunasan': 'Cash' }, 'Check-in', /lebih besar dari sisa tagihan/],
  ['pelunasan bukan angka', {}, { Pelunasan: 'sejuta', 'Metode Pelunasan': 'Cash' }, 'Check-in', /harus angka/],
  ['pelunasan sudah pernah tercatat', { Pelunasan: 500000 }, { Pelunasan: 500000, 'Metode Pelunasan': 'Cash' }, 'Check-in', /sudah terisi Rp500\.000/],
  ['nomor HP salah', {}, { 'No. HP': '12' }, 'Check-in', /No\. HP/],
  ['simpan tanpa isian', {}, {}, 'Simpan saja', /belum ada yang diisi/],
]) test('Meja FO ditolak: ' + n, () => {
  const d = tamuMeja(booking), awal = JSON.stringify([...d.rs.sel]); d.isiMeja({ 'Cari tamu': CARI, ...isian, [tanda]: true });
  assert.match(d.meja('Keterangan'), /^Cek: /); assert.match(d.meja('Keterangan'), pola); assert.equal(d.meja(tanda), false); assert.equal(JSON.stringify([...d.rs.sel]), awal, 'Reservasi berubah');
  Object.entries(isian).forEach(([x, v]) => assert.equal(d.meja(x), v, 'isian FO hilang'));
});
test('Meja FO, ganti tamu: isian tamu sebelumnya dikosongkan', () => {
  const d = tamuMeja(); d.isiMeja(MASUK); d.isiMeja({ 'Cari tamu': 'KTV-2612-002 · Sari Ningrum · A2' }); assert.ok(kosongMeja(d)); assert.equal(d.isi(5, 'Pelunasan'), '');
});
test('Meja FO, Google gagal di tengah: Reservasi kembali seperti semula, isian FO tetap ada', () => {
  const d = tamuMeja({ 'Keterangan Deposit': 'SIM A' }), awal = JSON.stringify([...d.rs.sel].sort()); let sekali = true;
  d.rs.gagalDi = (b, k) => sekali && k === d.R('Status Booking') && !(sekali = false); d.isiMeja({ ...MASUK, 'Check-in': true });
  assert.match(d.meja('Keterangan'), /^Cek: gangguan/); assert.equal(JSON.stringify([...d.rs.sel].sort()), awal); assert.equal(d.meja('Pelunasan'), 1000000);
});
test('Meja FO, sedang antre: centang dilepas dan alasannya tertulis', () => {
  const d = tamuMeja(); d.dunia.kunciMacet = true; d.isiMeja({ ...MASUK, 'Check-in': true }); assert.match(d.meja('Keterangan'), /^Cek: /); assert.equal(d.meja('Check-in'), false); assert.equal(d.isi(5, 'Status Booking'), 'Confirmed');
});
test('spreadsheet tanpa tab Meja FO: Permintaan Masuk tetap jalan', () => {
  const d = siap({ tanpaMeja: true }); kirim(d); lengkapi(d, 5); d.centang(5, 'Buat Invoice'); assert.equal(d.dunia.pdf.length, 1);
});
test('Meja FO, tamu diganti sebelum centang selesai: isian tidak masuk ke tamu yang salah', () => {
  const d = tamuMeja(); d.booking(6, { 'ID Booking': 'KTV-2612-002', 'Nama Tamu / Investor': 'Sari Ningrum', 'Jenis Stay': 'Reguler Berbayar', 'Tipe Dipesan': 'Mezzanine', Unit: 'A2', 'Check-in': tgl('2026-12-26'), 'Check-out': tgl('2026-12-27'), 'Status Booking': 'Confirmed', 'Tarif Kamar / Malam': 2000000 });
  d.isiMeja(MASUK); d.mf.tulis(4, 2, 'KTV-2612-002 · Sari Ningrum · A2'); d.isiMeja({ 'Check-in': true });
  assert.match(d.meja('Keterangan'), /^Cek: tamunya baru saja diganti/); assert.equal(d.isi(6, 'Pelunasan'), ''); assert.equal(d.isi(6, 'Status Booking'), 'Confirmed');
});
const duaTamu = (o) => { const d = tamuMeja(o); d.booking(6, { 'ID Booking': 'KTV-2612-002', 'Nama Tamu / Investor': 'Sari Ningrum', 'Jenis Stay': 'Reguler Berbayar', 'Sumber Booking': 'OTS', 'Tipe Dipesan': 'Mezzanine', Unit: 'A2', 'Check-in': tgl('2026-12-26'), 'Check-out': tgl('2026-12-27'), 'Status Booking': 'Confirmed', 'Tarif Kamar / Malam': 2000000 }); return d; };
const CARI2 = 'KTV-2612-002 · Sari Ningrum · A2';
test('Meja FO, langsung dicentang sebelum skrip pencarian jalan: centangnya tidak hilang', () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': CARI2 }); d.tulisMeja('Cari tamu', CARI); d.tulisMeja('Check-in', true); d.jalanMeja('Cari tamu');
  assert.equal(d.meja('Check-in'), true); d.jalanMeja('Check-in'); assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.meja('Check-in'), false);
});
test('Meja FO, skrip centang mendahului skrip pencarian: ditolak dengan alasan yang tetap terbaca, centang kedua berhasil', () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': CARI2, Jaminan: 'KTP' }); d.tulisMeja('Cari tamu', CARI); d.tulisMeja('Check-in', true); d.jalanMeja('Check-in'); d.jalanMeja('Cari tamu');
  assert.match(d.meja('Keterangan'), /^Cek: tamunya baru saja diganti/); assert.equal(d.meja('Check-in'), false); assert.equal(d.isi(5, 'Status Booking'), 'Confirmed'); assert.ok(kosongMeja(d), 'jaminan tamu sebelumnya masih tertinggal');
  d.isiMeja({ 'Check-in': true }); assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.isi(5, 'Keterangan Deposit'), '');
});
test('Meja FO, tamu diganti saat centang masih antre: yang tercatat tetap tamu yang dicentang, isian tamu berikutnya aman', () => {
  const d = duaTamu(); d.isiMeja(MASUK); d.tulisMeja('Check-in', true);
  d.dunia.saatAntre = () => { d.isiMeja({ 'Cari tamu': CARI2, Jaminan: 'SIM C' }); }; d.jalanMeja('Check-in');
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.isi(5, 'Pelunasan'), 1000000); assert.equal(d.isi(6, 'Status Booking'), 'Confirmed'); assert.equal(d.isi(6, 'Pelunasan'), '');
  assert.equal(d.meja('Jaminan'), 'SIM C'); assert.equal(d.meja('Pelunasan'), ''); assert.match(d.meja('Keterangan'), /^Check-in tercatat: Rina Wijaya/);
  d.isiMeja({ 'Check-in': true }); assert.equal(d.isi(6, 'Keterangan Deposit'), 'SIM C');
});
test('Meja FO, centang dua kali beruntun: yang kedua tidak menimpa pesan berhasil', () => {
  const d = tamuMeja(); d.isiMeja({ 'Cari tamu': CARI }); d.tulisMeja('Check-in', true); d.dunia.saatAntre = () => d.jalanMeja('Check-in'); d.jalanMeja('Check-in');
  assert.match(d.meja('Keterangan'), /^Check-in tercatat/); assert.equal(formJadi(d).length, 1);
});
test('Meja FO, tamu yang sama dipilih lagi: isiannya tidak hilang', () => {
  const d = tamuMeja(); d.isiMeja(MASUK); d.isiMeja({ 'Cari tamu': 'KTV-2612-001' }); assert.equal(d.meja('Pelunasan'), 1000000); assert.equal(d.meja('Jaminan'), 'KTP');
});
test('Meja FO, isian yang dikosongkan karena ganti tamu disebutkan', () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': CARI, Jaminan: 'KTP' }); d.isiMeja({ 'Cari tamu': CARI2 }); assert.match(d.meja('Keterangan'), /dikosongkan/); d.isiMeja({ 'Cari tamu': CARI }); assert.equal(d.meja('Keterangan'), '');
});
for (const [ketikan, hasil] of [['001', CARI], ['1', CARI], ['rina', CARI], ['ktv-2612-002', CARI2], ['Ningrum', CARI2]]) test('Meja FO, cari dengan mengetik ' + ketikan, () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': ketikan }); assert.equal(d.meja('Cari tamu'), hasil); assert.equal(d.meja('Keterangan'), ''); d.isiMeja({ 'Check-in': true }); assert.match(d.meja('Keterangan'), /^Check-in tercatat/);
});
test('Meja FO, cari: booking selesai dilewati, kecuali tidak ada yang lain', () => {
  const d = duaTamu(); d.booking(7, { 'ID Booking': 'KTV-2611-002', 'Nama Tamu / Investor': 'Tio Mahendra', Unit: 'B5', 'Status Booking': 'Checked-out' });
  d.isiMeja({ 'Cari tamu': '002' }); assert.equal(d.meja('Cari tamu'), CARI2); d.isiMeja({ 'Cari tamu': 'tio' }); assert.equal(d.meja('Cari tamu'), 'KTV-2611-002 · Tio Mahendra · B5');
});
test('Meja FO, cari: lebih dari satu disebutkan, tidak ada yang cocok ditolak, isian tamu sebelumnya tidak terbawa', () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': CARI, Jaminan: 'KTP' }); d.isiMeja({ 'Cari tamu': 'ri' });
  assert.equal(d.meja('Keterangan'), 'Cek: 2 booking cocok: ' + CARI + ', ' + CARI2 + '. Pilih dari daftar'); assert.ok(kosongMeja(d)); d.isiMeja({ 'Check-in': true }); assert.match(d.meja('Keterangan'), /^Cek: pilih tamunya/);
  d.isiMeja({ 'Cari tamu': 'budi' }); assert.match(d.meja('Keterangan'), /^Cek: tidak ada booking yang cocok/); d.isiMeja({ 'Cari tamu': CARI }); assert.equal(d.meja('Keterangan'), '');
});
test('Meja FO, check-in: form reservasi dibuat sekalian, isinya sudah memuat yang baru diisi FO', () => {
  const d = tamuMeja(); d.isiMeja({ ...MASUK, 'Check-in': true });
  assert.deepEqual(formJadi(d), ['Form Reservasi KTV-2612-001 Rina Wijaya']); assert.equal(d.im(5, 'ID Booking'), 'KTV-2612-001'); assert.equal(d.im(5, 'Nama Tamu'), 'Rina Wijaya'); assert.equal(d.im(5, 'Buat Form'), true); assert.equal(d.im(5, 'Form Reservasi (Doc)'), 'Buka form'); assert.match(d.im(5, 'No. Permintaan'), /^P-/);
  const f = d.bacaForm(5); assert.equal(f.telepon, '081234567890'); assert.match(f.pembayaran, /lunas/i); bersih(d);
});
test('Meja FO, check-in tamu yang sudah ada di Permintaan Masuk: form dibuat di barisnya sendiri', () => {
  const d = sampaiDp({}, { 'Tanggal check-in': '2026-12-26', 'Tanggal check-out': '2026-12-28' }); d.isiMeja({ 'Cari tamu': 'KTV-2612-001', 'Check-in': true });
  assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.equal(d.im(5, 'Buat Form'), true); assert.equal(d.im(6, 'ID Booking'), ''); assert.equal(d.im(6, 'No. Permintaan'), ''); assert.match(d.bacaForm(5).permintaan, /lantai bawah/);
});
test('Meja FO, check-in dengan form yang sudah ada: tidak dibuat dua kali', () => {
  const d = tamuMeja(); d.isiMeja({ 'Cari tamu': CARI, 'Buat Form': true }); assert.equal(d.meja('Keterangan'), 'Rina Wijaya, KTV-2612-001. Form reservasi siap, klik Buka form'); assert.equal(d.isi(5, 'Status Booking'), 'Confirmed');
  d.isiMeja({ 'Check-in': true }); assert.equal(formJadi(d).length, 1); assert.match(d.meja('Keterangan'), /^Check-in tercatat.*Form reservasi sudah dibuat sebelumnya, klik Buka form$/);
});
const adaForm = (o) => { const d = tamuMeja(o); d.isiMeja({ 'Cari tamu': CARI, 'Buat Form': true }); return d; };   // form sudah dibuat, tamunya belum check-in
for (const [n, booking, harus] of [
  ['tanggal check-out', { 'Check-out': tgl('2026-12-28') }, { check_out: 'Senin, 28 Desember 2026', malam: '2 malam' }],
  ['tanggal check-in', { 'Check-in': tgl('2026-12-25') }, { check_in: 'Jumat, 25 Desember 2026', malam: '2 malam' }],
  ['unit', { Unit: 'A2' }, { unit: 'A2' }],
  ['nama tamu', { 'Nama Tamu / Investor': 'Sari Ningrum' }, { nama: 'Sari Ningrum' }],
]) test('Meja FO, check-in setelah ' + n + ' diganti: form baru dibuat sendiri, yang lama tidak diubah', () => {
  const d = adaForm(), lama = d.dokumenDi(5), isiLama = lama.isi; d.booking(5, booking); d.isiMeja({ 'Check-in': true }); const isi = d.bacaForm(5);
  assert.deepEqual(Object.fromEntries(Object.keys(harus).map((x) => [x, isi[x]])), harus); assert.match(d.meja('Keterangan'), /^Check-in tercatat.*\. Form reservasi lama sudah diganti yang baru, klik Buka form$/);
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(formJadi(d).length, 2); assert.equal(lama.isi, isiLama); assert.equal(teksStatus(d, 5), 'Form reservasi siap'); assert.equal(d.im(5, 'Buat Form'), true); assert.equal(d.im(6, 'ID Booking'), ''); bersih(d);
});
test('Meja FO, check-in setelah form diedit FO: form itu tetap dipakai walau nomor HP, pelunasan, dan jumlah tamunya baru diisi', () => {
  const d = adaForm(), lama = d.dokumenDi(5); lama.isi = 'sudah diedit FO'; d.booking(5, { Pax: 4 }); d.isiMeja({ ...MASUK, 'Check-in': true });
  assert.equal(d.dokumenDi(5), lama); assert.equal(lama.isi, 'sudah diedit FO'); assert.equal(formJadi(d).length, 1); assert.match(d.meja('Keterangan'), /Form reservasi sudah dibuat sebelumnya, klik Buka form$/);
});
test('Meja FO, check-in dengan form yang dibuat di Permintaan Masuk: dipakai lagi, atau diganti kalau tanggalnya berubah', () => {
  const siapkan = () => { const d = sampaiDp({}, { 'Tanggal check-in': '2026-12-26', 'Tanggal check-out': '2026-12-28' }); d.centang(5, 'Buat Form'); return d; };
  const d = siapkan(); d.isiMeja({ 'Cari tamu': 'KTV-2612-001', 'Check-in': true }); assert.equal(formJadi(d).length, 1);
  const e = siapkan(); e.booking(5, { 'Check-out': tgl('2026-12-29') }); e.isiMeja({ 'Cari tamu': 'KTV-2612-001', 'Check-in': true }); assert.equal(formJadi(e).length, 2); assert.equal(e.bacaForm(5).malam, '3 malam');
});
test('Meja FO, check-in setelah nama tamu cuma dirapikan spasinya: form tetap dipakai', () => {
  const d = adaForm({ 'Nama Tamu / Investor': 'Rina  Wijaya ' }); d.booking(5, { 'Nama Tamu / Investor': 'Rina Wijaya' }); d.isiMeja({ 'Check-in': true }); assert.equal(formJadi(d).length, 1);
});
test('Meja FO, check-in dengan form buatan skrip versi lama yang tulisannya masih cocok: tetap dipakai', () => {
  const d = adaForm({ 'Nama Tamu / Investor': 'Rina  Wijaya ' }), lama = d.dokumenDi(5); lama.keterangan = null; lama.isi += '\nditambah FO'; d.isiMeja({ 'Check-in': true });
  assert.equal(d.dokumenDi(5), lama); assert.equal(formJadi(d).length, 1); assert.match(d.meja('Keterangan'), /Form reservasi sudah dibuat sebelumnya, klik Buka form$/);
});
for (const [n, awal, booking] of [
  ['tanggal check-out-nya', {}, { 'Check-out': tgl('2026-12-28') }],
  ['tanggal check-in-nya', {}, { 'Check-in': tgl('2026-12-25') }],
  ['unitnya', {}, { Unit: 'A2' }],
  ['unitnya, dari A3a ke A3,', { Unit: 'A3a' }, { Unit: 'A3' }],
  ['nama tamunya', {}, { 'Nama Tamu / Investor': 'Sari Ningrum' }],
]) test('Meja FO, check-in dengan form buatan skrip versi lama, setelah ' + n + ' diganti: form baru dibuat', () => {
  const d = adaForm(awal), lama = d.dokumenDi(5); lama.keterangan = null; d.booking(5, booking); d.isiMeja({ 'Check-in': true });
  assert.notEqual(d.dokumenDi(5), lama); assert.equal(formJadi(d).length, 2); assert.match(d.meja('Keterangan'), /^Check-in tercatat.*sudah diganti yang baru, klik Buka form$/);
});
for (const [n, rusak] of [
  ['ada di tempat sampah', (d, f) => { f.setTrashed(true); }],
  ['sudah dihapus selamanya', (d, f) => { d.docs[f.id] = undefined; }],
  ['link-nya hilang karena tertimpa tulisan', (d) => { d.isiPm(5, { 'Form Reservasi (Doc)': 'Buka form' }); }],
]) test('Meja FO, check-in saat formnya ' + n + ': form baru dibuat', () => {
  const d = adaForm(), lama = d.dokumenDi(5); rusak(d, lama); d.isiMeja({ 'Check-in': true });
  assert.notEqual(d.dokumenDi(5), lama); assert.equal(d.bacaForm(5).kode, 'KTV-2612-001'); assert.match(d.meja('Keterangan'), /^Check-in tercatat.*sudah diganti yang baru, klik Buka form$/);
});
test('Meja FO, form pengganti gagal dibuat: form dengan data lama tidak bisa terbuka lagi, Buat Form menyusulkan yang baru', () => {
  const d = adaForm(); d.booking(5, { 'Check-out': tgl('2026-12-28') }); d.dunia.gagalDoc = 1; d.isiMeja({ 'Check-in': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.match(d.meja('Keterangan'), /^Cek: form belum bisa dibuat.*Check-in tercatat/); assert.equal(d.im(5, 'Form Reservasi (Doc)'), '');
  d.isiMeja({ 'Buat Form': true }); assert.equal(d.bacaForm(5).malam, '2 malam'); assert.match(d.meja('Keterangan'), /Form reservasi siap, klik Buka form$/);
});
test('Meja FO, Buat Form: isian FO ikut tersimpan, dan boleh diulang', () => {
  const d = tamuMeja({ 'Status Booking': 'Checked-in' }); d.isiMeja({ 'Cari tamu': CARI, 'No. HP': '081234567890', 'Buat Form': true }); assert.equal(d.bacaForm(5).telepon, '081234567890'); assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.meja('No. HP'), '');
  d.isiMeja({ 'Buat Form': true }); assert.equal(formJadi(d).length, 2); assert.equal(d.im(6, 'ID Booking'), ''); assert.equal(d.meja('Buat Form'), false);
});
test('Meja FO, check-in saat Google Dokumen gangguan: check-in tetap tercatat, form bisa menyusul', () => {
  const d = tamuMeja(); d.dunia.gagalDoc = 1; d.isiMeja({ ...MASUK, 'Check-in': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.equal(d.meja('Keterangan'), 'Cek: form belum bisa dibuat. Coba centang Buat Form sebentar lagi. Check-in tercatat: Rina Wijaya, KTV-2612-001'); assert.ok(kosongMeja(d)); assert.deepEqual(formJadi(d), []); assert.equal(d.im(5, 'Buat Form'), false);
  d.isiMeja({ 'Buat Form': true }); assert.equal(formJadi(d).length, 1); assert.equal(d.im(6, 'ID Booking'), '');
});
test('Meja FO, check-in saat Permintaan Masuk bermasalah: check-in tetap tercatat dan alasannya tertulis', () => {
  const d = tamuMeja(); d.pm.sel.set('504,1', 'P-2612-999'); d.isiMeja({ 'Cari tamu': CARI, 'Check-in': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-in'); assert.match(d.meja('Keterangan'), /^Cek: Tab Permintaan Masuk penuh.*Check-in tercatat: Rina Wijaya/); assert.equal(d.meja('Check-in'), false);
  const e = tamuMeja(); [5, 6].forEach((b) => e.pm.sel.set(b + ',' + e.M('ID Booking'), 'KTV-2612-001')); e.isiMeja({ 'Cari tamu': CARI, 'Check-in': true }); assert.match(e.meja('Keterangan'), /^Cek: KTV-2612-001 dipakai dua baris.*Check-in tercatat/); assert.deepEqual(formJadi(e), []);
});
test('Meja FO, check-in ditolak, check-out, dan simpan saja: tidak membuat form', () => {
  const d = tamuMeja({ 'Status Booking': 'Checked-in', DP: 2000000 }); d.isiMeja({ 'Cari tamu': CARI, 'Check-in': true }); d.isiMeja({ Jaminan: 'KTP', 'Simpan saja': true }); d.isiMeja({ 'Check-out': true });
  assert.equal(d.isi(5, 'Status Booking'), 'Checked-out'); assert.deepEqual(formJadi(d), []); assert.equal(d.im(5, 'ID Booking'), '');
});
test('Meja FO, pelunasan yang tertulis 0 di Reservasi dianggap belum ada', () => {
  const d = tamuMeja({ Pelunasan: 0 }); d.isiMeja({ ...MASUK, 'Check-in': true }); assert.equal(d.isi(5, 'Pelunasan'), 1000000);
});
test('pasang: tab Meja FO yang tulisannya berubah ketahuan sebelum form dibuat', () => {
  const d = baru(); d.mf.sel.set('23,1', 'Masuk'); assert.throws(() => d.g.ktvPasang(), /Check-in tidak ditemukan di kolom A tab Meja FO/); assert.equal(Object.keys(d.forms).length, 0);
});
test('Meja FO, isian yang diketik selagi centang dikerjakan tidak ikut hilang', () => {
  const d = tamuMeja(); d.isiMeja({ 'Cari tamu': CARI, Jaminan: 'KTP' }); d.tulisMeja('Check-in', true); d.dunia.saatAntre = () => { d.tulisMeja('No. HP', '081234567890'); d.tulisMeja('Jaminan', 'SIM C'); }; d.jalanMeja('Check-in');
  assert.equal(d.isi(5, 'Keterangan Deposit'), 'KTP'); assert.equal(d.meja('No. HP'), '081234567890'); assert.equal(d.meja('Jaminan'), 'SIM C');
});
test('Meja FO, hasil centang yang baru tertulis tidak terhapus oleh pencarian tamu berikutnya', () => {
  const d = duaTamu(); d.isiMeja({ 'Cari tamu': CARI }); let sekali = true;
  d.mf.gagalDi = (b, k) => { if (sekali && b === 4 && d.meja('Cari tamu') === '002') { sekali = false; d.tulisMeja('Keterangan', 'Check-in tercatat: Rina Wijaya'); } return false; };
  d.isiMeja({ 'Cari tamu': '002' }); assert.equal(d.meja('Cari tamu'), CARI2); assert.equal(d.meja('Keterangan'), 'Check-in tercatat: Rina Wijaya');
});
test('Meja FO, kotak cari diganti lagi selagi skrip masih mencari: pilihan terakhir tidak ditimpa', () => {
  const d = duaTamu(), cari = d.g.cariTamu_; d.g.cariTamu_ = (...a) => { const hasil = cari(...a); d.g.cariTamu_ = cari; d.isiMeja({ 'Cari tamu': CARI, Jaminan: 'KTP' }); return hasil; };
  d.isiMeja({ 'Cari tamu': '002' }); assert.equal(d.meja('Cari tamu'), CARI); assert.equal(d.meja('Jaminan'), 'KTP'); d.isiMeja({ 'Check-in': true }); assert.equal(d.isi(5, 'Keterangan Deposit'), 'KTP');
});
