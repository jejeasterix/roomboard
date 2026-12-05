# État — oh17-garder-une-trace

Statut : en cours
Gabarit : chantier
Objectif : Livrer « Photo » (une zone de la page en image, sur cette page, sur une nouvelle page ou copiée) et, si l'essai réel le permet, « Enregistrer » (le tableau en vidéo, avec ou sans micro), au doigt puis au clavier.
Avancement : 5/5 tâches terminées (essai O19, Photo, essai navigateur, captures, relecture et simplification)
Étage : 4 — depuis 2026-12-05 22:10
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh17-garder-une-trace   Branche : feat/oh17-garder-une-trace   Base : origin/main @ f66f03be
Branche principale locale au lancement : 11278660
Cadrage : docs/plans/oh17-garder-une-trace-cadrage.md   Plan(s) : docs/plans/oh17-garder-une-trace-PLAN.md

## Référence
Rapide : vitest apps/web 8 555 tests (origin/main) → 8 579 (branche), 400 fichiers, verts
Complète : passe ci.yml de la PR (décision de Jérôme du 04/12) ; pas de verifier.sh --e2e sur la VM pour la preuve

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
O18 jouable au doigt puis au clavier dans l'essai navigateur · O19 livré seulement si l'essai réel a réussi, sinon son rapport · relecture unique sans blocker ni major · ci.yml vert sur la PR · PR fusionnée (merge --no-ff local, push sans force)

## Hypothèses à revoir
H1 Touches : Alt+Maj+P (Photo), Alt+Maj+E (Enregistrer), libres dans shortcuts.ts et keys.ts à f66f03be.

## Portes
ouvertes : — · passées : —

## Scénarios et captures
S1 doigt « Sur cette page » — réussi · S2 doigt « Sur une nouvelle page » — réussi · S3 doigt « Copier » (720 × 280, trait relu) — réussi · S4 clavier Alt+Maj+P, flèches, Maj+flèches, Entrée — réussi · S5 clavier Tab, Échap — réussi. Captures : docs/design/captures/outils-de-classe/garder-une-trace/.

## Essai O19
Négatif sur la VM (docs/essais/oh17-o19-enregistrement.md) : O19 non écrit.

## Hors périmètre
- Barre des choix sans évitement des îlots (`placeCoverBar`) ; photo sur nouvelle page portrait défilée posée hors de la vue.
