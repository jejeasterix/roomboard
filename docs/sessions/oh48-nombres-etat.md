# État du chantier oh48-nombres

Étage : 4 — depuis 2026-11-30 20:00
Objectif : livrer les cinq outils du lot C du chapitre 6 (table de multiplication, droite graduée réglable, fractions, blocs de base dix, monnaie en euros), jouables au doigt puis au clavier, fusionnés dans main.
Questions à Jérôme : —
Terminé quand : M11, M8, M9, M10, M12 jouables au doigt et au clavier dans l'essai navigateur, captures 2x, fusion dans main avec `verifier.sh --e2e : OK`.
Gabarit : chantier (9 tâches)
Avancement : 9/9 tâches terminées
Départ : origin/main a83be6a2 (contient PR 139 9b8863ce, 135, 141, 143). Clone ~/.cache/tmp/oh48-clone, branche feat/oh48-nombres.
Borne : 2026-12-01 00:20 (arrêt ferme), point d'étape à 00:10.
Référence complète (main a83be6a2, verifier.sh hors e2e, code 0) : web 7309 tests (322 fichiers), CLI 329, cargo 2113. Wasm principal 1 537 725 o (marge 35 139 o), formats 2 957 247 o.
Cadrage : docs/plans/oh48-nombres-cadrage.md (40 décisions, 21 hypothèses dont 10 de niveau 1, S1 à S5 ; contre-relecture : 1 tour, 3 failles bloquantes corrigées au § 10).
Plan : docs/plans/oh48-nombres-PLAN.md (T1 à T9, exécutées en série dans le clone ; relecture du plan sautée faute de temps, écart consigné).

## Pièges trouvés
- Prémisse démentie : M11 n'a pas besoin d'un état d'affichage TS, le Tableau porte l'ombrage révélable (C10b).
- MAX_INNER_POINTS = 512 : petites graduations bornées à 120.
- verifier.sh lit target/ en dur : ne pas déplacer CARGO_TARGET_DIR.
- Une dizaine se lit aussi comme une fraction de 10 parts (reconnaissance par la forme).
