# Plan — OJ83 : retirer le fond d'une photo (premier lot)

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

Spec : `docs/plans/oj83-detourage-cadrage.md` (décisions D1-D20, scénarios S1-S5).

Preuves bornées (profil) : `node ~/.claude/scripts/outils/sortie-courte.cjs -- pnpm --filter @roomboard/web exec vitest run <fichiers>` ;
`tsc` du paquet web ; `bash scripts/verifier.sh` (sans `--e2e`) avant la PR ; e2e par la passe `ci.yml` de la PR.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Fichiers livrés, licences | — | `apps/web/package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `apps/web/detourage-modele/{u2netp.onnx,SOURCE.md}`, `THIRD_PARTY_NOTICES.md`, `scripts/controle-hors-ligne.mjs` | partagé | session | `controle-licences.mjs` code 0 ; `controle-hors-ligne.mjs` code 0 ; essai S5 | S5 | #tache-t1 |
| T2 | Fonctions pures du détourage et du pinceau | — | `apps/web/src/detourage/pixels.ts`, `pixels.test.ts` | partagé | session | vitest `pixels.test.ts` ≥ 6 tests | S1, S3 | #tache-t2 |
| T3 | Worker et lanceur | T1, T2 | `apps/web/src/detourage/worker.ts`, `apps/web/src/detourage/lanceur.ts`, `lanceur.test.ts`, `apps/web/src/detourage/messages.ts` | partagé | session | vitest `lanceur.test.ts` ≥ 5 tests | S1, S4 | #tache-t3 |
| T4 | Contrôleur d'onglet | T3 | `apps/web/src/app/detourage.ts`, `detourage.test.ts` | partagé | session | vitest `detourage.test.ts` ≥ 8 tests | S1, S2, S3 | #tache-t4 |
| T5 | Mode pinceau de la retouche | — | `apps/web/src/engine/tools/image-edit.ts`, `image-edit.test.ts`, `apps/web/src/engine/engine.ts` | partagé | session | vitest `image-edit.test.ts` (anciens + ≥ 4 neufs) | S3, S4 | #tache-t5 |
| T6 | Section « Fond » du panneau | T4, T5 | `apps/web/src/ui/ImagePanel.tsx`, `ImagePanel.test.tsx`, `apps/web/src/ui/icons.ts`, `icons.test.ts`, feuille de style du panneau | partagé | session | vitest `ImagePanel.test.tsx`, `icons.test.ts` | S1, S3, S4 | #tache-t6 |
| T7 | Branchement | T4, T6 | `apps/web/src/app/board-session.ts`, `apps/web/src/main.ts`, `apps/web/src/ui/App.tsx`, `apps/web/src/app/stage-tags.ts` (+ test) | partagé | session | `tsc` ; vitest `stage-tags`, `board-session` | S1 | #tache-t7 |
| T8 | Essai navigateur | T7 | `scripts/essais/oj83-detourage-navigateur.mjs`, liste e2e de `scripts/verifier.sh` | partagé | session | essai seul : `OJ83 : OK` | S1-S5 | #tache-t8 |
| T9 | Page de mesure et mesures | T7 | `scripts/essais/oj83-detourage-mesure.mjs`, `scripts/essais/oj83-detourage-mesure.html`, `docs/etudes/oj83-mesures.md` | partagé | session | mesures écrites (1 et 4 fils) | D19 | #tache-t9 |
| T10 | Étude OI89 reprise, captures, docs | T6 | `docs/etudes/oi89*`, `docs/design/captures/detourage/*` | partagé | session | captures 2x présentes | S1 | #tache-t10 |

Aucune tâche confiée : toutes dépendent d'interfaces décidées ici ou touchent l'interface (contexte du cadrage).

### Tâche T1 — Fichiers livrés, licences
Objectif : `onnxruntime-web` 1.31.1 en dépendance (script de `protobufjs` refusé dans `allowBuilds`) ; `u2netp.onnx` dans `apps/web/detourage-modele/` (SHA-256 relevé dans `SOURCE.md`) ; vite émet moteur et modèle (D4 révisé : pas de plugin).
Réutilise : émission d'assets de vite (`new URL(…, import.meta.url)`).
Terminé : `node scripts/controle-licences.mjs` code 0, `controle-hors-ligne.mjs` code 0 (hôte `web.dev` cité, jamais chargé), notice écrite (D18), S5 vert dans l'essai.

### Tâche T2 — Fonctions pures
Interfaces (produit) :
- `preparerEntree(rgba: Uint8ClampedArray, w: number, h: number): Float32Array` (1×3×320×320, normalisation ImageNet) ;
- `appliquerFond(rgba: Uint8ClampedArray, w: number, h: number, sortie: Float32Array, sw: number, sh: number): void` (min-max, bilinéaire, alpha multiplié) ;
- `peindreTrait(cible: Uint8ClampedArray, base: Uint8ClampedArray | null, w: number, h: number, trait: Trait): number` (pixels changés ; `Trait = { mode: "garder" | "retirer"; rayon: number; points: readonly number[] }`, disque le long des segments).
Terminé : ≥ 6 tests (entrée de taille fixe, valeurs normalisées, fond à 0, sujet gardé, alpha d'origine multiplié, trait retirer / garder, bords).

### Tâche T3 — Worker et lanceur
Interfaces : `createDetourageRunner(spawn: () => WorkerLike): DetourageRunner` avec `detourer(source: Blob, o: { onEtape(e: "chargement" | "calcul"): void }): Promise<ResultatPng>`, `peindre(job: JobPinceau): Promise<ResultatPng | null>`, `arreter(): void` (Worker terminé, promesse en cours rejetée `AbortError`), `dispose()`. `ResultatPng = { png: Blob; bitmap: ImageBitmap; change: number }`. Worker : décode le `Blob`, `import("onnxruntime-web/wasm")` à la première demande, `wasmPaths` explicites sous `./detourage/`, `numThreads` (D5), garde les pixels décodés par clé.
Réutilise : `apps/web/src/platform/sheet-reader.ts` — `WorkerLike`.
Terminé : ≥ 5 tests avec un faux Worker (étapes, résultat, erreur, arrêt, délai).

### Tâche T4 — Contrôleur d'onglet
Interfaces : `createDetourage(deps)` → `{ retirerFond(id, page, run): Promise<void>; peindre(id, page, trait, run): Promise<void>; arreter(): void; etat(): EtatDetourage; onChange(cb): () => void; dispose(): void }` ; `EtatDetourage = "" | "chargement" | "calcul" | "pret" | "arret" | "abandon" | "echec" | "refus"`.
Réutilise : `pixel-runner.ts` — `bake(slot, job)` ; `image-cache.ts` — `adopt(id, bitmap)` ; `asset-store.ts` — `put(blob)` ; commande `Fill` (`image.rs:cmd_fill_image`) ; patron `image-fill.ts:131-218` (jeton, ordre des effets).
Terminé : ≥ 8 tests (écriture une étape, original en `sourceAsset` par le cœur réel ou faux, cuisson demandée si réglages, jeton périmé → aucune étape, arrêt → aucune étape, SVG refusé, trait garder lit la base, échec → message).

### Tâche T5 — Mode pinceau
Interfaces (ajout à `ImageEdit`) : `brush(b: { mode: "garder" | "retirer"; taillePx: number } | null, onTrait?: (t: Trait) => void): void` ; `brushMove(dx: number, dy: number): boolean` ; `brushPress(): boolean` ; `mode()` rend aussi `"brush"`. Gestes : points convertis par `sourcePixelAt(…, true)`, rayon = `taillePx / 2 / screenScale`. Aperçu : `live()` rend un `EraserPreview` (monde). `engine.ts` : `liveTools` ajoute le geste de la retouche en mode pinceau.
Réutilise : `image-params.ts` — `sourcePixelAt`, `screenScale` ; `renderer.ts` — `EraserPreview`.
Terminé : anciens tests verts, ≥ 4 neufs (trait au doigt, curseur clavier, Échap annule, aperçu).

### Tâche T6 — Section « Fond »
Bouton « Retirer le fond » (48 px, icône `wand-sparkles`), attente (texte, barre, « Arrêter » focalisé), message de fin, bascules « Garder » (`brush`) / « Retirer » (`eraser`), réglette « Taille du pinceau ». Touches (D12, D13). Icône `brush` recopiée de Lucide au commit `7981a0798a`, nommée dans la notice.
Réutilise : `panel-keys.ts` — `panelKeyDown` ; `IconButton.tsx` — `LabelButton`.
Terminé : tests du panneau (anciens verts, neufs : section, attente, arrêt par Échap, G/R/P/flèches pris seulement en pinceau, touche laissée sinon).

### Tâche T7 — Branchement
`BoardSession.detourage` (un contrôleur par onglet, Worker créé à la demande par `shared.detourage`), `#stage[data-detourage]`, panneau relié dans `App.tsx`.
Terminé : `tsc` vert ; tests `stage-tags` et `board-session` verts.

### Tâche T8 — Essai navigateur
`scripts/essais/oj83-detourage-navigateur.mjs` (Playwright, application construite, requêtes hors 127.0.0.1 refusées) : S1 (coins transparents), S2 (Ctrl+Z / Ctrl+Y), S3 (trait au pointeur), S4 (clavier, Échap arrête), S5 (aucun `detourage/` au démarrage).
Terminé : `OJ83 : OK` sur la VM ; joué par la passe `ci.yml`.

### Tâche T9 — Mesure
Serveur local (avec ou sans COOP/COEP) de `apps/web/dist` et d'une page qui crée le Worker de l'application et mesure chargement et détourage sur 1, 3, 12 Mpx. Mesures VM 1 fil et 4 fils écrites ; mode d'emploi pour l'iPad et le PC.

### Tâche T10 — Étude, captures
Fichiers de la PR 168 repris ; captures 2x (`docs/design/captures/detourage/`) : section Fond au repos, attente, résultat avec pinceau ; jugement `impeccable` ; netteté § 10.
