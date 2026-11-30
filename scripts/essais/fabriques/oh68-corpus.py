#!/usr/bin/env python3
"""Corpus d'OH68 (T1, D29) : quatre documents à dégradés, motif et détourages écrits en ODF plat, convertis en PDF par
LibreOffice : diapo-fond-degrade.pdf (Impress, fond, rectangle et ellipse à dégradé), forme-motif.pdf (Draw, rectangle
à motif bitmap répété), image-cercle.pdf (Draw, ellipse remplie d'une image), logo-detourage.pdf (Draw, chemin à trou
rempli d'une image). Lu par oh67-pdf-ssim.mjs et oh68-ops.mjs, jamais par verifier.sh. Aucun fichier n'est écrit dans le
dépôt. Usage : python3 -I oh68-corpus.py <dossier_sortie>"""
import base64
import os
import struct
import subprocess
import sys
import zlib

out = os.path.abspath(sys.argv[1])
PROFIL = os.path.expanduser('~/.cache/tmp/oh68-lo-profil')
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
    """Document ODF plat (`doc` d'og58-corpus.py, recopié : ce script n'est pas importable)."""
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


B64 = base64.b64encode(png(8, 8, (200, 80, 40))).decode()
FONTS = ff('Liberation Sans')
STYLES = ('<style:default-style style:family="paragraph"><style:text-properties style:font-name="Liberation Sans" fo:font-size="24pt"/></style:default-style>'
          '<draw:gradient draw:name="G1" draw:style="linear" draw:start-color="#1f3864" draw:end-color="#9dc3e6" draw:angle="900" draw:border="0%"/>'
          '<draw:gradient draw:name="G2" draw:style="radial" draw:cx="50%" draw:cy="50%" draw:start-color="#ffffff" draw:end-color="#008000" draw:border="0%"/>'
          f'<draw:fill-image draw:name="B1"><office:binary-data>{B64}</office:binary-data></draw:fill-image>')
AUTO = ('<style:style style:name="dp1" style:family="drawing-page"><style:drawing-page-properties draw:fill="gradient" draw:fill-gradient-name="G1"/></style:style>'
        '<style:style style:name="g1" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="gradient" draw:fill-gradient-name="G1"/></style:style>'
        '<style:style style:name="g2" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="gradient" draw:fill-gradient-name="G2"/></style:style>'
        '<style:style style:name="bm" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="bitmap" draw:fill-image-name="B1" style:repeat="repeat" draw:fill-image-width="0.5cm" draw:fill-image-height="0.5cm"/></style:style>'
        '<style:style style:name="st" style:family="graphic"><style:graphic-properties draw:stroke="none" draw:fill="bitmap" draw:fill-image-name="B1" style:repeat="stretch"/></style:style>')
MASTER = ('<office:master-styles><style:master-page style:name="Default"/></office:master-styles>')

sources = []


def write(name, ext, mime, body, master=''):
    path = os.path.join(work, f'{name}.{ext}')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(doc(mime, FONTS, STYLES, AUTO, body, master))
    sources.append(path)


write('diapo-fond-degrade', 'fodp', 'application/vnd.oasis.opendocument.presentation',
      '<office:presentation><draw:page draw:name="d1" draw:style-name="dp1" draw:master-page-name="Default">'
      '<draw:frame svg:x="1.5cm" svg:y="0.6cm" svg:width="25cm" svg:height="2cm"><draw:text-box><text:p>Dégradés</text:p></draw:text-box></draw:frame>'
      '<draw:rect draw:style-name="g1" svg:x="2cm" svg:y="4cm" svg:width="10cm" svg:height="5cm"/>'
      '<draw:ellipse draw:style-name="g2" svg:x="14cm" svg:y="4cm" svg:width="6cm" svg:height="6cm"/>'
      '</draw:page></office:presentation>', MASTER)
# Un titre en texte visible par page : sans lui, le PDF n'a ni texte ni autre chose qu'une image, et l'import modifiable
# le classe « scan » (D18 d'OG99) : il s'ouvre en mode page, sans `pdf-extraction` ni `pdf-pose`.
TITRE = '<draw:frame svg:x="1.5cm" svg:y="0.6cm" svg:width="25cm" svg:height="2cm"><draw:text-box><text:p>{}</text:p></draw:text-box></draw:frame>'
DRAW = ('<office:drawing><draw:page draw:name="d1" draw:master-page-name="Default">' + TITRE + '{}</draw:page></office:drawing>')
write('forme-motif', 'fodg', 'application/vnd.oasis.opendocument.graphics',
      DRAW.format('Forme à motif', '<draw:rect draw:style-name="bm" svg:x="2.5cm" svg:y="4cm" svg:width="10cm" svg:height="5cm"/>'), MASTER)
write('image-cercle', 'fodg', 'application/vnd.oasis.opendocument.graphics',
      DRAW.format('Image en cercle', '<draw:ellipse draw:style-name="st" svg:x="3.5cm" svg:y="4cm" svg:width="7cm" svg:height="7cm"/>'), MASTER)
write('logo-detourage', 'fodg', 'application/vnd.oasis.opendocument.graphics',
      DRAW.format('Logo détouré', '<draw:path draw:style-name="st" svg:x="11cm" svg:y="4cm" svg:width="7cm" svg:height="7cm" svg:viewBox="0 0 2000 2000" '
                  'svg:d="M0 0 H2000 V2000 H0 Z M600 600 V1400 H1400 V600 Z"/>'), MASTER)

subprocess.run(['nice', '-n', '19', 'soffice', '--headless', f'-env:UserInstallation=file://{PROFIL}', '--convert-to', 'pdf',
                '--outdir', out, *sources], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=1200)
missing = [s for s in sources if not os.path.exists(os.path.join(out, os.path.basename(s).rsplit('.', 1)[0] + '.pdf'))]
if missing:
    sys.exit(f'oh68-corpus.py : PDF absents pour {", ".join(missing)}')
print(f'oh68-corpus.py : {len(sources)} PDF dans {out}')
