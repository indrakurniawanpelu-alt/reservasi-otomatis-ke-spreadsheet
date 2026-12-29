# Rumus di tab Meja FO

Tab Meja FO dipakai front office untuk check-in dan check-out. `Kode.gs` hanya membaca tulisan di kolom A dan isian di kolom B. Data tamunya sendiri muncul dari rumus di bawah ini, yang dicatat di sini supaya bisa dipasang lagi kalau terhapus. Pemisah rumusnya titik koma, sesuai spreadsheet dengan pengaturan lokal Indonesia.

## Letaknya

| Baris | Isi |
|---|---|
| 4 | Cari tamu. B4 kotak kuning dengan daftar pilihan dari D4:D501. Tulisan di luar daftar tetap diterima, dan format selnya teks biasa, supaya `027` bisa diketik |
| 5 | Keterangan. B5:C5 digabung dan diisi skrip. Merah kalau diawali `Cek`, hijau kalau berhasil |
| 8 sampai 15 | Data tamu: Nama, Unit, Menginap, Status, Total tagihan, Sudah dibayar, Sisa tagihan, Form reservasi |
| 18 sampai 21 | Kotak kuning di kolom B: No. HP, Jaminan, Pelunasan, Metode Pelunasan. Kolom C menunjukkan yang sudah tercatat |
| 23 sampai 26 | Kotak centang di kolom B: Check-in, Check-out, Simpan saja, Buat Form |

Tulisan di kolom A untuk baris 4, 5, 18 sampai 21, dan 23 sampai 26 harus persis sama dengan yang tertulis di `MEJA` di `Kode.gs`. Barisnya boleh pindah, tulisannya jangan diubah. Kolom D dan E disembunyikan.

## Rumus

E4 mencari baris tamu yang dipilih. Hasilnya 0 kalau belum ada yang dipilih:

```
=IFNA(MATCH(REGEXEXTRACT(TRIM($B$4&"");"^KTV-\d{4}-\d+");Reservasi!$A$5:$A$502;0);0)
```

D4 membuat daftar pilihan, yaitu booking Confirmed dan Checked-in, urut tanggal check-in:

```
=ARRAYFORMULA(LET(id;Reservasi!$A$5:$A$502;st;Reservasi!$P$5:$P$502;ci;Reservasi!$L$5:$L$502;ok;(id<>"")*(Reservasi!$C$5:$C$502<>"")*((st="Confirmed")+(st="Checked-in"));IFNA(SORT(FILTER(id&" · "&Reservasi!$C$5:$C$502&" · "&Reservasi!$K$5:$K$502;ok);FILTER(ci;ok);TRUE);"")))
```

Data tamu memakai pola yang sama. Ganti huruf `C` dengan kolom di tabel:

```
=IF($E$4=0;"";INDEX(Reservasi!$C$5:$C$502;$E$4))
```

| Sel | Tulisan | Kolom | Judul kolom di Reservasi |
|---|---|---|---|
| B8 | Nama | C | Nama Tamu / Investor |
| B9 | Unit | K | Unit |
| B9 | Unit, setelah tanda titik tengah | J | Tipe Dipesan |
| B10 | Menginap, dari | L | Check-in |
| B10 | Menginap, sampai | M | Check-out |
| B11 | Status | P | Status Booking |
| B12 | Total tagihan | AB | Total Tagihan |
| B13 | Sudah dibayar | AI | Total Pembayaran |
| B14 | Sisa tagihan | AJ | Sisa Tagihan |
| C18 | No. HP | AT | No. HP (opsional) |
| C19 | Jaminan | I | Keterangan Deposit |
| C20 | Pelunasan | AF | Pelunasan |
| C21 | Metode Pelunasan | AG | Metode Pelunasan |

Dua tanggal di B10 digabung dengan `TEXT(…;"d mmm")&" sampai "&TEXT(…;"d mmm yyyy")`. Kolom C baris 18, 19, dan 21 ditambah `&""` di belakang `INDEX(…)`, dan C20 dibiarkan kosong kalau pelunasannya kosong, supaya tidak muncul angka 0.

B15 menampilkan link form dari tab Permintaan Masuk:

```
=IF($E$4=0;"";LET(b;IFNA(MATCH(INDEX(Reservasi!$A$5:$A$502;$E$4);'Permintaan Masuk'!$AD$5:$AD$504;0);0);ada;IF(b=0;FALSE;INDEX('Permintaan Masuk'!$AG$5:$AG$504;b)<>"");IF(ada;INDEX('Permintaan Masuk'!$AG$5:$AG$504;b);IF(INDEX(Reservasi!$P$5:$P$502;$E$4)="Confirmed";"Dibuat sendiri saat Check-in dicentang";"Belum dibuat, centang Buat Form"))))
```
