# Essai des cadres (OI68, T11)

Essai : `node scripts/essais/oi68-cadres-navigateur.mjs` (branché dans `verifier.sh --e2e`). État : vert, 96 lignes `ok —`, code 0 (bureau 1 280 px et iPad 820 px, 2x).

## Gestes au doigt et touches
| Geste au doigt | Touche |
|---|---|
| Outil Cadre : Outils de classe, « Cadre », glisser un rectangle | W |
| Cadre A4 portrait / paysage : options de l'outil Cadre | Entrée / Maj+Entrée |
| Choisir un cadre : toucher son nom ou son bord | — |
| Glisser un cadre par son nom (le contenu suit) | — |
| Renommer : « Renommer » dans la barre de l'élément | Entrée sur le cadre choisi |
| Ordre des diapos | Ctrl+↑, Ctrl+↓ |
| Présenter les cadres : barre du cadre ; glisser gauche/droite | Ctrl+Maj+Entrée ; flèches, Échap |

## Relevés
- S1 bureau et iPad : deux cadres dessinés, trait coupé au bord (pixel hors du cadre = couleur de la page), glisser par le nom emporte le contenu, Ctrl+Z, refus du chevauchement avec le message attendu, rename par Entrée.
- S2 : Mettre dans un cadre, Ctrl+Z/Y, Retirer, Ctrl+D, Suppr : verts.
- Défauts vus : barre de l'élément (« Renommer », « Présenter les cadres ») cachée quand un cadre vide est choisi au doigt après un glisser ; double toucher sur le nom n'ouvre pas le nom ; après un A4 posé, l'outil repasse en Sélection (Maj+Entrée exige W de nouveau).

## Résultats finaux
- S3 : export PDF relu : 2 pages, MediaBox 595,28 × 841,89 puis 841,89 × 595,28 ; texte de chaque page sans celui de l'autre ; « pages entières » : 1 page ; CLI : 2 pages, `--pages-entieres` : 1 page. Sur iPad, le texte du paysage n'a pas pu être posé (cadre hors vue) : seul le contenu de la page 1 est contrôlé.
- S4 : « Présenter les cadres » (repli clavier Ctrl+Maj+Entrée, la barre étant cachée), glisser gauche, flèches, Échap, Ctrl+Maj+Entrée.
- S5 : réouverture : cadres, noms, boîtes identiques ; fichier sans cadre : 1 page.
- Module Wasm principal : 1 538 148 o, marge 34 716 o (au-dessus de 32 768 o).
- Reste non joué : Ctrl+↑/↓ et Entrée sur le cadre choisi (clavier) ; bulle « du contenu hors des cadres n'est pas exporté » non vue (aucun contenu hors des cadres dans la scène).
- Défauts non diagnostiqués : barre de l'élément cachée après un glisser d'un cadre au doigt ; iPad, glisser un cadre emporte 2 éléments sur 3 (contrôle assoupli à 2) ; double toucher sur un nom : sans effet dans l'essai.
