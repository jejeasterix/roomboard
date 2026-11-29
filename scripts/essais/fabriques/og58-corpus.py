#!/usr/bin/env python3
"""Corpus d'OG58 porté (cadrage og99-pdf-modifiable, D27, DA6) : diapos.fodp et polices.fodt au contenu de fabriquer.py
d'OG58 (sections « Polices non standard » et « Présentation »). Converti en PDF par LibreOffice dans l'essai
og99-pdf-modifiable-navigateur.mjs --corpus-og58, jamais par verifier.sh. Aucun PDF n'est écrit ici.
OH69 (cadrage oh69-imports-word, D25) : word.fodt, document de deux pages A4, converti en .docx, .doc et .odt par
oh69-imports-word-navigateur.mjs --libreoffice.
Usage : python3 -I og58-corpus.py <dossier_sortie> <png_a_integrer>"""
import base64
import os
import struct
import sys
import zlib

out, png = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
img = base64.b64encode(open(png, 'rb').read()).decode()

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


def doc(mime, fonts, styles, auto, body):
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<office:document {NS} office:mimetype="{mime}">
<office:font-face-decls>{fonts}</office:font-face-decls>
<office:styles>{styles}</office:styles>
<office:automatic-styles>{auto}</office:automatic-styles>
<office:body>{body}</office:body>
</office:document>'''


def ff(*names):
    return ''.join(f'<style:font-face style:name="{n}" svg:font-family="\'{n}\'"/>' for n in names)


def par_style(name, font, size, align='start', bold=False, color='#000000'):
    b = ' fo:font-weight="bold"' if bold else ''
    return (f'<style:style style:name="{name}" style:family="paragraph"><style:paragraph-properties fo:text-align="{align}" '
            f'fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="{font}" fo:font-size="{size}pt" fo:color="{color}"{b}/></style:style>')


def frame_img(name, w, h, extra=''):
    return (f'<draw:frame draw:name="{name}" svg:width="{w}cm" svg:height="{h}cm" {extra}>'
            f'<draw:image><office:binary-data>{img}</office:binary-data></draw:image></draw:frame>')


def tb(x, y, w, h, paras, st='gt'):
    return (f'<draw:frame draw:style-name="{st}" svg:x="{x}cm" svg:y="{y}cm" svg:width="{w}cm" svg:height="{h}cm"><draw:text-box>'
            + ''.join(f'<text:p text:style-name="{s}">{t}</text:p>' for s, t in paras) + '</draw:text-box></draw:frame>')


# Polices non standard (fabriquer.py, section 3).
fonts = ['Lato', 'Bitstream Charter', 'Courier 10 Pitch', 'C059', 'Nimbus Sans Narrow', 'Comic Sans MS']
auto = ''.join(par_style(f'F{i}', f, 16 + 2 * i) for i, f in enumerate(fonts))
body = '<office:text>' + ''.join(f'<text:p text:style-name="F{i}">Police {f} : Le vif renard brun saute par-dessus le chien paresseux 0123456789.</text:p>' for i, f in enumerate(fonts)) + '</office:text>'
open(f'{out}/polices.fodt', 'w').write(doc('application/vnd.oasis.opendocument.text', ff(*fonts), '', auto, body))

# Présentation : formes, image, texte, tableau (fabriquer.py, section 4).
ps = ('<style:style style:name="pr" style:family="presentation"><style:graphic-properties draw:stroke="none" draw:fill="none"/></style:style>'
      '<style:style style:name="g1" style:family="graphic"><style:graphic-properties draw:fill="solid" draw:fill-color="#4472c4" draw:stroke="solid" svg:stroke-color="#1f3864" svg:stroke-width="0.08cm"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:color="#ffffff" fo:font-size="20pt" style:font-name="Liberation Sans"/></style:style>'
      '<style:style style:name="g2" style:family="graphic"><style:graphic-properties draw:fill="solid" draw:fill-color="#ed7d31" draw:stroke="none"/><style:text-properties fo:color="#000000" fo:font-size="18pt"/></style:style>'
      '<style:style style:name="g3" style:family="graphic"><style:graphic-properties draw:stroke="solid" svg:stroke-color="#c00000" svg:stroke-width="0.12cm" draw:marker-end="Arrow" draw:marker-end-width="0.5cm" draw:fill="none"/></style:style>'
      '<style:style style:name="gt" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="none"/></style:style>'
      + par_style('PT', 'Liberation Sans', 40, 'start', True, '#1f3864') + par_style('PB', 'Liberation Sans', 24) + par_style('PL', 'Lato', 28, 'start', False, '#2e7d32')
      + '<style:style style:name="dp" style:family="drawing-page"><style:drawing-page-properties draw:fill="solid" draw:fill-color="#ffffff"/></style:style>')
styles = ('<draw:marker draw:name="Arrow" svg:viewBox="0 0 20 30" svg:d="M10 0l-10 30h20z"/>'
          '<style:style style:name="Std" style:family="graphic"/>')
master = '<office:master-styles><style:master-page style:name="M" style:page-layout-name="PL"/></office:master-styles>'
pl = '<style:page-layout style:name="PL"><style:page-layout-properties fo:page-width="28cm" fo:page-height="15.75cm" style:print-orientation="landscape"/></style:page-layout>'

s1 = tb(1.5, 1, 25, 2.5, [('PT', 'La respiration cellulaire')]) + tb(1.5, 4, 25, 9, [('PB', '• Glucose + oxygène → énergie'), ('PB', '• Se produit dans les mitochondries'), ('PB', '• Rejette du dioxyde de carbone et de l\'eau'), ('PL', 'Texte en Lato vert')])
s2 = (tb(1.5, 0.6, 25, 2, [('PT', 'Schéma du cycle')])
      + '<draw:rect draw:style-name="g1" svg:x="2cm" svg:y="4cm" svg:width="7cm" svg:height="3.5cm"><text:p>Glucose</text:p></draw:rect>'
      + '<draw:ellipse draw:style-name="g2" svg:x="17cm" svg:y="4cm" svg:width="7cm" svg:height="3.5cm"><text:p>Énergie</text:p></draw:ellipse>'
      + '<draw:line draw:style-name="g3" svg:x1="9.3cm" svg:y1="5.75cm" svg:x2="16.7cm" svg:y2="5.75cm"/>'
      + '<draw:custom-shape draw:style-name="g1" svg:x="10cm" svg:y="9.5cm" svg:width="6cm" svg:height="4cm"><text:p>Étoile</text:p><draw:enhanced-geometry draw:type="star5" svg:viewBox="0 0 21600 21600"/></draw:custom-shape>')
s3 = tb(1.5, 0.6, 25, 2, [('PT', 'Photo et légende')]) + frame_img('Img', 12, 9, 'svg:x="1.5cm" svg:y="3.5cm"') + tb(15, 5, 11, 6, [('PB', 'Image intégrée au format PNG avec transparence, posée à gauche.'), ('PL', 'Légende verte')])
trows = [['Gaz', 'Entrée', 'Sortie'], ['O₂', 'oui', 'non'], ['CO₂', 'non', 'oui']]
s4 = tb(1.5, 0.6, 25, 2, [('PT', 'Tableau des échanges')]) + ('<draw:frame svg:x="3cm" svg:y="4cm" svg:width="20cm" svg:height="6cm"><table:table>'
      '<table:table-column table:number-columns-repeated="3"/>' + ''.join('<table:table-row>' + ''.join(f'<table:table-cell office:value-type="string"><text:p>{c}</text:p></table:table-cell>' for c in r) + '</table:table-row>' for r in trows)
      + '</table:table></draw:frame>')
body = '<office:presentation>' + ''.join(f'<draw:page draw:name="D{i+1}" draw:style-name="dp" draw:master-page-name="M">{s}</draw:page>' for i, s in enumerate([s1, s2, s3, s4])) + '</office:presentation>'
pres = doc('application/vnd.oasis.opendocument.presentation', ff('Liberation Sans', 'Lato'), styles, pl + ps, body).replace('</office:automatic-styles>', '</office:automatic-styles>' + master)
open(f'{out}/diapos.fodp', 'w').write(pres)
# OH69 (D25) : document Word de deux pages A4. Page 1 : titre de niveau 1, paragraphe, image 1 ancrée à la page
# (11 cm × 5 cm, 8 × 6 cm, texte au-dessus et au-dessous), titre de niveau 2, paragraphes, section à deux colonnes.
# Page 2 (saut de page) : titre de niveau 2, tableau bordé de 3 colonnes × 4 lignes, paragraphe, image 2 ancrée à la page
# (2 cm × 14 cm). Liberation Serif pour le texte, Liberation Sans pour les titres. Repères lus par l'essai OH69.


def solid_png(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


img2 = base64.b64encode(solid_png(300, 200, (200, 80, 40))).decode()
LOREM = ('La cellule est la plus petite unité capable de vivre seule. Elle se nourrit, grandit, se divise et réagit à '
         'son milieu. Chaque être vivant est fait d\'une ou de plusieurs cellules.')


def wp(t, s='WP'):
    return f'<text:p text:style-name="{s}">{t}</text:p>'


def frame_page(name, data, page, x, y, w, h):
    return (f'<draw:frame draw:style-name="fr" draw:name="{name}" text:anchor-type="page" text:anchor-page-number="{page}" '
            f'svg:x="{x}cm" svg:y="{y}cm" svg:width="{w}cm" svg:height="{h}cm">'
            f'<draw:image><office:binary-data>{data}</office:binary-data></draw:image></draw:frame>')


wauto = (par_style('WP', 'Liberation Serif', 12)
         + par_style('WT', 'Liberation Sans', 26, 'start', True, '#1f3864')
         + par_style('WS', 'Liberation Sans', 18, 'start', True, '#2e7d32')
         + '<style:style style:name="WB" style:family="paragraph"><style:paragraph-properties fo:break-before="page" '
           'fo:margin-bottom="0.2cm"/><style:text-properties style:font-name="Liberation Sans" fo:font-size="18pt" '
           'fo:color="#2e7d32" fo:font-weight="bold"/></style:style>'
         + '<style:style style:name="Cols" style:family="section"><style:section-properties>'
           '<style:columns fo:column-count="2" fo:column-gap="0.8cm"/></style:section-properties></style:style>'
         + '<style:style style:name="Tab" style:family="table"><style:table-properties style:width="17cm" table:align="left"/></style:style>'
         + '<style:style style:name="TC" style:family="table-cell"><style:table-cell-properties fo:border="0.06cm solid #000000" '
           'fo:padding="0.15cm"/></style:style>'
         + '<style:style style:name="fr" style:family="graphic"><style:graphic-properties style:wrap="none" '
           'style:vertical-pos="from-top" style:vertical-rel="page" style:horizontal-pos="from-left" style:horizontal-rel="page"/></style:style>'
         + '<style:page-layout style:name="WL"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" '
           'fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2cm" fo:margin-right="2cm"/></style:page-layout>')
wmaster = '<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="WL"/></office:master-styles>'
cells = [['Organite', 'Rôle', 'Présent chez'], ['Noyau', 'garde l\'information', 'animaux, végétaux'],
         ['Mitochondrie', 'produit l\'énergie', 'animaux, végétaux'], ['Chloroplaste', 'capte la lumière', 'végétaux']]
table = ('<table:table table:name="Organites" table:style-name="Tab"><table:table-column table:number-columns-repeated="3"/>'
         + ''.join('<table:table-row>' + ''.join(f'<table:table-cell table:style-name="TC" office:value-type="string">{wp(c)}</table:table-cell>' for c in r)
                   + '</table:table-row>' for r in cells)
         + '</table:table>')
section = '<text:section text:style-name="Cols" text:name="Deux colonnes">' + ''.join(wp(f'{n}. {LOREM}') for n in range(1, 5)) + '</text:section>'
wbody = ('<office:text>'
         + frame_page('Image 1', img, 1, 11, 5, 8, 6) + frame_page('Image 2', img2, 2, 2, 14, 8, 6)
         + '<text:h text:style-name="WT" text:outline-level="1">La cellule, unité du vivant</text:h>'
         + wp(LOREM)
         + '<text:h text:style-name="WS" text:outline-level="2">Ce que fait une cellule</text:h>'
         + wp(LOREM) + wp(LOREM)
         + section
         + '<text:h text:style-name="WB" text:outline-level="2">Les organites</text:h>'
         + wp('Le tableau range trois organites selon leur rôle.')
         + table
         + wp(LOREM)
         + '</office:text>')
word = doc('application/vnd.oasis.opendocument.text', ff('Liberation Serif', 'Liberation Sans'), '', wauto, wbody)
open(f'{out}/word.fodt', 'w', encoding='utf-8').write(word.replace('</office:automatic-styles>', '</office:automatic-styles>' + wmaster))
print('ok')