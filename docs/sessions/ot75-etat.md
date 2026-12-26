# État — ot75

Statut : en cours
Gabarit : courte
Objectif : Un enseignant ouvre l'Aide et comprend un geste en le regardant, avant de lire.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26 11:20
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot75   Branche : feat/ot75-aide-illustree   Base : origin/main @ 41592c04
Cadrage : docs/plans/ot75-aide-illustree-cadrage.md   Plan(s) : docs/plans/ot75-aide-illustree-PLAN.md

## Référence
Complète : CI de `main` à 41592c04.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Relecture unique (tête aa847243, correctifs vérifiés à 738e46cb)
Deux zones, code et dessins (lus à l'aveugle, sans leur texte). Onze `major` : un mot interdit, dix dessins inexacts. Tous clos et vérifiés. Mineurs corrigés, dont les deux derniers dessins après le tour.

## Scénarios
S1, S2, S3 : `scripts/essais/ot75-aide-illustree-navigateur.mjs`, réussi à 1280 × 800, 1920 × 1080, 820 × 1180 et 400 × 800 : 29 sections, 136 dessins.
S4 : chaque geste essayé au toucher ou rattaché à un essai qui le joue ; dessins comparés aux captures de l'application par la relecture.
Captures : `~/rapports/ot75-oeil/` (VM).

## Pièges trouvés
- Un module qui exporte `then` fige tout `import()` dynamique de ce module (note du coffre ci-dessous).
- Avant ce lot, trois textes de l'Aide étaient faux (`reset-calculator`, `loupe-size`, `frame-order`) et onze incomplets : tous corrigés.
- PR 272 et 273 : la seconde fusionnée ajoute un dessin, ou une raison dans `NO_PICTURE`, pour chaque geste neuf ; `pictures.test.ts` le réclame.

## Notes du coffre à poser
Chemin : `04_Pieges/module-qui-exporte-then-fige-import-dynamique.md`
```markdown
---
id: module-qui-exporte-then-fige-import-dynamique
type: piege
summary: Un module ES qui exporte une fonction nommée `then` ne finit jamais de se charger par `import()` dynamique, sans erreur
created: 2026-12-26
status: actif
evidence: roomboard PR 274, apps/web/src/ui/help/pieces.ts ; `npx vitest run src/ui/help` figé sur « RUN », vert après renommage
---
# Un module qui exporte `then` fige `import()`

`await import("./m")` rend l'espace de noms du module. S'il a une fonction `then`, JavaScript le prend pour une promesse et appelle `then(resolve, reject)`. Rien n'appelle `resolve` : l'attente ne finit jamais, sans message.

Signe : Vitest reste sur « RUN » alors que esbuild et tsc passent (Vitest charge les tests par import dynamique).
Remède : ne jamais nommer `then` un export. Pour trouver le coupable, importer chaque module seul dans un test vide.
```
