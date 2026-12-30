"""Membuat form-pemesanan/panduan.html dari templat.html dan Kode.gs, dan buku panduan-fo.html dari fo.html.

ID tidak disimpan di repo. Tulis dulu ID spreadsheet di form-pemesanan/id-sheet.txt dan ID contoh kosong
form reservasi di form-pemesanan/id-templat.txt (dua-duanya diabaikan git).
Kalau skripnya sudah terpasang, ID proyeknya boleh ditulis di form-pemesanan/id-skrip.txt (diabaikan git juga).
Perlu Pillow: pip install pillow
"""
import base64, html, io, re
from pathlib import Path
from PIL import Image

DI = Path(__file__).resolve().parent
FORM = DI.parent
TANDA = 'ISI_ID_SPREADSHEET'


def baca_id(nama, isinya):
    berkas = FORM / nama
    if not berkas.exists():
        raise SystemExit(f'Tulis dulu ID {isinya} di {berkas}')
    return berkas.read_text(encoding='utf-8').strip()


id_sheet = baca_id('id-sheet.txt', 'spreadsheet')
id_templat = baca_id('id-templat.txt', 'contoh kosong form reservasi')

berkas_skrip = FORM / 'id-skrip.txt'
link_skrip = 'https://script.google.com/home'
if berkas_skrip.exists():
    link_skrip = 'https://script.google.com/d/' + berkas_skrip.read_text(encoding='utf-8').strip() + '/edit'

kode = (FORM / 'Kode.gs').read_text(encoding='utf-8')
for tanda in (TANDA, 'ISI_ID_TEMPLAT'):
    assert kode.count(tanda) == 1, f'{tanda} harus ada tepat satu kali di Kode.gs'
kode = kode.replace(TANDA, id_sheet).replace('ISI_ID_TEMPLAT', id_templat)

logo = Image.open(FORM.parent / 'website' / 'img' / 'logo-emas.png').convert('RGBA')
logo = logo.resize((564, round(564 * logo.height / logo.width)), Image.LANCZOS)
gambar = io.BytesIO()
logo.save(gambar, 'PNG', optimize=True)

def data_uri(png):
    return 'data:image/png;base64,' + base64.b64encode(png).decode()


isi = {
    'LOGO': data_uri(gambar.getvalue()),
    'FORM_DEPAN': data_uri((DI / 'contoh-form-depan.png').read_bytes()),
    'FORM_BELAKANG': data_uri((DI / 'contoh-form-belakang.png').read_bytes()),
    'LINK_SKRIP': link_skrip,
    'ID_SHEET': id_sheet,
    'KODE': html.escape(kode, quote=False),
}
halaman = (DI / 'templat.html').read_text(encoding='utf-8')
for nama, nilai in isi.items():
    assert '{{' + nama + '}}' in halaman, f'{nama} tidak ada di templat.html'
    halaman = halaman.replace('{{' + nama + '}}', nilai)
assert '{{' not in halaman.split('<pre')[0]

hasil = FORM / 'panduan.html'
hasil.write_text(halaman, encoding='utf-8')
print(f'{hasil} jadi, {len(halaman.encode())} byte')

# ---------- BUKU PANDUAN FO: gambarnya diambil dari templat.html supaya kedua panduan selalu sama ----------
templat = (DI / 'templat.html').read_text(encoding='utf-8')
fo = (DI / 'fo.html').read_text(encoding='utf-8')


def langkah(m):
    """{{LANGKAH:babak:ke}} = satu langkah utuh, tulisan dan gambarnya. Langkah 0 = seluruh babak, untuk babak tanpa nomor."""
    babak = templat[templat.index(f'id="{m[1]}"'):].split('<div class="babak"')[0]
    return babak if m[2] == '0' else re.findall(r'<li[^>]*>(.*?)</li>', babak, re.S)[int(m[2]) - 1]


def gambar(m):
    """{{GAMBAR:babak:langkah:ke}} = gambarnya saja, tanpa judul kecil di atasnya."""
    isi_langkah, dalam = langkah(m), 0
    awal = [x.start() for x in re.finditer('<div class="layar"', isi_langkah)][int(m[3]) - 1]
    for t in re.finditer(r'<div\b|</div>', isi_langkah[awal:]):
        dalam += -1 if t[0] == '</div>' else 1
        if not dalam:
            return re.sub(r'<strong.*?</strong>', '', isi_langkah[awal:awal + t.end()], count=1, flags=re.S)


