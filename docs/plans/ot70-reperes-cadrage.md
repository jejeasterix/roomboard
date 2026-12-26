# Cadrage — ot70-reperes

## 1. Demande et gabarit
En déplaçant un objet, l'enseignant voit une ligne quand il s'aligne sur un autre, et l'objet s'y pose tout seul (Jérôme,
25/12/2026 : « Ajoute aussi les repères d'alignement entre objets »). Gabarit : **chantier** (8 tâches).

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| 1 | Un seul bouton | `grid.snap` (« Aimant ») commande la grille et les objets ; Alt coupe les deux. Aucun réglage neuf. | brief 4 ; décision 0337 | oui |
| 2 | Priorité | Axe par axe : un objet à 8 px d'écran au plus passe avant la grille ; l'autre axe garde la grille. | brief 4 | oui |
| 3 | Distance | `GUIDE_PX` = 8 px d'écran, divisés par le zoom. | brief 1 ; valeur choisie | oui |
| 4 | Repères | Bords et milieu des objets qui touchent la vue ; un groupe est une boîte ; cadres compris ; milieu de la page (sauf page infinie). | brief 1, 5 | oui |
| 5 | Écartés | Traits, remplissages du Pot, objets cachés (opacité 0), objet déplacé et ce qui le suit : groupe entamé, membres d'un cadre, objets logés, flèche liée. | brief 5 ; les quatre derniers : sinon l'objet s'alignerait sur lui-même | oui |
| 6 | Ligne montrée | Elle dit un alignement vrai : elle se calcule sur la position finale. Un objet que la grille seule aligne la montre aussi. À égalité, l'objet le plus près gagne. | choix | oui |
| 7 | Taille | Seul le bord tiré s'accroche. Proportions gardées : un seul axe décide, le plus proche. Le bord fixe n'est jamais un repère. | brief 2 | oui |
| 8 | Lecture | Une lecture du cœur par geste (`guide_boxes`), relue seulement si le document change. Un trait libre n'est lu que par son genre et son groupe. | brief 7 | oui |
| 9 | Pose | Maths, solides, note posée d'un toucher : même règle que le déplacement. Texte, note tracée, cadre : coin sur la grille, comme une forme. | brief 3 | oui |
| 10 | Deux doigts | Repères pendant un simple déplacement ; rien dès que l'objet tourne ou change de taille. | OT57, règle 10 | oui |
| 11 | Aimant et grille | Type, modèle, fond ou grille de la bibliothèque ne changent jamais l'aimant ; le Géoplan l'allume. « Aucune » et un fond sans grille cachent la grille si l'aimant est allumé. | brief 4 | oui |
| 12 | Pot | Grille cachée : le Pot remplit une zone, jamais une case invisible. | brief 4 | oui |
| 13 | Couleur | Violet d'accent, 2 px, sur un liseré blanc de 4 px : visible sur fond clair, foncé et image. | charte (`--rf-violet-600`) | oui |
| 14 | Case visée | Aucune ligne quand une case de tableau attend l'objet : il ne se posera pas sur l'alignement. | choix | oui |

## 3. Carte d'impact

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/query.rs`, `roomboard-wasm/src/lib.rs`, `core/api.ts`, `core/wasm-core.ts` | oui | `guide_boxes` | V |
| `engine/tools/guides.ts` | neuf | calcul de l'accroche et des lignes | V |
| `engine/tools/select.ts`, `object-pinch.ts`, `maths.ts`, `shape.ts`, `text.ts`, `frame.ts`, `app/session-solids.ts` | oui | déplacement, taille, pose | V |
| `engine/frames.ts` | oui | `snapBox` d'un cadre : le cœur n'en a pas, un cadre déplacé ne s'accrochait à rien | V |
| `engine/render/overlay.ts`, `canvas2d.ts` | oui | peinture | V |
| `grid-edit.ts`, `app/backgrounds-apply.ts`, `ui/BackgroundsWindow.tsx`, `app/fragments.ts`, `engine/tools/fill.ts` | oui | grille et aimant indépendants | V |
| `toolbar.ts`, `ui/IconButton.tsx`, `ui/Toolbar.tsx`, `ui/shortcuts.ts` | oui | infobulle et aide | V |
| `ui/InstrumentLayer.tsx`, `engine/tools/pen.ts`, `trace.ts`, `point.ts` | non | grille seule (`magnetPoint`) ; les instruments ne sont pas des éléments du document | V |
| Export, enregistrement, CLI | non | le calque d'édition n'y entre pas | V |

- **Effets de bord** : une grille neuve n'allume plus l'aimant (`grid-edit.test.ts`) ; un fond sans grille cache une grille
  aimantée au lieu de la retirer (`backgrounds-apply.test.ts`) ; un cadre déplacé se cale sur la grille (`guides.test.ts`).
- **Chantiers en cours** : OT76 (PR 266) touche `ui/shortcuts.ts` et `ui/App.tsx` ; PR 133 intouchable.
- **Termes cherchés** : magnet, snapPoint, snapDelta, snapBox, SNAP_BY_DEFAULT, snapAuto, HIDDEN_MAGNET_GRID, ApplyBackground, FRAME_KIND.
- **Modules à réutiliser** : `magnet.ts` (grille), `handles.ts` (`resizeMatrix`), `frames.ts` (`slideFrames`), `page.ts`
  (`pageFrame`). Nouveau module : `guides.ts` (`startAlign`, `alignBox`) ; rien ne comparait deux objets entre eux.

## 4. Hypothèses à revoir
- Niveau 1 : 8 px d'accroche, à sentir au doigt sur le grand écran ; une grille neuve n'aimante plus d'office.
- Niveau 2 : la ligne montrée aussi quand la grille seule aligne deux objets.

## 5. Décision d'architecture
**Le cœur liste les boîtes, la page décide.** `guide_boxes` rend des rectangles en un seul appel ; `guides.ts` compare, accroche
et trace. Conséquence : aucune lecture par image, et une seule règle pour un doigt, deux doigts, la souris et la pose.

## 6. Scénarios d'acceptation
- S1 : glisser un rectangle près d'un autre, au doigt puis à la souris : ligne, accroche, position écrite égale à l'aperçu, un Ctrl+Z.
- S2 : aimant éteint, puis Alt tenu : ni ligne ni accroche.
- S3 : les quatre cas grille montrée ou cachée × aimant allumé ou éteint, sans que l'un change l'autre (modèle, fond, boutons).
- S4 : tirer un bord près d'un autre objet ; deux doigts sur une fraction ; pose d'une pièce.
- S5 : page de 10 000 traits et 300 objets : le glisser reste aussi fluide.

## 7. Hors périmètre
Espacement égal, guides posés à la main, rotation, deux doigts en Sélection (OT73), bouts de ligne et de flèche.

## 8. Portes immédiates
Aucune.
