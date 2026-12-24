# État — os18-rangement

Statut : clos
Gabarit : chantier
Objectif : Le code mort est parti, les plus gros fichiers sont découpés et les restes d'OS8, OS12, OS13, OS15 et OS62 sont traités, sans changement de comportement pour le rangement.
Avancement : 8/8 tâches terminées
Étage : 4 — depuis 2026-12-24 18:40
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os18-restes   Branche : feat/os18-restes   Base : origin/main @ b3637f55
Cadrage : le brief OS18 (points 1 à 8) et la revue ~/rapports/or90-roomboard-revue.md § 5 ; pas de document à part.

## Compteurs
correctifs de fin 0/2

## Tâches
| id | PR | état |
|----|----|------|
| restes (points 5 à 8) | 248 | terminée |
| CI Windows (point 4) | 247 | terminée |
| code mort (point 1) | 249 | terminée |
| solides (2), App, select, table, OptionsPanel (3) | 250 à 254 | terminées |

Une seule passe de CI et un seul tour de fusion : les huit branches sont réunies dans la PR 248.

## Notes du coffre à poser
Chemin : 04_Pieges/2026-12-24-tauri-mac-cmd-q-sans-exitrequested.md
---
id: 2026-12-24-tauri-mac-cmd-q-sans-exitrequested
type: piege
summary: Sous Tauri 2.12 sur macOS, le « Quitter » prédéfini (Cmd+Q) sort sans émettre ExitRequested ; une garde de travail non enregistré est sautée.
created: 2026-12-24
status: actif
evidence: muda-0.20.0/src/platform_impl/macos/mod.rs:944 (terminate:) ; tao-0.37.2 app_delegate.rs sans applicationShouldTerminate: ; lu, non essayé sur Mac
---
Remplacer l'entrée « Quitter » du menu par une entrée à soi (`apps/desktop/src-tauri/src/main.rs`, `mac_menu` et `on_menu`). « Quitter » du Dock et la fermeture de session passent encore par `terminate:`.

Chemin : 04_Pieges/2026-12-24-lecteur-reseau-forme-canonique-unc.md
---
id: 2026-12-24-lecteur-reseau-forme-canonique-unc
type: piege
summary: Sous Windows, canonicalize rend \\?\UNC\… pour un lecteur réseau ; comparer ce texte à Z:\… échoue (confiance d'un lecteur, détection d'un fichier déjà ouvert).
created: 2026-12-24
status: actif
evidence: crates/roomboard-shell/src/lib.rs (grant) ; apps/web/src/platform/media-link.ts (pathKey) ; relectures OS18, non essayé sous Windows
---
La boîte de fichiers rend `Z:\…`, le double-clic et le dépôt rendent la forme UNC. Une comparaison de texte ne suffit pas : comparer des formes canoniques côté coque.
