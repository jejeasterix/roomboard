# État du chantier oi68-cadres

Étage : 4 — depuis 2026-12-01 00:48 (tour 2 : fin de relecture, intégration de main, e2e, fusion)
Objectif : livrer dans RoomBoard l'outil Cadre (diapositives), le cadre A4 portrait ou paysage posé en un geste, l'export PDF d'une page par cadre (web et CLI), puis le défilement des cadres en diapositives.
Questions à Jérôme : —
Terminé quand : priorités 1, 2, 3 jouables au doigt puis au clavier dans l'essai navigateur, PDF multi-pages relu, captures 2x, fusion dans main avec verifier.sh --e2e : OK.
Gabarit : chantier (11 tâches, plan docs/plans/oi68-cadres-PLAN.md 9c585362)
Avancement : 11/11 tâches terminées (T11 a3b81715) ; PR #155 brouillon ; correctifs de relecture sur fix/oi68-relecture
Cadrage : docs/plans/oi68-cadres-cadrage.md (89211fb9) — 40 décisions, 18 hypothèses (11 de niveau 1), S1…S5
Mode : autonome, porte humaine levée (brief OI68)
Départ : origin/main c78afc41 (PR #150, OI79)
Clone : /home/adminjd/.cache/tmp/oi68-clone, branche feat/oi68-cadres
Référence complète : verifier.sh code 0 (Rust ~2 127 tests, web 7 345, CLI 329) ; Wasm principal 1 537 725 o (marge 35 139 o), formats 2 969 805 o
Marge Wasm principal au départ (doc T20) : 35 139 o ; baisse permise 2 048 o au plus.

## Pièges trouvés
- Touche F prise (Polygone) → W.
- Marge Wasm : aucune commande Rust nouvelle ; création par fragment modèle.
- PR 147 (pdf-export), 149 (barres), 133 (class-tools/select) ouvertes sur les mêmes fichiers.
