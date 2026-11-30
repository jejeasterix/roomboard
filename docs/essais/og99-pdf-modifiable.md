# OG99 — PDF modifiable : mesures

Relevé par `node scripts/essais/og99-pdf-modifiable-navigateur.mjs --rapport` (sha fb8ac822, 2026-11-28), Chromium headless sur la VM, charge sur 5 min 20.4. Temps en millisecondes ; extraction : Worker, pose : page. Aucun chiffre n'est montré dans l'application (D26).

## diapos.pdf (4 pages, fabriqué)

| mesure | ms |
|---|---|
| pdf-extraction p3 | 54 |
| pdf-extraction p1 | 31 |
| pdf-extraction p4 | 29 |
| pdf-extraction p2 | 20 |
| pdf-pose p1 | 24 |
| pdf-pose p2 | 9 |
| pdf-pose p3 | 34 |
| pdf-pose p4 | 10 |

Photo de la page 3 glissée de 200 px en 20 pas : 2235 ms (déplacement 315.8, attendu 316.0).

## dense.pdf (1 page, 200 éléments, fabriqué)

| mesure | ms |
|---|---|
| pdf-extraction p1 | 205 |
| pdf-pose p1 | 95 |

- Tâches longues de plus de 200 ms pendant l'extraction : 0 (seuil H2-13) ; tâches longues relevées en tout : 5, la plus longue 291 ms.
- Sélection entière (156 éléments) glissée en 20 pas : 3936 ms, soit 196.8 ms par pas (sans seuil, H2-13).
- tracemonkey p. 1 : non mesuré (fichier hors dépôt, D26 ; page dense fabriquée à la place, H2-12).

## Avis

- Polices (polices.pdf) : polices.pdf : ouvert avec 2 avertissements : ⏎ - Police Calibri absente : remplacée par Arial. ⏎ - Police Comic Sans MS absente : remplacée par Arial.
- Polices posées : Arial, Lato, Times New Roman, Courier New
- Scan (scan.pdf) : Ce PDF est une image scannée : son texte ne peut pas devenir modifiable. Il est importé tel quel.

Les avis étaient des boîtes du navigateur (`alert`, H1-2) à cette mesure ; depuis OH73, ils s'affichent dans la bulle de l'app (`docs/design/captures/imports-pdf-texte/avis-apres.png`).

## Tailles

- Worker d'extraction et pdf.js qu'il embarque (`assets/pdf-objects-worker*`) : 34690 o.
- Module Wasm principal : 1 459 713 o, relevé par verifier.sh sur la tête intégrée (identique à main, aucun Rust changé ; 1 451 919 o au brief, avant les fusions récentes de main ; plafond 1 572 864 o, marge 113 151 o). Le 1 601 664 o qu'a d'abord écrit l'essai venait d'un module copié avant son passage par wasm-opt : chiffre faux, remplacé.
- Module formats : 2 807 294 o, relevé par verifier.sh (identique à main ; 2 795 715 o au brief ; plafond 3 145 728 o).

## Corpus d'OG58 (LibreOffice)

- diapos.pdf : 3 éléments en page 1, 5973 ms du dépôt au texte réécrit ; photo glissée de 315.7 (attendu 316.0), 2810 ms en 20 pas
- polices.pdf : 6 éléments en page 1, 5997 ms du dépôt au texte réécrit
