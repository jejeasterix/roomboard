# État — ot91-monnaie-reelle

Statut : PR 276 prête, non fusionnée (la 0.1.5 n'est pas publiée)
Gabarit : courte
Objectif : Un élève reconnaît les vraies pièces et les vrais billets en euros sur le tableau, dans le respect des règles de la Banque centrale européenne et de la Commission.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26 13:50
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot91   Branche : feat/ot91-monnaie-reelle   Base : feat/ot90-relief-page @ 61ce1113 et origin/main @ 77f67165
Cadrage : docs/plans/ot91-monnaie-reelle-cadrage.md   Plan(s) : dans le cadrage (cinq tâches : règles, cœur, dessin, impression, Aide et essais)

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Scénarios et captures
S1 à S4 : `scripts/essais/ot91-monnaie-navigateur.mjs`, « OT91 : OK » à 1920 × 1080 et 1280 × 800. Fichier neuf ouvert dans la version sans la marque (PR 273) : formes simples et valeurs lisibles, marque gardée à l'enregistrement.
S5 : 1 000 pièces, Chromium sans carte graphique, médiane d'une image sur deux passes, avant puis après : vue déplacée 15,8 et 17 ms contre 16,6 et 13,1 ; zoom 17,6 et 15,7 contre 16,4 et 17,5 ; trait au stylo 16,9 et 16,7 contre 16,7 et 16,5.
Captures : `~/rapports/ot91-oeil/` (VM).

## Poids
Images des billets : 297 Ko (222 Ko compressés), chargés au premier billet, livrés hors ligne. Dessin des pièces : environ 16 Ko dans le programme principal. PDF : 6,8 Ko par pièce au plus, 6,8 Mo pour mille.

## Relecture (tour 1, tête 9c0d944f)
Un `major` (billet coupé par un cadre sur un fond PDF) et quatre `minor` corrigés ; la photo d'écran est une limite écrite dans l'étude.

## Relecture (tour 2, tête 3b6ea223)
Un `major` (poignée de taille qui faisait perdre le vrai dessin) et deux `minor` (billet en biais, billet contre le bord) corrigés, chacun par un essai vu rouge puis vert. Ce dernier correctif n'a pas eu de troisième relecture.

## Pièges trouvés
- Une mesure de billet sur une page infinie dépend du contenu : deux billets seuls s'impriment près de leur taille réelle, donc au dessin simple, avec l'avis.
- Les trois recalages automatiques d'un tracé sur une image ratent des lignes parallèles : il faut des points hors de leur direction (les étoiles).

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-monnaie-au-vrai-dessin.md`

```markdown
---
id: 2026-12-26-roomboard-monnaie-au-vrai-dessin
type: decision
summary: "RoomBoard : une pièce ou un billet est une seule forme marquée look.money (EUR/coin/200) ; pièces en vecteur à plat, billets = fichiers « specimen » de la BCE intacts, livrés avec l'application ; à l'impression, 75 % au plus ou 125 % au moins, sinon dessin simple et avis."
created: 2026-12-26
status: actif
evidence: "roomboard PR 276 ; docs/etudes/ot91-regles-monnaie-euro.md ; apps/web/src/engine/maths/money.ts (realMoney, notePrintable)"
---

# RoomBoard : monnaie au vrai dessin

Jérôme, 2026-12-26 : « Les pièces et billets doivent reprendre le vrai design afin de pouvoir apprendre à les reconnaître ». Renverse la règle « aucun élément de dessin officiel » (OH48, #35).

- Marque : monnaie ISO 4217, `coin` ou `note`, valeur dans la plus petite unité. Le cœur contrôle sa forme, pas la liste : une autre monnaie n'y change rien (OT93).
- La valeur reste écrite dans la forme : lecteur d'écran, comptage, version plus ancienne.
- Un billet recoloré, transparent, étiré ou retourné reprend le dessin simple : « specimen » doit rester lisible et opaque.
- Règles de la BCE lues à la source ; la communication 2011/C 41/03 sur les pièces n'a pas pu l'être (EUR-Lex en panne), la page de la Commission en donne la règle.
- Aucune face nationale.

Lien : [[roomboard-carte]]
```
