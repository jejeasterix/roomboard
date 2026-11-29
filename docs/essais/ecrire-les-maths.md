# Écrire les maths (OH46, lot 1) : essai au navigateur

Essai : `node scripts/essais/ecrire-les-maths-navigateur.mjs` (S1 à S6, doigt puis clavier, 109 lignes `ok —`). Captures : `--captures docs/design/captures/ecrire-les-maths` ; « avant » : `--avant --dist <construction de départ>`. Jamais écrites par `verifier.sh --e2e`.

## Gestes et touches

| Geste au doigt | Équivalent clavier |
|---|---|
| Exposant : x² dans la rangée Format, avant d'écrire ou sur la sélection | Ctrl+Maj+= |
| Indice : x₂ dans la rangée Format | Ctrl+= |
| Symbole : toucher un symbole de la rangée au-dessus du texte (elle défile à 820 px) | Ctrl+. arme, ← →, Entrée ; Échap désarme, un second Échap valide |
| Calculatrice : Outils de classe, onglet Maths | N |
| Calculer : touche = | Entrée |
| Poser sur la page : bouton, ou glisser le calcul sur la page | Ctrl+Entrée |
| Déplacer la calculatrice : glisser sa barre | Tab jusqu'à la barre, flèches (16 px, Maj : 64 px) |
| Remettre la calculatrice à sa place : (pas de geste) | Début, sur la barre |
| Fermer : Fermer | Échap |
| Touches de calcul : touches de la calculatrice | chiffres, + - * / (+ − × ÷), ( ), %, ^, virgule, R (racine), Suppr (tout effacer) |

## Choix tranchés
Lettre N pour la calculatrice ; 16 symboles ; code d'erreur du calcul en chaîne ; place de la calculatrice oubliée à la fermeture.

## Limites
Rangée de symboles absente de la fenêtre d'annotation ; ⌘. et Ctrl+. en coque (H11, H12) : aux essais du Mac et du PC. À 820 px avec le panneau d'options déplié, la rangée (812 px) ne trouve pas de place libre près d'un texte posé à droite du panneau : l'essai plie le panneau pour ses vérifications de place.

## Wasm
Module principal : 1 511 638 o (marge 61 226 o sous 1 572 864) ; module formats : 2 810 364 o.

## Captures (`docs/design/captures/ecrire-les-maths/`)
avant-texte-bureau, avant-texte-ipad, avant-maths-bureau, avant-maths-ipad ; texte-bureau, texte-ipad, maths-bureau, maths-ipad, exposant-bureau, symboles-bureau, symboles-ipad, symboles-ipad-clavier, calculatrice-bureau, calculatrice-ipad, aide-maths-bureau.
