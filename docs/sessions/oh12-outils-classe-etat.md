# État — oh12-outils-classe

Statut : en cours
Gabarit : chantier
Objectif : Donner à l'enseignant une boîte « Outils de classe », un pointeur laser, un stylo dont l'encre s'efface seule et un mode « Présenter » plein écran, jouables au doigt puis au clavier.
Avancement : 11/11 tâches terminées (T9 correctifs de relecture, T10 finition visuelle, T11 simplify)
Étage : 4 — depuis 2026-11-28 21:50
Lot : —
Tâche : —
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh12-outils-classe   Branche : feat/oh12-outils-classe   Base : origin/main @ 0f7cc393
Branche principale locale au lancement : 6224b009 (dossier principal en retard de 80, non touché)
Cadrage : docs/plans/oh12-outils-classe-cadrage.md   Plan(s) : docs/plans/oh12-outils-classe-PLAN.md

## Référence
Avant (origin/main @ 32b224e8, vitest web complet, Wasm copié) : 217 fichiers, 5127 tests, 0 échec.
Référence complète de 0f7cc393 : cargo test vert, puis échec de l'outillage (piège ci-dessous) ; remplacée par verifier.sh (sans --e2e) de la tête après vague 2 + main : OK (web 5200, CLI 294, cargo 1835 / 8 ignorés).
Wasm (crates identiques à origin/main) : principal 1 459 681 o (plafond 1 572 864, marge 113 183 o) · formats 2 795 715 o (plafond 3 145 728).

## Compteurs
contre-relecture cadrage 0/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | état | commits | preuve rejouée |
|----|------|---------|----------------|
| T1 | terminée | 31cb4abd | fading-ink + item-style : 23 tests |
| T2 | terminée | 8a5f5af7 | fullscreen + present + host-tauri : 57 tests |
| T3 | terminée | ce7825ce | keys + shortcuts + engine + HelpPanel : 319 tests |
| T4 | terminée | d00a772b | 11 fichiers : 358 tests (trailer corrigé Sonnet → Opus) |
| T5 | terminée | 1889b2ef | laser + pen + engine + S6 : 272 tests, 4 ignorés sans Wasm |
| T6 | terminée | 79982a0d | PresentLayer + tool-options + OptionsPanel : 125 tests |
| T7 | terminée | 956f60b2 | ClassToolsSheet + App : 111 tests |
| T8 | terminée | 4ff45ce1 | essai OH12 : OK, 83 ok |
| T9 | terminée | addc67d2 | 504 tests ciblés, tsc 0, essai OK |
| T10 | terminée | 2e00ce42 | 146 tests, essai OK, captures relues |
| T11 | terminée | 396f8759 + rb-bar | 5219 web ; rb-css corrigé par l'orchestrateur |

## Terminé quand
toutes les tâches terminées · relecture adversariale sans bloquant · passe simplify · `verifier.sh --e2e : OK` sur la tête intégrée · essai navigateur O1 à O4 au doigt puis au clavier · captures 2x · tailles Wasm avant/après · PR fusionnée dans main (merge --no-ff local + push)

## Scénarios et captures
S1 à S6 : essai `scripts/essais/oh12-outils-classe-navigateur.mjs` OK (83 ok). Captures 2x : docs/design/captures/outils-de-classe/ (avant-*, planche, petite-barre, presentation, laser, encre-ephemere, section-encre, aide, barre-outils).

## Clôture
PR #102 (https://github.com/jejeasterix/roomboard/pull/102). Intégrations de main : PR 85, 96, 97, 95, 98, 94 (conflits résolus en gardant les deux côtés).
verifier.sh --e2e : 1er et 2e passages rouges sur délai CLI (charge 14-18) ; 3e passage : CLI 295 et web 5248 verts, puis 2 essais existants à ajuster (données) ; 4e passage sur 25ba21b3 : en cours.

## Hypothèses à revoir
—

## Hors périmètre
- Lots B à F (O5 à O20).

## Portes
ouvertes : — · passées : — (ouvrier CLI, aucune question ne parvient à Jérôme : choix tranchés seul, écrits dans la PR)

## Pièges trouvés
- `verifier.sh` lit `target/wasm32-unknown-unknown/...` en dur : avec `CARGO_TARGET_DIR` hors du worktree, wasm-bindgen échoue (« failed reading »). Repli : lien `target` → `~/.cache/tmp/oh12-target` (à retirer avant le retrait du worktree).
- Le cadreur a épuisé ses 80 tours en lecture sans écrire : relance par message « écris maintenant ».
- Essais existants qui lisent des listes exactes (sections du stylo) ou mesurent des pixels sous un îlot : à rejouer tous après un changement de barre ou de panneau.
- Écarts à la chaîne, assumés pour tenir 6 h : contre-relecture du cadrage et relecture du plan omises (la relecture adversariale du diff les remplace) ; sous-agents au premier plan (brief).
