// Memeriksa panduan.html di browser: tidak melebar, tidak ada galat, kode dan tombol salinnya benar.
// Perlu Playwright. Jalankan bangun.py dulu. Tangkapan layar disimpan di folder sementara.
'use strict';
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const tiruan = require('../tes/tiruan.js');

const form = path.join(__dirname, '..');
const baca = (nama) => fs.readFileSync(path.join(form, nama), 'utf8');
const kode = baca('Kode.gs').replace('ISI_ID_SPREADSHEET', baca('id-sheet.txt').trim()).replace('ISI_ID_TEMPLAT', baca('id-templat.txt').trim());
const halaman = baca('panduan.html');
const foto = fs.mkdtempSync(path.join(os.tmpdir(), 'panduan-'));
let gagal = 0;
const lapor = (nama, benar, catatan = '') => { if (!benar) gagal++; console.log(benar ? 'benar ' : 'SALAH ', nama, catatan); };

(async () => {
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(halaman); }).listen(0);
  const alamat = 'http://localhost:' + server.address().port;
  const browser = await chromium.launch();

  for (const [nama, width, height, colorScheme] of [['lebar', 1280, 900, 'light'], ['panel', 720, 900, 'light'], ['hp', 390, 844, 'light'], ['gelap', 1280, 900, 'dark']]) {
    const c = await browser.newContext({ viewport: { width, height }, colorScheme });
    const p = await c.newPage(); const galat = [];
    p.on('pageerror', (e) => galat.push(e.message));
    await p.goto(alamat); await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(foto, nama + '.png'), fullPage: true });
    lapor(nama + ': tidak melebar', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    lapor(nama + ': tanpa galat', !galat.length, galat.join(' | '));
    lapor(nama + ': kodenya utuh', (await p.evaluate(() => document.getElementById('isi-kode').textContent)) === kode);
    await c.close();
  }

  for (const id of ['salin-atas', 'salin-bawah']) {
    const c = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await c.newPage(); await p.goto(alamat); await p.click('#' + id); await p.waitForTimeout(200);
    lapor(id + ': tersalin utuh', (await p.evaluate(() => navigator.clipboard.readText())) === kode, await p.textContent('#' + id));
    await c.close();
  }

  const c = await browser.newContext(); const p = await c.newPage(); await p.goto(alamat);

  // Gambar tabel harus memakai huruf kolom yang sama dengan spreadsheet
  const { HM, HR } = tiruan.buat({ kodeGs: path.join(form, 'Kode.gs') });
  const huruf = (n) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);
  const kolom = await p.evaluate(() => [...document.querySelectorAll('.lembar')].flatMap((l) => {
    const h = [...l.querySelectorAll(':scope > i')].slice(1, 4), j = [...l.querySelectorAll(':scope > b')];
    return j.map((b, i) => h[i].textContent + ' ' + b.textContent);
  }));
  const FO = ['Form Reservasi', 'ID Booking', 'Nama Tamu'];   // tiga kolom pertama tab FO Hari Ini
  const benar = new Set([HM, HR, FO].flatMap((tab) => tab.map((n, i) => huruf(i + 1) + ' ' + n)));
  lapor(kolom.length + ' huruf kolom di gambar cocok', kolom.length > 0 && kolom.every((k) => benar.has(k)), kolom.filter((k) => !benar.has(k)).join(', '));

  // Nomor gambar yang disebut di tulisan harus cocok dengan urutannya
  const sebutan = await p.evaluate(() => {
    const semua = [...document.querySelectorAll('ol.gambar > li')];
    return [...document.querySelectorAll('a[data-ke]')].map((a) => {
      const l = [...document.getElementById(a.dataset.ke).querySelectorAll('ol.gambar > li')];
      return [a.textContent, 'gambar nomor ' + (semua.indexOf(l[0]) + 1) + ' sampai ' + (semua.indexOf(l[l.length - 1]) + 1)];
    });
  });
  lapor('nomor gambar yang disebut cocok', sebutan.length > 0 && sebutan.every(([a, b]) => a === b), sebutan.map((x) => x.join(' | ')).join(', '));

  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('ditolak')); });
  await p.click('#salin-atas'); await p.waitForTimeout(200);
  lapor('salin ditolak browser: kodenya terpilih', /Ctrl\+C/.test(await p.textContent('#salin-atas')) && (await p.evaluate(() => getSelection().toString().length)) > 28000);

  await browser.close(); server.close();
  console.log('tangkapan layar:', foto);
  process.exitCode = gagal ? 1 : 0;
})();
