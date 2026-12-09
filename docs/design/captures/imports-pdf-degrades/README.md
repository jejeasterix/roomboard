# Imports PDF dégradés (OH68) — captures 2x

Facteur d'échelle 2 (Chromium headless, `deviceScaleFactor: 2`). `*-avant.png` : application de la base `4f597187`
(`~/.cache/tmp/oh68-dist-avant`) ; `*-apres.png` : tête de la branche. Même PDF, même caméra, page entière.

- `degrades-p1-*` : rectangle à dégradé linéaire rouge → bleu et rond à dégradé radial vert (avant : aplats).
- `degrades-p2-*` : motif de carrés orange (avant : aplat de la zone ; après : carrés posés un à un).
- `degrades-p3-*` : page à dégradé et détourage.
- `lo-diapo-fond-degrade-*` : diapo LibreOffice, fond dégradé et titre modifiable (avant : 268 éléments ; après : 4).
- `chrome-forme-motif-*`, `lo-image-cercle-*`, `chrome-image-cercle-*`, `lo-logo-detourage-*` : forme à motif, image rognée en cercle, logo détouré.
- `diapo-fond-degrade-lo.png`, `formes-degrades-chrome.png`, `forme-deplacee.png`, `image-cercle.png`, `logo-trou.png` : captures de l'essai `oh68-pdf-degrades-navigateur.mjs --captures` (après seulement).

Critique (rendu après) : dégradés et motifs fidèles à la référence ; contours des formes un peu plus nets que la référence
(trait de 1 px de couleur d'arrêt sur le rond et le rectangle) ; le cadre du titre de la diapo LibreOffice reste un aplat bleu opaque
plus sombre que le fond voisin ; le bord du cercle de `chrome-image-cercle` est coupé d'un pixel (perte 0,0064).

## Jugement (impeccable)

Verdict : les huit sujets passent d'un rendu faux (aplats noirs, rond absent, carré non détouré) à un rendu juste ; aucun bloquant. Lecture à l'œil et mesure des pixels, sans la référence PDF côte à côte.
- Dégradés (`degrades-p1`, `degrades-p3`, `lo-diapo`) : pas de bande (paliers de 1 à 2 px, sauts de 3 au plus) ; détourage en cercle propre, bord lissé.
- À corriger : le rectangle rouge → bleu porte un trait violet uniforme d'environ 2 px qui tranche sur les deux bouts rouge et bleu ; le rond vert un liseré clair. Un enseignant le voit en zoomant, et sur `forme-deplacee.png`.
- Mineur : sommet du cercle de `chrome-image-cercle` aplati sur une vingtaine de pixels (pas de crénelage) ; motif de `degrades-p2` fidèle et régulier.
- Non jugeable : `chrome-forme-motif` et les images rognées sont d'une seule couleur (motif Chrome réduit à un aplat), donc une erreur de motif ou de cadrage d'image n'y serait pas visible ; il faut une image et un motif à détails.
- Hors chantier : le cadre de titre LibreOffice, opaque et coupé au bord droit sur `lo-*`, est identique avant et après.
