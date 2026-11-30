#!/usr/bin/env python3
"""Corpus d'OH67 (cadrage oh67-tableaux-pdf, D25, DA6) : six documents à tableaux écrits en ODF plat, convertis en PDF
par LibreOffice en ligne de commande : grille-pleine.pdf (Writer, 4 × 5, en-tête gras sur fond, colonne de nombres à
droite, une case à deux lignes), lignes-seules.pdf (Writer, filets horizontaux seuls), fusions.pdf (Writer, une fusion
de 2 colonnes et une de 2 lignes), deux-pages.pdf (Writer, 3 colonnes, 59 lignes, en-tête répété), diapo-tableau.pdf
(Impress, fond d'en-tête, marges de case de 0,25 cm), douteux.pdf (Writer, une image dans une case). Lu par
oh67-pdf-ssim.mjs et par l'option --corpus d'oh67-tableaux-pdf-navigateur.mjs, jamais par verifier.sh. Aucun fichier
n'est écrit dans le dépôt. Usage : python3 -I oh67-corpus.py <dossier_sortie>"""
import base64
import os
import struct
import subprocess
import sys
import zlib

out = os.path.abspath(sys.argv[1])
PROFIL = os.path.expanduser('~/.cache/tmp/oh67-lo-profil')
os.makedirs(out, exist_ok=True)
work = os.path.join(out, 'sources')
os.makedirs(work, exist_ok=True)

NS = ('xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" '
      'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" '
      'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" '
      'xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" '
      'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" '
      'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" '
      'xmlns:xlink="http://www.w3.org/1999/xlink" '
      'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" '
      'xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" '
      'office:version="1.3"')


def doc(mime, fonts, styles, auto, body, master=''):
    """Document ODF plat (`doc` d'og58-corpus.py, recopié : ce script n'est pas importable et OH69 le change)."""
    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<office:document {NS} office:mimetype="{mime}">'
            f'<office:font-face-decls>{fonts}</office:font-face-decls><office:styles>{styles}</office:styles>'
            f'<office:automatic-styles>{auto}</office:automatic-styles>{master}<office:body>{body}</office:body></office:document>')


def ff(*names):
    return ''.join(f'<style:font-face style:name="{n}" svg:font-family="\'{n}\'"/>' for n in names)


def png(w, h, rgb):
    """PNG RVB uni `w × h`, écrit à la main (zlib) : aucune dépendance."""
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


FONTS = ff('Liberation Sans')
STYLES = ('<style:default-style style:family="paragraph"><style:text-properties style:font-name="Liberation Sans" fo:font-size="11pt"/></style:default-style>'
          '<style:style style:name="Standard" style:family="paragraph"/>')
CELL = 'fo:padding="0.1cm" fo:border="0.5pt solid #000000"'
ONLY_BOTTOM = 'fo:padding="0.1cm" fo:border-left="none" fo:border-right="none" fo:border-bottom="0.5pt solid #000000"'
AUTO = ('<style:style style:name="T" style:family="table"><style:table-properties style:width="16cm" table:align="left"/></style:style>'
        f'<style:style style:name="C" style:family="table-cell"><style:table-cell-properties {CELL}/></style:style>'
        f'<style:style style:name="H" style:family="table-cell"><style:table-cell-properties {CELL} fo:background-color="#d9e2f3"/></style:style>'
        f'<style:style style:name="S1" style:family="table-cell"><style:table-cell-properties {ONLY_BOTTOM} fo:border-top="0.5pt solid #000000"/></style:style>'
        f'<style:style style:name="S" style:family="table-cell"><style:table-cell-properties {ONLY_BOTTOM} fo:border-top="none"/></style:style>'
        '<style:style style:name="PB" style:family="paragraph" style:parent-style-name="Standard"><style:text-properties fo:font-weight="bold"/></style:style>'
        '<style:style style:name="PR" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:text-align="end"/></style:style>')
COVERED = '<table:covered-table-cell/>'


def cell(text, style='C', para='Standard', extra=''):
    paras = ''.join(f'<text:p text:style-name="{para}">{t}</text:p>' for t in text.split('\n'))
    return f'<table:table-cell table:style-name="{style}" office:value-type="string"{extra}>{paras}</table:table-cell>'


def table(name, ncols, rows, header=None):
    head = '' if header is None else f'<table:table-header-rows><table:table-row>{header}</table:table-row></table:table-header-rows>'
    body = ''.join(f'<table:table-row>{r}</table:table-row>' for r in rows)
    return (f'<table:table table:name="{name}" table:style-name="T"><table:table-column table:number-columns-repeated="{ncols}"/>'
            f'{head}{body}</table:table>')


def writer(name, title, content):
    path = os.path.join(work, f'{name}.fodt')
    body = f'<office:text><text:p text:style-name="PB">{title}</text:p>{content}<text:p/></office:text>'
    with open(path, 'w', encoding='utf-8') as f:
        f.write(doc('application/vnd.oasis.opendocument.text', FONTS, STYLES, AUTO, body))
    return path


