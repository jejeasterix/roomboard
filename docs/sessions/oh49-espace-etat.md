# État · oh49-espace

Étage : 0 — depuis 2026-12-01 01:30
Objectif : livrer le lot D du chapitre 6 (M13 solides en relief posés et tournés au doigt, puis M14 patrons du cube et du pavé si le temps le permet), fusionné dans main avec e2e vert.
Terminé quand : M13 fusionné dans main avec verifier.sh --e2e OK (ou règle des essais instables) ; M14 de même s'il est entamé.
Questions à Jérôme : —
Gabarit : courte (provisoire)
Borne : 2026-12-01 06:09 (lanceur 4 h 45)
Mode : porte humaine levée, aucune question à Jérôme (brief OH49) ; cadrage autonome.

## Référence
- verifier.sh (sans e2e) sur origin/main 545f2de2 : en cours (~/.cache/tmp/oh49-ref.log)
- Référence (origin/main 545f2de2, verifier.sh sans e2e, exit 0) : cargo 2127 tests passés ; apps/web 337 fichiers / 7582 tests ; apps/cli 31 fichiers / 337 tests.
- Wasm principal 1 537 725 o (plafond 1 572 864, marge 35 139 o ; plancher de marge du lot : 34 115 o) ; formats 2 969 805 o.
- Paquet de départ : dist/assets/index-*.js 1 158,59 kB (gzip 393,84 kB).

Étage : 3 — depuis 2026-12-01 01:46 · cadrage docs/plans/oh49-espace-cadrage.md (16 décisions, 14 hypothèses dont 7 niv. 1, S1–S5) · plan docs/plans/oh49-espace-PLAN.md (T1–T5).
- T1 : fait (feat/oh49-espace--T1, 47 tests rejoués verts).
- T2 : en cours (concepteur-critique, oh49-t2).
- T2–T5 : faits et intégrés (preuves rejouées : 523, 875, 885, 1 268 tests ciblés verts ; essai `solides-navigateur.mjs` vert).
- Relecture adverse M13 : 0 bloquant, 4 majeurs (flèches rapides, attaches perdues par l'interrupteur, GLB lus en entier, « Modèle 3D » dans les calques) corrigés, 2 mineurs corrigés.
- Simplification : 2 faites, 6 écartées (PR).
- e2e 1 (03:02, charge 5,80, 1 autre e2e) : rouge `instruments-navigateur` S1 (compte des vignettes Maths, Solides en plus) : défaut réel de l'essai, corrigé ; `nombres-navigateur` (même cause) corrigé ; essais suivants joués seuls, verts.
- main intégré deux fois (OI77, OI96).
- M14 : cadrage et plan dans ~/.cache/tmp/oh49-notes/, branche feat/oh49-patrons--T1 (worktree oh49-p1), relecture adverse faite, corrections en cours.
