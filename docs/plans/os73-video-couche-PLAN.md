# OS73 — plan
| id | dépend | fichiers touchés | tâche |
|----|--------|------------------|-------|
| T1 | — | canvas2d.ts, renderer.ts, webgl2.ts, canvas2d-media.test.ts | `repaintMedia` : boîte des médias seule (S1-S6) |
| T2 | T1 | engine.ts, board-session.ts, test du moteur | `redrawMedia`, branché sur les lecteurs |
| T3 | T2 | scripts/essais/or91-latence-banc.mjs, scripts/essais/os73-video-pixels.mjs | banc `--decor video`, pixels en vrai navigateur (S7) |
| T4 | — | tools/image-edit.ts et son test | reste d'E2-8, si court |