SOAL = [
    ('Tamu WhatsApp mau pesan. Apa yang kamu kirim dulu?', 'Link form, di tab Permintaan Masuk kotak I3.'),
    ('Tamu Booking.com perlu invoice dan nota?', 'Tidak. Isi Unit, tarif, dan Nama OTA, lalu centang Catat OTA.'),
    ('Tamu OTA menginap 2 malam, harganya 700.000 dan 900.000. Tarifnya diisi berapa?', '=(700000+900000)/2. Dari situ laporan tahu harga tiap malamnya.'),
    ('Sebelum mencentang DP Diterima, apa yang diisi?', 'DP Masuk, Metode DP, dan Tanggal DP.'),
    ('Tamu dengan ID KTV-2612-027 mau pulang. Angka 027 diketik di mana?', 'Di tab Meja FO, kotak Cari tamu. Kotak D1 di Permintaan Masuk hanya untuk mencari form.'),
    ('Perlukah tamu mengirim foto KTP lewat WhatsApp?', 'Tidak. KTP di-scan di printer saat check-in.'),
    ('Kamu centang Check-out, lalu muncul “sisa tagihan masih Rp500.000”. Apa yang dilakukan?', 'Tagih, isi Pelunasan dan metodenya, centang lagi Check-out.'),
    ('Tamu membatalkan pesanan. Barisnya dihapus?', 'Tidak. Ganti Status Booking jadi Cancelled.'),
    ('Yang menginap membeli hak freestay investor. Nama siapa yang ditulis?', 'Yang menginap, karena orang itu yang tanda tangan form.'),
]
fo = re.sub(r'\{\{LANGKAH:([\w-]+):(\d+)\}\}', langkah, fo)
fo = re.sub(r'\{\{GAMBAR:([\w-]+):(\d+):(\d+)\}\}', gambar, fo).replace('<a href="#pesan">daftar pesan</a>', '<a href="#cek2">halaman {{HAL:cek2}}</a>')
cara = 'Ketik semuanya, urut dari malam pertama, lalu bagi jumlah malamnya: <span style="white-space:nowrap">=(700000+900000)/2</span>.'
assert fo.count(cara) == 1, 'kalimat harga tiap malam di templat.html berubah'
fo = fo.replace(cara, 'Lihat halaman {{HAL:harga}}.')
urutan = re.findall(r'<section class="hal[^"]*" id="([^"]+)"', fo)
fo = re.sub(r'\{\{HAL:([\w-]+)\}\}', lambda m: str(urutan.index(m[1]) + 1), fo)
for i, nama in enumerate(urutan[1:], 2):   # kaki halaman, kecuali sampul
    akhir = fo.index('</section>', fo.index(f' id="{nama}"'))
    fo = fo[:akhir] + f'<div class="kaki"><span>Panduan front office</span><a class="hanya-layar" href="#daftar">Daftar halaman</a><b>{i}</b></div>\n' + fo[akhir:]
for nama, nilai in {
    'GAYA': re.search(r'<style>(.*?)</style>', templat, re.S)[1],
    'LUKISAN': re.search(r'<svg width="0".*?</svg>', templat, re.S)[0],
    'LOGO': isi['LOGO'], 'FORM_DEPAN': isi['FORM_DEPAN'], 'FORM_BELAKANG': isi['FORM_BELAKANG'],
    'SOAL': '\n'.join(f'<li><details><summary>{t}</summary><p>{j}</p></details></li>' for t, j in SOAL),
    'KUNCI': ''.join(f'<li>{j}</li>' for _, j in SOAL),
}.items():
    fo = fo.replace('{{' + nama + '}}', nilai)
kepala, badan = fo.split('<main', 1)   # U+2060: kata seperti check-in jangan terpotong di ujung baris
fo = kepala + '<main' + re.sub(r'>[^<]+', lambda m: re.sub(r'(?<=[A-Za-z]{2})-(?=[a-z]{2})', '-\u2060', re.sub(r', KTV-(\d+)-', ', KTV-\u2060\\1-\u2060', m[0])), badan)
assert '{{' not in fo and id_sheet not in fo and id_templat not in fo, 'buku FO belum lengkap atau memuat ID'
hasil = FORM / 'panduan-fo.html'
hasil.write_text(fo, encoding='utf-8')
print(f'{hasil} jadi, {len(urutan)} halaman, {len(fo.encode())} byte')
