# Cadrage — OT90 : relief des objets de la page, base dix et fractions

## 1. Demande et gabarit
Un relief commun, peint par la page elle-même, donne à la base dix et aux fractions le style des dés, à l'écran comme dans le PDF, sans toucher aux anciens fichiers. Gabarit : courte.

## 2. Décisions
| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| D1 | Donnée | champ facultatif `relief` de l'aspect (`Look`), `block` ou `slab` ; absent = plat | Jérôme 26/12 (go sur les conseils OT84) ; patron `dragCopy` (OG23) | oui |
| D2 | Écriture | `SetStyle` seul, sur une forme remplissable ; valeur inconnue lue plate, gardée au fichier | patron `dragCopy`, `element.rs` | oui |
| D3 | Peinture | module `relief.ts` appelé par `paintShape` : ombre en couches, flanc, dessus à arête dégradée | `voie-technique.md` OT84 | oui |
| D4 | `block` | flancs bas et droit : base dix ; `slab` : épais, sans flanc : fractions | brief points 4 et 5 | oui |
| D5 | Lumière | fixe dans la page (en haut à gauche), même si l'objet tourne | `style.md` OT84 | oui |
| D6 | Groupe | les membres voisins d'un même groupe portent une seule ombre, puis se peignent du haut à gauche au bas à droite ; s'ils se recouvrent, l'ordre de la page est gardé | sans cela une part ombre sa voisine | oui |
| D7 | Copie d'écran | par genre, forme, taille, couleurs et matrice de l'appareil ; faite à la deuxième demande ; 48 Mo au plus ; jamais à l'export | brief point 2 | oui |
| D8 | Couleurs | base dix jaune, bleu, orange ; part prise `#4dabf7` exact, `isBlue` inchangé | brief points 4 et 5 | oui |
| D9 | Contour | le trait de la forme reste peint : il fait le joint, et suit la couleur choisie | choix de l'agent | oui |
| D10 | Aspects dessinés | tracé à main levée, hachures, dégradé, sans fond, transparence (sous 100 %) : dessin plat d'avant | choix de l'agent | oui |
| D11 | Anciens objets | restent plats, aussi après « Casser » et « Regrouper » | brief point 3 | oui |
| D12 | Bord d'export | boîte élargie (`relief.ts`) pour le PDF et les vignettes ; `bounds` du cœur inchangé | brief point 6 | oui |

## 3. Carte d'impact
| Endroit | Touché | Pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/{element,style}.rs` | oui | champ, lecture, écriture | V |
| `crates/roomboard-wasm/src/lib.rs` `set_style` | oui | pont | V |
| `apps/web/src/core/{look,wasm-core}.ts` | oui | vue et patch | V |
| `engine/render/canvas2d.ts` | oui | `paintShape`, boucles, fantômes | V |
| `engine/render/record-ctx.ts`, `pdf.rs` | non | aplats, alpha et dégradés déjà écrits | V |
| `app/pdf-export.ts`, `app/thumbnail.ts` | oui | bord d'export | V |
| `engine/maths/{base-ten,fractions}.ts` | oui | pose du relief | V |
| `engine/maths/money.ts` | non | OT91 | V |
| `appendStrokes`, `repaintMediaBoxes`, `cull` de `canvas2d.ts` | non | ne trient que des traits, jamais une forme | V |
| `apps/cli/src/formats.ts`, `cli-essai.mjs`, Aide | oui | D15 du socle ; texte | V |

- Effets de bord : vues des blocs et des fractions neuves portent `look.relief` (tests `base-ten`, `fractions`, `maths`).
- Chantiers en cours : PR 270 (OT79, dés), PR 271 (OT85, barre) ; OT75 (Aide).
- Termes cherchés : `dragCopy`, `drag_copy`, `paintShape`, `paintContent`, `bounds(`, `LOOK_KEYS`, `isBlue`.
- Modules réutilisés : `Look`/`StylePatch` (étendre), `makeLayer` et `strokeWith` de `canvas2d.ts` (réutiliser), `linePath`, `cornerRadius` (réutiliser). Nouveau module : `engine/render/relief.ts` (aucun peintre de volume existant dans la page).

## 4. Hypothèses à revoir
1. Visibles : force de l'ombre et hauteur des flancs (réglées sur captures).
2. Autres : 48 Mo de copies d'écran ; dessin plat d'une forme transparente.
3. Accepté : pendant qu'une vidéo joue, deux formes d'un même groupe séparées par un trait peuvent partager leur ombre dans la seule boîte de la vidéo.

## 5. Scénarios
- S1 : poser unité, dizaine, centaine ; casser, regrouper ; annuler.
- S2 : poser disque et barre, colorier des parts, le texte suit ; une fraction ancienne se compte juste.
- S3 : exporter en PDF : dessin vectoriel, aucune image.
- S4 : ouvrir le fichier neuf dans la 0.1.4 : formes plates, tout reste reconnu.
- S5 : 1 000 objets : mesure avant et après, écriture au stylet par-dessus.

## 6. Hors périmètre
Monnaie (OT91), cube de mille, dessin de l'Aide (OT75), autres outils.
