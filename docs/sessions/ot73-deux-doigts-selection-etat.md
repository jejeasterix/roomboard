# État — ot73-deux-doigts-selection

Statut : en cours
Gabarit : chantier
Objectif : En Sélection, un enseignant manie tout objet à deux doigts, la page à deux doigts à côté, et voit toujours quel outil agit.
Avancement : 8/8 tâches terminées
Étage : 4 — depuis 2026-12-26 04:18
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot73 (clone dédié)   Branche : feat/ot73-main-temporaire   Base : origin/main @ 56ecc369
Cadrage : docs/plans/ot73-deux-doigts-selection-cadrage.md   Plan(s) : docs/plans/ot73-deux-doigts-selection-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Preuve
Rouge puis vert : 15 tests unitaires neufs et 26 contrôles navigateur échouent sur `56ecc369` et passent ici.

## Relecture unique
Tour 1 sur f0a712b7 : 0 `blocker`, 2 `major` (objet tenu d'un geste relu par le suivant après un stylet ; objet tiré par sa poignée « Déplacer » qui revenait en arrière). Tour 2 sur b461e06f : les deux fermés, 3 `minor` neufs, corrigés dans 7bec0f3e. Rien d'ouvert.

## Hypothèses à revoir
H1 un objet déjà tourné change de taille à deux doigts, alors que ses poignées de taille sont absentes · H2 un cadre ne change pas de taille à deux doigts · H3 molette bloquée sur le bureau vivant, gardée sur le bureau figé.

## Pièges trouvés
- Après un stylet, le premier doigt a le rôle `pan` : `yields` n'est pas appelé (note de coffre).
- OH47 avait écarté le vidage différé de la sélection : renversé au doigt seulement (D10), noté dans son cadrage.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-deux-doigts-selection-main-temporaire.md`

```markdown
---
id: 2026-12-26-roomboard-deux-doigts-selection-main-temporaire
type: decision
summary: "RoomBoard : en Sélection, deux doigts manient tout objet (ou la sélection entière) ; à côté, ils manient la page ; Main et la Gomme s'allument dans la barre le temps du geste, après 120 ms ; l'outil choisi ne change jamais."
created: 2026-12-26
status: actif
evidence: "docs/plans/ot73-deux-doigts-selection-cadrage.md ; apps/web/src/engine/tools/object-pinch.ts ; scripts/essais/ot73-deux-doigts-selection-navigateur.mjs"
---

# RoomBoard : deux doigts en Sélection, outil Main temporaire (OT73)

Demande de Jérôme, 25/12/2026. Les règles ci-dessous sont prises par l'agent. Elles renversent [[2026-12-25-roomboard-deux-doigts-outils-de-maths]] (« maths seulement ») avec la Sélection seulement.

- Un objet fait à deux doigts ce que ses poignées permettent. Texte, tableau, vidéo, objet 3D et flèche coudée seule ne tournent pas. Un cadre se déplace seulement, avec ses objets.
- Taille : 48 unités au moins, sans maximum. Un bloc de base dix garde tout l'ensemble à sa taille.
- Second doigt tardif : objet tenu ou cadre de sélection commencé, le geste passe à deux doigts sans saut. Sur une poignée, il vaut toujours Maj.
- Au doigt, un appui dans le vide ne vide la sélection qu'au premier mouvement ou au lever.
- `acting` est un état d'affichage du moteur : la rangée d'options et le panneau ne le lisent pas. Si la barre n'a pas ce bouton, l'outil courant reste allumé.
```

Chemin : `02_Decisions/2026-12-26-roomboard-annotation-page-fixe.md`

```markdown
---
id: 2026-12-26-roomboard-annotation-page-fixe
type: decision
summary: "RoomBoard, annotation du bureau : la page ne suit plus ni un doigt ni deux, vivante ou figée ; vivante, la molette ne la bouge plus non plus ; un avis propose une fois « Écrire au doigt »."
created: 2026-12-26
status: actif
evidence: "mesure Windows d'OT59, 26/12/2026 : encre décalée de 80 × 48 px ; apps/web/src/app/board-session.ts (fixedPage) ; essai ot73-deux-doigts-selection-navigateur.mjs, partie annotation"
---

# RoomBoard : l'encre d'annotation reste calée sur le bureau (OT73)

Demande de Jérôme, 26/12/2026. La version 0.1.4 avait le même défaut : son routeur fait défiler la page sous le doigt dès qu'un stylet a servi, et la fenêtre d'annotation n'avait aucune exception.

- Bureau vivant : doigt, deux doigts, Main, Espace, molette et bouton du milieu ne bougent rien.
- Bureau figé : même règle au doigt. La molette reste, car le fond suit l'encre (choix de l'agent).
- L'avis ne paraît pas en mode Souris : la fenêtre laisse passer les appuis, son bouton ne se toucherait pas.
```

Chemin : `04_Pieges/roomboard-etat-pose-par-un-geste-relu-par-le-suivant.md`

```markdown
---
id: roomboard-etat-pose-par-un-geste-relu-par-le-suivant
type: piege
summary: "RoomBoard, routeur d'entrées : après un stylet, le premier doigt fait défiler et les étapes propres à un geste « qui trace » sont sautées ; un état posé par une étape optionnelle doit être lu puis vidé par celui qui le consomme."
created: 2026-12-26
status: actif
evidence: "relecture OT73 : forme déplacée de 60 × 80 unités par deux doigts immobiles ; apps/web/src/engine/engine.ts (objectPinch.begin) ; test « après un geste tardif… repartent de zéro »"
---

# Un état de geste se vide là où il se lit

**Piège.** `yields` posait l'objet tenu, `begin` le relisait. Or le routeur n'appelle `yields` que si le premier doigt trace. Après un stylet, le doigt fait défiler : `begin` relisait l'objet tenu d'un geste fini depuis longtemps et écrivait un saut.

**Parade.** Le consommateur copie la valeur, la vide, puis décide. Tester deux gestes à la suite, le second sans l'étape optionnelle.
```
