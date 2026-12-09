# État — oh13-cacher-montrer

Statut : clos — fusion dans main (PR #137)
Gabarit : chantier
Objectif : Le professeur dispose d'un rideau, d'un projecteur et d'une loupe jouables au doigt puis au clavier, et retrouve le rideau et le projecteur en rouvrant le fichier, y compris un fichier ActivInspire.
Avancement : 15/15 tâches terminées
Étage : 4 — depuis 2026-11-30 03:20
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer   Branche : feat/oh13-cacher-montrer   Base : origin/main @ b8c6d6ae
Branche principale locale au lancement : b8c6d6ae
Cadrage : docs/plans/oh13-cacher-montrer-cadrage.md   Plan(s) : docs/plans/oh13-cacher-montrer-PLAN.md

## Référence
Rapide/Complète (origin/main b8c6d6ae, verifier.sh sans --e2e, 2026-11-29) : OK · Rust 1944 (somme des test result) · web 6437 · cli 311
Wasm avant : principal 1 487 660 o · formats 2 810 455 o · marge principal 107 663 o (relecteur)

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 (corrections C1-C9 tranchées dans le plan) · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
trois outils jouables au doigt puis au clavier dans l'essai navigateur · rideau et projecteur retrouvés après enregistrement et réouverture · fichier ActivInspire d'essai à rideau ouvert avec son rideau · captures 2x · relecture adversariale sans bloquant · fusionné dans main avec verifier.sh --e2e : OK

## Portes
ouvertes : — · passées : prérequis OH12 fusionné (dd1d7125, PR #102)

## Cadrage
37 décisions, 17 hypothèses (6 de niveau 1), 25 modules à réutiliser, 12 tâches estimées.
S1 rideau au doigt, rouvert · S2 rideau au clavier · S3 projecteur doigt+clavier, enregistré · S4 loupe doigt+clavier, non enregistrée · S5 fichier ActivInspire à rideau + CLI · S6 Présenter et laser.

## Rejeu OH7 sur main (b8c6d6ae, sans le lot)
Journal : ~/.cache/tmp/oh13-oh7-rejeu/journal.txt · captures ~/.cache/tmp/oh13-oh7-rejeu/captures
E1 : barre identique + `class-tools` (OH12). E2 : l'Aide contient « laser » (OH12) ; Rideau, Projecteur, Loupe absents. E3 à E7 : constats inchangés.

## Pièges trouvés
- verifier.sh lit `target/` en dur : CARGO_TARGET_DIR casse wasm-bindgen ; lien `target` -> ~/.cache/tmp/oh13-target (exclu par info/exclude).
- Prémisse démentie : propriétés rideau/projecteur présentes sur toutes les pages ActivInspire réelles ; seule la propriété 27 (outils de la page) décide (H1-1).
- Chantiers sur les mêmes fichiers : OH46 (class-tools, shortcuts, HelpPanel, App, commands.rs, FORMAT_LOTS, cli-essai), OG92 (commands.rs, api.ts, fake-core), OH74 (fake-core), OH73 (main.ts, rb.css, verifier.sh), OH14.

## Tâches (table complète : plan, en tête)
| id | dépend | worktree | état | essais | commit vert | preuve rejouée |
|----|--------|----------|------|--------|-------------|----------------|
| T1 | — | chantier | terminée | 1/3 | b9bf743e | covers 12 · core 751, 0 échec |
| T2 | T1 | chantier | terminée | 1/3 | 1f88338e | contrat 694/694, OH13 24 |
| T3 | T2 | --T3 (retiré) | terminée | 1/3 | d1d08e97 | formats 222 ; covers_stream 3 ; web ciblé 1383 |
| T6 | T2 | --T6 (retiré) | terminée | 1/3 | 1a35ab60 | src/covers 23 |
| T7 | T2 | --T7 (retiré) | terminée | 1/3 | 2562c8fd | engine+controller 357, OH13 11 |
| T4 | T3 | --T4 (retiré) | terminée | 1/3 | ad78871f | formats 232 ; flipchart::read+ub_curtain 37 ; chaîne+fabrique 14 |
| T5 | T3 | --T5 (retiré) | terminée | 1/3 | 2a041a10 | ub_curtain 4 |
| T8 | T6, T7 | --T8 (retiré) | terminée | 1/3 | f12c0405 | CoverLayer+host+App+S6+Instrument 166 ; S6 inchangée ; tsc 0 |
| T9 | T8 | --T9 (retiré) | terminée | 1/3 | 84289f40 | Spotlight+Cover+host+S6+core 993 ; tsc 0 |
| T13 | T4, T5 | --T13 (retiré) | terminée | 1/3 | c19e6d57 | CLI 314 ; CLI : OK ; contrat 696 ; covers 13 |
| T10 | T9 | --T10 (retiré) | terminée | 1/3 | 0f053a94 | LoupePart 10 ; web entier 6561+ |
| T11+T12 | T10 | --T11 (retiré) | terminée | 1/3 | eefdf86c | OH13 7+3 ; 361 ; icônes 172/53 (commit orchestrateur) |
| intégration main | — | chantier | terminée | 1/3 | b84aeccf | formats 232, core 758, web 6646, CLI 317 |
| T14 | T12, T13 | chantier | terminée | 2/3 | 768bad66 | essai 6/6, 50 ok, 29 s (2 défauts produit corrigés : 7910bc20) |
| T15 | T14 | chantier | terminée | 1/3 | e4ea084d | captures 12 après + 4 avant ; LoupePart/Cover/Spot 69 |
Vagues : T1 · T2 · (T3, T6, T7) · (T4, T5, T8) · (T9, T13) · T10 · T11 · T12 · T14 · T15

## Revue immédiate T1+T2 (carnet ~/.cache/tmp/oh13-revue-T1T2.md)
Importante : `apps/cli/src/ops.test.ts:46` compte 49 → 51 (SetCurtain, SetSpotlight) — confié à T13. Mineures confiées à T13 : forme inconnue du projecteur gardée brute dans le faux cœur (U3) ; rideau mal formé (`"x"`, `5`, `true`) refusé `BadCover` au lieu de couvrir la page (pont et faux cœur) ; test « DuplicatePage, annuler, rétablir ». Simplification proposée (cmd_set_curtain/spotlight génériques) : pour la passe simplify.
Wasm principal après T2, -Oz : 1 497 424 o (+9 764 o).

## Choix tranchés en cours d'exécution
- T8 : la molette est relayée aussi depuis les commandes de la couche (poignées, bandes, barre), comme `InstrumentLayer.tsx:220-225` — fait en T9 (ajout de `wheel` à `CoverEngine`).
- T8 : `Tab` après la dernière poignée passe par « Ranger le rideau » puis sort de la couche, comme la barre des instruments (écart à la lettre de #22, accepté).
- T8 : `App.test.tsx` (faux moteur) reçoit `writeCover` et `setCoverGuard`, comme OH45 ; aucune assertion changée.
- T13 : un rideau `{}` (sans bord) reste accepté, comme le « rideau sans bord » déjà testé.
- Vague 6 : T10 en parallèle de T11+T12 (aucun fichier commun ; T11 branche la loupe par `cover-host`), pour tenir le délai.
- Intégration de main (OH67) : OH67 a pris le code de flux 15 (tableau, TS seulement) ; rideau renuméroté 16, projecteur 17, des deux côtés.
- Icônes : compte du registre 169→172 et 50→53, `blinds`/`flashlight`/`zoom-in` nommées dans `THIRD_PARTY_NOTICES.md`.

## Taille Wasm (mesures propres, -Oz)
main 98146c43 : 1 492 772 o · branche (e4ea084d) : 1 502 457 o (+9 685 o) · plafond 1 572 864 o · marge 70 407 o. Le 1 565 578 o relevé en T15 venait d'un fichier intermédiaire non optimisé. Formats : 2 813 740 o (plafond 3 145 728).
Piège : `target` partagé entre worktrees → cargo garde l'artefact d'une autre source (dates) ; toucher les sources avant de mesurer.

## Relecture finale (carnet ~/.cache/tmp/oh13-revue-finale.md)
Importantes : rideau tiré hors vue (poignée démontée, stylo bloqué) ; loupe sur PDF (dpr compté deux fois, tuiles de toute la scène, rendus de l'écran annulés, pas de repeinte) ; zone éclairée qui capte laser et stylo. Corrigées en F1.

## Clôture (étage 4)
- F1 (interface) : rideau borné à la vue, abandon de geste traité, tuiles PDF de la loupe dans leur propre file et repeinte à l'arrivée, zone éclairée sans appui + poignée de déplacement, loupe au-dessus du rideau hors Présenter et disque sous le rideau en Présenter, page du début du geste, `live` par couche ; simplifications `ui/cover-part.ts`.
- F2 (Rust/format) : test « avant la première page » en 16/17, `SetSpotlight` sans clé → BadCover, projecteur illisible gardé brut par le faux cœur, `presentation` → Option<Sort>, ordre de verifier.sh.
- Poignée de déplacement de la loupe (Présenter au doigt) : a1a1cb1c.
- e2e n° 1 (3263f68e) : rouge C8 S6 66 ms (régression OH13 : `engine.state()` 124 fois par écriture) → corrigé 27fa7222 (28-29 ms).
- e2e n° 2 (5762d053, après OH15) : rouge `oh15-le-hasard` (compte de vignettes 5 → 8, registre qui grandit) → corrigé.
- Intégrations de main : OH67 (codes 16/17), OH73, OH15 (5762d053), OH14 + OH74 (9e415f57).
- Taille après OH15 : principal 1 519 746 o (marge 53 118 o), formats 2 813 738 o.

## Arrêt (2026-11-30 08:20)
- Intégration OH46/OG92/OH87/PR 136 : 8e4bda11 ; suite web 7 030, CLI 322, cœur et formats verts.
- Taille propre (-Oz, sources touchées) : main 9416d170 1 525 739 o (marge 47 125) ; branche 4b73a2e5 1 532 827 o (marge 40 037) ; OH13 = 7 088 o après allègement de 2 884 o.
- Reste : décision sur la marge (accepter 40 037 o, fondre SetCurtain/SetSpotlight en une commande, ou alléger ailleurs) ; puis jouer les essais non joués après C3 (ou un e2e entier) sur la tête finale, et fusionner.
- C3 groupes (e2e n° 3) : rouge instable, vert seul sur la branche (04:50) et deux fois sur main 4f597187 (05:00).

## Tour 3 (2026-11-30 09:10)
- Marge de 40 037 o acceptée par le canal (08:00), écrite dans `docs/essais/taille-wasm.md` (138ee9a9).
- e2e n° 4 sur 138ee9a9 (départ 07:55, charge 2,71, 0 autre e2e) : Rust, web 7 030, CLI 322, essais verts dont C3 groupes et oh13-cacher-montrer ; rouge `instruments-navigateur` : « GC9 : module principal à 40 Ko au moins sous 1,5 Mo (1532827 octets) » (l.752, `main <= 1572864 - 40960`).
- Essais suivants joués seuls (charge 3,37) : oh14-le-temps, clic-fantome, reglages-design, imports-lot5, oh15-le-hasard verts ; `ecrire-les-maths` rouge sur le même contrôle de marge (40 Ko).
- Blocage : le seuil de 40 960 o est un seuil testé ; le baisser est interdit par la demande sans décision explicite. Options : décision du canal de changer ces deux seuils, ou gagner 923 o (fondre SetCurtain/SetSpotlight, écarté par le canal).

## Tour 4 (2026-11-30)
- Décision du canal (08:10) : alerte de marge du module principal à 32 768 o, constante unique `MARGE_MIN_PRINCIPAL` (scripts/essais/commun.mjs), lue par instruments (GC9) et ecrire-les-maths.
- Rejeux seuls (charge 1,93) : instruments-navigateur OK, ecrire-les-maths-navigateur OK (1 532 827 o).
