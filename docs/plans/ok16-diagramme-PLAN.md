# OK16 · M16 · Diagramme — plan

| id | tâche | fichiers | test rouge d'abord |
|----|-------|----------|--------------------|
| T1 | `encodePngSync` (mêmes octets que `encodePng` en repli fflate) ; `sha256Hex` synchrone | `platform/png-encode.ts`, `platform/sha256.ts` | vecteurs NIST ; égalité avec Web Crypto ; PNG décodable |
| T2 | `chartData(table)` (sens, noms, nombres, titre) ; `encodeChart`/`decodeChart`, `CHART_KEY`, `CHART_ASSET_NAME` | `charts/chart-data.ts`, `charts/chart-file.ts` | tableau vertical, horizontal, vide, fusion, « 1 024,5 », texte |
| T3 | `chartLayout` pur (barres, graduations, secteurs, légende) et `drawChartPng` (canvas → PNG + bloc) | `charts/chart-paint.ts` | graduations « jolies », hauteurs proportionnelles, angles qui somment 2π, camembert sans valeurs ≤ 0 |
| T4 | `createChartLinks` (index, `follow`, `create`, `retype`) ; moteur : appel dans `commit`, largeur du lot, `selectionTable`, `selectionChart`, `makeChart`, `setChartType` ; session : index créé et préchargé | `charts/chart-links.ts`, `engine/engine.ts`, `ui/item-state.ts`, `app/board-session.ts` | `engine.test.ts` : la case change → le diagramme change, une seule annulation ramène les deux |
| T5 | Boutons « Diagramme », « Barres », « Camembert » ; icône ; Aide | `ui/object-bar.ts`, `ui/icons.ts`, `ui/shortcuts.ts`, `app/toolbar-host.ts`, `app/workspace.ts` | `ObjectBar.test.tsx`, `shortcuts.test.ts` |
| T6 | Essai navigateur S1-S6, ligne `verifier.sh --e2e`, captures 2x | `scripts/essais/ok16-diagramme-navigateur.mjs`, `scripts/verifier.sh`, `scripts/tests/verifier-e2e.test.sh` | l'essai échoue avant T5 |
