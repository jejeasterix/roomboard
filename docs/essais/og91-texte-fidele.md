# OG91 — Texte fidèle : essais

## Taille du module principal

Mesure de D11 (cadrage), tâche T2, le 2026-11-29, sur les sources du commit `80b8604d` (branche `feat/og91-texte-fidele`).
Recette de `scripts/verifier.sh` : `cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release`, puis
`wasm-bindgen --target web --remove-name-section`, puis `pnpm exec wasm-opt -Oz`.

| Mesure | Octets |
|--------|--------|
| Avant (module de main, `apps/web/src/wasm/roomboard_wasm_bg.wasm`) | 1 468 404 |
| Après T1 et T2 | 1 471 892 |
| Ajout | 3 488 |
| Plafond (inchangé) | 1 572 864 |
| Marge restante | 100 972 |

La marge reste au-dessus du seuil d'arrêt de 40 960 o (GC2) et la taille sous 1 531 904 o. Aucun plafond touché,
`opt-level` inchangé. Le cœur ne reçoit que le schéma, les domaines et l'écriture ; la mise en page reste en TS (D9).

## Essai navigateur (T10)

`node scripts/essais/og91-texte-fidele-navigateur.mjs` (Chromium, 1280 × 900, repli) : S1 au doigt (événements tactiles),
S2 au clavier, S3 (socle v1), S4 (paragraphe PDF importé « modifiable »). 38 vérifications `ok`, dernière ligne
`OG91 texte fidèle : OK`. Relevés : « Justifié » garde la hauteur ; 6 lignes sur 8 touchent la bande du bord droit (les 2 dernières
lignes de paragraphe restent libres) ; « Aéré » 504 = 360 × 1,4 ; « Moyen » 540 = 504 + 36 ; trois Ctrl+Z défont chacun un
geste ; S2 : `line-height` 90px, zone à -14,2 px du haut du texte (attendu -22,5 × 0,633), export PDF : écart 47,36 pt (attendu 47,36).
S4 : **repli** constaté (4 lignes coupées, neutre, `lineHeight 1.2`) : le reflux justifié n'est pas posé sur ce paragraphe
fabriqué (même constat par la CLI, `cli-essai.mjs`) ; l'essai accepte l'un ou l'autre et relève lequel.

## Mesure tracemonkey (T10)

`node scripts/essais/og91-pdf-mesure.mjs ~/telechargements-roomboard/pdf/tracemonkey.pdf` (fichier jamais copié ; page 1,
modes « modifiable » et « telle quelle » dans le même navigateur, réduite à 612 × 792) :

| fichier | SSIM page 1 | textes | justifiés refluées | chevauchements |
|---|---|---|---|---|
| tracemonkey.pdf | 0.630 | 46 | 0 | 30 |

SSIM sous 0,72 et 30 chevauchements restants : relevé chiffré, reste « moyen », non bloquant (D31). Captures :
`docs/design/captures/imports-texte/og91-tracemonkey-modifiable.png` et `og91-tracemonkey-telle-quelle.png`. Constat visuel :
en « modifiable », la police est de remplacement (sans empattement au lieu de Times), aucun bloc n'est justifié (0 refluée),
des lignes se recoupent et débordent sur la suivante (résumé, colonne de droite), des lignes se superposent.
