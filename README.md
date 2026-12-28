# reservasi-otomatis-ke-spreadsheet

Form pemesanan untuk Kebon Tuwuh Villa. Tamu mengisi Google Form, booking tercatat sendiri di Google Sheets, dan front office tinggal mencetak invoice, nota DP, serta form reservasi untuk check-in.

1. Tamu mengirim form. Datanya masuk ke tab Permintaan Masuk.
2. Front office memilih unit, mengisi tarif, lalu mencentang **Buat Invoice**. PDF invoice DP jadi.
3. Setelah DP masuk, front office mengisi DP lalu mencentang **DP Diterima**. Booking tercatat di tab Reservasi dan PDF nota DP jadi, ukurannya setengah A4.
   Untuk kamar dari hak freestay investor, front office memilih nama investornya lalu mencentang **Catat Freestay**. Booking tercatat atas nama tamu yang menginap, dan hak investornya terpotong.
   Untuk tamu Booking.com dan OTA lain, front office memilih nama OTA-nya lalu mencentang **Catat OTA**. Booking tercatat tanpa invoice, DP, dan nota. Kalau bookingnya sudah diketik di tab Reservasi, barisnya disambungkan ke booking itu. Pelunasannya tetap diisi front office di tab Reservasi.
4. Front office mencentang **Buat Form**. Hasilnya Google Doc dua halaman yang sudah terisi dan masih bisa diedit. Halaman depan berisi data tamu. Halaman belakang berisi tempat kosong untuk KTP, aturan menginap, dan tempat tanda tangan.
5. Saat tamu check-in, front office membuka tab FO Hari Ini, mengklik **Buka form** di baris tamunya, lalu mencetaknya bolak-balik. Form tamu lain bisa dicari dari ID booking atau nama tamu di kotak kuning paling atas tab Permintaan Masuk. KTP di-scan di printer langsung ke halaman belakangnya, lalu tamu tanda tangan.

**Status:** dipakai di spreadsheet sehari-hari sejak 28 Desember 2026. Satu booking percobaan di sana sudah lengkap sampai nota DP dan form reservasi dua halaman. Yang belum dicoba di Google sungguhan: Catat Freestay, Catat OTA, Buat Form untuk booking yang ID-nya diketik front office, dan mencentang dari aplikasi HP. Cetak di printernya juga belum dicoba.

**KTP** tidak diminta lewat form dan tidak disimpan di spreadsheet atau Drive. Salinannya hanya ada di kertas form.

