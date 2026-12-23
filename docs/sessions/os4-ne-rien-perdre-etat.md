# État — os4-ne-rien-perdre

Statut : clos
Gabarit : courte
Objectif : Aucun geste ordinaire (annuler, enregistrer, fermer, écriture coupée, panique du cœur) ne fait perdre du travail sans avis.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-23 20:50
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os4-ne-rien-perdre   Branche : feat/os4-ne-rien-perdre   Base : origin/main @ a822b372
Cadrage : docs/plans/os4-ne-rien-perdre-cadrage.md   Plan(s) : docs/plans/os4-ne-rien-perdre-PLAN.md

## Référence
Complète (origin/main @ a822b372, clone ~/taches/os4) : `verifier.sh : OK`, code 0.
Point de retour : origin/main @ a822b372.

Tête finale : `origin/main` (OR91, PR 223 et 225) intégré ; la fusion attend `verifier.sh --e2e` et la CI de la PR 224 sur cette tête.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Tâches
| id | état | preuve |
|----|------|--------|
| T1 (H1) | terminée | `or90_undo_place_in_cell_lift_survives_reload` : rouge sous yrs 0.28.1 (`left: None`), vert sous 0.28.2 ; suite du cœur verte |
| T2 (H2) | terminée | `repro-w2-1.mjs` : 0 texte et `contient_bonjour: false` sur main, 1 texte et `true` ici ; tests Texte, Tableau, espace de travail rouges sur main |
| T3 (H3) | terminée | 9 tests `save::` ; `save_document` par le canal de Tauri (portée comprise) ; `cargo check` Windows de `roomboard-shell` |
| T4 (H4) | terminée | contrôleur, coque, web : tests rouges sur main ; essai navigateur (titre, page retenue) |
| T5 (P1-1, X1-4, R7-1, R8-4) | terminée | `panic.test.ts`, `crash-notice.test.ts`, `convert.test.ts`, `cli-essai.mjs` ; P1-1 : constante, sans test |
| T6 (W2-5, R8-7) | terminée | `annotation.test.ts` : 7 cas de réponse tardive |
| T7 (correctifs de relecture) | terminée | 5 `major` corrigés (texte vidé, encre tardive sur saisie, `chmod` refusé, cœur en panne, encre récupérée « enregistrée ») ; troisième passage : aucun `blocker` ni `major` ouvert |

## Scénarios
S1 test du cœur · S2, S4, S5 `os4-ne-rien-perdre-navigateur.mjs` (14 contrôles) · S3 `save::` et coque · S6 `cli-essai.mjs` · S7 `annotation.test.ts` (fenêtres simulées).

## Pièges trouvés
- La coque simulée des essais doit servir toute commande nouvelle (`save_document`), sinon refus.
- `coque_c16.rs` lit `main.rs` et refuse tout chemin `x::` dont `x` n'est pas une dépendance (`char::from` compris).
- « OH49 M14 → → → → rapides » (`board-session.test.ts`) : un échec sous une charge de 34, puis 4 passages verts ; compte un nombre fixe de `flush()`.

## Hors périmètre
- La bibliothèque et les fichiers typés (PDF, profils, `.rbitem`) gardent l'écriture du plugin, qui vide le fichier avant d'écrire.
- La fenêtre d'annotation n'a pas de filet d'erreurs.
- Le test de `save_document` par Tauri n'est joué par aucune suite automatique (`src-tauri` est hors du workspace, T1-2 de la revue).
- Nom de cadre en cours de saisie : non écrit par Ctrl+S (autre champ que la zone de texte).

## Constats d'architecture
Aucun.

## Release
Due (l'application distribuée change), non lancée : interdite par le brief.