GAZ = [('O2', 'oui', 'non', '12,5'), ('CO2', 'non', 'oui', '8'), ('N2', 'oui\nà froid', 'oui', '140'), ('Ar', 'non', 'non', '0,9')]
JOURS = [('Jour', 'Matin', 'Soir'), ('Lundi', 'Maths', 'Sport'), ('Mardi', 'Français', 'Musique'), ('Mercredi', 'Histoire', 'Dessin'), ('Jeudi', 'Anglais', 'Sciences')]
IMAGE = (f'<draw:frame svg:width="1.5cm" svg:height="1cm" text:anchor-type="as-char"><draw:image><office:binary-data>'
         f'{base64.b64encode(png(30, 20, (40, 120, 200))).decode()}</office:binary-data></draw:image></draw:frame>')
sources = [
    writer('grille-pleine', 'Relevé des gaz', table('T1', 4, [''.join(cell(h, 'H', 'PB') for h in ('Gaz', 'Entrée', 'Sortie', 'Débit'))]
                                                     + [''.join(cell(v) for v in r[:3]) + cell(r[3], para='PR') for r in GAZ])),
    writer('lignes-seules', 'Emploi du temps', table('T2', 3, [''.join(cell(v, 'S1' if j == 0 else 'S', 'PB' if j == 0 else 'Standard') for v in r)
                                                              for j, r in enumerate(JOURS)])),
    writer('fusions', 'Fusions', table('T3', 4, [
        cell('Gaz') + cell('Fusion large', extra=' table:number-columns-spanned="2" table:number-rows-spanned="1"') + COVERED + cell('Débit'),
        cell('Fusion haute', extra=' table:number-columns-spanned="1" table:number-rows-spanned="2"') + cell('a') + cell('b') + cell('c'),
        COVERED + cell('d') + cell('e') + cell('f'),
        cell('Ar') + cell('g') + cell('h') + cell('i')])),
    writer('deux-pages', 'Notes de la classe', table('T4', 3, [cell(f'Ligne {k}') + cell('6e A') + cell(str(10 + k % 10), para='PR') for k in range(1, 60)],
                                                      header=''.join(cell(h, 'H', 'PB') for h in ('Élève', 'Classe', 'Note')))),
    writer('douteux', 'Matériel', table('T5', 3, [
        cell('Nom') + cell('Image') + cell('Salle'),
        cell('Loupe') + f'<table:table-cell table:style-name="C" office:value-type="string"><text:p>{IMAGE}</text:p></table:table-cell>' + cell('B2'),
        cell('Règle') + cell('Rien') + cell('B3')])),
]

# Présentation : un titre et un tableau 3 × 3, fond d'en-tête, bordures fines ; marges de case par défaut (0,25 cm).
IMPRESS = ('<style:style style:name="ce" style:family="table-cell"><style:graphic-properties draw:fill="none"/>'
           '<style:paragraph-properties fo:border="0.5pt solid #000000"/><style:text-properties fo:font-size="18pt"/></style:style>'
           '<style:style style:name="ceH" style:family="table-cell"><style:graphic-properties draw:fill="solid" draw:fill-color="#d9e2f3"/>'
           '<style:paragraph-properties fo:border="0.5pt solid #000000"/><style:text-properties fo:font-size="18pt" fo:font-weight="bold"/></style:style>')
ROWS = [('Gaz', 'Entrée', 'Sortie'), ('O2', 'oui', 'non'), ('CO2', 'non', 'oui')]
CELLS = ''.join('<table:table-row>' + ''.join(f'<table:table-cell table:style-name="{"ceH" if j == 0 else "ce"}" office:value-type="string"><text:p>{v}</text:p></table:table-cell>' for v in r)
                + '</table:table-row>' for j, r in enumerate(ROWS))
SLIDE = ('<office:presentation><draw:page draw:name="d1" draw:master-page-name="Default">'
         '<draw:frame svg:x="1.5cm" svg:y="0.6cm" svg:width="25cm" svg:height="2cm"><draw:text-box><text:p>Tableau des échanges</text:p></draw:text-box></draw:frame>'
         f'<draw:frame svg:x="3cm" svg:y="4cm" svg:width="20cm" svg:height="6cm"><table:table><table:table-column table:number-columns-repeated="3"/>{CELLS}</table:table></draw:frame>'
         '</draw:page></office:presentation>')
impress = os.path.join(work, 'diapo-tableau.fodp')
with open(impress, 'w', encoding='utf-8') as f:
    f.write(doc('application/vnd.oasis.opendocument.presentation', FONTS, '', IMPRESS, SLIDE,
                '<office:master-styles><style:master-page style:name="Default"/></office:master-styles>'))
sources.append(impress)

subprocess.run(['nice', '-n', '19', 'soffice', '--headless', f'-env:UserInstallation=file://{PROFIL}', '--convert-to', 'pdf',
                '--outdir', out, *sources], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=1200)
missing = [s for s in sources if not os.path.exists(os.path.join(out, os.path.basename(s).rsplit('.', 1)[0] + '.pdf'))]
if missing:
    sys.exit(f'oh67-corpus.py : PDF absents pour {", ".join(missing)}')
print(f'oh67-corpus.py : {len(sources)} PDF dans {out}')
