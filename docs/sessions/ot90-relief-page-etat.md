# État — ot90-relief-page

Statut : PR 273 prête, non fusionnée (la 0.1.5 n'est pas publiée)
Gabarit : courte
Objectif : Un enseignant pose des blocs de base dix et des fractions en relief, dans le style des dés, à l'écran comme dans le PDF.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-26 08:25
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot90   Branche : feat/ot90-relief-page   Base : origin/main @ c3f21614
Cadrage : docs/plans/ot90-relief-page-cadrage.md   Plan(s) : docs/plans/ot90-relief-page-PLAN.md

## Référence
Complète : CI de `main` verte sur c3f21614 (run 51896735973).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Scénarios et captures
S1, S2, S3 et ancien fichier réussis : `scripts/essais/ot90-relief-navigateur.mjs`, « OT90 : OK » ; rouge sur `main` d'avant.
S4 réussi : fichier neuf ouvert dans la 0.1.4 construite depuis son tag : formes plates, dizaine reconnue, part coloriée, `relief` gardé à l'enregistrement (184 formes sur 184).
S5 : 1 000 blocs, Chromium sans carte graphique, médiane d'une image : plat avant 25,6 ms ; relief libre 24,8 ms ; relief groupé 26,7 ms ; relief sans copies 95,2 ms. En zoom continu, relief groupé 47,5 ms contre 25,2 ms. Stylet : 0,3 à 0,4 ms partout.
Captures : `~/rapports/ot90-oeil/` (VM).

## Pièges trouvés
- L'ombre d'un groupe se peint en un seul remplissage par couche : ombre par ombre, chaque joint fait une tache.
- `reorder_refuses_duplicate_in_near_linear_time` (cœur, seuil de temps) a rougi une fois sous charge 14, sans rapport avec ce chantier.

- Module Wasm : + 975 o dans la CI (1 530 807 o). Sur la VM, `main` dépasse déjà l'alerte de 32 Ko (1 541 212 o) : les essais qui la lisent (`nombres`, `geometrie`…) y rougissent sans rapport avec le relief.

## Suites
`scripts/verifier.sh` complet, tête 9a3e0a09 : « verifier.sh : OK ». Après l'intégration de `main` (OT79, OT85) : tests du rendu, des outils et de l'Aide verts ; le reste par la CI de la PR.

## Relecture unique (tour 1, tête 811126ac)
- Deux `major` corrigés : unité posée sur une centaine groupée cachée par le tri ; transparence partielle dessinée de deux façons (désormais à plat).
- `minor` corrigés : copie trop petite pour un angle aigu, ombre d'un groupe à cheval sur deux cadres, commentaire d'`api.ts`. Accepté : suites voisines pendant une vidéo (cadrage, § 4).

## Relecture (tour 2, tête dc8ea311)
- Constats du tour 1 fermés. Un `major` créé par le correctif : un groupe tourné se peignait dans le mauvais ordre. Corrigé (recouvrement cherché dans le repère du premier bloc), test à six angles vu rouge puis vert.
- `minor` corrigé : disque à cheval sur un cadre ou part cachée, toutes les ombres du groupe d'abord.
- Ce dernier correctif n'a pas eu de troisième relecture indépendante.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-relief-objets-de-la-page.md`

```markdown
---
id: 2026-12-26-roomboard-relief-objets-de-la-page
type: decision
summary: "RoomBoard : le volume d'une forme de la page est un champ facultatif relief (block ou slab) de l'aspect, peint en vecteur par relief.ts ; l'écran en garde des copies, le PDF reçoit le vrai dessin ; les anciens fichiers restent plats."
created: 2026-12-26
status: actif
evidence: "apps/web/src/engine/render/relief.ts ; docs/plans/ot90-relief-page-cadrage.md ; scripts/essais/ot90-relief-navigateur.mjs"
---

# RoomBoard : relief des objets de la page

Go de Jérôme le 2026-12-26 (« Go avec changements ») ; choix techniques pris par l'agent (OT90).

- `block` : flancs et ombre (base dix, couleurs jaune, bleu, orange gardées). `slab` : part épaisse vue de dessus (fractions, bleu `#4dabf7` gardé).
- Écrit par `SetStyle` seul, sur une forme à fond ; valeur inconnue lue plate et gardée. La 0.1.4 montre la forme plate et garde le champ (essayé).
- Lumière fixe dans la page. Un groupe porte une seule ombre. Main levée, hachures, dégradé et transparence : dessin plat.
- Copies d'écran bornées à 48 Mo : 1 000 blocs coûtent autant que 1 000 formes plates (95 ms sans copies, 25 à 27 ms avec).
- La monnaie (OT91) s'appuie sur le même champ.

Lien : [[roomboard-carte]]
```
