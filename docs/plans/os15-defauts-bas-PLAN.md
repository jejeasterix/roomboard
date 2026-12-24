# OS15 — plan (quatre lots, une PR par lot)

| id | dépend | points | branche |
|----|--------|--------|---------|
| T1 | — | W1-6..W1-12, W2-7..W2-11 | feat/os15-w |
| T2 | — | P1-2..P1-8, P2-7, X1-6..X1-11 | feat/os15-px |
| T3 | — | E1-5..E1-9, E2-7..E2-9, E3-8..E3-11, L2-7 | feat/os15-e |
| T4 | — | restes OS4 (avis d'erreur de la fenêtre d'annotation ; Ctrl+S et nom de cadre), OS11 (CoverLayer), OS8 (oi68) | feat/os15-restes |

Contrat de chaque point : la note de zone ; test rouge d'abord quand c'est possible ; la correction la plus simple.
Fusions l'une après l'autre ; chaque branche reprend `origin/main` juste avant.
