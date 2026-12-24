# État — os12

Statut : en cours
Gabarit : courte
Objectif : Un gros document, une longue vidéo ou une grande photo ne font plus échouer RoomBoard sans avis.
Avancement : 4/4 tâches terminées
Étage : 4 — depuis 2026-12-24 12:20
Questions à Jérôme : —
Worktree : /home/adminjd/taches/os12 (clone)   Branche : feat/os12-yrs   Base : origin/main @ 9fbf8ba8
Cadrage : docs/plans/os12-memoire-cadrage.md

## Compteurs
correctifs de fin 2/2

## Tâches
| id | dépend | fichiers touchés | qui | état | preuve |
|----|--------|------------------|-----|------|--------|
| T1 | — | vendor/yrs, Cargo.toml, decode.rs, undo_reload.rs | session | terminée | PR 238 ; 4 tests rouges puis verts ; 160 processus × 200 séances |
| T2 | — | container.rs, save.rs, main.rs, container.ts, host-tauri.ts, write-wait.ts | session | terminée | PR 239 ; 1 Go : arrêt du module → 2 Go écrits et relus ; essai S6 |
| T3 | T2 | recording.ts, video-store.ts, RecordBar.tsx, save.rs | session | terminée | PR 242 ; essai `os12-longues-seances`, rouge avant |
| T4 | — | pdf-overlay.ts, detourage.ts, board-session.ts | session | terminée | PR 242 ; mesures et tests |

## Relectures
- PR 238 : un majeur corrigé (texte coupé après « Rétablir »), un second déclassé en limite écrite (D6). PR 239 : trois majeurs corrigés
  (temporaire oublié, question absente sur Cmd+Q et onglet, sortie par `quit_app`). PR 242 : un majeur corrigé (disque plein).

## Pièges trouvés
- 7 tests de la suite de `yrs` lisent des fichiers que la crate publiée ne porte pas : rouges aussi sans correctif.
- Un ordre de parcours fixe peut rendre un défaut aléatoire systématique : rejouer aussi des séances au hasard, à graine fixe.
- `app.exit` ne détruit pas les fenêtres : le nettoyage va sur `RunEvent::Exit`, jamais sur `Destroyed`.
- `Browser.crashGpuProcess` (CDP) donne une vraie perte de contexte 2D dans un essai Chromium.
