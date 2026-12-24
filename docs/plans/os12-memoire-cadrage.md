# OS12 — mémoire et longues séances : cadrage

**Demande** : un gros document, une longue vidéo ou une grande photo ne font plus échouer RoomBoard sans avis ; un texte modifié, annulé, rétabli,
mis en gras, supprimé puis récupéré revient dans l'ordre. Gabarit : courte. Source : revue OR90 (`main` @ `a822b372`), ordre OS12, essai d'OS16 au PC.

## Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | copie de `yrs` | embarquée dans `vendor/yrs` par `[patch.crates-io]` : ni 0.28.2 (dernière publiée) ni `main` de y-crdt ne corrigent | ordre OS12 ; crates.io et dépôt relus le 24/12/2026 | oui |
| D2 | copie entière | telle que publiée, bancs compris : `diff -r` ne montre que les correctifs | ordre OS12 (« avec le seul correctif ») | oui |
| D5 | second correctif d'ordre | l'ordre fixe seul rend une autre séquence fausse à chaque fois (relecture : 200 sur 200, contre 90 sur 200 au hasard) ; `redo` saute donc un morceau déjà remplacé dans sa liste. Écart à « le seul correctif » de l'ordre, pour le même défaut | relecture OS12 ; mesures ci-contre | oui |
| D6 | annuler au-delà d'une récupération retouchée | hors périmètre : défaut voisin déjà dans `yrs` 0.28.2, plus rare avec la copie (366 contre 648 séances fausses sur 12 000) ; le corriger réécrirait l'annulation de `yrs`. Limite écrite, test ignoré, essai gardé | relecture OS12, second tour | oui |
| D3 | types emboîtés supprimés | corrigé dans la copie (pile explicite) : une trentaine de lignes, test rouge puis vert | ordre OS12, PR 231 | oui |
| D4 | `Cursor::read_exact` | cité seulement : `decode.rs` le contourne déjà | ordre OS12, PR 231 | oui |

## Scénarios
- S1 : un texte modifié, annulé, rétabli, mis en gras, supprimé puis récupéré revient dans l'ordre.
- S2 : un fichier fabriqué à types emboîtés et supprimés n'arrête pas le module.
