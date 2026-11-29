# OH72 — page 4:3 dans le cœur : preuves

Verdict : une page SMART 4:3 (800 × 600) s'importe en page de 1 920 × 1 440, son fond couvre toute la page : plus de bande grise sous 1 080. SSIM contre la vignette : 0,638 → 0,638 ; 0,646 → 0,646 ; 0,830 → 0,839. Le seuil 0,7 d'OG58 reste tenu sur 1 fichier sur 3 : la bande grise pesait peu dans la mesure (voir « Lecture »).

## Méthode

- Mesure d'OG93, inchangée : `node scripts/essais/og93-notebook-ssim.mjs [--dist <dossier>] [--captures <dossier> --nom <suffixe>] <fichier.notebook>…` (méthode : `docs/essais/og93-notebook.md`).
- « Avant » : `apps/web/dist` construit sur `origin/main` `4aee3080`. « Après » : tête de la branche `feat/oh72-page-4-3`. Builds et mesures sur la VM.
- Corpus : les trois fichiers d'OG93 (`~/telechargements-roomboard/notebook/`), lus sur place, jamais copiés ; leurs captures restent hors du dépôt (contenus tiers).

## Résultats

| fichier | SSIM avant | SSIM après |
|---|---|---|
| Maths_Shape_behind_the_box.notebook | 0,638 | 0,638 |
| Science_bottle_of_truth.notebook | 0,646 | 0,646 |
| History_Romans_Mosaics.notebook | 0,830 | 0,839 |

Deux fichiers restent sous 0,7 ; le seuil n'est pas relevé.

## Lecture

- La mesure compare la luminance. Le gris de la scène (245, 245, 248) et le fond de `Maths_Shape_behind_the_box` (223, 255, 251) ont la même luminance (≈ 245) : la bande grise n'y comptait presque pas. Le fond de `History_Romans_Mosaics` (230, 230, 250, luminance ≈ 232) s'en distingue : ce fichier gagne 0,009, et le gain se lit dans le bas de l'image (calcul par bandes de 20 lignes de la vignette, hors dépôt).
- L'écart restant vient d'ailleurs : polices de repli, texte dessiné en barres grises dans les vignettes, vignette périmée de `History_Romans_Mosaics` (écarts listés par OG93).
- Cadrage : « Ajuster la page » montre une page 4:3 en entier, centrée. Un premier essai, centré sans arrondi, posait la page entre deux pixels : 0,630 et 0,637 sur les deux premiers fichiers, toutes les bandes de l'image en léger retrait. Le décalage est maintenant arrondi au pixel (`fitFor`, `camera.ts`) : on retrouve 0,638 et 0,646, comme un cadrage en largeur.

## Captures

`docs/design/captures/imports-notebook-4-3/` (2x) :

- `page-avant.png`, `page-apres.png` : page 1 d'un `.notebook` fabriqué (800 × 600, fond #dffffb, sans fond image), cadrée par la mesure d'OG93. Avant : bande grise sous 1 080, le rectangle du bas la chevauche ; après : fond jusqu'en bas.
- `ecran-avant.png`, `ecran-apres.png` : l'écran entier (1 280 × 800), barre des pages ouverte. Avant : page paysage, bas coupé ; après : page 4:3 entière, choix « Écran 4:3 » actif, quatre modes sur deux rangées.

## Tailles des modules Wasm

| module | avant (`4aee3080`) | après |
|---|---|---|
| principal (`roomboard_wasm_bg`) | 1 481 302 o | 1 481 440 o (+138 o) |
| `formats` | 2 810 364 o | 2 810 455 o (+91 o) |

Mesurées après `wasm-opt -Oz`, comme `verifier.sh`. Aucun plafond changé.
