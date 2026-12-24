# État — os6-formule

Statut : clos — PR 133 en brouillon, fusion en attente des essais réels et du go de Jérôme
Gabarit : courte (corrections décrites par la revue OR90 : ni cadrage ni plan séparés)
Objectif : L'éditeur de formule ne perd plus une formule tapée et n'attend plus que les essais réels sur PC et iPad.
Avancement : 17/17 tâches terminées
Étage : 4 — depuis 2026-12-24 08:00
Questions à Jérôme : —
Worktree : /home/adminjd/taches/os6-formule/roomboard   Branche : feat/oh46-formule   Base : origin/main @ 66e71115

## Décisions
- D1 (F1-1, F1-5) : le cadre ne se ferme qu'après une pose réussie ; un échec est dit dans le cadre, avec sa cause
  (un avis de la page serait caché par le clavier de maths). Comme un échec
  durable laisserait le cadre ouvert sans fin, « Abandonner » paraît après un échec ou 2 s d'attente (F1-10).
- D2 (F1-3, F1-4) : pose dans l'onglet et la page d'ouverture ; un avis le dit quand ils ne se voient plus. Onglet fermé ou
  page supprimée : rien n'est écrit, la saisie reste.
- D3 (F1-7) : couleur dans le bloc du PNG, version 1 gardée (champ facultatif). Une couleur choisie pendant l'édition
  l'emporte : sinon la couleur d'une formule posée ne pourrait plus changer.
- D4 (F1-7) : `engine.replaceElement` remplace `Delete` + `AddImage` + `Restack` (écart à la décision 28 du cadrage OH46,
  toujours une étape) : case, lignes attachées, aspect et réglages d'image suivent. Le rognage part : il est en pixels de
  l'ancienne image. Effet partagé : un solide 3D remplacé garde aussi son aspect.
- D5 (F1-2) : dans un cadre d'une autre origine, le menu Annuler ne fait rien. L'annulation native dans le cadre reste
  perdue par rapport à `main` ; la rendre demande un essai au Mac.
- D6 (F1-8) : la saisie en cours survit au passage en annotation ; le calque la reprend au retour.
- D9 (relecture) : le cadre prend le focus à l'ouverture (Échap pendant le chargement) ; une pose en cours n'écrit rien si
  l'éditeur est quitté entre-temps.
- D7 (F1-9) : mesure dans une racine fantôme sous la feuille du SVG ; adresses de polices mortes retirées de cette feuille.
- D8 (F1-1) : `ROOMBOARD_CERT` sert `vite preview` en `https` ; sans la variable, rien ne change.

### Second tour
- D10 : le champ rétrécit et la formule y défile avec le point d'insertion ; un `ResizeObserver` replace le cadre quand il
  grandit ou que la fenêtre tourne. Avant, « Terminé » sortait à droite, ou passait sous le clavier de maths en paysage.
- D11 : le remplaçant d'un élément groupé entre dans ses groupes, même emboîtés (défaire puis refaire chaque niveau, en une
  étape ; ids de groupe neufs). Le groupe entier est choisi ensuite, comme avant l'édition.
- D12 : sans `crypto.subtle`, l'empreinte vient de `platform/sha256.ts`, déjà dans le projet : l'image se pose. Plus court et
  plus utile qu'un message d'erreur. Coût, hors https seulement : environ 6 s de calcul pour un média de 100 Mo.
- D13 : une touche du clavier de maths rend le focus au champ (page touchée à côté du cadre : le clavier restait muet).
- D14 (relecture) : le champ garde 240 px au moins (cadre vide comme avant) ; une panique du cœur pendant la pose est dite dans
  le cadre et relancée pour l'avis grave de la page (OS8).

## Pièges trouvés
- Solid compile un ternaire de propriété JSX en `createMemo` ; lue dans une fonction asynchrone, cette valeur reste abonnée
  et casse les mises à jour à la fermeture (« Stale read from <Show> »). Vu par l'essai navigateur, pas par les tests : le
  `catch` du calque taisait l'erreur. La fermeture est maintenant hors du `try`.

## Preuves
Second tour : suites, CI et relecture dans la description de la PR 133 (tête finale). Premier tour :
`verifier.sh` : OK sur c3218700 (cargo, web, CLI, contrôles, build). CI de la PR, run 51497858155 : suite et e2e verts. Essais que
la CI saute, joués sur la VM : c8-pot-zones, oh29-fluidite, og99-pdf-modifiable, oi69-bloc-hote : OK. Tests neufs rouges sur
l'ancien code, verts ensuite. Relecture : aucun bloquant ni majeur, quatre mineurs clos, vérifiés par le même relecteur.

## Hors périmètre
- `formula-file.ts` refait `platform/png-text.ts` (suggestion de la revue).
