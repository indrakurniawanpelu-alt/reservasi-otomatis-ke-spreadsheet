# Rumus untuk menemukan form reservasi

Front office membuka form tamu dari dua tempat: kolom Form Reservasi di tab FO Hari Ini, dan kotak Cari ID booking di tab Permintaan Masuk. Keduanya rumus di spreadsheet, bukan bagian dari `Kode.gs`. Rumusnya dicatat di sini supaya bisa dipasang lagi kalau terhapus.

Angka `47537493` di rumusnya adalah gid tab Permintaan Masuk, yaitu angka setelah `gid=` di alamatnya. Ganti angka itu kalau tabnya disalin ke spreadsheet lain. Pemisah rumusnya titik koma, sesuai spreadsheet dengan pengaturan lokal Indonesia.

## Kotak Cari ID booking di baris 1 tab Permintaan Masuk

| Sel | Isi |
|---|---|
| C1 | Tulisan `Cari ID booking` |
| D1 | Kotak kuning tempat mengetik. Format selnya teks biasa, supaya angka nol di depan tidak hilang |
| E1 | Rumus tombol |
| F1:L1 | Digabung jadi satu, isinya rumus keterangan |

Rumus tombol di E1:

```
=LET(t;$F$1;id;IFNA(REGEXEXTRACT(t;"^(KTV-\d{4}-\d+) ·");"");ke;IFNA(REGEXEXTRACT(t;"kotak (A[DF]\d+)");"");IF(id="";"";IF(ke="";INDEX($AG$5:$AG$504;MATCH(id;$AD$5:$AD$504;0));HYPERLINK("#gid=47537493&range="&ke;"Buat form"))))
```

Rumus keterangan di F1:

```
=ARRAYFORMULA(LET(q;TRIM($D$1);rid;Reservasi!$A$5:$A$502;rn;Reservasi!$C$5:$C$502;ru;Reservasi!$K$5:$K$502;rc;Reservasi!$L$5:$L$502;rs;Reservasi!$P$5:$P$502;cocok;(rn<>"")*IF(REGEXMATCH(q;"^\d{1,4}$");IFERROR(VALUE(REGEXEXTRACT(rid&"";"\d+$"))=VALUE(q);FALSE);ISNUMBER(SEARCH(q;rid&" "&rn)));jalan;cocok*(rs<>"Checked-out")*(rs<>"Cancelled")*(rs<>"No-show");pilih;IF(SUM(jalan)>0;jalan;cocok);n;SUM(pilih);IF(q="";"← ketik ID booking atau nama tamu, misalnya 039";IF(n=0;"Tidak ada di tab Reservasi. Cek lagi ID atau namanya.";IF(n>1;n&" booking cocok: "&TEXTJOIN(", ";TRUE;ARRAY_CONSTRAIN(FILTER(rid&" ("&ru&", "&TEXT(rc;"d mmm")&")";pilih);4;1))&IF(n>4;", dan "&(n-4)&" lagi";"")&". Ketik ID yang dicari.";LET(id;INDEX(FILTER(rid;pilih);1);b;IFNA(MATCH(id;$AD$5:$AD$504;0);0);id&" · "&INDEX(FILTER(rn;pilih);1)&" · "&INDEX(FILTER(ru;pilih);1)&" · check-in "&TEXT(INDEX(FILTER(rc;pilih);1);"d mmm yyyy")&IF(b=0;". Form belum dibuat. Ketik ID-nya di kotak AD"&(MAX(IF($A$5:$A$504&$B$5:$B$504&$AD$5:$AD$504<>"";ROW($A$5:$A$504);4))+1)&", lalu centang Buat Form di baris itu.";IF(INDEX($AG$5:$AG$504;MAX(b;1))="";". Form belum dibuat. Centang Buat Form di kotak AF"&(b+4)&".";""))))))))
```

Cara kerjanya:

- Angka satu sampai empat digit dicocokkan dengan angka di belakang ID booking. Tulisan lain dicari di ID dan nama tamu, huruf besar atau kecil sama saja.
- Booking yang sudah Checked-out, Cancelled, atau No-show dilewati, kecuali tidak ada booking lain yang cocok.
- Kalau yang cocok lebih dari satu, semuanya disebut, paling banyak empat, supaya front office mengetik ID-nya.
- E1 membaca ID dan nomor kotak dari tulisan di F1, jadi kata `kotak AD` dan `kotak AF` di rumus F1 jangan diubah. Dua rumus ini sengaja dipisah, karena link-nya hilang kalau hasilnya satu array.

## Kolom Form Reservasi di tab FO Hari Ini

Kolom A, dari A5 sampai A160, satu rumus per baris. Kolom B berisi ID booking dan kolom S yang disembunyikan berisi kode kelompoknya: `AI` akan check-in, `SI` sudah check-in hari itu. Dua kolom itu diisi rumus utama tab ini di B5. Rumus di A5, lalu disalin ke bawah:

```
=IF(OR($S5="AI";$S5="SI");LET(b;IFNA(MATCH($B5;'Permintaan Masuk'!$AD$5:$AD$504;0);0);IF(b=0;HYPERLINK("#gid=47537493&range=AD"&(ARRAYFORMULA(MAX(IF('Permintaan Masuk'!$A$5:$A$504&'Permintaan Masuk'!$B$5:$B$504&'Permintaan Masuk'!$AD$5:$AD$504<>"";ROW('Permintaan Masuk'!$A$5:$A$504);4)))+1);"Belum dibuat");IF(INDEX('Permintaan Masuk'!$AG$5:$AG$504;b)="";HYPERLINK("#gid=47537493&range=AF"&(b+4);"Belum dibuat");INDEX('Permintaan Masuk'!$AG$5:$AG$504;b))));"")
```

Cara kerjanya:

- Hanya baris tamu yang check-in pada tanggal itu yang terisi. Baris judul kelompok, tamu yang check-out, dan tamu yang menginap lanjut dibiarkan kosong.
- `Buka form` diambil dari kolom Form Reservasi (Doc) di Permintaan Masuk, jadi link-nya ikut.
- `Belum dibuat` membuka kotak Buat Form di baris tamu itu. Kalau ID-nya belum ada di Permintaan Masuk, yang terbuka kotak ID Booking di baris kosong pertama, untuk mengetik ID-nya.
- Rumusnya satu per baris dan tidak digabung ke rumus utama, karena link-nya hilang kalau hasilnya satu array.
