#!/usr/bin/env python3
"""Corpus d'OH29 (import lent avec images) : photos de synthèse par ffmpeg, puis par LibreOffice un PDF né d'un
traitement de texte (3 photos), un PPTX et son PDF (2 diapos à photo), et un .notebook SMART à fond photo. Lu par
oh29-fluidite-navigateur.mjs --corpus <dossier>, jamais par verifier.sh. Aucun fichier n'est écrit dans le dépôt.
Usage : python3 -I oh29-corpus.py <dossier_sortie>"""
import base64
import os
import subprocess
import sys
import zipfile

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
work = os.path.join(out, 'sources')
os.makedirs(work, exist_ok=True)


def photo(name, w, h, seed):
    """JPEG `w × h` d'appareil photo : dégradés et grain (ffmpeg, filtres lavfi)."""
    path = os.path.join(work, name)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f'gradients=s={w}x{h}:seed={seed}:n=5',
                    '-vf', 'noise=alls=18:allf=t', '-frames:v', '1', '-q:v', '3', path], check=True)
    return path


def b64(path):
    return base64.b64encode(open(path, 'rb').read()).decode()


photos = [photo(f'photo{i}.jpg', 4000, 3000, 11 + i) for i in range(3)]

NS = ('xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" '
      'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" '
      'xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" '
      'xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" '
      'xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" '
      'xmlns:xlink="http://www.w3.org/1999/xlink" '
      'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" '
      'xmlns:presentation="urn:oasis:names:tc:opendocument:xmlns:presentation:1.0" '
      'office:version="1.3"')


def image(path, w, h, extra=''):
    return (f'<draw:frame svg:width="{w}cm" svg:height="{h}cm" {extra}><draw:image>'
            f'<office:binary-data>{b64(path)}</office:binary-data></draw:image></draw:frame>')


AS_CHAR = 'text:anchor-type="as-char"'
PLACED = 'svg:x="6cm" svg:y="3cm"'

# Traitement de texte : titre, paragraphe et une photo par paragraphe (ancrée au paragraphe).
body = '<office:text>' + ''.join(
    f'<text:p>Sortie au parc, photo {i + 1} : les élèves observent les oiseaux.</text:p>'
    f'<text:p>{image(p, 15, 11.25, AS_CHAR)}</text:p>' for i, p in enumerate(photos)) + '</office:text>'
open(f'{work}/photos.fodt', 'w').write(
    f'<?xml version="1.0" encoding="UTF-8"?><office:document {NS} office:mimetype="application/vnd.oasis.opendocument.text">'
    f'<office:body>{body}</office:body></office:document>')

# Présentation : 2 diapos, un titre et une photo chacune.
slides = ''.join(
    f'<draw:page draw:name="d{i + 1}" draw:master-page-name="Default">'
    f'<draw:frame svg:x="1cm" svg:y="0.5cm" svg:width="26cm" svg:height="2cm"><draw:text-box><text:p>Diapo {i + 1}</text:p></draw:text-box></draw:frame>'
    f'{image(p, 16, 12, PLACED)}</draw:page>' for i, p in enumerate(photos[:2]))
open(f'{work}/diapos.fodp', 'w').write(
    f'<?xml version="1.0" encoding="UTF-8"?><office:document {NS} office:mimetype="application/vnd.oasis.opendocument.presentation">'
    '<office:master-styles><style:master-page style:name="Default"/></office:master-styles>'
    f'<office:body><office:presentation>{slides}</office:presentation></office:body></office:document>')


def soffice(src, fmt):
    subprocess.run(['soffice', '--headless', f'-env:UserInstallation=file://{work}/profil', '--convert-to', fmt,
                    '--outdir', out, src], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


soffice(f'{work}/photos.fodt', 'pdf')
soffice(f'{work}/diapos.fodp', 'pptx')
# La coque convertit un PPTX en PDF par LibreOffice, puis l'ouvre comme un PDF (C16) : même chemin ici.
soffice(f'{out}/diapos.pptx', 'pdf')

# .notebook SMART : fond photo (calque `background`), un rectangle et un texte.
page = ('<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        'width="800" height="600" viewBox="0 0 800 600">'
        '<g class="background"><image x="0" y="0" width="800" height="600" xlink:href="images/fond.jpg"/></g>'
        '<g class="foreground"><rect x="60" y="250" width="180" height="30" fill="#ffc0cb"/>'
        '<text x="50" y="100" font-size="30" fill="#000000">Leçon du jour</text></g></svg>')
manifest = ('<?xml version="1.0" encoding="UTF-8"?><manifest identifier="SMARTNotebook" '
            'xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2">'
            '<organizations/><resources><resource identifier="pages" href="page1.svg" type="webcontent" adlcp:scormType="asset">'
            '<file href="page1.svg"/></resource><resource identifier="images" type="webcontent" adlcp:scormType="asset">'
            '<file href="images/fond.jpg"/></resource></resources></manifest>')
with zipfile.ZipFile(f'{out}/fond.notebook', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('imsmanifest.xml', manifest)
    z.writestr('page1.svg', page)
    z.write(photos[2], 'images/fond.jpg')

for f in sorted(os.listdir(out)):
    if os.path.isfile(os.path.join(out, f)):
        print(f, os.path.getsize(os.path.join(out, f)))