**Printer:** langkah cetak di panduan dibuat untuk Brother DCP-T430W yang dipakai front office. Kertasnya masuk lewat [lubang belakang](https://support.brother.com/g/s/id/htmldoc/mfc/cv_dcpt430dw/ase/html/GUID-57C0966C-918B-46CF-ADDC-4FA2888BB473_1.html), satu lembar, sisi yang dicetak menghadap ke atas. KTP ditaruh di [pojok kiri atas kaca](https://support.brother.com/g/s/id/htmldoc/mfc/cv_dcpt430dw/ase/html/GUID-BD92EF54-B4B6-4320-A7B6-0232FE30572A_1.html). Ujung kertas yang masuk duluan dan arah KTP-nya belum dicoba di printer itu.

## Isi

| Lokasi | Isi |
|---|---|
| `form-pemesanan/Kode.gs` | Skrip Google Apps Script |
| `form-pemesanan/rumus-cari.md` | Rumus untuk menemukan form reservasi: link di tab FO Hari Ini dan kotak Cari ID booking di tab Permintaan Masuk |
| `form-pemesanan/templat-form/` | Pembuat contoh kosong form reservasi, jadi file Word yang diunggah ke Google Drive |
| `form-pemesanan/tes/` | Tes otomatis, jalan tanpa akun Google |
| `form-pemesanan/panduan/` | Sumber halaman panduan pasang dan pakai yang bergambar |
| `website/` | Website satu halaman, buka `index.html` |

## Memasang skrip

1. Buat contoh kosong form reservasi: jalankan `python3 form-pemesanan/templat-form/buat.py`, unggah `templat-form-reservasi.docx` ke Google Drive, buka, lalu simpan sebagai Google Dokumen.
2. Buka [script.new](https://script.new), hapus isinya, lalu tempel seluruh isi `Kode.gs`.
3. Ganti `ISI_ID_SPREADSHEET` dengan ID spreadsheet dan `ISI_ID_TEMPLAT` dengan ID dokumen tadi. ID adalah bagian alamatnya di antara `/d/` dan `/edit`.
4. Simpan, pilih `ktvPasang`, klik Jalankan, lalu beri izin. Selesai kalau log menulis SIAP. Link form untuk tamu tertulis di tab Permintaan Masuk, sel I3.

Nama tab dan judul kolom di spreadsheet harus sama dengan yang tertulis di bagian atas `Kode.gs`.

`ktvPasang` menyalin contoh kosong itu satu kali ke folder form reservasi. Salinannya jadi templat yang dipakai seterusnya, dan aturan menginap diubah di sana. Link-nya tertulis tepat di atas kolom Form Reservasi (Doc). Tulisan seperti `{{nama}}` di templat diganti data tamu, jadi jangan diubah.

Untuk memperbarui skrip yang sudah terpasang, buka proyek yang sama, tempel kode yang baru, lalu jalankan `ktvPasang` sekali lagi. Form dan link-nya tetap sama, dan pertanyaan baru ditambahkan sendiri. Kalau kode barunya memakai kolom baru, tambahkan dulu kolomnya di spreadsheet. Catat OTA membutuhkan dua kolom di tab Permintaan Masuk: Nama OTA berisi daftar pilihan, dan Catat OTA berisi kotak centang.

Untuk berpindah ke spreadsheet lain, misalnya dari salinan uji coba ke yang dipakai sehari-hari, salin tab Permintaan Masuk, Invoice DP, dan Nota DP ke sana dengan nama yang persis sama, lalu kosongkan baris tamunya. Tulis link form yang sudah dibagikan di sel I3, ganti ID spreadsheet di kode, lalu jalankan `ktvPasang` di proyek yang sama. Form dan link-nya tetap, dan jawaban lama tidak ditarik lagi. Kotak Cari ID booking ikut tersalin, tetapi angka gid di rumusnya perlu diganti. Kolom Form Reservasi di tab FO Hari Ini dipasang sendiri. Rumus keduanya ada di `form-pemesanan/rumus-cari.md`.

Untuk memindahkannya ke akun Google lain, jalankan `ktvLepas` dulu di proyek yang lama, lalu pasang dari awal di akun yang baru. Akun itu harus bisa mengedit spreadsheet-nya dan membuka contoh kosong form reservasi. Form dan link-nya baru, sedangkan data di spreadsheet tetap. `ktvPasang` menolak dijalankan selama skrip lama masih aktif, supaya satu centang tidak diproses dua kali.

## Mengubah dan menguji

```sh
node --test form-pemesanan/tes/uji.js     # tes skrip
python3 form-pemesanan/tes/mutasi.py      # merusak skrip dengan sengaja, memastikan tesnya sadar

echo 'ID_SPREADSHEET' > form-pemesanan/id-sheet.txt
echo 'ID_CONTOH_FORM' > form-pemesanan/id-templat.txt
echo 'ID_PROYEK_SKRIP' > form-pemesanan/id-skrip.txt   # boleh dilewati
python3 form-pemesanan/panduan/bangun.py  # membuat form-pemesanan/panduan.html, perlu Pillow
node form-pemesanan/panduan/cek.js        # memeriksa halamannya, perlu Playwright

python3 form-pemesanan/templat-form/buat.py   # membuat contoh kosong form reservasi, perlu python-docx dan Pillow
```

## Jangan disimpan di sini

Repo ini publik. ID dan link spreadsheet, ID proyek skrip, nama tamu dan investor, nomor HP, salinan KTP, dan nomor rekening tidak boleh masuk. `id-sheet.txt`, `id-templat.txt`, `id-skrip.txt`, dan `panduan.html` memuat ID, jadi keempatnya sudah diabaikan git.
