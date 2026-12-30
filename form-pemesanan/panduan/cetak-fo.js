// Memeriksa buku panduan FO (panduan-fo.html), lalu membuat panduan-fo.pdf ukuran A5.
// Perlu Playwright. Jalankan bangun.py dulu.
'use strict';
const fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const tiruan = require('../tes/tiruan.js');

const form = path.join(__dirname, '..');
const baca = (nama) => fs.readFileSync(path.join(form, nama), 'utf8');
const halaman = baca('panduan-fo.html'), kode = baca('Kode.gs');
let gagal = 0;
const lapor = (nama, benar, catatan = '') => { if (!benar) gagal++; console.log(benar ? 'benar ' : 'SALAH ', nama, catatan); };
const bersih = (x) => JSON.parse(JSON.stringify(x).replace(/\u2060/g, ''));   // penahan potongan kata dari bangun.py
const huruf = (n) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);

(async () => {
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(halaman); }).listen(0);
  const alamat = 'http://localhost:' + server.address().port, browser = await chromium.launch();
  for (const width of [360, 720, 1280]) {
    const p = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage(), galat = [];
    p.on('pageerror', (e) => galat.push(e.message)); await p.goto(alamat); await p.evaluate(() => document.fonts.ready);
    lapor('lebar ' + width + ': tidak melebar, tanpa galat', !galat.length && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), galat.join(' | '));
  }

  const p = await (await browser.newContext({ viewport: { width: 559, height: 794 } })).newPage(); await p.goto(alamat);

  // Huruf kolom di gambar dan tulisan harus sama dengan spreadsheet
  const { HM, HR } = tiruan.buat({ kodeGs: path.join(form, 'Kode.gs') });
  const kolom = bersih(await p.evaluate(() => [...document.querySelectorAll('.lembar')].flatMap((l) => {
    const h = [...l.querySelectorAll(':scope > i')].slice(1, 4);
    return [...l.querySelectorAll(':scope > b')].map((b, i) => h[i].textContent + ' ' + b.textContent);
  })));
  const FO = ['Form Reservasi', 'ID Booking', 'Nama Tamu', 'Unit'], KAMAR = ['Unit', 'Tipe', 'Status hari ini', ...Array.from({ length: 31 }, (x, i) => String(i + 1))];
  const HARIAN = ['Tanggal', 'Kamar Berbayar', 'Pendapatan Kamar', '', 'Tanggal', 'Kamar', 'Nama Tamu', 'Sumber', 'Harga Malam Itu', 'ID Booking', 'Catatan'];   // rumus-harian.md
  const benar = new Set([HM, HR, FO, KAMAR, HARIAN].flatMap((tab) => tab.map((n, i) => huruf(i + 1) + ' ' + n)));
  lapor(kolom.length + ' huruf kolom di gambar cocok', kolom.length > 0 && kolom.every((k) => benar.has(k)), kolom.filter((k) => !benar.has(k)).join(', '));
  const [disebut, tanpaTanda] = bersih(await p.evaluate(() => {
    const semua = [...document.querySelectorAll('u[data-k]')].map((u) => [u.textContent, u.dataset.k]), salinan = document.querySelector('main').cloneNode(true);
    salinan.querySelectorAll('u[data-k]').forEach((u) => { u.textContent = ''; });
    return [semua, salinan.textContent.match(/kolom [A-Z]{1,2}\b|\([A-Z]{1,2}\)/g) || []];
  }));
  const meleset = disebut.filter(([h, n]) => HR.findIndex((x, i) => huruf(i + 1) === h && x === n) < 0);
  lapor(disebut.length + ' huruf kolom di tulisan cocok', disebut.length > 0 && !meleset.length && !tanpaTanda.length, [...meleset, ...tanpaTanda].join(' | '));

  // Tiap gambar harus beda, dan tiap gambar punya keterangan untuk pembaca layar
  const gambar = await p.evaluate(() => [...document.querySelectorAll('.layar')].map((l) => l.closest('.hal').id + ': ' + (l.getAttribute('aria-label') || '')));
  const tulisan = gambar.map((g) => g.slice(g.indexOf(': ') + 2)), kembar = gambar.filter((g, i) => !tulisan[i] || tulisan.indexOf(tulisan[i]) !== i);
  lapor(gambar.length + ' gambar, tidak ada yang kembar', gambar.length > 0 && !kembar.length, kembar.join(' | '));

  // Pesan yang dijelaskan harus benar-benar ada di kode, nomor halaman harus benar
  const kodeJadi = kode.replace(/' \+ KOLOM_PERMINTAAN\.(\w+) \+ '/g, (m, n) => kode.match(new RegExp('\\b' + n + ": '([^']+)'"))[1]);
  const pesan = bersih(await p.evaluate(() => [...document.querySelectorAll('.pesan td:first-child')].map((t) => t.textContent)));
  const hilang = pesan.flatMap((t) => t.split('…')).map((t) => t.trim()).filter((t) => t && !kodeJadi.includes(t.replace(/^, /, '')));
  lapor(pesan.length + ' pesan ada di kode', pesan.length > 0 && !hilang.length, hilang.join(' | '));
  const salah = await p.evaluate(() => { const h = [...document.querySelectorAll('.hal')].map((x) => x.id); return [...document.querySelectorAll('.daftar a')].filter((a) => h.indexOf(a.hash.slice(1)) + 1 !== Number(a.querySelector('b').textContent)).map((a) => a.textContent); });
  lapor('nomor halaman di daftar cocok', !salah.length, salah.join(', '));

  // Cetak: isi tiap halaman harus muat di satu lembar A5
  await p.emulateMedia({ media: 'print' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const ukuran = await p.evaluate(() => [...document.querySelectorAll('.hal')].map((h) => {
    const kaki = h.querySelector('.kaki'), isi = [...h.children].filter((x) => x !== kaki), akhir = Math.max(...isi.map((x) => x.getBoundingClientRect().bottom));
    return [h.id, Math.round((kaki ? kaki.getBoundingClientRect().bottom : h.getBoundingClientRect().bottom) - akhir), h.scrollHeight - h.clientHeight];
  }));
  lapor('semua halaman muat', ukuran.every(([, , lebih]) => lebih <= 0), ukuran.map(([n, sisa, lebih]) => n + ':' + (lebih > 0 ? 'LEBIH ' + lebih : sisa)).join('  '));
  const pdf = await p.pdf({ path: path.join(form, 'panduan-fo.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  const lembar = (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  lapor('PDF ' + lembar + ' halaman, ' + Math.round(pdf.length / 1024) + ' KB', lembar === ukuran.length);
  await browser.close(); server.close(); process.exitCode = gagal ? 1 : 0;
})();
