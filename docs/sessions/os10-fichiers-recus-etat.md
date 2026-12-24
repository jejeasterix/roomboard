# État — os10-fichiers-recus

Statut : en cours
Gabarit : courte
Objectif : un fichier abîmé ou hostile est refusé proprement, et un fichier enregistré ne garde plus ce que l'utilisateur a supprimé.
Avancement : 1/4 tâches terminées
Étage : 3 — depuis 2026-12-24 04:33
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os10-fichiers-recus   Branche : feat/os10-fichiers-recus   Base : origin/main @ d7f3dfc8
Cadrage : docs/plans/os10-fichiers-recus-cadrage.md   Plan(s) : table ci-dessous (points déjà décrits par la revue OR90)
Second worktree (point 2) : feat/os10-contenu-supprime

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | état | preuve |
|----|--------|------------------|-----|------|--------|
| T1 cœur : H12, H13, H14, H15, R2-2 | — | document.rs, format/mod.rs, linear.rs, ink/, rich_text.rs, commands.rs, table.rs | session | terminée | `tests/fichiers_hostiles.rs`, 6 tests rouges puis verts |
| T2 conteneur et page : R6-2, W2-3, H17, H18 | — | container.rs, fenetres-file.ts, toolbar.ts, device-settings.ts, web-file.ts | session | en cours | — |
| T3 mutations des lecteurs | T1, T2 | tests | session | en cours | — |
| T4 contenu supprimé (PR à part) | — | format/mod.rs | session | en cours | — |

## Hors périmètre
- —

## Pièges trouvés
- `out_of_reach` (OR91) a déjà corrigé la moitié de H13 depuis la revue.
