# Rumus di tab Pendapatan Harian

Tab ini memecah pendapatan kamar per tanggal dengan harga asli tiap malam, supaya sama dengan PMS (GuestPedia) dan tidak dibagi rata. `Kode.gs` tidak memakai tab ini. Rumusnya dicatat di sini supaya bisa dipasang lagi kalau terhapus. Pemisah rumusnya titik koma, sesuai spreadsheet dengan pengaturan lokal Indonesia.

## Cara mengisi harga yang berbeda tiap malam

Kolom Tarif Kamar / Malam diisi semua harganya, urut dari malam pertama, lalu dibagi jumlah malam:

```
=(700000+900000)/2
```

Nilainya tetap rata-rata, jadi total tagihan dan semua rumus lama tetap benar. Harga per malamnya dibaca dari tulisan rumusnya. Boleh diketik di tab Reservasi, atau di tab Permintaan Masuk sebelum bookingnya dicatat. `Kode.gs` hanya menyalin hasil hitungannya ke Reservasi, jadi untuk booking seperti itu rumusnya dibaca dari Permintaan Masuk lewat ID Booking yang sama.

Kalau rumusnya tidak terbaca, misalnya jumlah malamnya tidak cocok, dipakai harga rata-rata dan kolom Catatan menulis "Harga rata-rata, cek kotak tarifnya". Potongan harga dibagi rata ke semua malam. Booking Cancelled dan No-show tidak dihitung.

## Letaknya

| Sel | Isi |
|---|---|
| B2, D2 | Kotak kuning: bulan (daftar Januari sampai Desember) dan tahun |
| E3 | Hasil pencocokan dengan tab Rekap Bulanan |
| A4:C4 | Tanggal, Kamar Berbayar, Pendapatan Kamar. Totalnya di B3 dan C3, `=SUM(B5:B35)` dan `=SUM(C5:C35)` |
| E4:K4 | Tanggal, Kamar, Nama Tamu, Sumber, Harga Malam Itu, ID Booking, Catatan |
| M4:P4 | Bantuan, disembunyikan: Kunci, Tanggal, Kelompok Kanal, Selisih dari rata-rata |
| R5:W5 | Bantuan, disembunyikan: Semua, OTA, OTS, Direct, Corporate, Other |

Tab ini perlu 1500 baris. Kolom Reservasi yang dibaca: A ID Booking, C Nama Tamu, F Sumber Booking, H Kelompok Kanal, K Unit, L Check-in, M Check-out, N Malam, Q Tarif Kamar / Malam, AM Flag Berbayar, dan AR Kamar / Malam (total kamar setelah potongan, dibagi jumlah malam).

## Rumus

A5, tanggal dalam bulan itu:

```
=SEQUENCE(DAY(EOMONTH(DATE($D$2;MATCH($B$2;{"Januari";"Februari";"Maret";"April";"Mei";"Juni";"Juli";"Agustus";"September";"Oktober";"November";"Desember"};0);1);0));1;DATE($D$2;MATCH($B$2;{"Januari";"Februari";"Maret";"April";"Mei";"Juni";"Juli";"Agustus";"September";"Oktober";"November";"Desember"};0);1))
```

B5 dan C5, jumlah kamar dan pendapatan per tanggal:

```
=ARRAYFORMULA(IF($A$5:$A$35="";"";COUNTIF($E$5:$E$1500;$A$5:$A$35)))
=ARRAYFORMULA(IF($A$5:$A$35="";"";SUMIF($E$5:$E$1500;$A$5:$A$35;$I$5:$I$1500)))
```

E3:

```
=IF($D$2<>Dashboard!$B$3;"Rekap Bulanan sedang menampilkan tahun "&Dashboard!$B$3;LET(rekap;INDEX('Rekap Bulanan'!$L$6:$L$17;MATCH($B$2;{"Januari";"Februari";"Maret";"April";"Mei";"Juni";"Juli";"Agustus";"September";"Oktober";"November";"Desember"};0));IF(ABS($C$3-rekap)<1;"Cocok dengan Rekap Bulanan";"Beda dengan Rekap Bulanan: Rp "&TEXT(rekap;"#,##0"))))
```

E5, satu baris untuk tiap kamar dan malam:

