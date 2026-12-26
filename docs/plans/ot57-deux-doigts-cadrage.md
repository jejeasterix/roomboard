# Cadrage — ot57-deux-doigts

> **OT73, 26/12/2026** : « maths seulement » est renversé avec l'outil Sélection, où tout objet se prend à deux doigts (`ot73-deux-doigts-selection-cadrage.md`, D2). Rien ne change avec les autres outils.

## 1. Demande et gabarit
Un enseignant pose deux doigts sur un outil de maths et le manie, sans le choisir d'abord et sans que la page bouge
(Jérôme, 25/12/2026 : « Les outils mathématiques doivent être manipulable avec 2 doigts », puis « Étendre le geste à deux
doigts partout »). Gabarit : **chantier** (9 tâches).

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Un seul chemin | Le pincement du solide (`SolidPinch`) devient `ObjectPinch` : `begin(a, b)`, `move(a, b)`, `end(commit)`. Le calcul et la reconnaissance vivent dans un module, `engine/tools/object-pinch.ts`. `solidAt`, `previewSolidScale`, `endSolidScale` disparaissent. | brief (« généralise ») | oui |
| 2 | Fractions, monnaie | Déplacer, tourner, taille (proportions gardées). Le texte « k/N » suit et change de taille, mais reste droit : règle de rotation déjà en place (`planRotateAbout`, portée « place » des textes). | brief 1 ; `core/arrange.ts:75` | oui |
| 3 | Solides, droite graduée, table de multiplication | Déplacer et taille, jamais de rotation. Solide : un doigt le tourne déjà en relief. Table : le cœur ne tourne pas un tableau (portée « place »). Droite : ses touchers, ses points et ses bonds lisent un axe horizontal. | brief 1, 2 ; `reachOfKind` ; `number-line.ts` | oui |
| 4 | Base dix | Déplacer seulement. La taille porte la valeur (une dizaine vaut dix unités mises bout à bout) ; tourné ou agrandi, un bloc perd « Casser » et « Faire une dizaine » (`isUnitShape`). | `base-ten.ts` | oui |
| 5 | Qui prend le geste | L'un des deux doigts touche l'objet, l'autre tombe à 48 px d'écran au plus de sa boîte. Sinon : zoom de la page. 48 px est la cible minimale du projet : sur un iPad (≈ 0,19 mm par px), une pièce de 40 px laisse ainsi 17 mm entre les doigts. | brief 3, 4 ; charte (cible 48) | oui |
| 6 | Objet qui couvre la vue | Un objet dont la boîte visible couvre au moins les trois quarts de la largeur **et** de la hauteur de la vue laisse le geste à la page. | brief 4 | oui |
| 7 | La page d'abord | Outil Main, espace tenu, ou premier doigt qui a déjà fait défiler la page de 24 px ou plus : zoom. Rognage, pipette, « Modifier les points », saisie de texte, zone sous le rideau : zoom, comme aujourd'hui. Une case en cours de saisie est validée par le premier doigt posé ailleurs ; la table suit alors les deux doigts. | D17 ; `PAN_NOTICE_PX` ; OH13 | oui |
| 8 | Stabilité | Rien ne bouge avant 4 px. Taille : zone morte de 5 %, retirée du facteur (aucun saut). Rotation : moins de 3° ne compte pas ; ensuite calage à moins de 3° d'un multiple de 15°, comme les instruments (`snapAngle`). | `instruments/model.ts` | oui |
| 9 | Bornes de taille | Grand côté : solide 160 à 1 600 (inchangé) ; table et droite 160 à 3 200 ; fraction et monnaie 48 à 3 200. Un objet déjà hors bornes ne saute pas. | oh49 #7 | oui |
| 10 | Aimant | Tant que le geste n'est qu'un déplacement, `snapDelta` à chaque image et au relâché. Dès que l'objet a tourné ou changé de taille, plus rien n'accroche jusqu'à la fin du geste : il tremblerait. | brief 7 ; décision 0337 | oui |
| 11 | Aimant à la pose | Fractions, monnaie, base dix, table, droite, solides : la boîte à poser passe par `magnetBox` (`magnet.ts`), même règle que `snap_delta` du cœur (coins et centre, le plus proche), avant l'insertion : une étape. | brief 7 | oui |
| 12 | Fin du geste | Une `Transform` ou un lot `runAll` : une étape. Doigt annulé, stylet posé, paume, objet changé entre-temps : rien d'écrit. Un doigt levé fige l'objet et l'écrit ; l'autre n'agit plus. | brief 5 | oui |
| 13 | Verrou | RoomBoard n'a aucun verrou d'objet (recherche « verrou », « lock » : rien dans le cœur ni l'interface). Rien à faire. | code | — |
| 14 | Instruments | Second doigt accepté à 48 px au plus de l'instrument, au doigt seulement, dans les 150 ms du premier (`SECOND_FINGER_MS`). Après ce délai, un doigt près du bord trace, comme aujourd'hui ; le stylet n'est jamais pris. | brief 3 ; D18 | oui |
| 15 | Paume et Solides | `solids` rejoint les outils qui basculent en gomme, si le défaut se reproduit. | brief 8 ; `SWITCHABLE` | oui |
| 16 | Restes d'OT35 | Encre éphémère et page défilée : corrigés si chacun tient en une dizaine de lignes. | brief 10 | oui |

## 3. Carte d'impact

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `engine/input/router.ts` | oui | pincement d'objet, stylet, paume | V |
| `engine/tools/object-pinch.ts` | neuf | reconnaissance, calcul, aperçu, écriture | V |
| `engine/engine.ts` | oui | branchement, encre éphémère, `resize` | V |
| `engine/maths/fractions.ts` | oui | ordre des parts d'une barre tournée | V |
| `engine/maths/number-line.ts` | oui | droite agrandie relue | V |
| `engine/tools/magnet.ts`, `maths.ts`, `app/session-solids.ts`, `platform/model3d-handlers.ts` | oui | aimant à la pose | V |
| `app/board-session.ts` | oui | câblage du routeur | V |
| `instruments/model.ts`, `ui/InstrumentLayer.tsx` | oui | second doigt à côté | V |
| `ui/shortcuts.ts` | oui, en dernier | aide, après OT58 | V |
| `crates/`, CLI, formats | non | `Transform` et `SetText` existants | V |

- **Effets de bord** : pincer sur un objet de maths ne zoome plus la page (essai navigateur, contre-épreuves) ; pose aimantée
  (tests `maths.test.ts`, `board-session.test.ts`) ; paume avec l'outil Solides (`router.test.ts`).
- **Chantiers en cours** : OT37 (réglages, tableau), OT58 (aide, boîte de classe) ; PR 133 intouchable.
- **Termes cherchés** : solidAt, SolidPinch, snapDelta, isPlainMatrix, readFraction, readMoney, blockKind, readNumberLine,
  readTimesTable, SWITCHABLE, twoFinger, verrou, lock.
- **Modules à réutiliser** : `planRotateAbout`, `mirrorMembers`, `composeMatrix` ; `snapAngle` ; `expandToGroups` ; lecteurs
  de `engine/maths/` ; `magnetOn` ; `planCommands` (moteur). Nouveau module : `object-pinch.ts` (rien ne combine déplacement,
  rotation et taille ; `twoFinger` ne traite que les instruments, sans taille).

## 4. Hypothèses à revoir
- Niveau 1 : la base dix ne fait que se déplacer (#4) ; la droite ne tourne pas (#3) ; la règle des trois quarts (#6).
- Niveau 2 : 48 px, 5 %, 3°, 4 px (à sentir sur l'écran de Jérôme).

## 5. Décision d'architecture
**Geste dans le routeur, sens dans le moteur.** Le routeur sait seul qu'il y a deux doigts ; il demande `begin(a, b)` au
moteur et n'apprend que « pris » ou « non pris ». Conséquence : aucune connaissance des maths dans `input/`.

## 6. Scénarios
- S1 : fraction posée, outil Stylo : deux doigts la déplacent, la tournent, l'agrandissent ; un Ctrl+Z rend tout ; la page ne bouge pas.
- S2 : pièce, billet, table, droite, bloc : le geste permis à chacun, et rien d'autre.
- S3 : solide non choisi : deux doigts le déplacent et l'agrandissent ; un doigt le tourne.
- S4 : deux doigts hors objet, un doigt sur l'objet et l'autre loin, objet qui couvre la vue : la page zoome.
- S5 : règle, équerre, rapporteur, compas : second doigt à 30 px du bord ; taille inchangée ; le stylet près du bord trace.
- S6 : aimant allumé : objet accroché à la pose et au déplacement à deux doigts.

## 7. Hors périmètre
Courbes, repère, calculatrice, figures ordinaires ; bouton de l'aimant (OT37) ; points et bonds d'une droite, groupes à
part qui ne la suivent pas (déjà vrai à un doigt).

## 8. Portes immédiates
Aucune.
