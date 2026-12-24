# OS11 — latence, suite : plan

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/os11-latence-suite-cadrage.md`. Preuve commune : `npx vitest run <fichiers>` rouge puis vert, puis
`scripts/verifier.sh`, l'essai `scripts/essais/os11-releve-navigateur.mjs` et le banc d'OR91 dos à dos.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Appui, état, calques | — | engine.ts, canvas2d.ts, webgl2.ts, renderer.ts, wasm-core.ts, select.ts, table-geom.ts, App.tsx, InstrumentLayer.tsx et tests | partagé | session | comptes d'appels | S1, S2 | #t1 |
| T2 | `requestFrame` propre, `leave` vérifié | T1 | engine.ts, tool.ts, shape.ts et tests | partagé | session | scènes comptées | S3 | #t2 |
| T3 | Tuiles PDF hors du trait | T2 | pdf-tiles.ts, pdf-render.ts, pdf-port.ts, engine.ts, board-session.ts et tests | partagé | session | aucun `start` pendant un contact | S4 | #t3 |
| T4 | Loupe | T1 | canvas2d.ts et tests | partagé | session | traits hors du disque non peints | S5 | #t4 |
| T5 | Règle en cases | — | units.ts et tests | partagé | session | nombre de graduations borné | S6 | #t5 |
| T6 | Contenu gardé pendant l'aperçu (PR 2) | T1 à T5 | canvas2d.ts et tests | partagé | session | pixels identiques, contenu peint deux fois | S7 | #t6 |

### Tâche T1 — Appui, état, calques
`Renderer.linkedShown?(): { page, ids } | null` ; `scrollState` lit le haut gardé ; `state()` d'un abonné rend l'état émis ;
`tableAt` lit `bounds` d'abord. Réutilise : `slideFrames`, patron `shownOf` de `CoverLayer`.
### Tâche T2 — `requestFrame` propre, `leave` vérifié
`ctx.requestFrame = loop.start` ; `setPreview` de la retouche salit la scène. Réutilise : `overlayKey`, `sameSet`.
### Tâche T3 — Tuiles PDF hors du trait
`Engine.onContact(cb: (down: boolean) => void)` ; `createPdfTiles(open, ready, { busy })` et `resume()` ; `renderTile(…, pause?)`.
### Tâche T4 — Loupe
Boîtes des traits par id dans `Canvas2DRenderer`, jetées par `invalidate`.
### Tâche T5 — Règle en cases
`ticksOf`, branche « cases ».
### Tâche T6 — Contenu gardé pendant l'aperçu
Dans `drawScene` : contenu, image gardée, calque. Abandon si le gain mesuré ne paie pas les 33 Mo.
