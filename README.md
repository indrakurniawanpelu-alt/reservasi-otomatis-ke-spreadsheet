# reservasi-otomatis-ke-spreadsheet

Form pemesanan untuk Kebon Tuwuh Villa. Tamu mengisi Google Form, booking tercatat sendiri di Google Sheets, dan front office tinggal mencetak invoice, nota DP, serta form reservasi untuk check-in.

1. Tamu mengirim form. Datanya masuk ke tab Permintaan Masuk.
2. Front office memilih unit, mengisi tarif, lalu mencentang **Buat Invoice**. PDF invoice DP jadi.
3. Setelah DP masuk, front office mengisi DP lalu mencentang **DP Diterima**. Booking tercatat di tab Reservasi dan PDF nota DP jadi, ukurannya setengah A4.
   Untuk kamar dari hak freestay investor, front office memilih nama investornya lalu mencentang **Catat Freestay**. Booking tercatat atas nama tamu yang menginap, dan hak investornya terpotong.
   Untuk tamu Booking.com dan OTA lain, front office memilih nama OTA-nya lalu mencentang **Catat OTA**. Booking tercatat tanpa invoice, DP, dan nota. Kalau bookingnya sudah diketik di tab Reservasi, barisnya disambungkan ke booking itu. Pelunasannya diisi front office di tab Meja FO.
4. Saat tamu check-in, front office membuka tab Meja FO, memilih tamunya dari nama atau tiga angka ID booking, lalu mengisi jaminan dan pelunasan. Setelah **Check-in** dicentang, tab Reservasi terisi dan form reservasinya dibuat. Hasilnya Google Doc dua halaman yang sudah terisi dan masih bisa diedit. Halaman depan berisi data tamu. Halaman belakang berisi tempat kosong untuk KTP, aturan menginap, dan tempat tanda tangan.
5. Front office mengklik **Buka form** di tab yang sama, lalu mencetaknya bolak-balik. KTP di-scan di printer langsung ke halaman belakangnya, lalu tamu tanda tangan.
6. Saat tamu pulang, front office memilih tamunya lagi di Meja FO, lalu mencentang **Check-out**. Skrip menolak kalau masih ada sisa tagihan, dan mengingatkan jaminan yang harus dikembalikan.

Kalau harga tiap malamnya berbeda, tarifnya diketik lengkap, misalnya `=(700000+900000)/2`. Tab Pendapatan Harian memecahnya lagi per tanggal, jadi harga per kamar per malam sama dengan PMS, dan Rekap Bulanan mengikuti harga itu.

Form tamu lain bisa dibuka dari tab FO Hari Ini, atau dicari dari ID booking dan nama tamu di kotak kuning paling atas tab Permintaan Masuk. Form juga bisa dibuat sebelum check-in atau dibuat ulang lewat centang **Buat Form**. Form yang dibuat lebih dulu dipakai lagi saat check-in, jadi suntingan front office tidak hilang. Kalau nama, unit, atau tanggalnya sudah berubah, **Check-in** menggantinya dengan form baru.

**Status:** dipakai di spreadsheet sehari-hari sejak 28 Desember 2026. Invoice, nota DP, form reservasi, dan Catat OTA untuk booking yang sudah diketik di tab Reservasi sudah berhasil dipakai di sana. Centang Buat Form di tab Meja FO dipakai sejak 29 Desember 2026, dan tab Pendapatan Harian sejak 30 Desember 2026. Yang belum dipastikan di Google sungguhan: Check-in, Check-out, dan Simpan saja di tab itu, penggantian form saat check-in, Catat Freestay, Catat OTA untuk booking yang belum ada di tab Reservasi, dan mencentang dari aplikasi HP. Cetak di printernya juga belum dicoba. Meja FO punya satu kotak Cari tamu, jadi dipakai bergantian.

**KTP** tidak diminta lewat form dan tidak disimpan di spreadsheet atau Drive. Salinannya hanya ada di kertas form.

