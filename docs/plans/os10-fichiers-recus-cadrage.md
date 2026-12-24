# OS10 · fichiers reçus et contenu supprimé — cadrage

## 1. Demande et gabarit
Un fichier abîmé ou hostile est refusé proprement, et un fichier enregistré ne garde plus ce que l'utilisateur a supprimé.
Gabarit : courte (10 questions au plus, deux PR). Source : revue OR90, « Lance toutes les corrections » (Jérôme, 23/12/2026).

## 2. Décisions
| # | point | décision | source |
|---|---|---|---|
| 1 | H12 | `simplify` garde toujours le dernier bout ; `line_writes` refuse moins de deux points | R3-1 |
| 2 | H13 | `out_of_reach` (OR91) écarte déjà le trait lointain ; reste le trait proche : points ajoutés bornés par trait, mêmes points qu'avant sous la borne | R3-2, `ink/erase.rs` |
| 3 | H14 | décodage par un `Decoder` du cœur : profondeur (64) et nombre (16 millions) des valeurs, longueurs annoncées ; état incomplet refusé ; types partagés contrôlés après lecture, sans récursion (profondeur ; tables, listes et textes seulement) ; au-delà : `Corrupt` | R4-1, trait public `yrs::updates::decoder::Decoder` |
| 4 | H15 | texte illisible : le champ entier est remplacé, rien n'est retiré à l'intérieur | R4-2 |
| 5 | H17 | identifiant mal formé refusé à la lecture du profil ; clé d'îlot codée sans exception | X1-1 |
| 6 | H18 | titre lu en une passe, sans retour arrière | X1-2 |
| 7 | R2-2 | un tableau de plus de 64 lignes ou colonnes lisibles se lit comme un élément inconnu : gardé, jamais parcouru | R2-2, `MAX_TABLE_LINES` |
| 8 | R6-2 | budget total des fichiers joints, vérifié avant chaque ajout | R6-2 |
| 9 | W2-3 | tailles annoncées contrôlées avant de décompresser | W2-3 |
| 10 | R1-2, R2-3, R4-3 | enregistrer ce qu'un rechargement donnerait : copie relue puis encodée ; la séance garde son annulation ; identifiants CRDT gardés (jamais un document neuf), pour que le collaboratif reste possible | R1-2, R4-3, `socle-cadrage.md` (« collaboratif plus tard ») |
| 11 | tests des lecteurs | mutations à graine fixe écrites à la main, bornées en nombre et en temps ; aucune dépendance neuve | patron `read_never_panics_on_mutated_entries` |

## 3. Carte d'impact
- Lecture : `document.rs` (`from_update_v1`), `format/mod.rs` (`decode_checked`), `container.rs`, `fenetres-file.ts`, `toolbar.ts`.
- Écriture : `format/mod.rs` (`save_parts`), appelé par la page, l'export, la conversion PDF et la CLI.
- Édition : `rich_text.rs`, `commands.rs` (`cmd_set_text`), `table.rs`, `linear.rs`, `ink/erase.rs`, `ink/hit.rs`.
- Tests à garder verts : aller-retour des fichiers de `tests/fixtures`, octets stables (D25), `resources_never_carry_name_lists`.
- Modules réutilisés : `read_bounded`, `encode_v1`, `from_update_v1`, vue « inconnu » du cœur. Nouveau : un `Decoder` borné.
- Chantiers en cours : PR 226 (latence), PR 230 (dispositif d'essai), PR 133 (formule, intouchable).

## 4. Scénarios
- S1 : un `.roomboard` à valeurs emboîtées, ou un `.roomboard` tronqué, est refusé avec un message ; le tableau ouvert reste intact.
- S2 : un document hostile mais lisible s'ouvre, se modifie et se gomme sans gel ni panique.
- S3 : écrire un texte, le supprimer, enregistrer : le texte n'est plus dans `document.ybin` ; Annuler le rend encore dans la séance.
- S4 : les fichiers de test et ceux écrits par la 0.1.3 s'ouvrent, s'enregistrent et se rouvrent à l'identique.

## 5. Hors périmètre
Tout autre point de la revue ; un défaut interne à `yrs` se cite.
