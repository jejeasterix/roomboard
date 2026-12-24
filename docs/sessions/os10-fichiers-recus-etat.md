# État — os10-fichiers-recus

Statut : clos
Gabarit : courte
Objectif : un fichier abîmé ou hostile est refusé proprement, et un fichier enregistré ne garde plus ce que l'utilisateur a supprimé.
Avancement : 4/4 tâches terminées
Étage : 4 — depuis 2026-12-24 08:20
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os10-fichiers-recus   Branche : feat/os10-fichiers-recus   Base : origin/main @ d7f3dfc8
Cadrage : docs/plans/os10-fichiers-recus-cadrage.md   Plan(s) : table ci-dessous (points déjà décrits par la revue OR90)
Second worktree (point 2) : feat/os10-contenu-supprime

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Tâches
| id | dépend | qui | état | preuve |
|----|--------|-----|------|--------|
| T1 cœur : H12, H13, H14, H15, R2-2 | — | session | terminée | `tests/fichiers_hostiles.rs`, 14 tests, rouges puis verts |
| T2 conteneur et page : R6-2, W2-3, H17, H18 | — | session | terminée | `tests/container.rs`, 4 fichiers vitest, rouges puis verts |
| T3 mutations des lecteurs | T1, T2 | session | terminée | `tests/mutations.rs` (cœur et formats), `flipchart/read.rs`, `hostile.test.ts` |
| T4 contenu supprimé (PR 232) | — | session | terminée | `tests/contenu_supprime.rs`, 9 tests ; recherche d'octets 0.1.3 contre branche |

## Relectures
Point 1 : 2 majeurs dans `decode.rs` (types partagés emboîtés par des textes, listes géantes), corrigés, plus 4 mineurs ; second tour : types de genre indéfini, corrigé.
Point 2 : 1 majeur (test de contrat web à aligner), corrigé, plus 3 mineurs.

## Ajouts en cours de tour (canal roomboard, 24/12, trouvés par OS8)
- H12 par le déplacement de deux formes reliées : couvert, test rouge sur `main` (`linear.rs:290`), vert ici.
- `Y.Array` à texte accentué (lecture sans fin de yrs) : refusé à l'ouverture.
- Taille du module (plafond `MARGE_MIN_PRINCIPAL`) : dépassée par les deux PR réunies, ramenée sous `main`.

## Scénarios (vraie application, Chromium, CSP de la coque)
S1 quatre fichiers piégés ouverts à côté d'un tableau : quatre refus « Ouverture impossible », le tableau se modifie et s'enregistre, 0 erreur de page.
S2 5 309 documents aberrants lus, modifiés, annulés et enregistrés dans le vrai module : aucun arrêt.
S3 texte écrit, annulé, Ctrl+S : absent du fichier ; Rétablir, Ctrl+S : présent.
S4 21 fichiers (10 de test, les mêmes et une séance écrits par la 0.1.3) : lus à l'identique, réenregistrés, relus par la 0.1.3.

## Portes
PR 231 fusionnée (338cbab3), point de retour 66e71115 ; PR 232 : fusion après CI verte. Aucune release.

## Hors périmètre
- yrs 0.28.2 : types partagés emboîtés sur des milliers de niveaux **et** marqués supprimés (fichier fabriqué de 40 Ko) :
  débordement de pile dans `TransactionMut::delete`, avant tout contrôle possible du cœur. À signaler en amont.
- yrs 0.28.2 : `Cursor::read_exact` additionne position et longueur sans contrôle (débordement en 32 bits) ; contourné par
  `decode.rs`, à signaler en amont.

## Pièges trouvés
- `out_of_reach` (OR91) avait déjà corrigé la moitié de H13 depuis la revue.
- Un test natif (64 bits) ne voit pas un débordement d'adresse en Wasm (32 bits) : jouer aussi le vrai module.
- `Text::diff` rend des types partagés, pas seulement des chaînes et des embeds.
