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
| D7 | H16, seuil | l'écriture d'avant arrête le module entre 500 Mo et 1 Go de médias ; écriture et lecture un fichier à la fois, mêmes octets | mesure, `docs/essais/os12-gros-documents.md` | oui |
| D8 | H16, borne | refus au-delà de 1,5 Go de médias : 1 450 Mo se rouvre dans Chromium à 4,7 Go de mémoire, au-delà un PC ordinaire ne suivrait pas | mesure | oui |
| D9 | envoi à la coque | morceaux de 8 Mio (`READ_CHUNK`, déjà celui de la lecture), 2 min par morceau ; `save_document` gardé pour un fichier d'un morceau | ordre OS12 | oui |
| D10 | fermeture | question au bout de 10 s, la même règle pour la fenêtre, Cmd+Q et un onglet ; « Non » laisse ouvert | ordre OS12 ; relecture | oui |
| D11 | vidéo, coque | provisoire dans le cache, place demandée à la fin comme avant (pas au départ : le geste ne change pas) | E3-6 | oui |
| D12 | vidéo, navigateur | 1 Go au plus, avis à 90 %, arrêt seul | U3-4 ; mesure | oui |
| D13 | détourage | 25 Mpx au plus (une photo de téléphone de 24 Mpx passe) ; refus lu dans l'en-tête | E3-7 ; mesure | oui |
| D14 | export PDF | images par page dans le producteur PNG ; l'export vectoriel est laissé (deux copies de fichiers compressés) | W2-6 ; mesure | oui |
| D15 | toile perdue | `contextrestored` repeint tout ; prouvé en tuant le processus graphique | E3-5 | oui |

## Scénarios
- S1 : un texte modifié, annulé, rétabli, mis en gras, supprimé puis récupéré revient dans l'ordre.
- S2 : un fichier fabriqué à types emboîtés et supprimés n'arrête pas le module.
- S3 : un document de 1,5 Go de vidéos s'enregistre et se relit ; au-delà, il est refusé avant de commencer.
- S4 : une écriture sans réponse ne bloque pas la fermeture ; le fichier d'avant reste intact, aucun temporaire ne reste.
- S5 : une longue vidéo ne remplit pas la mémoire et n'est jamais perdue sans avis.
- S6 : le tableau revient sans geste après une panne du processus graphique.

## Hors périmètre
- WebView2 à 450 Mo, une vraie heure de vidéo, une vraie relance du pilote : contrôles au PC dans `docs/essais/os12-*.md`.
- `open_original` et l'ouverture d'un document envoient encore le fichier en un seul bloc entre la coque et la page.
