# État — os17-rendu-b

Statut : en cours
Gabarit : courte
Objectif : Jérôme essaie sur un écran tactile interactif chaque optimisation de rendu par un réglage, éteint par défaut.
Avancement : 4/4 tâches terminées
Étage : 4 — depuis 2026-12-24 09:52
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os17-rendu-b   Branche : feat/os17-rendu-b   Base : origin/main @ 9fbf8ba8
Cadrage : docs/plans/os17-rendu-b-cadrage.md   Plan(s) : docs/plans/os17-rendu-b-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | dépend | fichiers touchés | qui | worktree | état | essais | dernier commit vert | preuve |
|----|--------|------------------|-----|----------|------|--------|---------------------|--------|
| T1 | — | voir le plan | session | (partagé) | terminée | 1/3 | HEAD | settings + panneau : 11 rouges puis verts |
| T2 | T1 | voir le plan | session | (partagé) | terminée | 1/3 | HEAD | 10 rouges puis verts |
| T3 | T2 | voir le plan | session | (partagé) | terminée | 1/3 | HEAD | module absent puis 5 verts |
| T4 | T3 | voir le plan | session | (partagé) | terminée | 1/3 | HEAD | essai navigateur OK |

## Relectures
- Une, aucun bloquant ni majeur ; quatre mineurs : essai renforcé, libellé de latence-stylet.md corrigé, effet « Plein écran » + Présenter écrit dans la fiche, doublon consigné.

## Hypothèses à revoir (niveau 1 d'abord)
- D1 : B1, B3, B5 faits malgré les mesures du PC (elles ne disent rien d'un écran tactile).
- Plein écran allumé : quitter le plein écran pendant Présenter demande un second Échap (éteint par défaut).

## Hors périmètre
- B8 (brief).

## Pièges trouvés
- La session ne doit s'abonner qu'une fois aux réglages (test OI81-R2).
- `clearRect` du faux contexte ne journalise pas ses arguments.
- Graphe absent : roomboard.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-24-roomboard-essais-de-fluidite-eteints.md`

```markdown
---
id: 2026-12-24-roomboard-essais-de-fluidite-eteints
type: decision
summary: "RoomBoard : les optimisations de rendu qui dépendent du matériel (B1 à B7, aperçus d'OS11) sont des réglages éteints par défaut, section « Essais de fluidité », à juger sur un écran tactile interactif."
created: 2026-12-24
status: actif
evidence: "apps/web/src/engine/settings.ts (TRIAL_KEYS) ; docs/essais/os17-essais-fluidite.md ; docs/plans/os17-rendu-b-cadrage.md"
---
# RoomBoard : essais de fluidité derrière des réglages éteints (prise par l'agent)

**Contexte** : le PC (carte Intel) tient 16,7 ms en 3840 × 2160 ; il ne dit rien d'un écran tactile interactif.
**Décision** : B1, B3, B4, B5, B6 et les aperçus gardés pendant un geste sont livrés éteints, applicables sans recharger ; B8 n'est pas fait.
**Conséquences** : rien ne change tant que personne n'allume ; une visite sur l'écran (fiche) dit lesquels allumer par défaut.
```
