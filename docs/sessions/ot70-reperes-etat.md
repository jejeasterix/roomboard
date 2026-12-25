# État — ot70-reperes

Statut : terminé
Gabarit : chantier
Objectif : En déplaçant un objet, l'enseignant voit une ligne quand il s'aligne sur un autre, et l'objet s'y pose tout seul.
Avancement : 8/8 tâches terminées
Étage : 4 — depuis 2026-12-26
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot70 (clone dédié)   Branche : feat/ot70-reperes   Base : origin/main @ 574807c3
Cadrage : docs/plans/ot70-reperes-cadrage.md   Plan(s) : docs/plans/ot70-reperes-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Relecture unique
Tour 1 (a732ac9b) : 0 `blocker`, 3 `major` (« Aucune » ignorait l'interrupteur du panneau ; une grille de la bibliothèque changeait
l'aimant ; l'original d'une copie n'était pas un repère), 5 `minor`. Tour 2 (3e72f920) : les trois fermés, 1 `minor` neuf, corrigé.
Laissés (`minor`) : « Toutes les pages » du panneau Grille donne à toutes les pages l'aimant choisi dans le panneau ; la CLI pose un
fond sans garder l'aimant ; un objet hors du cadre présenté ou sous le rideau sert encore de repère.

## Fluidité (S5), page de 10 000 traits et 300 formes, 1 920 × 1 080, `scripts/essais/ot70-fluidite.mjs`
| Aimant | Pas repeint, médiane avant → après | 95e centile avant → après | Appui avant → après |
|---|---|---|---|
| allumé | 29,5 → 28,3 ms | 34,3 → 35,2 ms | 43,8 → 41,9 ms |
| éteint | 26,2 → 26,2 ms | 38,1 → 34,2 ms | 43,6 → 43,3 ms |

Aucune limite posée. Aimant allumé, l'objet change plus souvent de place (64 pas repeints sur 118, contre 42) : il suit ses voisins.

## Pièges trouvés
- Le cœur n'a pas de boîte pour un cadre : un cadre déplacé ne se calait pas sur la grille, contrairement à ce qu'OT37 avait noté.
- Essai au doigt sous charge : un premier pas en retard de 500 ms devient un appui long, donc une copie.
- Module Wasm : 11 Ko de plus construit sur la VM qu'en CI ; les essais qui gardent 32 Ko de marge échouent ici et passent en CI.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-reperes-alignement.md`

```markdown
---
id: 2026-12-26-roomboard-reperes-alignement
type: decision
summary: "RoomBoard : l'aimant accroche à la grille et aux objets ; axe par axe, un objet à 8 px d'écran passe avant la grille ; une ligne violette le montre ; la grille et l'aimant ne se changent jamais l'un l'autre."
created: 2026-12-26
status: actif
evidence: "docs/plans/ot70-reperes-cadrage.md ; apps/web/src/engine/tools/guides.ts ; scripts/essais/ot70-reperes-navigateur.mjs"
---

# RoomBoard : repères d'alignement entre objets (OT70)

Demande de Jérôme, 25/12/2026 : « Ajoute aussi les repères d'alignement entre objets ». Puis : « Non il doit être possible d'avoir ou non l'affichage de la grille et d'avoir ou non l'aimant. » Les règles ci-dessous sont prises par l'agent.

- Un seul bouton, « Aimant » (`grid.snap`), et Alt pour couper.
- Le cœur liste les boîtes une fois par geste (`guide_boxes`) ; la page compare, accroche et trace (`guides.ts`).
- Repères : bords et milieu des objets visibles, d'un groupe entier, d'un cadre, et milieu de la page. Jamais un trait, un objet caché, ce qui bouge.
- Un type, un modèle, un fond ou une grille de la bibliothèque gardent l'aimant. Seul le Géoplan l'allume.
- « Aucune » et un fond sans grille cachent la grille si l'aimant est allumé.

Renverse G5 d'OG69 (aimant allumé d'office à la création d'une grille). Complète 0337 et 2026-12-25-roomboard-aimant-separe-de-la-grille.
```

Chemin : `04_Pieges/roomboard-essai-doigt-lent-devient-copie.md`

```markdown
---
id: roomboard-essai-doigt-lent-devient-copie
type: piege
summary: "RoomBoard, essai navigateur au doigt : si le premier mouvement arrive plus de 500 ms après l'appui (machine chargée), l'appui long arme la copie ; l'original reste en place et l'essai croit que rien n'a bougé."
created: 2026-12-26
status: actif
evidence: "scripts/essais/ot70-reperes-navigateur.mjs (quatreCas) ; apps/web/src/engine/tools/select.ts (HOLD_MS)"
---

# Un glisser au doigt trop lent devient une copie

**Piège.** Trois pages jouées de front : l'original reste à sa place, la ligne d'alignement s'affiche pourtant.

**Parade.** Jouer les parties au doigt une par une, ou donner l'heure au protocole (`timestamp`).
```

Chemin : `00_Journal/2026-12-26-roomboard-reperes-alignement-clos.md`

```markdown
---
id: 2026-12-26-roomboard-reperes-alignement-clos
type: journal
summary: "RoomBoard OT70 : repères d'alignement entre objets au déplacement, à la taille, à deux doigts et à la pose ; grille et aimant indépendants partout."
created: 2026-12-26
evidence: "docs/plans/ot70-reperes-cadrage.md ; docs/sessions/ot70-reperes-etat.md"
---
Un cadre déplacé se cale enfin sur la grille. Restes d'OT58 réglés (place de la boîte de classe, familles d'import) et libellés morts d'OT37 retirés.
Fluidité égale avant et après sur 10 000 traits et 300 formes. Restent : la CLI qui pose un fond sans garder l'aimant, les objets masqués en présentation.
```
