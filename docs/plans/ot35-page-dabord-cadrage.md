# OT35 — La page d'abord : cadrage

## 1. Demande et gabarit
À l'ouverture, toute la page se voit, rien ne la couvre, et ce qui sert à écrire est près du stylo (lot 4 de la revue OS90). Gabarit : chantier.
Go de Jérôme du 25/12/2026 pour les corrections C1 à C28, les retraits du § 6 et S2 à S5 de la revue. La revue reste privée.

## 2. Décisions
| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| D1 | Ajuster (C7) | Paysage et 4:3 : page entière dans la place libre entre les barres ; un second appui (bouton « Ajuster la page ») : pleine largeur, avec l'ascenseur de la page ; un troisième : entière. Le choix vaut pour les pages de l'onglet, pendant la séance | brief ; renverse la décision 10 de `personnalisation-1a-cadrage.md` pour le paysage | oui |
| D2 | Portrait, Infini | Inchangés : pleine largeur et ascenseur ; contenu entier | Jérôme, 27/11 (note 0318) | — |
| D3 | Place libre | Lue sur les îlots posés. Haut : îlots du haut, plus la rangée réservée quand la barre d'outils y est. Bas : îlots du bas, plus cette rangée si la barre est en bas. Côtés : îlots latéraux, plus une colonne pour le panneau d'options replié. Deux places essayées (à côté des îlots latéraux, ou sous eux) : la plus grande page gagne (tablette) | jugement | oui |
| D4 | Panneau (C4) | Replié tant que l'enseignant n'a rien choisi ; ouvert s'il l'a ouvert. Il s'ouvre seul pour un outil dont les choix ne sont que là (maths, cadre, note, média, objet 3D, élastique) | brief ; jugement | oui |
| D5 | Rangée (C12) | Outils de dessin : couleurs du profil complétées à quatre, palette, trois épaisseurs, choix actifs entourés. Une couleur ne change plus l'épaisseur, sauf si le profil donne des épaisseurs différentes à ses couleurs. Trait et Épaisseur quittent le panneau pour ces outils, pas pour une sélection. Barre flottante seulement : en bande (profil « Simple »), la rangée élargirait la barre, le panneau garde tout | brief ; renverse P19 de `usage-c1-profils-cadrage.md` | oui |
| D6 | Surligneur (S3) | Outil `highlighter`, même tracé que le Stylo : épaisseur constante, opacité 40 %, quatre couleurs et trois largeurs à lui, gardées sur l'appareil. Enregistré comme un trait avec `look.opacity` et `look.variability`, deux champs déjà lus par la 0.1.4 : aucun champ neuf | brief ; `engine/tools/pen.ts` | oui |
| D7 | Bouton du surligneur | Dans la rangée du Stylo (maquette 1) ; la barre d'outils n'a plus de place à 1280 px (OG19). Actif, il prend la place du Stylo dans la barre (icône et nom), comme le Stylo éphémère | maquette 1 ; OH12 | oui |
| D8 | Barre en bas (S4) | Bouton « Barre en bas » / « Barre en haut » dans l'îlot « Annuler et vue », gardé sur l'appareil. Il efface la place déplacée de la seule barre d'outils. Profil dont la barre d'outils n'est pas en haut (« Simple », profil modifié) : pas de bouton. « Remettre les barres à leur place » la remonte | brief ; jugement | oui |
| D9 | Doigt (C5) | Défaut gardé. Au premier vrai glisser d'un doigt qui déplace la page à cause du stylet : avis « Le doigt déplace la page », bouton « Écrire au doigt », une fois par séance | brief | oui |
| D10 | Onglets (C8) | « + » collé à droite ; l'onglet actif est amené dans la vue et raccourcit son titre, ses voisins dépassent et s'atteignent au doigt ou à la molette ; à l'étroit, seul l'actif garde sa croix ; « .roomboard » retiré du nom montré seulement | brief | oui |
| D11 | Défilement (C15) | Barre fine de 8 px partout, aucune sous les onglets | brief | oui |
| D12 | Poignées (§ 6) | Souris : transparentes hors survol et focus, place gardée (rien ne bouge sous le pointeur). Tactile : sans place, montrées par l'appui long sur la barre | brief ; jugement | oui |
| D13 | Reprise (reste d'OT34) | Reproduire par un test ; corriger seulement si vrai | brief | — |

> OT74 (25/12) : le resserrement à 44 px sur les petits écrans (`rb.css`, `data-compact`) cède devant une taille de barre choisie au curseur du profil ; la barre passe alors sur plusieurs rangées. Voir `ot74-taille-barre-cadrage.md`, D6 et D7.

## 3. Carte d'impact
Touchés (V) : `engine/camera.ts`, `engine/engine.ts` (fit, fitPage, followTop, scrollState, outils), `app/board-session.ts` (place libre, routeur), `app/island-watch.ts`,
`app/toolbar-host.ts`, `engine/input/router.ts`, `engine/input/gesture.ts`, `engine/item-style.ts`, `toolbar.ts`, `toolbar-profiles.ts` (catalogue), `device-settings.ts`,
`ui/Toolbar.tsx`, `ui/OptionsPanel.tsx`, `ui/Island.tsx`, `ui/island-place.ts`, `ui/TabsBar.tsx`, `ui/App.tsx`, `ui/item-state.ts`, `ui/icons.ts`, `ui/rb.css`, `app/recovery.ts`,
`scripts/essais/ot34-reprise-navigateur.mjs`, et les essais qui visent le panneau ou des points d'écran fixes.
Non touchés (V) : `crates/`, formats, CLI, exports (l'opacité d'un trait y est déjà rendue).

- **Effets de bord** : toute page paysage plus petite à l'écran (`engine.test.ts`) ; profils enregistrés : bouton « Barre en bas » ajouté par le catalogue (`profile-upgrade.test.ts`) ; style gardé d'avant lu avec les défauts du surligneur (`item-style.test.ts`).
- **Chantiers en cours** : OT36, PR 261 (`App.tsx`, `engine.ts`, `workspace.ts`, `commun.mjs`) ; `oh46-formule`, intouchable.
- **Termes cherchés** : fitPage, fitFor, fitTop, topBelowIslands, `"pen"`, strokeColor, data-preset, setItemStyle, itemStyle, scrollbar, finger, opacity.
- **Modules à réutiliser** : tracé : `createPenTool` (réutiliser) · cadre entier : `fitFrame`/`fitPage` de `camera.ts` (étendre) · ascenseur : `page-scrollbar.ts` (réutiliser) · avis : `showToast` (réutiliser) · sélecteur : `ColorPicker` tenu par `OptionsPanel` (étendre) · choix d'appareil : `device-settings.ts` (étendre) · mise à niveau des profils : `CATALOG_ADDITIONS` (étendre).

## 4. Hypothèses à revoir
1. Visibles : D3, D4 (ouverture seule), D7, D8 (place du bouton), D12.
2. Autres : largeurs du surligneur 24, 40, 60 ; opacité 40 %.

## 5. Architecture
Un surligneur est un second réglage du même outil d'encre, pas un type d'élément : un ancien RoomBoard le lit, la CLI et les exports n'ont rien à apprendre.
La place libre est une fonction pure de la caméra (`freeRooms`), nourrie par les rectangles des îlots : l'emplacement des barres ne se décrit qu'à un endroit.

## 6. Scénarios
- S1 Ouvrir : la page paysage est entière et aucune barre ne la coupe, à 1280 × 800, 1920 × 1080 et 820 × 1180 ; second appui sur « Ajuster » : pleine largeur ; portrait inchangé.
- S2 Écrire en rouge épais puis en bleu depuis la rangée : l'épaisseur reste, le choix se voit ; panneau replié, puis ouvert, retrouvé ouvert après rechargement.
- S3 Surligner un texte, enregistrer, rouvrir, exporter en PDF ; ouvrir le fichier avec la 0.1.4.
- S4 « Barre en bas » : un toucher ; la rangée s'ouvre vers le haut ; gardé après rechargement ; page encore entière.
- S5 Stylet puis doigt : avis une fois ; « Écrire au doigt » : le doigt trace.
- S6 Cinq onglets à 1440 : onglet actif, croix et « + » visibles ; aucune barre de défilement Windows.

## 7. Hors périmètre
Profil « Simple », réglages, aide, mots, boîte de classe (OT37) ; format du texte en double (OT37).

## 8. Portes immédiates
Aucune.
