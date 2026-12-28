"""Merusak Kode.gs dengan sengaja, satu per satu, lalu memastikan uji.js menangkap setiap kerusakan."""
import os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DI=Path(__file__).resolve().parent
src=(DI.parent/'Kode.gs').read_text(encoding='utf-8')
M=[
("link form selalu dibuat baru","formLama && adaLink","false"),
("link form lama dipakai untuk form baru","formLama && adaLink","adaLink"),
("dua skrip boleh jalan bersamaan","adaLink && !simpan.getProperty('FORM_ID')","false"),
("pasang ulang ikut ditolak","adaLink && !simpan.getProperty('FORM_ID')","adaLink"),
("pemilik spreadsheet tidak dibagikan","[ss.getOwner()].concat(ss.getEditors())","ss.getEditors()"),
("pemilik spreadsheet diundang dua kali"," && semua.indexOf(e) === i",""),
("tulisan Form sedang ditutup dianggap link","tertulis.startsWith('https://forms.gle/')","tertulis"),
("mark selalu maju","      if (!gagal) {\n","      if (true) {\n"),
("jawaban pemicu diabaikan","daftar.push(dariPemicu);",";"),
("tidak cek sudah tercatat","if (tercatat.indexOf(r.getId()) < 0) ","" ),
("tidak bersihkan Permintaan","    kosongkan_(k.sh, tertulis);\n",""),
("tidak bersihkan Reservasi","    kosongkan_(rs, tertulis);\n",""),
("abaikan status aktif","Number(aktif[i]) === 1 && ",""),
("batas < jadi <=","hari_(k, ci1) < hari_(k, co2)","hari_(k, ci1) <= hari_(k, co2)"),
("batas > jadi >=","hari_(k, co1) > hari_(k, ci2)","hari_(k, co1) >= hari_(k, ci2)"),
("tidak cek tipe unit","if (tipe !== p.tipe) throw","if (false) throw"),
("tidak cek bentrok awal","if (lain) throw new Error(p.unit + ' sudah terisi","if (false) throw new Error(p.unit + ' sudah terisi"),
("DP boleh lebih","p.dp > p.total","false"),
("tanggal DP masa depan","hari_(k, p.tglDp) > hari_(k, new Date())","false"),
("timpa rumus","if (rumus[kr[n] - 1]) throw","if (false) throw"),
("tidak cocokkan total","> 0.5) throw","> 1e15) throw"),
("ID berikutnya asal","!/^KTV-\\d{4}-\\d{3,}$/.test(id)","false"),
("tidak format teks","if (KOLOM_TEKS.indexOf(n) >= 0) sel.setNumberFormat('@');",""),
("rumus tamu lolos",".replace(/^[\\s=+]+/, '')",""),
("nomor dipakai ulang",".concat(urutan(k.simpan.getProperty('NOMOR_TERAKHIR')))",""),
("PDF tanpa ulang","i < 3; i++","i < 1; i++"),
("tidak cek templat","if (String(sh.getRange(KTV.SEL_NAMA)","if (false && String(sh.getRange(KTV.SEL_NAMA)"),
("pemicu menumpuk","  hapusPemicu_();\n  ScriptApp.newTrigger","  ScriptApp.newTrigger"),
("nomor mirip tertukar"," && !/^\\d/.test(catatan[i].slice(awalan.length))",""),
("centang tidak dilepas","if (hasil.batal) k.sh","if (false) k.sh"),
("berkas ditimpa","folder.getFilesByName(nama).hasNext()","false"),
("cek bentrok akhir","ambil('cekBentrok') !== 'AMAN'","false"),
("cek ID akhir","ambil('cekId') !== 'OK'","false"),
("cek tipe akhir","ambil('cekTipe') !== 'OK'","false"),
("tab lain ikut diproses","r.getSheet().getName() !== KTV.TAB.PERMINTAAN || ",""),
("nomor ganda lolos",".length > 1)[0];",".length > 99)[0];"),
("baris kosong diberi nomor","every((n) => nilai(n) === '')","every((n) => false)"),
("tidak cari baris lagi","const baris = cariBaris_(k.sh, k.kol.no, no);   // dicari lagi, siapa tahu baris bergeser","const baris = arguments[3] || 6;"),
("check-in lewat boleh","if (tolakYangLewat && ","if (false && "),
("kunci tidak dilepas","    kunci.releaseLock();\n",""),
("tawaran lain tidak diingatkan","(lain ? '. Cek: '","(false ? '. Cek: '"),
("DP kurang tidak diingatkan","(kurang ? '. Cek: DP","(false ? '. Cek: DP"),
("booking terputus digandakan","p.id || bookingDariPermintaan_(rs, kr, p.no)","p.id"),
("folder sampah dipakai","if (!folder.isTrashed()) return folder;","return folder;"),
("lepas tidak menutup form","if (form) form.setAcceptingResponses(false);",""),
("extra bed tanpa malam",".getValue()) * p.malam : 0;",".getValue()) : 0;"),
("selesai tidak ditandai","        t.selesai = true;\n",""),
("maintenance diabaikan","if (sedangMaintenance_(k, p)) throw","if (false) throw"),
("maintenance unit mana saja","u === p.unit && adalahTanggal_(mulai[i])","adalahTanggal_(mulai[i])"),
("maintenance mulai < jadi <=","hari_(k, mulai[i]) < hari_(k, p.co)","hari_(k, mulai[i]) <= hari_(k, p.co)"),
("maintenance siap > jadi >=","hari_(k, siap[i]) > hari_(k, p.ci)","hari_(k, siap[i]) >= hari_(k, p.ci)"),
("maintenance tanpa tanggal siap lolos","!adalahTanggal_(siap[i]) || ","adalahTanggal_(siap[i]) && "),
("maintenance tanpa tanggal mulai menghalangi","adalahTanggal_(mulai[i]) && hari_(k, mulai[i]) < hari_(k, p.co)","(!adalahTanggal_(mulai[i]) || hari_(k, mulai[i]) < hari_(k, p.co))"),
("pasang tidak cek tab maintenance","  kolom_(tab_(ss, KTV.TAB.MAINTENANCE), KOLOM_MAINTENANCE);\n",""),
("pasang tidak cek tab freestay","  kolom_(tab_(ss, KTV.TAB.FREESTAY), KOLOM_FREESTAY);\n",""),
("pasang tidak cek tab form","KTV.TAB.NOTA, KTV.TAB.FORM, KTV.TAB.UNIT]","KTV.TAB.NOTA, KTV.TAB.UNIT]"),
("folder tidak dibagikan",".forEach((e) => folder.addViewer(e));",";"),
("undangan dikirim berulang","e && sudah.indexOf(e) < 0","e"),
("gagal berbagi menghentikan pasang","    console.error(err.stack || err);\n    return false;","    throw err;"),
("gagal berbagi didiamkan","if (!dibagikan) console.log","if (false) console.log"),
("pertanyaan ditambah berulang",".filter((n) => !(n in idButir))",""),
("form tercampur di folder invoice","namaTab === KTV.TAB.FORM)","false)"),
("nomor polisi tidak ke Reservasi"," kendaraan: String(p.kendaraan),",""),
("sisa hak diabaikan","if (hak.sisa < perlu) throw","if (false) throw"),
("hak habis tepat ditolak","hak.sisa < perlu","hak.sisa <= perlu"),
("hak per kali dihitung malam","hak.satuan === 'kali' ? 1 : p.malam","p.malam"),
("hak pemilik unit yang terpotong","if (hak && hak.id && ambil('akun') !== hak.id) {","if (false) {"),
("rumus akun selalu ditimpa","ambil('akun') !== hak.id","true"),
("rumus akun tidak dipulihkan","    if (akunDiganti) rs.getRange(baris, kr.akun).setFormula(rumus[kr.akun - 1]);\n",""),
("unit investor beda huruf","h.unit.toUpperCase() === p.unit.toUpperCase()","h.unit === p.unit"),
("akun hak dipilih sembarang","if (calon.length > 1) throw","if (false) throw"),
("hak tahun lain dipakai","h.tahun === tahun)","true)"),
("hak belum mulai ditolak","if (milik.every((h) => h.tahun > tahun)) return","if (false) return"),
("investor asing diterima","if (!milik.length) throw","if (false) throw"),
("investor hanya dikenali dari nama"," || h.id === p.investor",""),
("tarif freestay boleh terisi","[p.tarif, p.dp].some","[p.dp].some"),
("DP freestay boleh terisi","[p.tarif, p.dp].some","[p.tarif].some"),
("investor wajib diisi","if (freestay) wajib(p.investor, 'investor');","if (freestay) ;"),
("investor boleh dibuatkan invoice","if (p.investor && !freestay) throw","if (false) throw"),
("jenis booking tidak dicocokkan","if ((tercatat === JENIS.FREESTAY) !== freestay) throw","if (false) throw"),
("extra bed freestay dianggap salah","const total = hak ? biayaKasur : p.total;","const total = p.total;"),
("freestay tidak menyebut investor","(hak ? 'Freestay ' + hak.nama","(false ? 'Freestay ' + hak.nama"),
("form dibuat sebelum booking tercatat","if (!p.id) throw new Error('booking belum","if (false) throw new Error('booking belum"),
("form dikerjakan paling awal","const KERJA = { buat: buatInvoice_, terima: terimaDp_, freestay: catatFreestay_, form: buatFormReservasi_ };","const KERJA = { form: buatFormReservasi_, buat: buatInvoice_, terima: terimaDp_, freestay: catatFreestay_ };"),
("jawaban menimpa baris berisi ID","'jawaban', 'id'].map","'jawaban'].map"),
("baris berisi ID dianggap kosong","'co', 'id'].every","'co'].every"),
("ID berspasi tidak dirapikan","['nama', 'investor', 'id'].forEach","['nama', 'investor'].forEach"),
("nama tamu OTA dibiarkan kosong","if (!p.nama) k.sh","if (false) k.sh"),
]
dicoba=[m for m in M if m[1] in src]
hilang=[m[0] for m in M if m[1] not in src]

def tidak_ketahuan(tugas):
    nomor,(nama,a,b)=tugas
    rusak=Path(sementara)/f'{nomor}.gs'
    rusak.write_text(src.replace(a,b),encoding='utf-8')
    r=subprocess.run(['node','--test','--test-reporter=tap',str(DI/'uji.js')],capture_output=True,text=True,env={**os.environ,'KODE':str(rusak)})
    return [l for l in r.stdout.splitlines() if l.startswith('# fail')][0].split()[-1]=='0'

with tempfile.TemporaryDirectory() as sementara, ThreadPoolExecutor(os.cpu_count()) as kerja:
    lolos=[m[0] for m,ya in zip(dicoba,kerja.map(tidak_ketahuan,enumerate(dicoba))) if ya]
print(len(dicoba),'kerusakan dicoba; lolos tanpa ketahuan:',', '.join(lolos) or 'tidak ada')
if hilang: print('potongan kodenya sudah berubah, perbarui daftar di atas:',', '.join(hilang))
raise SystemExit(1 if lolos or hilang else 0)
