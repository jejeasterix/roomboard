# État — oi82-activites-socle

Statut : clos — e2e final vert, fusion dans main
Gabarit : lots (provisoire : lot 0 socle, lot 1 types, lot 2 activités prêtes, lot 3 « Voir et modifier le code »)
Objectif : l'enseignant crée, pose et joue au doigt puis au clavier des activités Quiz, Vrai ou faux et Cartes à retourner, et trouve des activités prêtes dans la Bibliothèque.
Étage : 4 — depuis 2026-12-01 12:31
Avancement : 24/24 tâches terminées (T1-T15, T16a, T16b, T17-T23)
Lot : —
Tâche : fusion — depuis 2026-12-01 15:35
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oi82-wt/socle   Branche : feat/oi82-activites-socle   Base : origin/main @ 9b6bfcfe
Branche principale locale au lancement : 9b6bfcfe
Cadrage : docs/plans/oi82-activites-socle-cadrage.md   Plan(s) : docs/plans/oi82-activites-socle-PLAN.md
Rapport de l'étude : ~/etudes-roomboard/oi70/index.html (§ 1, 4, 5, 6, 7, 8)

## Référence
Départ (verifier.sh sans e2e, OK) : cargo 2146 (8 ignorés) · web 8203 (370 fichiers) · CLI 350 (32 fichiers)
Tailles Wasm au départ : principal 1 538 148 o (marge 34 716 o) · formats 2 969 805 o
Après vague 3 (verifier.sh OK, 3b1ca194) : web 8476 · CLI 355 · principal 1 538 160 o (marge 34 704 o) · formats 2 969 858 o

## Compteurs
contre-relecture cadrage 0/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | worktree | état | essais | dernier commit vert | preuve rejouée |
|----|--------|------------------|----------|------|--------|---------------------|----------------|

## Terminé quand
priorités 1 à 4 jouables au doigt puis au clavier (navigateur et coque) · quiz de 5 questions créé en moins de 2 min, enregistré, rouvert à l'identique · PDF sans trou · captures 2x · relecture adversariale sans bloquant ni majeur · verifier.sh --e2e : OK sur la tête intégrée · fusion --no-ff dans main

## Portes
ouvertes : — · passées : porte humaine levée par le brief OI82

## Essais
- e2e n° 1 : tête ed247565, lancé 12:31, charge 1,17, 0 autre e2e, journal ~/.cache/tmp/oi82-e2e.log
- Relecture adversariale du diff (db511375) : 0 bloquant, 3 majeurs + 2 mineurs corrigés en T18 (+ flèches des Cartes rendues au plateau).
- impeccable tour 1 : 2 bloquants, 6 majeurs, 3 mineurs → T20 ; tour 2 : 1 bloquant iPad + 2 majeurs → T21 ; relus sur captures.
- e2e n° 1 (ed247565) : rouge `instruments-navigateur` (attente de [data-class-tools]) ; rejoué seul sur la branche 23c49175 : OK (charge 1,55) ; sur main : banc du clone incomplet (erreur Node au démarrage), non conclu.
- Relecture n° 2 (delta 41c6886b) : 1 bloquant + 1 majeur → T22 ; contre-vérification : 1 bloquant + 1 majeur → T23.
- e2e n° 2 (c40fae21) arrêté à l'étape pnpm (tête dépassée par T23).
- e2e n° 3 (47f4b426) : lancé 14:39, charge 1,80, 0 autre e2e : `verifier.sh : e2e OK`, `verifier.sh : OK` à 15:33 ; cargo 2146, web 8551, CLI 355 ; Wasm 1 538 160 o (marge 34 704 o), formats 2 969 858 o

## Pièges trouvés
- Le clone par SSH échoue (clé d'hôte) : clone par `gh repo clone`.
- verifier.sh --e2e régénère les captures OI82 dans le worktree : les remettre (`git checkout -- docs/design/captures/activites`) avant une fusion.
- Serveur `vite --port 5199` (PID 4110158) lancé détaché par un sous-agent de T20 : la garde garde-arret refuse son arrêt (« parent disparu, propriétaire inconnu »).

## Notes du coffre à poser
—
