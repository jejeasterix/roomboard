# État — ot88-roue-relief

Statut : en attente — fusion après la version 0.1.5
Gabarit : courte
Objectif : Le tirage au sort montre une vraie roue épaisse, en grand sur le tableau, et le nom tiré se lit du fond de la salle.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26 13:45
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot88 (clone neuf, demandé par le brief)   Branche : feat/ot88-roue-relief   Base : origin/main @ 77f67165
Cadrage : docs/plans/ot88-roue-relief-cadrage.md   Plan(s) : docs/plans/ot88-roue-relief-PLAN.md   PR : 275

## Référence
Complète : CI de `main`.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Relecture unique
Tour 1, deux zones : 3 `major` (roue refaite à chaque changement du document, nom d'un autre tirage sur la roue, nom long qui sort
des boutons de l'écran), 7 `minor`. Tour 2 : 1 `major` (Tab depuis la grande roue), 4 `minor`. Clôture : tout clos, 2 `minor` neufs,
corrigés (touches en présentation ; un test qui ne prouvait rien, retiré, l'essai S2 couvre le cas).

## Scénarios
S1 à S5 : `scripts/essais/ot88-roue-navigateur.mjs`. Captures : `~/rapports/ot88-oeil/` (VM), `avant` et `apres`.

## Pièges trouvés
- Une rotation CSS s'arrête net quand son élément change de parent : ranger la roue pendant qu'elle tourne donne le nom tout de suite.
- `nameLists()` rend des objets neufs à chaque changement du moteur : comparer les noms, jamais les objets.
- Ombre VSM : un plan qui reçoit l'ombre, coupé au bord du disque, casse le flou ; un plan plus large, invisible, le répare.
- PR 272 et 273 touchent aussi `verifier.sh` et `shortcuts.ts` (272 : `App.tsx`) : garder les deux ajouts.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-roue-du-tirage-en-relief-sur-le-tableau.md`

```markdown
---
id: 2026-12-26-roomboard-roue-du-tirage-en-relief-sur-le-tableau
type: decision
summary: "RoomBoard OT88 : la roue du tirage est rendue une fois par lancer en trois images (ombre, disque, moyeu et repère) avec le rendu 3D des dés ; seul le disque tourne, en CSS ; elle s'ouvre en grand sur le tableau, une seule chose à la fois avec les dés."
created: 2026-12-26
status: actif
evidence: "docs/plans/ot88-roue-relief-cadrage.md ; apps/web/src/platform/wheel-three.ts, apps/web/src/ui/Wheel.tsx, wheel-board.ts, board-show.ts ; scripts/essais/ot88-roue-navigateur.mjs (S1 à S5)"
---

# RoomBoard : la roue du tirage en relief, en grand sur le tableau (OT88)

Demande de Jérôme, 26/12/2026 : le style des dés pour les autres outils, « Go avec changements ». Les choix ci-dessous sont pris par l'agent.

- Le nom est tiré d'abord ; l'angle d'arrêt s'en déduit. Le dessin et la force du doigt ne changent jamais le nom.
- L'image du disque est peinte à l'angle d'arrêt : lumière et noms justes une fois la roue posée.
- « Roue » ouvre la roue en grand tout de suite. Toucher à côté la range dans la fenêtre. Le panneau d'options se replie si elle y gagne un dixième.
- Une seule chose sur le tableau (`board-show.ts`) : les dés font rentrer la roue, qui donne son nom aussitôt ; l'inverse range les dés.
- La roue ne montre que le nom qu'elle a tiré elle-même.
- Vue Liste : 64 px au plus, moins pour un nom trop long. Renverse « au moins 64 px » (décision 16 d'OH15).
```

Chemin : `04_Pieges/canvas-d-un-gabarit-solid-sans-police.md`

```markdown
---
id: canvas-d-un-gabarit-solid-sans-police
type: piege
summary: "Un <canvas> créé en JSX Solid et pas encore posé dans la page ignore `ctx.font` (il reste à 10px sans-serif), sans erreur ; le créer par document.createElement"
created: 2026-12-26
status: actif
evidence: "roomboard, apps/web/src/ui/Wheel.tsx (`layer`) ; trace de fillText dans Chromium : font lue « 10px sans-serif » après « 700 17px Inter »"
---
# Un canevas tiré d'un gabarit Solid n'a pas de police

Solid clone ses éléments depuis un `<template>`. Tant que l'élément n'est pas posé, il appartient au document inerte du gabarit. Chromium ignore alors `ctx.font`, sans rien dire.

Signe : le premier dessin n'a pas de texte lisible, le suivant est juste.
Remède : `document.createElement("canvas")` pour un canevas dessiné avant d'être dans la page.
```
