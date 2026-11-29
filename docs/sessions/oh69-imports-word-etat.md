# État — oh69-imports-word

Statut : clos
Gabarit : chantier
Objectif : Dans la coque, un document Word (DOCX, DOC, ODT) importé arrive en textes et images modifiables, avec le fond figé en repli, sans rien changer sur le web.
Avancement : 17/17 tâches terminées
Étage : 4 — depuis 2026-11-29 14:20 (fusion 21:50)
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/.cache/tmp/oh69-clone (clone, demandé par le brief)   Branche : feat/oh69-imports-word   Base : origin/main @ 5d664c32
Branche principale locale au lancement : 6224b009 (dossier principal ; origin/main 5d664c32)
Cadrage : docs/plans/oh69-imports-word-cadrage.md   Plan(s) : docs/plans/oh69-imports-word-PLAN.md

## Référence
Rapide : non jouée à part (la mesure avant et `verifier.sh` de référence en tiennent lieu)
Complète (origin/main) : PR 109 fusionnée avec `verifier.sh --e2e` vert à 67b9d2af ; rejouée à la clôture si un rouge apparaît

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 1/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
Exécution séquentielle dans le clone (partagé). Table complète : tête du plan.
| id | sujet | subagent | état | essais | commit vert |
|----|-------|----------|------|--------|-------------|
| T1 | module SSIM partagé | implementeur-tdd | terminée | 1/3 | 3a41927f |
| T2 | corpus Word word.fodt | implementeur-tdd | terminée | 1/3 | 79fe90e5 |
| T3 | coque simulée | concepteur-critique | terminée (revue immédiate : 1 major + 5 mineurs corrigés) | 1/3 | 6eab3f05 |
| T4 | essai OH69 | concepteur-critique | terminée (revue immédiate : 1 major + 5 mineurs corrigés) | 1/3 | 08eff24c |
| T5 | mesure avant | implementeur-tdd | terminée (bug65649 : dépasse 10 min, 178 pages) | 2/3 | 33e3ca1f |
| T6 | reconnaître un Word | implementeur-tdd | terminée | 1/3 | 4121f03e |
| T7 | openPdfDocument | concepteur-critique | terminée (revue : 0 bloquant, 2 mineurs pour la simplification) | 1/3 | 2a18a5cc |
| T8 | boîte et pont | implementeur-tdd | terminée | 1/3 | 490400b5 |
| T9 | espace de travail, fiches | implementeur-tdd | terminée (essai OH69 par défaut : OK) | 1/3 | 6d872af1 |
| T10 | CLI | implementeur-tdd | terminée | 1/3 | 32bea6f3 |
| T11 | mesure après, captures | implementeur-tdd | terminée (SSIM après 0,992 ×3 ; avant rejoué sur base intégrée) | 2/3 | 2b5a402c |
| T12 | coque sous Broadway | général | terminée : essai 2 réussi (docx, doc, odt modifiables ; garder la page ; Writer lancé) | 2/3 | e30dd617 |
| T15 | convert_office accorde un chemin choisi (patron link_media) ; capture.rs XCloseDisplay(NULL) | implementeur-tdd | terminée | 1/3 | fb63efbc |
| T13 | tailles Wasm | orchestrateur (écrit par T16) | terminée : 1 481 302 / 2 810 364 o, crates Wasm intactes | 1/3 | 3f61b71c |
| T16 | correctifs double relecture (1 major + mineurs) | implementeur-tdd | terminée | 1/3 | 3f61b71c |
| T17 | simplification du lot (7 retouches) | implementeur-tdd | terminée, tests inchangés | 1/1 | 15f0e882 |
| T14 | verifier.sh --e2e final | orchestrateur | terminée : e2e 5c vert sur 73c6f6d8 (21:09:58, charge 3,67, 1 autre e2e) ; instables personnalisation-2, C3 groupes, instruments-navigateur verts seuls sur branche et main | 5/3 (règle des instables) | 73c6f6d8 |

