"""Membuat form-pemesanan/panduan.html dari templat.html dan Kode.gs.

ID spreadsheet tidak disimpan di repo. Tulis dulu di form-pemesanan/id-sheet.txt (diabaikan git).
Kalau skripnya sudah terpasang, ID proyeknya boleh ditulis di form-pemesanan/id-skrip.txt (diabaikan git juga).
Perlu Pillow: pip install pillow
"""
import base64, html, io
from pathlib import Path
from PIL import Image

DI = Path(__file__).resolve().parent
FORM = DI.parent
TANDA = 'ISI_ID_SPREADSHEET'

berkas_id = FORM / 'id-sheet.txt'
if not berkas_id.exists():
    raise SystemExit(f'Tulis dulu ID spreadsheet di {berkas_id}')
id_sheet = berkas_id.read_text(encoding='utf-8').strip()

berkas_skrip = FORM / 'id-skrip.txt'
link_skrip = 'https://script.google.com/home'
if berkas_skrip.exists():
    link_skrip = 'https://script.google.com/d/' + berkas_skrip.read_text(encoding='utf-8').strip() + '/edit'

kode = (FORM / 'Kode.gs').read_text(encoding='utf-8')
assert kode.count(TANDA) == 1, f'{TANDA} harus ada tepat satu kali di Kode.gs'
baris_id = next(i for i, baris in enumerate(kode.splitlines(), 1) if TANDA in baris)
kode = kode.replace(TANDA, id_sheet)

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
