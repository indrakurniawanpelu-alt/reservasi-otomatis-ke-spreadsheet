# reservasi-otomatis-ke-spreadsheet

Form pemesanan untuk Kebon Tuwuh Villa. Tamu mengisi Google Form, front office tinggal mencetak invoice dan nota DP, lalu booking tercatat sendiri di Google Sheets.

1. Tamu mengirim form. Datanya masuk ke tab Permintaan Masuk.
2. Front office memilih unit, mengisi tarif, lalu mencentang **Buat Invoice**. PDF invoice DP jadi.
3. Setelah DP masuk, front office mengisi DP lalu mencentang **DP Diterima**. Booking tercatat di tab Reservasi dan PDF nota DP jadi.

**Status:** masih uji coba. Alur dari form sampai nota sudah dicoba di Google sungguhan pada 27 Desember 2026, di salinan spreadsheet, dan berhasil. Spreadsheet yang dipakai sehari-hari belum disambungkan.

Investor yang memakai hak freestay belum bisa lewat alur ini, karena skrip menolak tarif 0. Bookingnya dicatat langsung di tab Reservasi.

## Isi

| Lokasi | Isi |
|---|---|
| `form-pemesanan/Kode.gs` | Skrip Google Apps Script |
| `form-pemesanan/tes/` | Tes otomatis, jalan tanpa akun Google |
| `form-pemesanan/panduan/` | Sumber halaman panduan pasang yang bergambar |
| `website/` | Website satu halaman, buka `index.html` |

## Memasang skrip

1. Buka [script.new](https://script.new), hapus isinya, lalu tempel seluruh isi `Kode.gs`.
2. Ganti `ISI_ID_SPREADSHEET` dengan ID spreadsheet, yaitu bagian alamatnya di antara `/d/` dan `/edit`.
3. Simpan, pilih `ktvPasang`, klik Jalankan, lalu beri izin. Selesai kalau log menulis SIAP.

Nama tab dan judul kolom di spreadsheet harus sama dengan yang tertulis di bagian atas `Kode.gs`.

## Mengubah dan menguji

```sh
node --test form-pemesanan/tes/uji.js     # tes skrip
python3 form-pemesanan/tes/mutasi.py      # merusak skrip dengan sengaja, memastikan tesnya sadar

echo 'ID_SPREADSHEET' > form-pemesanan/id-sheet.txt
python3 form-pemesanan/panduan/bangun.py  # membuat form-pemesanan/panduan.html, perlu Pillow
node form-pemesanan/panduan/cek.js        # memeriksa halamannya, perlu Playwright
```

## Jangan disimpan di sini

Repo ini publik. ID dan link spreadsheet, nama tamu, nomor HP tamu, dan nomor rekening tidak boleh masuk. `id-sheet.txt` dan `panduan.html` memuat ID, jadi keduanya sudah diabaikan git.
