# État — oj83-detourage

Statut : en cours
Gabarit : chantier
Objectif : Retirer le fond d'une photo posée sur le tableau, sans réseau, avec un pinceau « Garder / Retirer » pour corriger au doigt, sur le PC de classe et sur iPad.
Avancement : 10/10 tâches terminées
Étage : 3 (fin de lot, 3.8) — depuis 2026-12-07 07:35
Tâche : relecture unique — depuis 2026-12-07 07:35
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/OJ83-roomboard/oj83-detourage   Branche : feat/oj83-detourage   Base : origin/main @ 5bc79a69
Cadrage : docs/plans/oj83-detourage-cadrage.md   Plan(s) : docs/plans/oj83-detourage-PLAN.md

## Référence
Complète (base 5bc79a69, verifier.sh court) : tout vert sauf `vocabulaire.test.ts`, rouge à cause du worker.ts du chantier écrit pendant la passe (corrigé). apps/web 8711/8712 avant correction.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
T1-T10 terminées par la session (table : plan). Preuves : vitest pixels 11, lanceur 6, contrôleur 11, image-edit 9, ImagePanel 51, icons 49 ; tsc 0 ; essai navigateur `OJ83 retirer le fond : OK` (S1-S5) ; mesures `docs/etudes/oj83-mesures.md` ; controle-licences OK ; controle-hors-ligne OK.

## Scénarios et captures
S1-S5 réussis dans Chromium (essai). Captures 2x : docs/design/captures/detourage/01-repos, 02-attente, 03-pinceau, 04-tableau. Netteté : icône `square` à 2x : 255 39 39 39 255.

## Terminé quand
toutes les tâches terminées · relecture unique sans `blocker` ni `major` ouvert · suite complète sans régression · S1…S5 réussis · PR mergée · CI de la PR verte

## Hypothèses à revoir (niveau 1 d'abord)
H1 source de « Garder » hors séance · H2 un trait = une étape · H3 SVG refusé · H4 iPad/PC non mesurés · H5 pas d'entrée de menu

## Pièges trouvés
- Prémisse démentie : l'étude proposait Espace maintenu et +/- au clavier ; Espace = déplacement de page, Maj refusée par panelKeyDown (D12).
- Chantier sur les mêmes fichiers : PR #168 (docs de l'étude, reprise ici).
- `imagePanelFor` (App.tsx) est exécuté dans un contexte suivi : lire `state()` dedans remonte le panneau à chaque état (séance fermée). `untrack`.
- `onnxruntime-web/wasm` groupé : vite émet lui-même le .wasm (new URL) ; un plugin de copie l'aurait doublé.
- Dépôt github.com/Microsoft/onnxruntime en 404 le 07/12 : ThirdPartyNotices amont non relu.

## Constats d'architecture
- existant · panneau de retouche · apps/web/src/ui/ImagePanel.tsx (vignettes de filtre) · les vignettes ne se refont pas après un changement d'asset (pot, détourage) : elles montrent l'image d'avant.
