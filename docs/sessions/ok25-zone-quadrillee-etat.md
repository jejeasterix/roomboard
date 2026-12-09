# État — ok25-zone-quadrillee

Étage : 4 — depuis 2026-12-08
Objectif : poser une zone quadrillée (grille limitée à un rectangle de la page), au doigt puis au clavier, dont l'aimant n'agit qu'à l'intérieur.
Gabarit : chantier (9 tâches)
Questions à Jérôme : —
Terminé quand : PR fusionnée, CI verte sur la tête intégrée, essai navigateur vert, reste écrit.

## Tâches
- T1 à T9 faites (plan : `docs/plans/ok25-zone-quadrillee-PLAN.md`).
- Relecture unique (3.8) : 4 major, 2 minor, 1 nit, tous corrigés ; simplification faite.

## Preuves bornées
- `cargo test -p roomboard-core` : 833 passés, 0 échec ; `zone_grid` : 13.
- `pnpm -r test` : web 8 890, CLI 357, 0 échec ; `cli-essai.mjs` : CLI : OK.
- `scripts/verifier.sh` (court) : OK.
- Essai navigateur OK25 : 23 vérifications, OK.
- Wasm principal 1 507 435 → 1 516 179 o (marge 56 685 o) ; formats 3 036 853 → 3 036 223 o.
