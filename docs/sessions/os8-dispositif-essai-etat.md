# État — os8-dispositif-essai

Statut : en cours
Gabarit : courte
Objectif : Les tests trouvent les pertes de travail après une annulation, et un essai navigateur rejoué ou sauté ne passe plus en silence.
Avancement : 7/7 tâches terminées
Étage : 3 — depuis 2026-12-24 02:20
Questions à Jérôme : —
Worktree : /home/adminjd/taches/os8/wt   Branche : feat/os8-dispositif-essai   Base : origin/main @ 7f3afffa
Cadrage : docs/plans/os8-dispositif-essai-cadrage.md (décisions et plan)

## Compteurs
correctifs de fin 2/2

## Tâches
| id | état | preuve |
|----|------|--------|
| T1 course `oi69` S4 | terminée | image servie en retard : rouge à chaque fois, puis vert |
| T2 H19, T1-3 à T1-6 | terminée | quatre tests rouges puis verts ; 27 passages d'essais sans rejeu |
| T3 T1-2 | terminée | `each_window_reaches_only_its_own_commands` : rouge sans `link_media` dans `build.rs` |
| T4 banc | terminée | `yrs` 0.28.1 remis : `place_in_cell_lifts_object_above_table` rouge par le banc seul |
| T5 fichiers abîmés, écriture refusée | terminée | `abime.rs`, `host-fsa.test.ts` rouge si l'erreur de fermeture est avalée |
| T6 panique | terminée | `panic.test.ts` rouge sans la reprise ; vraie panique (H12) hors transaction trois fois de suite, `save` réussit ; dans une transaction, document perdu et dit |
| T7 fragiles, accessibilité | terminée | O(n²) remis : rouge ; bouton sans nom : rouge ; test formats sous 12 % de CPU : 6,1 s puis 3,7 s |

## Pièges trouvés
- Un `git checkout <fichier>` pour retirer un défaut remis exprès retire aussi le travail non commité : commiter d'abord.
- Le garde-fou local refuse une commande shell dont le texte contient `sudo`, même dans un workflow à écrire.
- Un test d'annulation rouge une fois sur deux accusait yrs, pas le test : le rejouer cent fois avant de l'accuser.

## Hors périmètre
Voir « Trouvé, non corrigé » du cadrage : perte de texte de yrs 0.28.2, H12 par un simple déplacement.
