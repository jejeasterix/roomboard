# Cadrage — ot88-roue-relief

**Demande** : le tirage au sort montre une vraie roue épaisse, en grand sur le tableau, et le nom tiré se lit du fond de la
salle. Jérôme, 26/12, devant les dés en 3D : « peux-tu utiliser ce style pour les autres outils ? », puis « Go pour les sept
outils », puis, images d'OT84 vues, « Go avec changements » (les deux changements visent d'autres outils). **Gabarit** : courte.
Base : `origin/main` @ `77f67165` (OT75 comprise).

## Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Hasard | Rien ne change : le nom est tiré par `drawIndex` avant tout dessin, l'angle d'arrêt s'en déduit. Un doigt fort ne change que les tours et la durée. | brief 2 ; OH15 #13 ; `Wheel.tsx` | non |
| 2 | Dessin | Trois images fixes, rendues une fois par lancer : ombre, disque, moyeu et repère avec leur ombre. Seul le disque tourne, par une rotation CSS. | brief 1 ; `voie-technique.md` | oui |
| 3 | Lumière du disque | L'image est rendue à l'angle d'arrêt : arêtes et noms justes une fois la roue posée. Pendant la rotation, la lumière des arêtes tourne avec elle. | hypothèse H4 | oui |
| 4 | Sans 3D | La roue plate actuelle (SVG), à la même place, avec les mêmes gestes. | brief 1 | oui |
| 5 | Une seule roue | « Roue » l'ouvre en grand sur le tableau. « Dans la fenêtre », ou toucher à côté, la range dans la fenêtre ; « Sur le tableau » la ressort. | brief 2 ; OT76 #11 | H1 |
| 6 | Place | Le plus grand disque qui ne couvre ni barre, ni panneau, ni fenêtre ; à égalité, au milieu de la place libre. Le panneau d'options se replie si la roue y gagne au moins un dixième. | OT76 #3 ; OJ7-R4, OT79 (panneau replié) | oui |
| 7 | Nom tiré | Une carte blanche sur la moitié basse de la roue, à l'arrêt ; la part tirée reste visible sous le repère. Lettres aussi grandes que la roue le permet, nom entier (jamais coupé à 12 lettres). | brief 3 | H2 |
| 7 bis | Nom tiré, vue Liste | 64 px, sur deux lignes au besoin ; plus petit si l'écran a moins de 700 px de haut ou si un mot est trop long. Renverse « au moins 64 px » (décision 16 d'OH15) le 2026-12-26, OT88 : un nom long poussait « Nouvelle liste » et « Supprimer la liste » hors de l'écran. | relecture OT88 | oui |
| 8 | Pendant la rotation | Le nom d'avant s'efface ; le nouveau n'est ni montré, ni annoncé avant l'arrêt. | OT76 #1 | oui |
| 9 | Page | La toile prend les touchers, comme pour les dés : aucun trait, rien d'écrit. | brief 2 | oui |
| 10 | Dés et roue | Une seule chose sur le tableau : jeter les dés range la roue dans sa fenêtre et donne son nom tout de suite ; sortir la roue range les dés, leur résultat reste dans leur fenêtre. | brief 5 ; OT76 #13 | oui |
| 11 | Hauteur de la fenêtre | Commandes regroupées sur des lignes communes, zone des noms et roue qui rétrécissent, puis défilement en dernier recours. Tous les boutons dans l'écran à 1280 × 800, 960 × 540 et 820 × 1180. | brief 4 | oui |
| 12 | Mouvement réduit | Roue posée aussitôt, nom aussitôt. | brief 5 | oui |
| 13 | Enregistrement | Aucun champ neuf : listes dans le tableau comme aujourd'hui, noms déjà tirés jamais écrits. | brief 5 ; coffre 0375 | oui |
| 14 | Couleurs | Violet, violet clair et marine de la charte ; deux parts voisines n'ont jamais la même. | `style.md` | oui |

## Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `ui/Wheel.tsx`, `ui/DrawWindow.tsx`, `ui/chance.css`, tests | oui | roue, fenêtre | V |
| `ui/dice-table.ts` | oui | registre « une seule chose sur le tableau » et garde des touchers, mis en commun | V |
| `platform/dice-three.ts` | oui | lumière, ombre et emprunt du rendu, mis en commun | V |
| `chance/session.ts` | oui | roue en grand ou non, le temps de la séance | V |
| `ui/App.tsx`, `main.ts` | oui | montage | V |
| `ui/shortcuts.ts`, `ui/help/pictures.ts`, `ui/help/buttons.ts` | oui | Aide, texte et dessin (OT75 fusionnée le 26/12, avant ce lot) | V |
| `scripts/verifier.sh`, essai neuf | oui | S1 à S5 | V |
| `scripts/essais/oh15-le-hasard-navigateur.mjs` (S3, S4, S7), `ot76`, `ot79` | non | à garder verts | V |
| `apps/cli`, `crates/`, format | non | aucun état enregistré | V |

**Effets de bord** : dés inchangés (essais `ot76`, `ot79`, `DiceWindow.test.tsx`) ; solide de la page inchangé (`ot76` S5).
**Chantiers en cours** : OT87 (PR 272 : `App.tsx`, `shortcuts.ts`,
`verifier.sh`), OT90 (PR 273 : `shortcuts.ts`, `verifier.sh`).
**Termes cherchés** : `data-wheel`, `name-draw`, `DrawWindow`, `showing`, `BUSY`, `shared()`, `fitWord`, `VSMShadowMap`.
**Modules à réutiliser ou à étendre** :
- rendu 3D, lumière, ombre · `platform/dice-three.ts` · extraire `platform/relief-three.ts` · étendre
- toile sur le tableau · `ui/dice-table.ts` · extraire `ui/board-show.ts` · étendre
- zones occupées · `ui/tool-window.ts` `zonesIn`, `BUSY` · réutiliser
- découpe d'un nom en lignes · `chance/dice/words.ts` `fitWord` · étendre à un rectangle
- cadre de fenêtre · `ui/ClassWindow.tsx` `bindFit` · réutiliser
- plus grand disque libre · nouveau module `ui/wheel-place.ts` (`largestDisc(area, zones)`) ; rien trouvé pour `largest`, `free`, `disc`

## Hypothèses à revoir
Visibles : H1 « Roue » sort la roue en grand tout de suite ; H2 le nom couvre le bas de la roue, pas une bande à part ; H3
toucher à côté range la roue. Autres : H4 lumière des arêtes qui tourne pendant la rotation.

## Scénarios d'acceptation
- S1 24 noms, « Roue » : la roue est en grand, hors des barres et de la fenêtre ; « Tirer » : elle tourne, s'arrête, la part sous le repère est celle du nom affiché en gros ; la page n'a reçu aucun élément.
- S2 Balayer la grande roue la lance ; toucher à côté la range dans la fenêtre ; aucun trait sur la page.
- S3 Jeter les dés pendant que la roue tourne, puis l'inverse : chaque outil donne son résultat, aucune erreur.
- S4 Fenêtre à 1280 × 800, 960 × 540 et 820 × 1180, liste, petite roue et grande roue : tous les boutons sont visibles et touchables.
- S5 Mouvement réduit : nom aussitôt. Sans WebGL : la roue plate, mêmes gestes.

## Hors périmètre
Les autres outils en relief, un son de roue.

## Portes immédiates
Aucune.
