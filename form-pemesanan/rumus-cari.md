# Rumus kotak Cari ID booking

Kotak pencarian di baris 1 tab Permintaan Masuk seluruhnya berupa rumus di spreadsheet, bukan bagian dari `Kode.gs`. Rumusnya dicatat di sini supaya bisa dipasang lagi kalau terhapus.

| Sel | Isi |
|---|---|
| C1 | Tulisan `Cari ID booking` |
| D1 | Kotak kuning tempat mengetik. Format selnya teks biasa, supaya angka nol di depan tidak hilang |
| E1 | Rumus tombol |
| F1:L1 | Digabung jadi satu, isinya rumus keterangan |

Rumus tombol di E1. Angka `47537493` adalah gid tab Permintaan Masuk, yaitu angka setelah `gid=` di alamatnya. Ganti angka itu kalau tabnya disalin ke spreadsheet lain.

```
=LET(t;$F$1;id;IFNA(REGEXEXTRACT(t;"^(KTV-\d{4}-\d+) ·");"");ke;IFNA(REGEXEXTRACT(t;"kotak (A[BD]\d+)");"");IF(id="";"";IF(ke="";INDEX($AE$5:$AE$504;MATCH(id;$AB$5:$AB$504;0));HYPERLINK("#gid=47537493&range="&ke;"Buat form"))))
```

Rumus keterangan di F1:

```
=ARRAYFORMULA(LET(q;TRIM($D$1);rid;Reservasi!$A$5:$A$502;rn;Reservasi!$C$5:$C$502;ru;Reservasi!$K$5:$K$502;rc;Reservasi!$L$5:$L$502;rs;Reservasi!$P$5:$P$502;cocok;(rn<>"")*IF(REGEXMATCH(q;"^\d{1,4}$");IFERROR(VALUE(REGEXEXTRACT(rid&"";"\d+$"))=VALUE(q);FALSE);ISNUMBER(SEARCH(q;rid&" "&rn)));jalan;cocok*(rs<>"Checked-out")*(rs<>"Cancelled")*(rs<>"No-show");pilih;IF(SUM(jalan)>0;jalan;cocok);n;SUM(pilih);IF(q="";"← ketik ID booking atau nama tamu, misalnya 039";IF(n=0;"Tidak ada di tab Reservasi. Cek lagi ID atau namanya.";IF(n>1;n&" booking cocok: "&TEXTJOIN(", ";TRUE;ARRAY_CONSTRAIN(FILTER(rid&" ("&ru&", "&TEXT(rc;"d mmm")&")";pilih);4;1))&IF(n>4;", dan "&(n-4)&" lagi";"")&". Ketik ID yang dicari.";LET(id;INDEX(FILTER(rid;pilih);1);b;IFNA(MATCH(id;$AB$5:$AB$504;0);0);id&" · "&INDEX(FILTER(rn;pilih);1)&" · "&INDEX(FILTER(ru;pilih);1)&" · check-in "&TEXT(INDEX(FILTER(rc;pilih);1);"d mmm yyyy")&IF(b=0;". Form belum dibuat. Ketik ID-nya di kotak AB"&(MAX(IF($A$5:$A$504&$B$5:$B$504&$AB$5:$AB$504<>"";ROW($A$5:$A$504);4))+1)&", lalu centang Buat Form di baris itu.";IF(INDEX($AE$5:$AE$504;MAX(b;1))="";". Form belum dibuat. Centang Buat Form di kotak AD"&(b+4)&".";""))))))))
```

Cara kerjanya:

- Angka satu sampai empat digit dicocokkan dengan angka di belakang ID booking. Tulisan lain dicari di ID dan nama tamu, huruf besar atau kecil sama saja.
- Booking yang sudah Checked-out, Cancelled, atau No-show dilewati, kecuali tidak ada booking lain yang cocok.
- Kalau yang cocok lebih dari satu, semuanya disebut, paling banyak empat, supaya front office mengetik ID-nya.
- E1 membaca ID dan nomor kotak dari tulisan di F1, jadi kata `kotak AB` dan `kotak AD` di rumus F1 jangan diubah. Dua rumus ini sengaja dipisah, karena link-nya hilang kalau hasilnya satu array.

Pemisah rumusnya titik koma, sesuai spreadsheet dengan pengaturan lokal Indonesia.
