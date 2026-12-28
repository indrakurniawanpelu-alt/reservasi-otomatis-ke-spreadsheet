"""Membuat form-pemesanan/panduan.html dari templat.html dan Kode.gs.

ID tidak disimpan di repo. Tulis dulu ID spreadsheet di form-pemesanan/id-sheet.txt dan ID contoh kosong
form reservasi di form-pemesanan/id-templat.txt (dua-duanya diabaikan git).
Kalau skripnya sudah terpasang, ID proyeknya boleh ditulis di form-pemesanan/id-skrip.txt (diabaikan git juga).
Perlu Pillow: pip install pillow
"""
import base64, html, io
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
baris_id = next(i for i, baris in enumerate(kode.splitlines(), 1) if TANDA in baris)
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
    'BARIS_ID': str(baris_id),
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
