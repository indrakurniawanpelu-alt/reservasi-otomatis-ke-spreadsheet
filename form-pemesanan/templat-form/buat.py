"""Membuat templat form reservasi (.docx) yang diunggah ke Google Drive sebagai Google Dokumen.

    python3 buat.py                     -> templat-form-reservasi.docx, berisi {{nama}}, {{kode}}, dan seterusnya
    python3 buat.py isi.json hasil.docx -> sudah terisi, untuk melihat hasil cetaknya

Kode.gs menyalin templat ini untuk setiap tamu, lalu mengganti tulisan dalam {{ }} dengan data tamunya.
Halaman 1 data tamu. Halaman 2: ruang kosong untuk salinan KTP, aturan menginap, dan tanda tangan.
Perlu python-docx dan Pillow: pip install python-docx pillow
"""
import io, json, re, sys
from pathlib import Path
from xml.sax.saxutils import escape

from docx import Document
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Mm, Pt, RGBColor
from PIL import Image

DI = Path(__file__).resolve().parent
LOGO = DI.parent.parent / 'website' / 'img' / 'logo-emas.png'

HIJAU, TUA, KREM, EMAS = '2F4323', '1F3D2B', 'FFF4DE', 'E9C98B'
COKLAT, REDUP, GARIS, LATAR = '8A6A3C', '7A5E36', 'C9B48F', 'F4F0E8'
LEBAR = 10204                      # 180 mm dalam twip, selebar isi halaman A4 bertepi 15 mm
KOLOM = [LEBAR // 4] * 4
TEPI = 60                          # jarak tulisan ke tepi sel, dalam twip (sekitar 1 mm)
MM = 1440 / 25.4                   # twip per milimeter
RUANG_KTP = 83                     # mm; bersama tepi atas halaman jadi hampir 10 cm, cukup untuk KTP 86 x 54 mm


# ===== Potongan XML =====

def gaya(huruf='Montserrat', pt=9, warna=TUA, tebal=False, miring=False, inggris=False):
    return (f'<w:rPr><w:rFonts w:ascii="{huruf}" w:hAnsi="{huruf}" w:cs="{huruf}" w:eastAsia="{huruf}"/>'
            + ('<w:b/>' if tebal else '<w:b w:val="0"/>') + ('<w:i/>' if miring else '<w:i w:val="0"/>')
            + f'<w:color w:val="{warna}"/><w:sz w:val="{round(pt * 2)}"/><w:szCs w:val="{round(pt * 2)}"/>'
            + f'<w:lang w:val="{"en-US" if inggris else "id-ID"}"/></w:rPr>')


def run(teks, **g):
    isi = ''.join('<w:tab/>' if p == '\t' else '<w:br/>' if p == '\n' else f'<w:t xml:space="preserve">{escape(p)}</w:t>'
                  for p in re.split(r'([\t\n])', teks) if p)
    return f'<w:r>{gaya(**g)}{isi}</w:r>'


def par(*runs, atas=0, bawah=0, rata='left', gaya_par='', lain='', baris=240, masuk=0):
    return ('<w:p><w:pPr>' + (f'<w:pStyle w:val="{gaya_par}"/>' if gaya_par else '')
            + lain + f'<w:spacing w:before="{round(atas * 20)}" w:after="{round(bawah * 20)}" w:line="{baris}" w:lineRule="auto"/>'
            + (f'<w:ind w:left="{masuk}" w:right="{masuk}"/>' if masuk else '') + f'<w:jc w:val="{rata}"/></w:pPr>' + ''.join(runs) + '</w:p>')


def garis(**sisi):
    """garis(bawah=6) -> garis emas di bawah; sisi yang tidak disebut tanpa garis. Tebal dalam 1/8 pt."""
    nama = {'atas': 'top', 'kiri': 'left', 'bawah': 'bottom', 'kanan': 'right'}
    return '<w:tcBorders>' + ''.join(
        f'<w:{x} w:val="single" w:sz="{sisi[n]}" w:space="0" w:color="{GARIS}"/>' if sisi.get(n) else f'<w:{x} w:val="nil"/>'
        for n, x in nama.items()) + '</w:tcBorders>'


def sel(lebar, *isi, rentang=1, latar=None, tegak='top', tepi=None):
    return (f'<w:tc><w:tcPr><w:tcW w:w="{lebar}" w:type="dxa"/>' + (f'<w:gridSpan w:val="{rentang}"/>' if rentang > 1 else '')
            + (tepi if tepi is not None else garis())
            + (f'<w:shd w:val="clear" w:color="auto" w:fill="{latar}"/>' if latar else '')
            + f'<w:vAlign w:val="{tegak}"/></w:tcPr>' + ''.join(isi) + '</w:tc>')


def baris(tinggi_mm, *sel_sel):
    return f'<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="{round(tinggi_mm * MM)}" w:hRule="atLeast"/></w:trPr>' + ''.join(sel_sel) + '</w:tr>'


def tabel(kolom, *baris_baris, tepi=(TEPI,) * 4):
    a, ki, b, ka = tepi            # jarak isi ke tepi sel: atas, kiri, bawah, kanan
    return (f'<w:tbl {nsdecls("w")}><w:tblPr><w:tblW w:w="{sum(kolom)}" w:type="dxa"/><w:tblInd w:w="{ki}" w:type="dxa"/><w:tblLayout w:type="fixed"/>'
            f'<w:tblCellMar><w:top w:w="{a}" w:type="dxa"/><w:left w:w="{ki}" w:type="dxa"/><w:bottom w:w="{b}" w:type="dxa"/><w:right w:w="{ka}" w:type="dxa"/></w:tblCellMar>'
            '</w:tblPr><w:tblGrid>' + ''.join(f'<w:gridCol w:w="{k}"/>' for k in kolom) + '</w:tblGrid>' + ''.join(baris_baris) + '</w:tbl>')


# ===== Bentuk yang berulang =====

def label(indonesia, inggris=''):
    return par(run(indonesia, pt=7.5, tebal=True), *([run('  ' + inggris, pt=7, warna=COKLAT, miring=True, inggris=True)] if inggris else []), bawah=1.5)


def nilai(*teks, **g):
    return ''.join(par(run(t, **{'pt': 9, **g})) for t in teks)


def judul_bagian(indonesia, inggris, atas=8):
    return par(run(indonesia, pt=8.5, warna=COKLAT, tebal=True), run('  ' + inggris, pt=8, warna=COKLAT, miring=True, inggris=True),
               atas=atas, bawah=2.5, gaya_par='Heading2', masuk=TEPI)


def kotak(tinggi, *isian, latar=None):
    """Satu baris berisi (label, inggris, [nilai...], rentang kolom). Kotak lebar isinya tulisan panjang dari tamu, jadi hurufnya sedikit lebih kecil."""
    sel_sel, ke = [], 0
    for indonesia, inggris, isi, rentang in isian:
        sel_sel.append(sel(sum(KOLOM[ke:ke + rentang]), label(indonesia, inggris), nilai(*isi, pt=8.5 if rentang > 1 else 9),
                           rentang=rentang, latar=latar, tepi=garis(bawah=4)))
        ke += rentang
    assert ke == 4, isian
    return baris(tinggi, *sel_sel)


ATURAN = [
    ('Dengan menandatangani form ini, saya setuju mematuhi House Rules dan seluruh peraturan yang dipasang di setiap unit Kebon Tuwuh Villa.',
     'By signing this form, I agree to follow the House Rules and all rules posted in each Kebon Tuwuh Villa unit.'),
    ('Saat masuk, saya memastikan seluruh fasilitas dalam keadaan normal dan baik. Bila ada kendala, saya segera melapor ke Front Office di WhatsApp 0817-9323-999.',
     'On arrival, I will check that all facilities are in good working order and report any issue to Front Office right away (WhatsApp 0817-9323-999).'),
    ('Saya tidak merokok di dalam kamar maupun kamar mandi. Merokok hanya di area luar ruangan atau area kolam. Pelanggaran dikenakan denda Rp500.000.',
     'No smoking inside the bedroom or bathroom; smoking only outdoors or by the pool. Violations incur a fine of IDR 500,000.'),
    ('Saya mematuhi peraturan kolam renang, termasuk tidak memakai sabun di area kolam. Pemakaian sabun di area kolam dikenakan denda Rp200.000.',
     'I will follow the pool rules, including no soap in the pool area. Using soap in the pool area incurs a fine of IDR 200,000.'),
    ('Early check-in dan late check-out hanya dengan persetujuan manajemen, biaya Rp50.000 per jam.',
     'Early check-in and late check-out require management approval, at IDR 50,000 per hour.'),
    ('Noda, kerusakan, atau kehilangan linen (sprei, sarung bantal, handuk, dan linen lainnya) serta kerusakan atau kehilangan fasilitas villa selama menginap menjadi tanggung jawab saya, dan dikenakan biaya penggantian atau penanganan sesuai ketentuan manajemen Kebon Tuwuh Villa.',
     'Stains, damage or loss of linen (sheets, pillowcases, towels and other linen) and any damage to or loss of villa property during my stay are my responsibility, charged for replacement or handling per Kebon Tuwuh Villa management policy.'),
    ('Saya menitipkan KTP asli sebagai jaminan, atau membayar deposit Rp100.000 bila tidak menitipkan KTP.',
     'I leave my original ID card as a guarantee, or pay a deposit of IDR 100,000 if I do not leave it.'),
    ('Hewan peliharaan tidak diperbolehkan.', 'Pets are not allowed.'),
]


def halaman_depan(gambar_logo):
    kepala = tabel([5700, LEBAR - 5700], baris(21,
        sel(5700, '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>' + gambar_logo + '</w:p>', latar=HIJAU, tegak='center'),
        sel(LEBAR - 5700,
            par(run('GUEST REGISTRATION FORM', pt=7, warna=EMAS, tebal=True, inggris=True), rata='right'),
            par(run('Form Reservasi', huruf='Cormorant Garamond', pt=20, warna=KREM), rata='right', gaya_par='Title'),
            par(run('No. {{kode}}', pt=7.5, warna=EMAS), rata='right'), latar=HIJAU, tegak='center')), tepi=(100, 200, 100, 200))
    besar = dict(huruf='Cormorant Garamond', pt=15, tebal=True)
    identitas = tabel(KOLOM, baris(16,
        sel(KOLOM[0] * 2, label('Nama lengkap', 'Full name'), nilai('{{nama}}', **besar), rentang=2, tepi=garis(bawah=4)),
        sel(KOLOM[2], label('Kode booking', 'Booking code'), nilai('{{kode}}', pt=10.5, tebal=True), tepi=garis(bawah=4)),
        sel(KOLOM[3], label('Unit', 'Villa no.'), nilai('{{unit}}', pt=10.5, tebal=True), tepi=garis(bawah=4))))
    reservasi = tabel(KOLOM,
        kotak(15.5, ('Check-in', 'Arrival', ['{{check_in}}', '{{jam_masuk}}'], 1), ('Check-out', 'Departure', ['{{check_out}}', '{{jam_keluar}}'], 1),
              ('Lama menginap', 'Nights', ['{{malam}}'], 1), ('Jam tiba', 'Arrival time', ['{{jam_tiba}}'], 1)),
        kotak(13, ('Tipe villa', 'Villa type', ['{{tipe}}'], 1), ('Jumlah tamu', 'Guests', ['{{jumlah_tamu}}'], 1),
              ('Extra bed', '', ['{{extra_bed}}'], 1), ('Tambahan lain', 'Other add-ons', ['{{tambahan}}'], 1)),
        kotak(15.5, ('Sumber booking', 'Channel', ['{{sumber}}'], 1), ('Pembayaran', 'Payment', ['{{pembayaran}}', '{{sisa}}'], 1),
              ('Permintaan tamu', 'Special request', ['{{permintaan}}'], 2)))
    data = tabel(KOLOM,
        kotak(13, ('Telepon / WhatsApp', 'Phone', ['{{telepon}}'], 1), ('Nomor polisi', 'Plate number', ['{{nomor_polisi}}'], 1),
              ('Tamu lain yang menginap', 'Other guests staying', ['{{tamu_lain}}'], 2)),
        baris(10, sel(LEBAR, label('Kewarganegaraan, nomor identitas, tanggal lahir, alamat', 'As on ID'),
              par(run('Sesuai KTP di halaman belakang'), run('  See ID copy overleaf', pt=7.5, warna=COKLAT, miring=True, inggris=True)), rentang=4, tepi=garis(bawah=4))))
    jaminan = tabel(KOLOM, kotak(21, ('Jaminan', 'Guarantee', ['☐ KTP asli', '☐ Deposit Rp100.000'], 1), ('Deposit diterima', 'Paid by', ['☐ Tunai', '☐ Transfer'], 1),
        ('Dikembalikan', 'Returned', ['☐ KTP', '☐ Rp ______________'], 1), ('Tanggal, paraf FO', 'Initials', [''], 1), latar=LATAR))
    petugas = tabel(KOLOM,
        kotak(21, ('Identitas asli diperiksa', '', ['☐ Ya', '☐ KTP sudah di-scan'], 1), ('Petugas check-in', '', ['Nama, paraf, jam'], 1),
              ('Kunci / akses diserahkan', '', ['☐ Ya, jam ________'], 1), ('Data masuk sistem', '', ['☐ Ya'], 1), latar=LATAR),
        kotak(21, ('Check-out', '', ['Jam ________'], 1), ('Unit diperiksa HK', '', ['Nama, paraf'], 1),
              ('Noda / rusak / hilang', '', ['☐ Tidak ada', '☐ Ada: ____________'], 1), ('Jaminan dikembalikan', '', ['☐ Utuh', '☐ Dipotong Rp ________'], 1), latar=LATAR))
    lanjut = par(run('Lanjut ke halaman belakang  ·  ', pt=7, warna=COKLAT, miring=True), run('Continued overleaf  →', pt=7, warna=COKLAT, miring=True, inggris=True),
                 '<w:r><w:br w:type="page"/></w:r>', atas=4, rata='right', masuk=TEPI)
    # Google Dokumen selalu menaruh satu paragraf sebelum tabel pertama. Dibuat sekecil mungkin supaya kopnya tidak turun.
    return [par(run('', pt=1), baris=20), kepala, par(run('', pt=4)), identitas, judul_bagian('RESERVASI', 'Reservation'), reservasi, judul_bagian('DATA TAMU', 'Guest details'), data,
            judul_bagian('JAMINAN MENGINAP', 'Stay guarantee, filled in by staff'), jaminan, judul_bagian('UNTUK PETUGAS', 'Staff use only'), petugas, lanjut]


def halaman_belakang():
    separuh = [LEBAR // 2, LEBAR - LEBAR // 2]
    ktp = tabel(separuh, baris(RUANG_KTP, sel(LEBAR, par(), rentang=2, tepi=garis(bawah=6))),
        baris(5, sel(separuh[0], label('↑ Salinan KTP / paspor', 'ID copy'), tegak='center'),
              sel(separuh[1], par(run('Hanya untuk registrasi menginap di Kebon Tuwuh Villa.', pt=7, warna=REDUP), rata='right'), tegak='center')))
    judul = par(run('Aturan Menginap', huruf='Cormorant Garamond', pt=19), run('\t{{kode}}   ·   Unit {{unit}}', pt=8.5, tebal=True),
                gaya_par='Heading1', atas=5, masuk=TEPI, lain=f'<w:tabs><w:tab w:val="right" w:pos="{LEBAR - TEPI}"/></w:tabs>')
    aturan = [par(run(a, pt=8.5), run('\n' + b, pt=7, warna=COKLAT, miring=True, inggris=True), gaya_par='ListNumber', bawah=6) for a, b in ATURAN]
    kiri, kanan = 5500, LEBAR - 5500
    ttd = tabel([kiri, kanan],
        baris(7, sel(kiri, par(run('Data Anda hanya dipakai untuk keperluan menginap dan keamanan.', pt=7, warna=REDUP)),
                     par(run('Your data is used only for your stay and security.', pt=7, warna=COKLAT, miring=True, inggris=True))),
              sel(kanan, label('Tanda tangan tamu', 'Guest signature'), tegak='bottom', tepi=garis(bawah=6))),
        baris(31, sel(kiri, par(run('Jl. Pangeran Wirosobo No. 29–31, Sorosutan,', pt=7, warna=COKLAT)),
                      par(run('Umbulharjo, Yogyakarta 55162  ·  @kebontuwuhvilla', pt=7, warna=COKLAT)), tegak='bottom'),
              sel(kanan, par(run('______________________________', pt=9), rata='center'), par(run('{{nama}}', pt=9.5, tebal=True), rata='center', atas=2),
                  par(run('{{tanggal_ttd}}', pt=8.5), rata='center', atas=1), tegak='bottom', tepi=garis(atas=6, kiri=6, bawah=6, kanan=6))))
    return [ktp, judul, judul_bagian('PERNYATAAN TAMU', 'House rules and guest declaration', atas=3), *aturan, par(run('', pt=3)), ttd, par(run('', pt=1), baris=20)]


# ===== Menyusun dokumen =====

def atur_gaya(d):
    def huruf(g, nama, pt, warna, tebal=False, miring=False):
        f = g.font
        f.name, f.size, f.bold, f.italic, f.color.rgb = nama, Pt(pt), tebal, miring, RGBColor.from_string(warna)
        r = g.element.get_or_add_rPr().find(qn('w:rFonts'))
        for a in list(r.attrib):
            if 'heme' in a: del r.attrib[a]
        for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): r.set(qn(a), nama)
    s = d.styles
    huruf(s['Normal'], 'Montserrat', 9, TUA)
    s['Normal'].paragraph_format.space_after = Pt(0)
    for nama, h, pt, w, t in (('Title', 'Cormorant Garamond', 20, TUA, False), ('Heading 1', 'Cormorant Garamond', 19, TUA, False), ('Heading 2', 'Montserrat', 8.5, COKLAT, True)):
        huruf(s[nama], h, pt, w, t)
        p = s[nama].element.get_or_add_pPr()
        for anak in list(p):
            if anak.tag == qn('w:pBdr'): p.remove(anak)
    huruf(s['List Number'], 'Montserrat', 8.5, TUA)
    bahasa = s.element.find(qn('w:docDefaults')).find(qn('w:rPrDefault')).find(qn('w:rPr')).find(qn('w:lang'))
    bahasa.set(qn('w:val'), 'id-ID')

    # Aturan menginap memakai nomor otomatis, jadi menambah atau menghapus satu aturan tidak merusak urutannya.
    nomor = d.part.numbering_part.element
    nomor.insert(0, parse_xml(f'<w:abstractNum {nsdecls("w")} w:abstractNumId="90"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/>'
        f'<w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="{290 + TEPI}" w:hanging="290"/></w:pPr>{gaya(pt=8.5, warna=COKLAT, tebal=True)}</w:lvl></w:abstractNum>'))
    nomor.append(parse_xml(f'<w:num {nsdecls("w")} w:numId="90"><w:abstractNumId w:val="90"/></w:num>'))
    p = s['List Number'].element.get_or_add_pPr()
    for anak in list(p):
        if anak.tag in (qn('w:numPr'), qn('w:tabs'), qn('w:ind'), qn('w:contextualSpacing')): p.remove(anak)
    p.insert(0, parse_xml(f'<w:numPr {nsdecls("w")}><w:ilvl w:val="0"/><w:numId w:val="90"/></w:numPr>'))
    p.append(parse_xml(f'<w:ind {nsdecls("w")} w:left="{290 + TEPI}" w:hanging="290"/>'))


def susun(isi=None):
    d = Document()
    atur_gaya(d)
    h = d.sections[0]
    h.page_width, h.page_height = Mm(210), Mm(297)
    h.top_margin, h.bottom_margin, h.left_margin, h.right_margin = Mm(12), Mm(9), Mm(15), Mm(15)
    h.header_distance = h.footer_distance = Mm(5)

    logo = Image.open(LOGO).convert('RGBA')
    logo = logo.resize((940, round(940 * logo.height / logo.width)), Image.LANCZOS)
    png = io.BytesIO(); logo.save(png, 'PNG', optimize=True); png.seek(0)
    sementara = d.add_paragraph().add_run()
    gambar = sementara.add_picture(png, width=Mm(72))
    gambar._inline.docPr.set('descr', 'Kebon Tuwuh Villa by Ayodhya')
    from lxml import etree
    gambar_logo = etree.tostring(sementara._r, encoding='unicode')

    badan = d.element.body
    for anak in list(badan):
        if anak.tag != qn('w:sectPr'): badan.remove(anak)
    akhir = badan.find(qn('w:sectPr'))
    for potong in halaman_depan(gambar_logo) + halaman_belakang():
        if isi: potong = re.sub(r'\{\{(\w+)\}\}', lambda m: escape(isi[m[1]]), potong)
        akhir.addprevious(parse_xml(potong if 'xmlns:w=' in potong.split('>')[0] else potong.replace('<w:p>', f'<w:p {nsdecls("w")}>', 1)))
    d.core_properties.title = 'Form Reservasi Kebon Tuwuh Villa'
    d.core_properties.author = d.core_properties.last_modified_by = 'Kebon Tuwuh Villa'
    d.core_properties.comments = ''
    return d


if __name__ == '__main__':
    if len(sys.argv) == 3:
        susun(json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))).save(sys.argv[2])
    else:
        susun().save(DI / 'templat-form-reservasi.docx')
