# OT75 — L'Aide illustrée

## 1. Demande et gabarit
Jérôme, 25/12 : « La documentation doit être illustré autant que faire ce peu ». Lu par le canal : l'Aide de l'application. Un enseignant ouvre l'Aide et comprend un geste en le regardant, avant de lire. Gabarit : courte. Aucune version publiée.

## 2. Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | nature des dessins | des données (`[balise, attributs, enfants]`), comme `ICONS`, posées dans un `<svg>` par `Dynamic` ; aucune chaîne HTML | `ui/IconButton.tsx`, `ui/icons.ts` | oui |
| D2 | un seul style | pièces communes (`help/pieces.ts`) : doigt, deux doigts, paume, stylet, flèche violette, objet violet pâle, tirets gris pour « avant », fenêtre, bouton ; aucune scène ne fixe une couleur, les classes de `help.css` prennent les jetons de la charte | brief, point 3 ; `charte.md` | oui |
| D3 | qui a une image | tout geste qui se montre ; un geste qui n'est qu'un bouton à toucher montre ce bouton dans sa phrase | brief, points 1 et 2 | oui |
| D4 | boutons dans les phrases | un nom entre « » ou un nom de barre (« Outils de classe ») est dessiné en bouton, avec l'icône réelle ; table `help/buttons.ts`, contrôlée par un test | brief, point 2 | oui |
| D5 | touches | chaque touche est dessinée ; le texte lu et cherché ne change pas | brief, point 2 | oui |
| D6 | exhaustivité | chaque geste est dans `PICTURES` ou dans `NO_PICTURE` avec sa raison ; sinon le test échoue | brief, point 6 | oui |
| D7 | gestes de base | section neuve « Gestes de base », en tête : dessiner, choisir, déplacer, agrandir, tourner, entourer, écrire, gommer, paume, pot. Ils n'étaient nulle part dans l'Aide | brief, point 1 (« poser, glisser, tourner, agrandir, paume qui gomme ») | oui |
| D8 | lecteur d'écran | dessin masqué : la phrase dit tout ce qu'il montre | brief, point 4 | oui |
| D9 | largeur | panneau de 600 px au plus, image à gauche du texte ; sous 480 px de large, image au-dessus | brief, point 5 | oui |
| D10 | animation | aucune | brief, point 5 | oui |
| D11 | poids | les dessins partent dans un fichier à part, chargé à l'ouverture de l'Aide, seulement au-dessus de 50 Ko | brief, point 7 | oui |

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `ui/HelpPanel.tsx`, `ui/rb.css`, `ui/help.css` (neuf), `ui/help/*` (neuf) | oui | D1 à D10 | V |
| `ui/shortcuts.ts` | oui | textes faux corrigés, section D7 | V |
| `ui/HelpPanel.test.tsx`, `ui/grid-gestures.test.ts`, `ui/shortcuts.test.ts`, `vocabulaire.test.ts` (à garder vert) | oui | ordre des sections, compte des gestes, textes corrigés, mots interdits | V |
| essais `ot58`, `oh12`, `oh14`, `oh15`, `ot35`, `ot37`, `instruments`, `ecrire-les-maths`, `grille-classe`, `personnalisation-2` | non | ils lisent le texte et la place de l'Aide : à garder verts | V |
| `scripts/verifier.sh` | oui | essai neuf | V |
| `ui/Toolbar.tsx`, `ui/ObjectBar.tsx` (raccourcis des boutons) | non | `SHORTCUTS` ne change pas | V |
| cœur Rust, CLI, fichiers | non | aucun format | V |

Effets de bord : largeur de l'Aide (`personnalisation-2-navigateur.mjs`, S8.3), phrases changées (`HelpPanel.test.tsx`).
Chantiers en cours : PR 272 (OT87, le temps) et 273 (OT90, base dix et fractions) changent `shortcuts.ts` et ajoutent quatre gestes ; elles attendent la version 0.1.5. La seconde fusionnée ajoute ses images : le test D6 le lui dit.
Termes cherchés : HelpPanel, GESTURES, ICONS, iconElement, data-help, illustration, dessin.
Modules réutilisés : `Icon` et `ICONS` (réutiliser), `TOOL_ICONS`, `ACTION_ICONS`, `OBJECT_ACTIONS` (réutiliser), `shortcuts.ts` (étendre). Neuf : `ui/help/` ; aucun module ne dessine de geste.

## 4. Hypothèses à revoir
D7 (section ajoutée), D9 (600 px).

## 5. Décisions d'architecture
Aucune.

## 6. Scénarios d'acceptation
- S1 Ouvrir l'Aide, déplier chaque section : chaque titre a son icône, chaque geste a son dessin ou ses boutons, aucune image vide.
- S2 Chercher « gommer », « rideau », « crayon » : les lignes viennent avec leurs dessins.
- S3 1280 × 800, 1920 × 1080, 820 × 1180 : aucune barre horizontale, la barre d'outils reste libre.
- S4 Chaque geste dessiné fait dans l'application ce que montre le dessin.

## 7. Hors périmètre
Guide séparé ; dessins des nouveautés d'OT87 et d'OT90 ; version publiée.

## 8. Portes immédiates
Aucune.
