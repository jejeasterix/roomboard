# Essai des cadres (OI68, T11)

Essai : `node scripts/essais/oi68-cadres-navigateur.mjs` (branché dans `verifier.sh --e2e`). État : INCOMPLET, S1 et S2 verts, S3 à S5 à finir.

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
