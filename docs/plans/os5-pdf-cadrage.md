# Cadrage — OS5, PR 2 : PDF (export et import modifiable)

## 1. Demande et gabarit
Second lot d'OS5 : R6-3, W2-2, P2-1 à P2-6 de la revue OR90. Premier lot : `os5-resultats-faux-cadrage.md`.

## 2. Décisions

| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| 1 | R6-3 | `pdf_missing_pages` nomme les pages dont un caractère manque à la police. La page web les écrit en image (repli PC14, ces pages seulement) ; la CLI, sans rendu d'image, garde son PDF et ajoute un avis | note R6-3 ; D39 | oui |
| 2 | R6-3 | Espace fine et autres espaces absentes de la police → espace ; caractères sans dessin → retirés. Sans cela « 1 234 » sortait avec un carré vide | cmap de Liberation Sans (test) | oui |
| 3 | W2-2 | Chaque copie d'une page a son tableau `/Contents` ; copieur, polices et images restent partagés | note W2-2 ; `pdf-lib` 1.17.1 | oui |
| 4 | P2-1 | `pdfjsBinding.open` attend les fermetures en cours. Un seul endroit : toute ouverture y passe | note P2-1 ; `PDFWorker.create` de pdf.js | oui |
| 5 | P2-2 | Peinture sans chemin : ignorée | note P2-2 | oui |
| 6 | P2-3 | Masque 1 bit lu par son identifiant ; introuvable : compté | D11 d'OG99 | oui |
| 7 | P2-4 | État du texte rangé dans `Graphic`, rendu par `Q` | ISO 32000-1 § 9.3 | oui |
| 8 | P2-5 | Annotations lues dans leur repère, avec leur texte ; la valeur d'un champ est un texte à part, jamais jointe à son libellé | `beginAnnotation` de pdf.js | oui |
| 9 | P2-6 | Calque masqué : rien n'est importé. Deux textes au même endroit se départagent par leurs caractères | `isVisible` de pdf.js | oui |

## 3. Carte d'impact
Touchés (V) : `pdf.rs`, `roomboard-formats-wasm/src/lib.rs`, `container.ts`, `pdf-export.ts`, `pdf-convert.ts`,
`pdf-overlay-vector.ts`, `pdf-load.ts`, `pdf-render.ts` (type), `pdf-objects.ts`, `pdf-objects-reader.ts`. La CLI partage tout.
- **Effets de bord** : zones rejouées par pdf.js (`total`, `edges` inchangés, tests de `pdf-zones`) ; imports Office (même voie PDF).
- **Dépendance** : `ttf-parser` 0.25 devient directe ; krilla la tirait déjà (une ligne de `Cargo.lock`).
- **Modules réutilisés** : `fallbackOverlay`, `objectOf`, `maskPixels`, `pdfjsBinding`, avis de `pdf-convert.ts`.

## 6. Scénarios
- S5 PDF à champ rempli, case cochée, surlignage, signature 1 bit, calque masqué, couche OCR : l'import modifiable montre ce que montre la page telle quelle.
- S6 PDF à peinture sans chemin : il s'ouvre.
- S7 texte « ✓ » exporté : lisible dans le PDF.
- S8 page PDF dupliquée, annotée deux fois, exportée : chaque page n'a que ses annotations.

## 7. Hors périmètre
Rognage d'une annotation à son `Rect` ; mode de fusion et opacité des formes d'un PDF.