**Printer:** langkah cetak di panduan dibuat untuk Brother DCP-T430W yang dipakai front office. Kertasnya masuk lewat [lubang belakang](https://support.brother.com/g/s/id/htmldoc/mfc/cv_dcpt430dw/ase/html/GUID-57C0966C-918B-46CF-ADDC-4FA2888BB473_1.html), satu lembar, sisi yang dicetak menghadap ke atas. KTP ditaruh di [pojok kiri atas kaca](https://support.brother.com/g/s/id/htmldoc/mfc/cv_dcpt430dw/ase/html/GUID-BD92EF54-B4B6-4320-A7B6-0232FE30572A_1.html). Ujung kertas yang masuk duluan dan arah KTP-nya belum dicoba di printer itu.

## Isi

| Lokasi | Isi |
|---|---|
| `form-pemesanan/Kode.gs` | Skrip Google Apps Script |
| `form-pemesanan/rumus-cari.md` | Rumus untuk menemukan form reservasi: link di tab FO Hari Ini dan kotak Cari ID booking di tab Permintaan Masuk |
| `form-pemesanan/rumus-meja.md` | Letak isian dan rumus di tab Meja FO |
| `form-pemesanan/rumus-harian.md` | Rumus tab Pendapatan Harian: pendapatan kamar per tanggal dengan harga asli tiap malam |
| `form-pemesanan/templat-form/` | Pembuat contoh kosong form reservasi, jadi file Word yang diunggah ke Google Drive |
| `form-pemesanan/tes/` | Tes otomatis, jalan tanpa akun Google |
| `form-pemesanan/panduan/` | Sumber dua panduan bergambar: `templat.html` untuk memasang dan memakai, `fo.html` buku yang dipelajari front office |
| `website/` | Website satu halaman, buka `index.html` |

## Memasang skrip

1. Buat contoh kosong form reservasi: jalankan `python3 form-pemesanan/templat-form/buat.py`, unggah `templat-form-reservasi.docx` ke Google Drive, buka, lalu simpan sebagai Google Dokumen.
2. Buka [script.new](https://script.new), hapus isinya, lalu tempel seluruh isi `Kode.gs`.
3. Ganti `ISI_ID_SPREADSHEET` dengan ID spreadsheet dan `ISI_ID_TEMPLAT` dengan ID dokumen tadi. ID adalah bagian alamatnya di antara `/d/` dan `/edit`.
4. Simpan, pilih `ktvPasang`, klik Jalankan, lalu beri izin. Selesai kalau log menulis SIAP. Link form untuk tamu tertulis di tab Permintaan Masuk, sel I3.

Nama tab dan judul kolom di spreadsheet harus sama dengan yang tertulis di bagian atas `Kode.gs`.

`ktvPasang` menyalin contoh kosong itu satu kali ke folder form reservasi. Salinannya jadi templat yang dipakai seterusnya, dan aturan menginap diubah di sana. Link-nya tertulis tepat di atas kolom Form Reservasi (Doc). Tulisan seperti `{{nama}}` di templat diganti data tamu, jadi jangan diubah.

Untuk memperbarui skrip yang sudah terpasang, buka proyek yang sama, tempel kode yang baru, lalu jalankan `ktvPasang` sekali lagi. Form dan link-nya tetap sama, dan pertanyaan baru ditambahkan sendiri. Kalau kode barunya memakai kolom baru, tambahkan dulu kolomnya di spreadsheet. Catat OTA membutuhkan dua kolom di tab Permintaan Masuk: Nama OTA berisi daftar pilihan, dan Catat OTA berisi kotak centang. Meja FO membutuhkan satu tab dengan nama itu, yang isinya dicatat di `form-pemesanan/rumus-meja.md`. Tanpa tab itu, bagian lain tetap jalan.

Untuk berpindah ke spreadsheet lain, misalnya dari salinan uji coba ke yang dipakai sehari-hari, salin tab Permintaan Masuk, Invoice DP, Nota DP, dan Meja FO ke sana dengan nama yang persis sama, lalu kosongkan baris tamunya. Tulis link form yang sudah dibagikan di sel I3, ganti ID spreadsheet di kode, lalu jalankan `ktvPasang` di proyek yang sama. Form dan link-nya tetap, dan jawaban lama tidak ditarik lagi. Kotak Cari ID booking ikut tersalin, tetapi angka gid di rumusnya perlu diganti. Kolom Form Reservasi di tab FO Hari Ini dipasang sendiri. Rumus keduanya ada di `form-pemesanan/rumus-cari.md`. Tab Pendapatan Harian dipasang dengan rumus di `form-pemesanan/rumus-harian.md`.

Untuk memindahkannya ke akun Google lain, jalankan `ktvLepas` dulu di proyek yang lama, lalu pasang dari awal di akun yang baru. Akun itu harus bisa mengedit spreadsheet-nya dan membuka contoh kosong form reservasi. Form dan link-nya baru, sedangkan data di spreadsheet tetap. `ktvPasang` menolak dijalankan selama skrip lama masih aktif, supaya satu centang tidak diproses dua kali.

## Mengubah dan menguji

```sh
node --test form-pemesanan/tes/uji.js     # tes skrip
python3 form-pemesanan/tes/mutasi.py      # merusak skrip dengan sengaja, memastikan tesnya sadar

echo 'ID_SPREADSHEET' > form-pemesanan/id-sheet.txt
echo 'ID_CONTOH_FORM' > form-pemesanan/id-templat.txt
echo 'ID_PROYEK_SKRIP' > form-pemesanan/id-skrip.txt   # boleh dilewati
python3 form-pemesanan/panduan/bangun.py  # membuat panduan.html dan panduan-fo.html di form-pemesanan/, perlu Pillow
node form-pemesanan/panduan/cek.js        # memeriksa halaman panduan, perlu Playwright
node form-pemesanan/panduan/cetak-fo.js   # memeriksa buku front office, lalu membuat panduan-fo.pdf ukuran A5

python3 form-pemesanan/templat-form/buat.py   # membuat contoh kosong form reservasi, perlu python-docx dan Pillow
```

Buku front office mengambil sebagian besar gambarnya dari `templat.html`. Kalau langkahnya berubah, ubah di sana, periksa kalimat di `fo.html`, lalu jalankan tiga perintah panduan di atas.

## Jangan disimpan di sini

Repo ini publik. ID dan link spreadsheet, ID proyek skrip, nama tamu dan investor, nomor HP, salinan KTP, dan nomor rekening tidak boleh masuk. `id-sheet.txt`, `id-templat.txt`, `id-skrip.txt`, dan `panduan.html` memuat ID, jadi keempatnya sudah diabaikan git.