## Terminé quand
coque : DOCX, DOC, ODT s'ouvrent en éléments modifiables · SSIM ≥ 0,76 sur le corpus Word, avant et après · web inchangé (refus gardé) · double relecture sans bloquant · `verifier.sh --e2e : OK` sur la tête intégrée · PR fusionnée dans main

## Portes
ouvertes : — · passées : Q2 close par défaut (« Arrêter Writer », recommandation) et Writer arrêté par le général à 15:30 · Q1 tranchée par Jérôme (« Je suis ta recommandation » : arrêter la mesure figée) · porte humaine levée par le brief (go « Go pour les gros chantier », 29/11 08:35)

## Cadrage
34 décisions, 16 hypothèses (7 de niveau 1), DA1…DA6, 16 lignes de modules à réutiliser ou étendre (+ coque-simulee.mjs neuf, DA6).
S1 .docx modifiable (boîte, titre réécrit, image déplacée, enregistrer, rouvrir) · S2 trois formats mesurés (SSIM ≥ 0,76, éléments, temps, Wasm) · S3 garder la page ou annuler · S4 repli fond figé, .pptx inchangé, PDF nommé .docx garde le titre PDF · S5 web et CLI inchangés par défaut, e2e OK

## Pièges trouvés
- Intégration de main (ab76db46) : main a sorti ssimOf dans commun.mjs en parallèle ; ssim.mjs retiré. OH29 a retiré `decode` d'EditablePdfDeps (test T7 adapté, e36e0897).
- Writer lancé par « Modifier dans l'application d'origine » sous Broadway (PID 3920310, 3920332) : détaché par la coque, garde-arret refuse de l'arrêter.
- Coque réelle : « Importer » d'un fichier Office rend not-granted (convert_office n'accorde pas le chemin choisi dans la boîte ; link_media le fait, main.rs:87). Antérieur au chantier ; C16 n'était essayé que par dépôt.
- Coque sous Broadway : SIGSEGV au démarrage, capture.rs:364 `then_some(Conn{x,d})` construit Conn même si XOpenDisplay rend NULL, puis XCloseDisplay(NULL).
- poi-bug65649.docx n'est pas figé : 178 pages, l'essai dépasse 10 min ; CLI --pdf editable : 28,8 s, 452 Mo.
- Build coque debug (custom-protocol) : 3 min 22, pic RSS 1 140 236 Ko.
- poi-bug65649.docx (téléchargé) fige l'import modifiable par la voie OG99 après la boîte (essai figé 25 min, aucun délai) : à diagnostiquer, un Word ne doit pas figer la coque.
- garde-arret refuse d'arrêter un essai lancé détaché par un sous-agent (parent disparu) : lancer les essais en run_in_background, jamais détachés.
- Prémisse démentie : un échec de LibreOffice ne donne aucun PDF, donc aucun fond figé ; le repli vaut pour PDF → éléments.
- Prémisse démentie : en mode modifiable, l'original Word n'est pas gardé (le cœur ne le porte que sur un fond pdf-page) ; « Modifier dans l'application d'origine » seulement en mode page.
- Prémisse démentie : la coque n'est pas lançable sans build ; build cargo debug (pas de tauri build) puis Broadway, sinon coque simulée.
- Chantiers sur les mêmes fichiers : PR #116 OH29 (session.ts, verifier.sh, document.rs, main.ts), PR #112 OH1 (open-export.ts, workspace.ts, office.rs, main.ts), worktree OG91 (pdf-board.ts, board-list.ts, cli-essai.mjs), PR #115 et #113 (verifier.sh).

## Mesures relevées
Wasm avant (base 5d664c32, verifier.sh de T3) : principal 1 473 761 o · formats 2 809 543 o

## Hors périmètre
- second avis K8 (« Mes fonds ») annonce « Mes ressources » (main.ts:341-344, library.ts:408) — existant, non corrigé
- lecteur Word pour le web (autre lot, décision de Jérôme)
