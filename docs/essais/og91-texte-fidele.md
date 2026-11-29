# OG91 — Texte fidèle : essais

## Taille du module principal

Mesure de D11 (cadrage), tâche T2, le 2026-11-29, sur les sources du commit `80b8604d` (branche `feat/og91-texte-fidele`).
Recette de `scripts/verifier.sh` : `cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release`, puis
`wasm-bindgen --target web --remove-name-section`, puis `pnpm exec wasm-opt -Oz`.

| Mesure | Octets |
|--------|--------|
| Avant (module de main, `apps/web/src/wasm/roomboard_wasm_bg.wasm`) | 1 468 404 |
| Après T1 et T2 | 1 471 892 |
| Ajout | 3 488 |
| Plafond (inchangé) | 1 572 864 |
| Marge restante | 100 972 |

La marge reste au-dessus du seuil d'arrêt de 40 960 o (GC2) et la taille sous 1 531 904 o. Aucun plafond touché,
`opt-level` inchangé. Le cœur ne reçoit que le schéma, les domaines et l'écriture ; la mise en page reste en TS (D9).
