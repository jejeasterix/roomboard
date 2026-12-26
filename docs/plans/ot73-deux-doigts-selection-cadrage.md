# OT73 — deux doigts en Sélection, Main temporaire : cadrage

## 1. Demande et gabarit
En Sélection, deux doigts sur un objet le manient ; deux doigts à côté manient la page ; la barre montre l'outil qui agit. Dans l'annotation du bureau, l'encre ne se décale plus. Gabarit : chantier.
Source de rang 1 : Jérôme, 25/12/2026, canal RoomBoard : « Il y a un outils sélection pour sélect n'importe quel objet, le déplacé et donc avec 2 doigts le scale et pivot, et un outils main qui permet d'agir sur la page. / Si je suis en outils sélection et que j'utilise 2 doigts sur la page sans touché d'objet, c'est l'outils main qui s'active jusqu'à ce que l'utilisateur repasse à un doigt ou 0, il revient alors automatiquement sur l'outils précédent. / C'est la même mécanique que pour la gomme. »

## 2. Décisions
| # | point | décision | source | réversible |
|---|---|---|---|---|
| D1 | chemin | `object-pinch.ts` étendu, aucun second chemin | brief 1 | oui |
| D2 | qui est pris | Sélection : tout objet (hors mode Symétrique) ; autres outils : maths seulement. Renverse OT57 « maths seulement » en Sélection | brief 1, 2 | oui |
| D3 | sélection multiple | l'objet touché est choisi : toute la sélection suit ; sinon son groupe | brief 1 | oui |
| D4 | rotation | celle de la poignée : trait, forme, image (`reachOfKind` = matrix) ; un texte, une vidéo, un tableau, un objet 3D glissent sans pencher dans un ensemble, et ne tournent pas seuls | `select.ts` (`rotate`), `arrange.ts` | oui |
| D5 | taille | 48 unités au moins pour le grand côté, sans maximum ; bornes d'OT57 pour les maths seuls ; un ensemble qui contient un bloc de base dix garde sa taille ; une droite graduée empêche l'ensemble de tourner | brief 1 | oui |
| D6 | cadre (diapo) | se déplace avec ses membres, jamais tourné ; taille par ses poignées seules, car elles changent le cadre sans ses membres ; chevauchement refusé avec l'avis d'OI68 | OI68 D5, D8 | oui |
| D7 | flèche coudée seule | ne tourne pas : ses segments resteraient de travers | `elbowedOf` | oui |
| D8 | objet déjà tourné | change de taille à deux doigts (même facteur en x et y) ; ses poignées restent absentes (OG33) | hypothèse H1 | oui |
| D9 | second doigt tardif | Sélection : cadre de sélection commencé = page ; un doigt posé dans le vide sans bouger = comme deux doigts ensemble ; objet tenu et second doigt à 48 px au plus = deux doigts, repris où il est ; sinon Maj (OG12) garde son sens (15° et proportions sur une poignée) | brief 3 | oui |
| D10 | sélection d'avant | un geste abandonné la rend ; au doigt, un appui dans le vide ne la vide qu'au premier mouvement ou au lever | brief 3, 4 (rien ne clignote) | oui |
| D11 | bouton allumé | champ `acting` de l'état du moteur, montré après 120 ms, retiré tout de suite ; lu par `item-state.ts` seulement | brief 4 | oui |
| D12 | bouton absent du profil | l'outil courant reste allumé, rien d'autre ne change | brief 4 | oui |
| D13 | grand objet | règle `COVER_SHARE` d'OT57, sauf objet choisi, ou déjà tiré par un doigt | brief 5 | oui |
| D14 | annotation | la page est fixe au doigt, avec Main et espace, vivante ou figée ; vivante, la molette et le bouton du milieu aussi (l'encre ne correspondrait plus au bureau). Figée, la molette zoome encore : le fond suit l'encre | brief 8 ; HC11b-13 décrit la matrice d'envoi, pas une demande de zoom | oui |
| D15 | avis d'annotation | « Le doigt n'écrit pas après le stylet », bouton « Écrire au doigt », une fois par lancement, jamais en mode Souris (la fenêtre laisse passer les appuis) | brief 8 | oui |
| D16 | restes d'OT70 | rideau et cadre présenté : filtrés à la lecture des repères ; CLI : l'aimant de chaque page est gardé, par la règle de l'application | brief 9 | oui |

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `engine/tools/object-pinch.ts` | oui | tout objet, reprise d'un glisser, cadres | V |
| `engine/tools/select.ts`, `tool.ts` | oui | `held`, sélection rendue à l'abandon | V |
| `engine/engine.ts` | oui | choix après le geste, `acting`, vue présentée | V |
| `engine/input/router.ts`, `gesture.ts` | oui | doigt tardif, outil temporaire | V |
| `app/board-session.ts` | oui | page fixe | V |
| `annotate-start.ts`, `app/annotation-page.ts`, `ui/rb.css` | oui | avis, champ publié | V |
| `ui/item-state.ts`, `ui/App.tsx` | oui | bouton allumé | V |
| `ui/Toolbar.tsx` | non | lit `itemState` | V |
| `ui/shortcuts.ts`, `ui/HelpPanel.tsx` | oui | Aide | V |
| `app/backgrounds-apply.ts`, `engine/tools/frame-drop.ts` | oui | règle de l’aimant partagée avec la CLI ; type élargi | V |
| `engine/tools/guides.ts` | oui | rideau | V |
| `apps/cli/src/backgrounds.ts`, `session.ts` | oui | aimant gardé | V |
| cœur Rust, format de fichier, export | non | `Transform` existe déjà | V |

**Effets de bord** : sélection gardée à l'appui au doigt dans le vide (`select.test.ts`) ; deux doigts dans le vide ne vident plus la sélection (`engine.test.ts`) ; formes ordinaires prises en Sélection seulement (`object-pinch.test.ts`).
**Chantiers en cours** : OT85 (barre, `annotation-page.ts`), intégré par `main` avant la fusion.
**Termes cherchés** : `objectPinch`, `fingerPansAfterPen`, `lateFinger`, `COVER_SHARE`, `viewRect`, `mountAnnotationNotice`, `keepingMagnet`, `v.tool`.
**Modules à réutiliser ou à étendre** : geste → `object-pinch.ts` (étendre) ; rotation → `planRotateAbout`, `mirrorMembers`, `splitCellGuests` (réutiliser) ; liaisons des flèches → `planCommands` du moteur (réutiliser) ; cadres → `frames.ts` et `frame-drop.ts` (réutiliser) ; avis → `mountAnnotationNotice` (étendre) ; aimant de la CLI → `keepingMagnet` (réutiliser). Aucun module neuf.

## 4. Hypothèses à revoir
Niveau 1 : H1 = D8 ; H2 = D6 (taille du cadre) ; H3 = D14 (molette bloquée en vivant).
Niveau 2 : un solide que le doigt fait déjà tourner en 3D continue de tourner quand le second doigt arrive tard : l'interrompre rendrait sa vue d'avant, donc un saut.

## 5. Décisions d'architecture
`acting` est un état d'affichage : `tool` ne change jamais. Le routeur dit quel outil agit, le moteur pose le délai et publie, la barre lit. Conséquence : ni la rangée d'options, ni le panneau, ni le choix gardé ne bougent.

## 6. Scénarios
- S1 : en Sélection, deux doigts sur une forme, une image, un texte, un trait, un groupe, une sélection de plusieurs objets : il suit, il est choisi, un Ctrl+Z rend tout.
- S2 : deux doigts à côté : la page suit ; un doigt levé, l'autre bouge : rien ; tout levé, un doigt trace ou choisit.
- S3 : second doigt tardif, sur un objet tenu et sur un cadre de sélection commencé : aucun saut.
- S4 : bouton allumé avant, pendant, après, pour deux doigts et pour une paume.
- S5 : annotation : après un trait au stylet, un doigt et deux doigts laissent l'encre en place ; l'avis paraît une fois.

## 7. Hors périmètre
Illustrations de l'Aide (OT75) ; tout réglage ou bouton neuf.

## 8. Portes immédiates
Aucune.
