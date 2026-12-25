# État — ot34-ne-rien-perdre

Statut : clos
Gabarit : chantier
Objectif : Après un arrêt brutal de RoomBoard ou du PC, l'enseignant retrouve son travail au lancement suivant, et fermer un onglet modifié permet d'enregistrer.
Avancement : 8/8 tâches terminées
Étage : 4 — depuis 2026-12-25 10:35
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot34   Branche : feat/ot34-ne-rien-perdre   Base : origin/main @ 17589fb1
Cadrage : docs/plans/ot34-ne-rien-perdre-cadrage.md   Plan(s) : docs/plans/ot34-ne-rien-perdre-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2, puis un défaut trouvé par la CI

## Scénarios
S1 navigateur tué par SIGKILL, relancé, repris — réussi · S2 vraie coque Linux (affichage virtuel), `kill -9` — réussi · S3 trois choix — réussi ·
S4 « Enregistré », copie retirée — réussi · S5 derniers fichiers — réussi (coque simulée et canal IPC) · S6 deux pages — réussi.
Essai : `scripts/essais/ot34-reprise-navigateur.mjs` ; mesures : `docs/essais/ot34-reprise.md`.

## Relecture unique
Deux zones. Tour 1 : 5 `major` distincts (page rechargée dans la coque, copie effacée sur une lecture refusée, deux onglets sur un fichier, boucle
d'encodage, départ de la page avec un cœur en panne), 5 `minor`, 1 simplification ; tous corrigés. Tour 2 : 1 `major` neuf (avis lu lentement, copie orpheline) et 3 `minor`, corrigés, test vu rouge puis vert.
Après la relecture, la CI a montré une copie due qui attendait pendant une écriture sans pause : elle part maintenant à la levée du stylet
(`contactEnded`), test rouge puis vert, relu, rien de bloquant. Reste `minor` : une image pas encore copiée attend toujours par relecture
toutes les 250 ms ; une écriture sans aucune pause peut retarder la première copie (lu, non reproduit).

## Pièges trouvés
- Un contexte ordinaire de Playwright garde IndexedDB en mémoire : ses durées d'écriture ne valent rien (92 ms au lieu de 2,5 s pour 450 Mo).
- `setTimeout(…, Infinity)` se déclenche aussitôt.
- Une minuterie posée dans `beforeunload` passe avant `pagehide`.

## Notes du coffre à poser
Dans la description de la PR 259.