```
=IFERROR(LET(awal;DATE($D$2;MATCH($B$2;{"Januari";"Februari";"Maret";"April";"Mei";"Juni";"Juli";"Agustus";"September";"Oktober";"November";"Desember"};0);1);tgl;SEQUENCE(1;DAY(EOMONTH(awal;0));awal);nomor;SEQUENCE(498);kunci;TOCOL(ARRAYFORMULA(IF((Reservasi!$AM$5:$AM$502=1)*(Reservasi!$L$5:$L$502<=tgl)*(Reservasi!$M$5:$M$502>tgl);tgl*1000+nomor;NA()));2);brs;ARRAYFORMULA(MOD(kunci;1000));data;HSTACK(nomor;Reservasi!$K$5:$K$502;Reservasi!$C$5:$C$502;Reservasi!$F$5:$F$502;Reservasi!$AR$5:$AR$502;Reservasi!$A$5:$A$502);info;ARRAYFORMULA(VLOOKUP(brs;data;{2\3\4\5\6};FALSE));harga;ARRAYFORMULA(INDEX(info;;4)+SUMIF($M$5:$M$1500;kunci;$P$5:$P$1500));ket;MAP(kunci;brs;LAMBDA(k;b;IF(OR(INDEX(Reservasi!$N$5:$N$502;b)<2;COUNTIF($M$5:$M$1500;k)>0);"";IF(IF(ISFORMULA(INDEX(Reservasi!$Q$5:$Q$502;b));TRUE;IFERROR(LET(p;XMATCH(INDEX(Reservasi!$A$5:$A$502;b);'Permintaan Masuk'!$AD$5:$AD$504;0;-1);AND(ISFORMULA(INDEX('Permintaan Masuk'!$Q$5:$Q$504;p));INDEX('Permintaan Masuk'!$Q$5:$Q$504;p)=INDEX(Reservasi!$Q$5:$Q$502;b)));FALSE));"Harga rata-rata, cek kotak tarifnya";""))));SORT(HSTACK(ARRAYFORMULA(INT(kunci/1000));INDEX(info;;1);INDEX(info;;2);INDEX(info;;3);harga;INDEX(info;;5);ket);1;TRUE;2;TRUE));"Belum ada tamu berbayar di bulan ini")
```

M4, selisih harga tiap malam dari rata-ratanya:

```
=REDUCE({"Kunci"\"Tanggal"\"Kelompok Kanal"\"Selisih dari rata-rata"};IFERROR(FILTER(SEQUENCE(498);Reservasi!$AM$5:$AM$502=1;ISNUMBER(Reservasi!$N$5:$N$502);Reservasi!$N$5:$N$502>1);0);LAMBDA(kumpul;i;IF(i=0;kumpul;IFERROR(LET(jml;INDEX(Reservasi!$N$5:$N$502;i);rata;INDEX(Reservasi!$Q$5:$Q$502;i);rumus;IF(ISFORMULA(INDEX(Reservasi!$Q$5:$Q$502;i));FORMULATEXT(INDEX(Reservasi!$Q$5:$Q$502;i));FORMULATEXT(INDEX('Permintaan Masuk'!$Q$5:$Q$504;XMATCH(INDEX(Reservasi!$A$5:$A$502;i);'Permintaan Masuk'!$AD$5:$AD$504;0;-1))));harga;TRANSPOSE(SPLIT(REGEXEXTRACT(SUBSTITUTE(rumus;" ";"");"^=\((\d+(?:,\d+)?(?:\+\d+(?:,\d+)?)*)\)/\d+$");"+"));tgl;SEQUENCE(jml;1;INDEX(Reservasi!$L$5:$L$502;i));IF(AND(ROWS(harga)=jml;ABS(SUM(harga)-rata*jml)<1);VSTACK(kumpul;ARRAYFORMULA(HSTACK(tgl*1000+i;tgl;IF(tgl>0;INDEX(Reservasi!$H$5:$H$502;i));harga-rata)));kumpul));kumpul))))
```

R6, jumlah selisih per bulan dan per kelompok kanal, untuk tahun yang dipilih di tab Dashboard:

```
=MAKEARRAY(12;6;LAMBDA(b;k;SUMIFS($P$5:$P$1500;$N$5:$N$1500;">="&DATE(Dashboard!$B$3;b;1);$N$5:$N$1500;"<"&DATE(Dashboard!$B$3;b+1;1);$O$5:$O$1500;IF(k=1;"*";INDEX($R$5:$W$5;1;k)))))
```

## Tambahan di tab Rekap Bulanan

Rekap Bulanan membagi rata harga ke semua malam. Untuk tamu yang menginap melewati pergantian bulan, bagian tiap bulannya jadi meleset. Karena itu ujung rumus lamanya ditambah selisih dari tab ini. Rumus lamanya sendiri tidak diubah. Contoh untuk baris 6 (Januari), kolom L:

```
=SUMPRODUCT(Reservasi!$AW$5:$AW$502;Reservasi!$AR$5:$AR$502;Reservasi!$AM$5:$AM$502)+IFERROR(N('Pendapatan Harian'!R6);0)
```

| Kolom di Rekap Bulanan | Diambil dari |
|---|---|
| L Pendapatan Kamar | R |
| O OTA Room Revenue | S |
| P OTS Room Revenue | T |
| Q Direct Room Revenue | U |
| R Corporate Revenue | V |
| S Other Channel Revenue | W |

Nomor barisnya sama, 6 sampai 17. Kalau tab Pendapatan Harian terhapus, tambahannya jadi 0 dan Rekap Bulanan kembali ke cara membagi rata.

Dashboard mengikuti Rekap Bulanan. Laporan Direksi, Analisis Kanal, dan Rekap Marketing memakai total booking di bulan check-in, jadi tidak terpengaruh harga per malam.
