# OI69 — Intégration HTML : page web, code d'intégration, bloc de code — plan

> Exécution : étage 3 de nouvelle-feature — l'orchestrateur lit la table, une tâche = sa section.

**Spec :** `docs/plans/oi69-cadrage.md` (décisions 1 à 39, DA-1 à DA-11, S1 à S5).
**But :** poser dans le tableau une page web, un code d'intégration collé et un bloc de code, cloisonnés, jouables au
doigt puis au clavier, enregistrés, rouverts et exportés sans trou.
**Architecture :** l'élément est une image PNG ordinaire (`AddImage`) dont l'asset porte un bloc `iTXt` `roomboard-web`
(DA-1) ; un calque DOM `rb-web-host` dans `#stage` monte les cadres vivants ; le bloc de code est servi par une page hôte
(`bloc-hote.html`) d'origine opaque, avec sa propre CSP (DA-3, DA-5) ; rien dans `crates/roomboard-core`.
**Pile :** TypeScript + Solid (`apps/web`), Vitest, Rust (`crates/roomboard-shell`, coque Tauri 2), Playwright (`scripts/essais`).
Worktree (clone) unique : `/home/adminjd/.cache/tmp/oi69-clone`, branche `feat/oi69-integration-html`.

## Table des tâches

| id | titre | attend | fichiers touchés | worktree | subagent | preuve | scénario | section |
|----|-------|--------|------------------|----------|----------|--------|----------|---------|
| T1 | Modules purs : PNG `iTXt`, schéma v1, marque, adresse, sites, index, icônes | — | apps/web/src/platform/png-encode.ts, apps/web/src/platform/png-text.ts, apps/web/src/platform/png-text.test.ts, apps/web/src/web/web-file.ts, apps/web/src/web/web-file.test.ts, apps/web/src/web/web-mark.ts, apps/web/src/web/web-mark.test.ts, apps/web/src/web/web-address.ts, apps/web/src/web/web-address.test.ts, apps/web/src/web/web-sites.ts, apps/web/src/web/web-sites.test.ts, apps/web/src/web/web-index.ts, apps/web/src/web/web-index.test.ts, apps/web/src/device-settings.ts, apps/web/src/ui/icons.ts, apps/web/src/ui/icons.test.ts, THIRD_PARTY_NOTICES.md | (partagé) | implementeur-tdd | vitest : 6 fichiers `src/platform/png-text.test.ts`, `src/web/*.test.ts`, ≥ 40 tests, `readWebInput` présent ; `controle-icones.test.sh` code 0 | S1, S2 | #tache-t1 |
| T2 | CSP de la coque `frame-src`, contrôle hors ligne | — | apps/desktop/src-tauri/tauri.conf.json, scripts/controle-hors-ligne.mjs, scripts/tests/controle-hors-ligne.test.sh, scripts/tests/coque-csp.test.sh | (partagé) | implementeur-tdd | `coque-csp.test.sh` et `controle-hors-ligne.test.sh` code 0, ligne `frame-src` vérifiée | S1 | #tache-t2 |
| T3 | Page hôte du bloc, `BLOC_CSP`, schéma `rbbloc`, banc `headersFor` | T2 | apps/web/public/bloc-hote.html, apps/web/src/web/bloc-csp.ts, apps/web/src/web/bloc-csp.test.ts, crates/roomboard-shell/src/bloc.rs, crates/roomboard-shell/src/lib.rs, apps/desktop/src-tauri/src/main.rs, apps/desktop/src-tauri/capabilities/default.json, apps/desktop/src-tauri/tauri.conf.json, scripts/controle-hors-ligne.mjs, scripts/tests/controle-hors-ligne.test.sh, scripts/tests/coque-csp.test.sh, scripts/essais/commun.mjs, scripts/essais/oi69-bloc-hote-navigateur.mjs, scripts/verifier.sh | (partagé) | concepteur-critique | `cargo test -p roomboard-shell bloc` ≥ 5 tests dont `bloc_csp_meme_texte_que_ts` ; essai `oi69-bloc-hote-navigateur.mjs` affiche `OI69 bloc-hote : OK` | S4 | #tache-t3 |
| T4 | Pose, collage, feuille « Page web », sélection, barre d'objet, pot exclu, carte | T1 | apps/web/src/web/web-card.ts, apps/web/src/web/web-card.test.ts, apps/web/src/web/web-place.ts, apps/web/src/web/web-place.test.ts, apps/web/src/platform/paste.ts, apps/web/src/platform/paste.test.ts, apps/web/src/app/workspace.ts, apps/web/src/app/board-session.ts, apps/web/src/toolbar.ts, apps/web/src/toolbar-profiles.ts, apps/web/src/app/toolbar-host.ts, apps/web/src/engine/engine.ts, apps/web/src/engine/engine.test.ts, apps/web/src/ui/item-state.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/ui/App.tsx, apps/web/src/ui/WebPageSheet.tsx, apps/web/src/ui/WebPageSheet.test.tsx, apps/web/src/ui/web.css, apps/web/src/engine/fill-target.ts, apps/web/src/engine/fill-target.test.ts | (partagé) | implementeur-tdd | vitest `paste.test.ts` (« adresse seule → pasteWeb »), `object-bar.test.ts`, `fill-target.test.ts`, `web-place.test.ts`, `WebPageSheet.test.tsx`, `vocabulaire.test.ts` verts | S1, S2 | #tache-t4 |
| T5 | Calque des cadres de page web : montage, bande, repos, sélection, onglet, hors ligne, délai, oracle | T4 | apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts, apps/web/src/app/board-session.ts, apps/web/src/ui/rb.css | (partagé) | implementeur-tdd | vitest `web-frames.test.ts` ≥ 14 tests ; `s2-navigateur.mjs` vert | S1, S2 | #tache-t5 |
| T6 | Essai navigateur S1, S2 | T2, T3, T5 | scripts/essais/oi69-integration-navigateur.mjs, scripts/verifier.sh | (partagé) | implementeur-tdd | `node scripts/essais/oi69-integration-navigateur.mjs` affiche `S1 : OK` et `S2 : OK` | S1, S2 | #tache-t6 |
| T7 | Pont du bloc : poignée de main, pause, Arrêter, Activer, `load` inattendu, réglages, fin de partie | T3, T5 | apps/web/src/web/bloc-bridge.ts, apps/web/src/web/bloc-bridge.test.ts, apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts | (partagé) | concepteur-critique | vitest `bloc-bridge.test.ts` ≥ 16 tests dont `readFin refuse 1e309` ; `web-frames.test.ts` vert | S3, S4 | #tache-t7 |
| T8 | Éditeur du bloc, « Modifier » | T4, T7 | apps/web/src/ui/CodeBlockEditor.tsx, apps/web/src/ui/CodeBlockEditor.test.tsx, apps/web/src/ui/web.css, apps/web/src/ui/App.tsx, apps/web/src/app/workspace.ts | (partagé) | implementeur-tdd | vitest `CodeBlockEditor.test.tsx` ≥ 8 tests dont « bloc en pause : Enregistrer garde la marque » | S3, S4 | #tache-t8 |
| T9 | Essai S3, S4, fabrique du fichier piégé | T6, T8 | scripts/essais/oi69-integration-navigateur.mjs, scripts/essais/fabriques/web.mjs, scripts/essais/fabriques/web.d.mts | (partagé) | implementeur-tdd | essai affiche `S3 : OK`, `S4 : OK` (ou `H1-3 mesurée`) | S3, S4 | #tache-t9 |
| T10 | CLI : `state.web`, `FORMAT_LOTS`, tests, `cli-essai.mjs` | T1 | apps/cli/src/state.ts, apps/cli/src/state.test.ts (neuf), apps/cli/src/formats.ts, apps/cli/src/formats.test.ts, scripts/essais/cli-essai.mjs | (partagé) | implementeur-tdd | vitest CLI `state.test.ts`, `formats.test.ts` verts ; `cli-essai.mjs` affiche `CLI : OK` | S5 | #tache-t10 |
| T11 | Aide et touches, S5, captures, essai coque manuel | T9, T10 | apps/web/src/ui/HelpPanel.tsx, apps/web/src/ui/HelpPanel.test.tsx, apps/web/src/ui/shortcuts.ts, apps/web/src/ui/shortcuts.test.ts, scripts/essais/oi69-integration-navigateur.mjs, docs/essais/oi69-coque.md, docs/design/captures/oi69/ | (partagé) | implementeur-tdd | vitest `HelpPanel.test.tsx`, `shortcuts.test.ts` ; essai affiche `S5 : OK` ; `verifier.sh --e2e` code 0 | S5 | #tache-t11 |
| T12 | « Écrire dessus » : trou de scène, cadre au repos sous les canvas | T11 | apps/web/src/engine/render/canvas2d.ts, apps/web/src/engine/render/canvas2d.test.ts, apps/web/src/engine/engine.ts, apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts, apps/web/src/app/board-session.ts, scripts/essais/oi69-integration-navigateur.mjs | (partagé) | implementeur-tdd | vitest `canvas2d.test.ts` (« élément web en trou »), `zone-s6-banc.test.ts` vert ; essai `P4a : OK` | S1 | #tache-t12 |
| T13 | Image de secours choisie, QR code sur la carte | T12 | apps/web/src/web/web-card.ts, apps/web/src/web/web-card.test.ts, apps/web/src/engine/qr.ts, apps/web/src/engine/qr.test.ts, apps/web/src/ui/object-bar.ts, apps/web/src/ui/object-bar.test.ts, apps/web/src/app/workspace.ts, scripts/essais/oi69-integration-navigateur.mjs | (partagé) | implementeur-tdd | vitest `qr.test.ts` ≥ 6 vecteurs connus ; essai `P4b : OK` | S5 | #tache-t13 |
| T14 | Liste de sites autorisés dans les Réglages | T13 | apps/web/src/ui/SettingsPanel.tsx, apps/web/src/ui/SettingsPanel.test.tsx, apps/web/src/device-settings.ts, apps/web/src/app/web-frames.ts, apps/web/src/app/web-frames.test.ts | (partagé) | implementeur-tdd | vitest `SettingsPanel.test.tsx` (« sites autorisés »), `web-frames.test.ts` verts | S2 | #tache-t14 |

Vagues (même clone, une tâche ou une paire sans fichier commun) : {T1, T2} → {T3, T4, T10} → T5 → {T6, T7} → T8 → T9 → T11
→ T12 → T13 → T14. La priorité 4 (T12 à T14) peut s'arrêter après chaque tâche.

### Écarts au découpage DA-11 (failles corrigées)

1. **T5 attend T4** (DA-11 les mettait en parallèle). Le moteur est créé dans `board-session.ts:377` : la vue
   `selectionWeb` (T4) a besoin d'un index des éléments web branché à cet endroit, et le calque (T5) du même index et du
   même chemin de remplacement (`web-place.ts`). En parallèle, les deux tâches écriraient `board-session.ts`.
2. **Index des éléments web** `web/web-index.ts` ajouté à T1 : l'élément web ne se reconnaît qu'en lisant les octets de
   l'asset (asynchrone) ; sans index commun, T4, T5, T7 et T10 refont chacun la lecture.
3. **Icônes** (toutes celles de DA-10) ajoutées en T1 : T4 et T5 en ont besoin, `icons.ts` n'aurait qu'un propriétaire.
4. **`frame-src` garde `'self'`** : `'self' https: rbbloc: http://rbbloc.localhost`. Sans directive `frame-src`, la coque
   retombait sur `default-src 'self'` ; poser `frame-src` sans `'self'` retirerait cette permission et le banc
   (origine `http://127.0.0.1`) ne pourrait plus cadrer `bloc-hote.html`, servi de même origine (DA-5). Rien ne s'ouvre
   au-delà de l'état d'avant. `script-src` inchangé.
5. **Pause du bloc** : le message `code` de DA-6 gagne `actif: boolean`. Avec `js: ""` seul, les `<script>` et les
   attributs `on…` du champ `html` s'exécuteraient quand même (la CSP du bloc permet `'unsafe-inline'`). En pause,
   l'amorce les retire (T3).
6. **T3 a son essai** (`oi69-bloc-hote-navigateur.mjs`, ajouté à `verifier.sh --e2e`) et touche `controle-hors-ligne.mjs`
   (schéma `rbbloc:`) et `crates/roomboard-shell/src/lib.rs` (`pub mod bloc;`), absents de la liste DA-11.
7. **Relecture, tour 1** : en pause, l'amorce retire aussi `meta`, `link` et `base` (un `<meta http-equiv="refresh">` ou
   un `<link rel="prefetch">` d'un bloc reçu naviguerait ou fuirait sans geste) ; T6 attend T3 ; `bloc_response` refuse
   des octets sans la marque de la page hôte (`asset_resolver().get` retombe sur `index.html`) ; le pont n'envoie le
   code qu'après `pret` **et** le premier `load`, et retire le cadre à une navigation inattendue.

### Limites écrites (hors lot)

- **`RTCPeerConnection` échappe à la CSP** du bloc (`connect-src` ne couvre pas WebRTC dans Chromium ni WebKit) : un bloc
  **actif** peut ouvrir une connexion de pair à pair et faire sortir ce qu'il contient, comme H1-8 (il n'emporte que son
  propre contenu et ce que l'utilisateur y a tapé). Un bloc venu d'ailleurs démarre en pause. S4 relève la tentative sans
  exiger son refus ; T11 l'écrit dans `docs/essais/oi69-coque.md`.
- **`frame-ancestors` de l'application** : hors lot ; décision 22 inchangée (seule la directive `frame-src` est ajoutée).
  Un site tiers peut toujours cadrer l'application servie par un hébergeur web (aucun hébergement aujourd'hui, H2-6).

## Carte des fichiers

| fichier | rôle | tâche |
|---|---|---|
| `apps/web/src/platform/png-encode.ts` | exporte `chunk`, `crc32` (aucun changement de comportement) | T1 |
| `apps/web/src/platform/png-text.ts` (neuf) | `withPngText`, `readPngText` (bloc `iTXt`) | T1 |
| `apps/web/src/web/web-file.ts` (neuf) | schéma v1, bornes, `encodeWeb`, `decodeWeb`, `isWebAssetName`, `readWebAsset` | T1 |
| `apps/web/src/web/web-mark.ts` (neuf) | secret, `markOf`, `isTrusted`, `sharedSecret` | T1 |
| `apps/web/src/web/web-address.ts` (neuf) | `httpsUrl`, `readWebInput`, messages de refus | T1 |
| `apps/web/src/web/web-sites.ts` (neuf) | réécritures, hôtes faits pour être intégrés, hôtes qui refusent | T1, (T14 lit) |
| `apps/web/src/web/web-index.ts` (neuf) | cache asset → contenu web et confiance | T1 |
| `apps/web/src/device-settings.ts` | `BLOC_SECRET_KEY` (T1), `WEB_SITES_KEY` (T14) | T1, T14 |
| `apps/web/src/ui/icons.ts` | icônes Lucide de DA-10 | T1 |
| `apps/desktop/src-tauri/tauri.conf.json` | `frame-src` | T2, T3 |
| `scripts/controle-hors-ligne.mjs` (+ test) | `https:` puis `rbbloc:` dans `frame-src` ; `FRAMED_HOSTS` | T2, T3 |
| `scripts/tests/coque-csp.test.sh` | vérifie `frame-src` | T2, T3 |
| `apps/web/public/bloc-hote.html` (neuf) | page hôte et amorce | T3 |
| `apps/web/src/web/bloc-csp.ts` (neuf) | `BLOC_CSP`, `blocHeaderCsp`, `BLOC_HOST_PATH` | T3 |
| `crates/roomboard-shell/src/bloc.rs` (neuf), `lib.rs` | `bloc_response` | T3 |
| `apps/desktop/src-tauri/src/main.rs`, `capabilities/default.json` | schéma `rbbloc` | T3 |
| `scripts/essais/commun.mjs` | `serve({ headersFor })`, `blocCsp()` | T3 |
| `scripts/essais/oi69-bloc-hote-navigateur.mjs` (neuf) | essais de la page hôte | T3 |
| `apps/web/src/web/web-card.ts` (neuf) | carte PNG (T4), image de secours et QR (T13) | T4, T13 |
| `apps/web/src/web/web-place.ts` (neuf) | `placeWeb`, `replaceWeb` | T4 |
| `apps/web/src/platform/paste.ts` | `pastedWeb`, `PasteSink.pasteWeb` | T4 |
| `apps/web/src/app/workspace.ts` | `pasteWeb`, pose, éditeur, image de secours | T4, T8, T13 |
| `apps/web/src/app/board-session.ts` | index branché au moteur (T4), calque (T5), trou (T12) | T4, T5, T12 |
| `apps/web/src/engine/engine.ts` | `selectionWeb` (T4), port `WebHoles` (T12) | T4, T12 |
| `apps/web/src/toolbar.ts`, `toolbar-profiles.ts`, `app/toolbar-host.ts` | actions `web-page`, `code-block`, `edit-block`, `open-page` | T4 |
| `apps/web/src/ui/item-state.ts`, `ui/object-bar.ts`, `ui/App.tsx` | sélection et actions | T4, T8, T13 |
| `apps/web/src/ui/WebPageSheet.tsx` (neuf), `ui/web.css` (neuf) | feuille d'adresse, styles | T4, T8 |
| `apps/web/src/engine/fill-target.ts` | pot exclu | T4 |
| `apps/web/src/app/web-frames.ts` (neuf), `ui/rb.css` | calque, bande, états, oracle | T5, T7, T12, T14 |
| `apps/web/src/web/bloc-bridge.ts` (neuf) | pont `postMessage` | T7 |
| `apps/web/src/ui/CodeBlockEditor.tsx` (neuf) | éditeur | T8 |
| `scripts/essais/oi69-integration-navigateur.mjs` (neuf), `scripts/verifier.sh` | S1 à S5, P4 | T6, T9, T11, T12, T13 |
| `scripts/essais/fabriques/web.mjs` (neuf) | fichier `.roomboard` piégé | T9 |
| `apps/cli/src/state.ts`, `formats.ts`, `scripts/essais/cli-essai.mjs` | CLI (D15) | T10 |
| `apps/web/src/ui/HelpPanel.tsx`, `ui/shortcuts.ts` | Aide et touches | T11 |
| `docs/essais/oi69-coque.md` (neuf), `docs/design/captures/oi69/` | essai coque manuel, captures | T11 |
| `apps/web/src/engine/render/canvas2d.ts` | trou de scène | T12 |
| `apps/web/src/engine/qr.ts` (neuf) | QR code | T13 |
| `apps/web/src/ui/SettingsPanel.tsx` | liste de sites autorisés | T14 |

## Global Constraints

Recopiées dans chaque section concernée ; un sous-agent ne lit que sa section.

- G1 · Tactile d'abord puis clavier : cibles ≥ 48 px (`var(--rb-btn-m)`, jamais le littéral, constat `rb.css:203`),
  appui long et évènements de pointeur (`pointerdown`/`move`/`up`, capture) ; chaque geste a son équivalent clavier (DA-10).
- G2 · Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` (`apps/web/vocabulaire-interdit.json`) ;
  rien ajouté à `vocabulaire-dette.json` ; jamais « iframe », « embed », « sandbox », ni « HTML » seul dans un texte montré ;
  chaîne non montrée : dispense `// vocabulaire : <raison>`.
- G3 · Icônes Lucide trait 1,5 ; couleurs, rayons et espacements par les jetons de `docs/design/charte.md`.
- G4 · Barres touchées par les données des outils seulement (catalogue, profils), jamais leur mise en page.
- G5 · Aucune CSP de l'application ouverte au-delà de `frame-src 'self' https: rbbloc: http://rbbloc.localhost` ;
  `script-src` inchangé.
- G6 · Bloc de code : `sandbox="allow-scripts"` seul.
- G7 · Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- G8 · Aucun seuil ni délai relevé, aucun test désactivé (`.skip`, `.only`, `#[ignore]`, ligne retirée de `verifier.sh`).
- G9 · Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; auteur déjà
  configuré ; aucun push, aucun tag.
- G10 · Tests isolés : `cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run <fichier> 2>&1 | tail -20` ;
  suites complètes seulement par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- G11 · Build Rust : `flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 cargo … -j 2` ; aucun
  `tauri build`.
- G12 · CLI (D15) : un champ d'état neuf met à jour la CLI, sa ligne de `FORMAT_LOTS`, ses tests et
  `scripts/essais/cli-essai.mjs`.
- G13 · Essais navigateur : l'e2e attend seul sa place (`verifier.sh --e2e` jamais sous un `flock` hérité) ; aucun réseau
  réel, sites simulés par `page.route`.
- G14 · Rapport de la tâche : une ligne `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne
  `Réutilise :` de sa section.

## Review Focus

- T1 : `decodeWeb` reconstruit chaque objet dans un ordre de clés fixe, sinon la marque (`JSON.stringify`) change entre deux
  lectures (DA-7) ; `readWebInput` ne renvoie jamais le code collé, seulement l'adresse (décision 8, défense 9 de DA-2).
- T3 : en-tête `sandbox allow-scripts` + `frame-ancestors` ; amorce inerte si `self.origin !== "null"` ; aucun `load` de
  plus (DA-5) ; `srcdoc` rouge (P1) ; pause sans script, `meta`, `link` ni `base` (écarts 5 et 7) ;
  `bloc_response` refuse des octets sans `BLOC_MARKER`.
- T7 : filtre `event.source === frame.contentWindow`, objet simple, clés fermées, nombres bornés, un message par seconde ;
  silence après un `load` inattendu (décision 27, DA-6).
- T8 : l'éditeur d'un bloc en pause n'exécute rien et n'écrit pas de marque (DA-7, contre-relecture I1, I5).
- T4 : l'adresse seule n'est prise que sans fichier joint (décision 10, effet de bord 1).

---

### Tâche T1 — Modules purs : PNG `iTXt`, schéma v1, marque, adresse, sites, index, icônes
<a id="tache-t1"></a>

**Objectif :** toutes les règles sans DOM ni moteur, testées seules (décisions 1, 2, 3, 7, 8, 9, 24, 31 ; DA-4, DA-6, DA-7).

**Fichiers :** `apps/web/src/platform/png-encode.ts` (exporter `chunk` et `crc32`, rien d'autre), neufs
`apps/web/src/platform/png-text.ts`, `apps/web/src/web/{web-file,web-mark,web-address,web-sites,web-index}.ts` et leurs
`.test.ts`, `apps/web/src/device-settings.ts` (clé), `apps/web/src/ui/icons.ts`, `apps/web/src/ui/icons.test.ts`,
`THIRD_PARTY_NOTICES.md` (licence des tracés Lucide).

**Interfaces**

- Réutilise : `apps/web/src/platform/png-encode.ts:26`, `:37` — `export function crc32(b: Uint8Array): number` ; `export function chunk(type: string, data: Uint8Array): Uint8Array` (étendre : exporter).
- Réutilise : `apps/web/src/core/look.ts:101` — `validLink(s: string): boolean`.
- Réutilise : `apps/web/src/core/asset-store.ts:13` — patron Web Crypto (`crypto.subtle`), `hex`.
- Réutilise : `apps/web/src/profile-store.ts:6` — `interface KeyValue { getItem; setItem; removeItem }`.
- Réutilise : `apps/web/src/device-settings.ts:10-88` — `export const BLOC_SECRET_KEY = "roomboard.bloc.secret"` (étendre ; réglages locaux, déjà fait par T1 au tour 1).
- Produit (`png-text.ts`) :
  - `withPngText(png: Uint8Array, key: string, text: string): Uint8Array` — bloc `iTXt` inséré juste après `IHDR` ;
    données = clé (latin-1, 1..79 octets) `\0`, drapeau de compression `0`, méthode `0`, langue vide `\0`, traduction vide
    `\0`, texte UTF-8. Un `iTXt` de même clé déjà présent est remplacé. Lève `Error("png")` si la signature ou `IHDR` manque.
  - `readPngText(png: Uint8Array, key: string): string | null` — parcourt les blocs jusqu'à `IEND` ; somme `crc32`
    fausse, longueur hors fichier, drapeau de compression ≠ 0, UTF-8 invalide (`TextDecoder("utf-8", { fatal: true })`) ou
    bloc > `WEB_ITXT_MAX` (1,5 Mio) → `null`.
- Produit (`web-file.ts`, sans DOM ; la CLI l'importe) :
  - `export const WEB_KEY = "roomboard-web"`, `PAGE_ASSET_NAME = "page-web.png"`, `CODE_ASSET_NAME = "bloc-de-code.png"`,
    `WEB_ITXT_MAX = 1_572_864`, `CODE_MAX = 262_144`, `SETTINGS_MAX = 1_048_576`, `TITLE_MAX = 200`, `URL_MAX = 2048`.
  - types exacts de DA-6 : `WebPage`, `CodeBlock`, `Setting`, `Column`, `Row`, `WebContent = WebPage | CodeBlock`,
    `SettingValue = string | number | string[] | Row[]`.
  - `encodeWeb(c: WebContent): string` (lève si une borne est dépassée) ; `decodeWeb(text: string): WebContent | null` ;
    `isWebAssetName(name: string): boolean` ; `readWebAsset(png: Uint8Array, name: string): WebContent | null` (filtre
    par nom, puis `readPngText`, puis `decodeWeb`) ; `settingValues(b: CodeBlock): Record<string, SettingValue>` ;
    `blockTitle(b: CodeBlock): string` (`<title>`, sinon premier `<h1>`, sinon « Bloc de code » ; lecture par expression,
    sans DOM, texte rogné à 200).
  - `decodeWeb` reconstruit chaque objet **dans un ordre de clés fixe** (`v,type,url,title,card,mark` ;
    `v,type,html,css,js,settings,mark` ; réglage `name,kind,value` ou `name,kind,columns,max,value`) et rejette toute clé
    inconnue, `v ≠ 1`, `mark` hors `/^[0-9a-f]{64}$/`, nom de réglage hors `/^[\p{L}\p{N}_]{1,40}$/u` ou en double.
- Produit (`web-mark.ts`) :

```ts
import type { KeyValue } from "../profile-store";
import { BLOC_SECRET_KEY } from "../device-settings";
import type { WebContent } from "./web-file";

const enc = new TextEncoder();
const hex = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string): Uint8Array => new Uint8Array((s.match(/../g) ?? []).map((h) => parseInt(h, 16)));

/** Texte signé (DA-7) : seul le contenu, jamais la marque ni `card`. */
export function markPayload(c: WebContent): string {
  return "roomboard-web-v1\0" + JSON.stringify(c.type === "code" ? ["code", c.html, c.css, c.js, c.settings] : ["page", c.url]);
}
export async function installSecret(kv: KeyValue | null): Promise<CryptoKey> {
  let raw: Uint8Array | null = null;
  const kept = kv?.getItem(BLOC_SECRET_KEY) ?? null;
  if (kept !== null && /^[0-9a-f]{64}$/.test(kept)) raw = unhex(kept);
  if (raw === null) {
    raw = crypto.getRandomValues(new Uint8Array(32));
    try { kv?.setItem(BLOC_SECRET_KEY, hex(raw)); } catch { /* stockage plein : secret de séance */ }
  }
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
let shared: Promise<CryptoKey> | null = null;
/** Secret de l'installation, un seul par page ; `localStorage` absent ou refusé : secret de séance. */
export function sharedSecret(): Promise<CryptoKey> {
  if (shared === null) {
    let kv: KeyValue | null = null;
    try { kv = globalThis.localStorage ?? null; } catch { kv = null; }
    shared = installSecret(kv);
  }
  return shared;
}
export async function markOf(secret: CryptoKey, c: WebContent): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", secret, enc.encode(markPayload(c)))));
}
export async function isTrusted(secret: CryptoKey, c: WebContent): Promise<boolean> {
  if (c.mark === undefined || !/^[0-9a-f]{64}$/.test(c.mark)) return false;
  return crypto.subtle.verify("HMAC", secret, unhex(c.mark), enc.encode(markPayload(c)));
}
```

- Produit (`web-address.ts`) — code exact (extraction de l'adresse d'un code d'intégration, défense 9 de DA-2) :

```ts
import { validLink } from "../core/look";
import { rewriteUrl } from "./web-sites";
import { TITLE_MAX, URL_MAX } from "./web-file";

export type WebInput = { readonly kind: "page"; readonly url: string; readonly title: string; readonly w?: number; readonly h?: number };
export type WebRefusal = { readonly kind: "refus"; readonly message: string };
export const MSG_HTTP = "Seules les adresses sécurisées (https) s'affichent dans un tableau.";
export const MSG_CODE = "Ce code ne contient pas d'adresse de page sécurisée. Collez le code « Intégrer » proposé par le site.";
export const MSG_VIDE = "Collez une adresse de page (https://…) ou le code « Intégrer » d'un site.";
export const DEFAULT_W = 960;
export const DEFAULT_H = 540;

/** Une seule adresse https valide, rognée, sans identifiants ; sinon null. */
export function httpsUrl(raw: string): string | null {
  const t = raw.trim();
  if (t === "" || t.length > URL_MAX || /\s/.test(t)) return null;
  let u: URL;
  try { u = new URL(t); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname === "" || u.username !== "" || u.password !== "") return null;
  return validLink(u.href) && u.href.length <= URL_MAX ? u.href : null;
}
const dim = (raw: string | null, min: number, max: number): number | undefined => {
  const m = /^\s*(\d{1,5})(?:px)?\s*$/i.exec(raw ?? "");
  return m ? Math.min(max, Math.max(min, Number(m[1]))) : undefined;
};
const clampTitle = (s: string): string => [...s.replace(/\s+/g, " ").trim()].slice(0, TITLE_MAX).join("");

/** Texte collé ou tapé → page à poser, refus à dire, ou null (ce n'est ni une adresse ni un code d'intégration).
 *  Le code n'est lu que par `parse` (DOMParser « text/html » : aucun script exécuté, rien chargé) ; seul le premier
 *  cadre compte ; on n'en garde que `src` https, `width`, `height`, `title` ; le code n'est jamais inséré. */
export function readWebInput(text: string, parse: (html: string) => Document): WebInput | WebRefusal | null {
  const t = text.trim();
  if (/<iframe[\s>/]/i.test(t)) { // vocabulaire : balise cherchée, jamais montrée
    const f = parse(t).querySelector("iframe"); // vocabulaire : sélecteur, jamais montré
    const url = f === null ? null : httpsUrl(f.getAttribute("src") ?? "");
    if (f === null || url === null) return { kind: "refus", message: MSG_CODE };
    const w = dim(f.getAttribute("width"), 160, 3840);
    const h = dim(f.getAttribute("height"), 90, 2160);
    return { kind: "page", url: rewriteUrl(url), title: clampTitle(f.getAttribute("title") ?? ""), ...(w === undefined ? {} : { w }), ...(h === undefined ? {} : { h }) };
  }
  if (/^http:\/\/\S+$/i.test(t)) return { kind: "refus", message: MSG_HTTP };
  const url = httpsUrl(t);
  return url === null ? null : { kind: "page", url: rewriteUrl(url), title: "" };
}
```

- Produit (`web-sites.ts`, données) : `rewriteUrl(url: string): string` (décision 9 : `youtube.com/watch?v=ID`,
  `youtu.be/ID`, `/shorts/ID`, `/embed/ID` sur `youtube.com`/`www.youtube.com`/`m.youtube.com` →
  `https://www.youtube-nocookie.com/embed/ID`, `start` gardé, `t=1m30s`/`t=90` → `start=90` ; `vimeo.com/ID` →
  `https://player.vimeo.com/video/ID` ; `ID` YouTube `/^[A-Za-z0-9_-]{6,20}$/`, sinon adresse inchangée) ;
  `EMBEDDABLE_HOSTS`, `REFUSING_HOSTS` (listes de DA-4, telles quelles) ; `siteVerdict(url: string): "integrable" | "refuse" | "inconnu"`
  (`docs.google.com` : intégrable si le chemin contient `/embed` ou `/preview`, sinon refuse ; `www.youtube.com` hors
  `/embed` : refuse) ; `REWRITE_HOSTS` (hôtes lus par les réécritures, pour T2).
- Produit (`web-index.ts`) :

```ts
export interface WebEntry { readonly content: WebContent; readonly trusted: boolean }
export interface WebIndex {
  /** undefined : pas encore lu ; null : image ordinaire. */
  peek(assetId: string): WebEntry | null | undefined;
  /** Lit l'asset une fois (contenu adressé par empreinte : jamais invalidé), prévient les abonnés. */
  load(assetId: string, name: string): Promise<WebEntry | null>;
  onChange(fn: () => void): () => void;
}
export function createWebIndex(deps: { blob(assetId: string): Blob | undefined; secret(): Promise<CryptoKey> }): WebIndex;
```

- Produit (`device-settings.ts`) : `export const BLOC_SECRET_KEY = "roomboard.bloc.secret";` (jamais lue par un cadre ;
  jamais écrite dans un fichier).
- Produit (`icons.ts`) : `globe`, `code-xml`, `external-link`, `square`, `play`, `grip-horizontal`, `pen-line`, `pointer`,
  `id-card`, tracés Lucide exacts (format des entrées voisines de `ICONS`).

**Tests rouges à écrire (assertions clés)**

- `png-text.test.ts` : « aller-retour d'un texte UTF-8 accentué » ; « bloc inséré après IHDR, IEND toujours dernier » ;
  « même clé remplacée, pas doublée » ; « somme fausse → null » ; « longueur qui dépasse le fichier → null » ;
  « drapeau de compression 1 → null » ; « PNG sans le bloc → null » (décision 1).
- `web-file.test.ts` : « page v1 aller-retour » ; « bloc v1 aller-retour, réglages des 5 genres » ; « JSON invalide → null » ;
  « v: 2 → null » ; « clé inconnue → null » ; « html+css+js de 256 Kio + 1 octet → null et encodeWeb lève » ;
  « url de 2 049 caractères → null » ; « nom de réglage en double → null » ; « ordre des clés normalisé : decode(encode(x))
  donne le même JSON qu'une saisie aux clés mélangées » ; « readWebAsset ignore un nom qui n'est pas page-web.png ni
  bloc-de-code.png » ; `blockTitle` (`<title>`, `<h1>`, défaut) (décisions 2, 31, 34 ; DA-6).
- `web-mark.test.ts` : « marque vérifiée sur le même secret » ; « un caractère changé → non sûr » ; « autre secret → non
  sûr » ; « marque absente ou mal formée → non sûr » ; « secret gardé sous roomboard.bloc.secret et relu » ; « kv qui lève
  à l'écriture : secret de séance » (DA-7).
- `web-address.test.ts` : S2 exact — `<iframe width="640" height="360" src="https://www.youtube.com/embed/abc123?start=5"
  onload="alert(1)"></iframe><script>alert(2)</script>` → `{ kind:"page", url:"https://www.youtube-nocookie.com/embed/abc123?start=5", w:640, h:360 }` ;
  « `<div>bonjour</div>` → null » ; « cadre sans src https → MSG_CODE » ; « src `javascript:` → MSG_CODE » ;
  « `http://exemple.test` → MSG_HTTP » ; « `https://user:pw@x.test` → null » ; « largeur `100%` → pas de w » ;
  « largeur 99999 → 3840 » ; « deux adresses séparées par un blanc → null » ; « titre rogné à 200 » (décisions 6, 7, 8).
  Le test passe `(h) => new DOMParser().parseFromString(h, "text/html")` (environnement jsdom de Vitest, vérifier
  l'en-tête `// @vitest-environment` des tests voisins).
- `web-sites.test.ts` : `watch?v=ID&t=1m30s` → `…/embed/ID?start=90` ; `youtu.be/ID` ; `/shorts/ID` ; `vimeo.com/123` ;
  adresse inconnue inchangée ; `siteVerdict` sur `docs.google.com/document/d/x/edit` (refuse) et `/preview` (intégrable)
  (décision 9, DA-4).
- `web-index.test.ts` : « image ordinaire → null sans lire les octets » ; « asset web lu une fois (deux load, une lecture) » ;
  « onChange appelé après la lecture » ; « trusted suit isTrusted ».

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/platform/png-text.test.ts src/web/web-file.test.ts src/web/web-mark.test.ts src/web/web-address.test.ts src/web/web-sites.test.ts src/web/web-index.test.ts src/platform/png-encode.test.ts src/vocabulaire.test.ts 2>&1 | tail -20
cd /home/adminjd/.cache/tmp/oi69-clone && bash scripts/tests/controle-icones.test.sh; echo code=$?
```

Motif : `Test Files  8 passed`, `Tests  N passed` avec N ≥ 40, aucun `FAIL ` ; `code=0`.

**Contraintes (recopiées)**

- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien ajouté à `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul dans un texte montré ; chaîne non montrée : dispense
  `// vocabulaire : <raison>`.
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés par `npx vitest run <fichier>` dans `apps/web` ; suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucune dépendance ajoutée ; `png-encode.ts` ne change pas de comportement ; `web-file.ts` n'importe ni DOM
ni moteur ; aucune chaîne du code collé ne sort de `readWebInput`.

**Terminé :** commande de preuve verte, chaque module exporte exactement les signatures ci-dessus, aucun autre fichier touché.

**Étapes :** (1) exporter `chunk`/`crc32`, lancer `png-encode.test.ts` ; (2) `png-text` : tests rouges, code, vert, commit
par fichier ; (3) `web-file` idem ; (4) `web-sites` puis `web-address` ; (5) clé `BLOC_SECRET_KEY` puis `web-mark` ;
(6) `web-index` ; (7) icônes, `controle-icones.test.sh` ; (8) preuve complète.

---

### Tâche T2 — CSP de la coque `frame-src`, contrôle hors ligne
<a id="tache-t2"></a>

**Objectif :** la coque peut cadrer une page `https:` (décision 22, priorité 1) et le contrôle hors ligne l'admet dans
`frame-src` seulement (décision 23, P4).

**Fichiers :** `apps/desktop/src-tauri/tauri.conf.json`, `scripts/controle-hors-ligne.mjs`,
`scripts/tests/controle-hors-ligne.test.sh`, `scripts/tests/coque-csp.test.sh`.

**Interfaces**

- Réutilise : `scripts/controle-hors-ligne.mjs:27-35` — `SCHEME_TOKENS` (étendre), `FORBIDDEN_TOKENS`, `NON_FETCHED_HOSTS:14`.
- Produit : dans `tauri.conf.json`, après `connect-src`, la seule ligne neuve `"frame-src": "'self' https:"` (T3 y ajoute
  `rbbloc: http://rbbloc.localhost`). Rien d'autre ne change.
- Produit : dans `controle-hors-ligne.mjs`, `https:` admis **dans `frame-src` seulement** (il reste interdit ailleurs :
  `FORBIDDEN_TOKENS` est consulté pour toute autre directive) ; `export const FRAMED_HOSTS = new Map([...])` (hôte →
  « chargé seulement dans un cadre posé par l'utilisateur ») avec les hôtes de `EMBEDDABLE_HOSTS`, `REFUSING_HOSTS` et
  `REWRITE_HOSTS` de `web-sites.ts` (DA-4, décision 9 : `www.youtube-nocookie.com`, `player.vimeo.com`,
  `www.youtube.com`, `youtube.com`, `m.youtube.com`, `youtu.be`, `vimeo.com`, `www.geogebra.org`, `learningapps.org`,
  `view.genial.ly`, `wordwall.net`, `h5p.org`, `www.canva.com`, `docs.google.com`, `www.google.com`,
  `accounts.google.com`, `www.facebook.com`, `x.com`, `twitter.com`, `www.instagram.com`, `www.linkedin.com`,
  `github.com`), lue par `remoteHosts` comme `NON_FETCHED_HOSTS` mais distincte d'elle.

**Tests rouges**

- `coque-csp.test.sh` : `echo "$csp" | grep -q "frame-src 'self' https:" || ko "frame-src de la coque absent"` ;
  `echo "$csp" | grep -q "script-src 'self' 'wasm-unsafe-eval';" || ko "script-src changé"` (ligne exacte, rien de plus).
- `controle-hors-ligne.test.sh` : cas « `frame-src https:` admis » ; « `img-src https:` refusé » ; « `script-src https:`
  refusé » ; « `frame-src *` refusé » ; « hôte de `FRAMED_HOSTS` dans le dist admis » ; « hôte inconnu toujours refusé »
  (effet de bord 2 du cadrage).

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone && bash scripts/tests/coque-csp.test.sh; echo code=$?; bash scripts/tests/controle-hors-ligne.test.sh 2>&1 | tail -15; echo code=$?
```

Motif : deux `code=0`, aucune ligne `ECHEC`.

**Contraintes (recopiées)**

- Aucune CSP de l'application ouverte au-delà de `frame-src 'self' https: rbbloc: http://rbbloc.localhost` ; `script-src`
  inchangé.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Suites complètes par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucune autre directive changée ; `https:` jamais admis hors `frame-src` ; `FRAMED_HOSTS` jamais fusionnée
dans `NON_FETCHED_HOSTS`.

**Terminé :** preuve verte ; `git diff tauri.conf.json` ne montre qu'une ligne ajoutée.

**Étapes :** (1) tests rouges dans les deux `.test.sh` ; (2) `SCHEME_TOKENS`/`FORBIDDEN_TOKENS` par directive ;
(3) `FRAMED_HOSTS` ; (4) ligne `frame-src` ; (5) preuve, commits.

---

### Tâche T3 — Page hôte du bloc, `BLOC_CSP`, schéma `rbbloc`, banc `headersFor`
<a id="tache-t3"></a>

**Objectif :** servir le bloc par une page hôte d'origine opaque, avec sa CSP en en-tête, dans le banc et dans la coque
(P1, décisions 19 à 22, DA-2, DA-3, DA-5). Subagent `concepteur-critique`.

**Patron à ne pas reprendre :** `srcdoc` ou `document.open`/`document.write` pour poser le code (P1 : `about:srcdoc`
hérite de la CSP de l'application et le script est refusé ; `document.open` refait un `load` et efface les écouteurs,
contre-relecture I3). Pas non plus `allow-same-origin`. Chemin de référence de la CSP lue telle quelle :
`scripts/essais/commun.mjs:255-262` (`coqueCsp`) ; parité Rust ↔ TS par lecture du fichier source : patron de
`valid_link` (`apps/web/src/core/look.ts:99-104`).

**Fichiers :** neufs `apps/web/public/bloc-hote.html`, `apps/web/src/web/bloc-csp.ts`, `apps/web/src/web/bloc-csp.test.ts`,
`crates/roomboard-shell/src/bloc.rs`, `scripts/essais/oi69-bloc-hote-navigateur.mjs` ; modifiés
`crates/roomboard-shell/src/lib.rs` (`pub mod bloc;`), `apps/desktop/src-tauri/src/main.rs`,
`apps/desktop/src-tauri/capabilities/default.json` (description seulement), `apps/desktop/src-tauri/tauri.conf.json`,
`scripts/controle-hors-ligne.mjs`, `scripts/tests/controle-hors-ligne.test.sh`, `scripts/tests/coque-csp.test.sh`,
`scripts/essais/commun.mjs`, `scripts/verifier.sh` (une ligne dans le bloc `--e2e`).

**Interfaces**

- Réutilise : `scripts/essais/commun.mjs:44` — `serve({ headers, dist })` étendu en `serve({ headers = {}, dist = DIST, headersFor = null })`.
- Réutilise : `scripts/controle-hors-ligne.mjs:29` — `SCHEME_TOKENS` (étendre : `["rbbloc:", new Set(["frame-src"])]`).
- Produit (`bloc-csp.ts`, code exact) :

```ts
// vocabulaire : règle de sécurité et nom de fichier, jamais montrés
export const BLOC_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
export const BLOC_HOST_PATH = "bloc-hote.html";
/** En-tête complet de la page hôte : `sandbox` et `frame-ancestors` n'existent qu'en en-tête (DA-3). */
export function blocHeaderCsp(frameAncestors: string): string {
  return `sandbox allow-scripts; frame-ancestors ${frameAncestors}; ${BLOC_CSP}`;
}
```

- Produit (`commun.mjs`) : `export function blocCsp()` lit `BLOC_CSP` dans `apps/web/src/web/bloc-csp.ts` par expression
  (`/BLOC_CSP =\s*"([^"]+)"/`) et rend `sandbox allow-scripts; frame-ancestors 'self'; ${BLOC_CSP}` ; `serve` : si
  `headersFor?.(path)` rend un objet, il **remplace** `headers` pour cette réponse ; chaque essai existant garde
  `coqueCsp()` sur toutes les autres réponses (effet de bord 4).
- Produit (`bloc.rs`, code exact) :

```rust
//! Page hôte du bloc de code (OI69, DA-3, DA-5) : un seul chemin servi, CSP du bloc en en-tête.
pub const BLOC_PATH: &str = "/bloc-hote.html";
pub const BLOC_CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
/// Origines de l'application (macOS et Linux ; Windows et Android).
pub const BLOC_FRAME_ANCESTORS: &str = "tauri://localhost http://tauri.localhost";
/// Marque écrite dans `bloc-hote.html` : `asset_resolver().get` retombe sur `index.html` pour un chemin absent ;
/// des octets sans cette marque ne sont jamais servis.
pub const BLOC_MARKER: &str = "<meta name=\"roomboard-page\" content=\"bloc-hote-v1\">";

#[derive(Debug, PartialEq, Eq)]
pub struct BlocResponse {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Vec<u8>,
}

/// `path` : chemin de la requête (sans requête ni fragment) ; `body` : octets de `bloc-hote.html` du `frontendDist`.
pub fn bloc_response(path: &str, body: Option<Vec<u8>>) -> BlocResponse {
    let not_found = || BlocResponse { status: 404, headers: vec![("content-type", "text/plain".into())], body: Vec::new() };
    if path != BLOC_PATH {
        return not_found();
    }
    let Some(body) = body else { return not_found() };
    if !body.windows(BLOC_MARKER.len()).any(|w| w == BLOC_MARKER.as_bytes()) {
        return not_found();
    }
    BlocResponse {
        status: 200,
        headers: vec![
            ("content-type", "text/html; charset=utf-8".into()),
            ("content-security-policy", format!("sandbox allow-scripts; frame-ancestors {BLOC_FRAME_ANCESTORS}; {BLOC_CSP}")),
            ("x-content-type-options", "nosniff".into()),
            ("referrer-policy", "no-referrer".into()),
            ("cache-control", "no-store".into()),
        ],
        body,
    }
}
```

- Produit (`main.rs`, sur le `tauri::Builder` de `main.rs:613-656`, avant `.setup`) — à vérifier contre la signature de
  `register_uri_scheme_protocol` de `~/.cargo/registry/src/*/tauri-2.12.5/src/app.rs` :

```rust
.register_uri_scheme_protocol("rbbloc", |ctx, request| {
    let path = request.uri().path().to_string();
    let body = ctx.app_handle().asset_resolver().get("bloc-hote.html".to_string()).map(|a| a.bytes);
    let r = roomboard_shell::bloc::bloc_response(&path, body);
    let mut b = tauri::http::Response::builder().status(r.status);
    for (k, v) in r.headers {
        b = b.header(k, v);
    }
    b.body(std::borrow::Cow::Owned(r.body))
        .unwrap_or_else(|_| tauri::http::Response::builder().status(500).body(std::borrow::Cow::Owned(Vec::new())).expect("réponse vide"))
})
```

- Produit (`tauri.conf.json`) : `"frame-src": "'self' https: rbbloc: http://rbbloc.localhost"`.
- Produit (`bloc-hote.html`, code exact ; `<meta>` = `BLOC_CSP`, contrôlée par les tests Rust et TS) :

```html
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="roomboard-page" content="bloc-hote-v1">
<title>RoomBoard</title>
</head>
<body>
<script>
(() => {
  "use strict";
  // Défense 3 de DA-2 : hors d'un cadre opaque (en-tête absent, page ouverte seule), l'amorce ne fait rien.
  if (self.origin !== "null" || window.parent === window) return;
  const parentWin = window.parent;
  let received = false;
  let values = Object.freeze({});
  const listeners = [];
  const freeze = (v) => {
    if (v && typeof v === "object") { for (const k of Object.keys(v)) freeze(v[k]); Object.freeze(v); }
    return v;
  };
  const api = Object.freeze({
    get reglages() { return values; },
    surReglages(fn) { if (typeof fn === "function") listeners.push(fn); },
    finDePartie(r) {
      const o = r && typeof r === "object" ? r : {};
      const m = { rb: 1, type: "fin" };
      for (const k of ["score", "total", "elements"]) if (typeof o[k] === "number" && Number.isFinite(o[k])) m[k] = o[k];
      parentWin.postMessage(m, "*");
    },
  });
  Object.defineProperty(window, "roomboard", { value: api, writable: false, configurable: false, enumerable: true });
  const ON = /^on/i;
  const URL_ATTRS = ["href", "src", "action", "formaction", "xlink:href", "data"];
  // Pause (écarts 5 et 7 du plan) : ni <script>, ni attribut on…, ni adresse javascript:, ni meta (refresh), link
  // (prefetch, preconnect, dns-prefetch) ou base ; la <meta> CSP de la page hôte reste dans <head>, avant tout contenu.
  const defuse = (root) => {
    for (const s of root.querySelectorAll("script, meta, link, base")) s.remove();
    for (const el of root.querySelectorAll("*")) {
      for (const a of [...el.attributes]) {
        if (ON.test(a.name)) el.removeAttribute(a.name);
        else if (URL_ATTRS.includes(a.name.toLowerCase()) && /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
      }
    }
  };
  const mount = (d) => {
    values = freeze(d.settings && typeof d.settings === "object" ? d.settings : {});
    const active = d.actif === true;
    if (!active) {
      const lock = document.createElement("meta");
      lock.httpEquiv = "Content-Security-Policy";
      lock.content = "script-src 'none'";
      document.head.appendChild(lock);
    }
    const style = document.createElement("style");
    style.textContent = typeof d.css === "string" ? d.css : "";
    document.head.appendChild(style);
    const tpl = document.createElement("template");
    tpl.innerHTML = typeof d.html === "string" ? d.html : "";
    if (!active) defuse(tpl.content);
    document.body.replaceChildren(tpl.content);
    if (!active) return;
    // Scripts du HTML recréés dans l'ordre (un <script> posé par innerHTML ne s'exécute pas), puis le JS en dernier.
    for (const old of [...document.body.querySelectorAll("script")]) {
      const s = document.createElement("script");
      s.textContent = old.textContent;
      old.replaceWith(s);
    }
    if (typeof d.js === "string" && d.js !== "") {
      const s = document.createElement("script");
      s.textContent = d.js;
      document.body.appendChild(s);
    }
  };
  window.addEventListener("message", (e) => {
    if (e.source !== parentWin) return;
    const d = e.data;
    if (!d || typeof d !== "object" || d.rb !== 1) return;
    if (d.type === "code" && !received) { received = true; mount(d); return; }
    if (d.type === "reglages" && received) {
      values = freeze(d.settings && typeof d.settings === "object" ? d.settings : {});
      for (const fn of listeners) { try { fn(values); } catch (err) { console.error(err); } }
    }
  });
  parentWin.postMessage({ rb: 1, type: "pret" }, "*");
})();
</script>
</body>
</html>
```

  L'amorce est le seul script de la page ; elle s'écrit avant le code de l'utilisateur et `roomboard` n'est pas
  réassignable.

**Tests rouges**

- `bloc.rs` (`#[cfg(test)]`) : `seul_chemin_servi` (`/autre.html`, `/`, `/bloc-hote.html/..` → 404) ;
  `entetes_du_bloc` (corps qui porte `BLOC_MARKER` → 200, `content-security-policy` commence par `sandbox allow-scripts; frame-ancestors tauri://localhost http://tauri.localhost; default-src 'none'`) ;
  `fichier_absent_404` (`None` → 404 **et** octets d'un `index.html` sans `BLOC_MARKER` → 404) ; `bloc_csp_meme_texte_que_ts` (lit `concat!(env!("CARGO_MANIFEST_DIR"), "/../../apps/web/src/web/bloc-csp.ts")`,
  extrait `BLOC_CSP`, égal à `bloc::BLOC_CSP`) ; `meta_de_la_page_hote_egale` (lit `apps/web/public/bloc-hote.html`, la
  `<meta http-equiv="Content-Security-Policy" content="…">` vaut `BLOC_CSP`).
- `bloc-csp.test.ts` : `blocHeaderCsp("'self'")` commence par `sandbox allow-scripts; frame-ancestors 'self'; ` ;
  `BLOC_CSP` ne contient ni `'unsafe-eval'`, ni `https:`, ni `*`, ni `allow-same-origin`.
- `coque-csp.test.sh` : ligne exacte `frame-src 'self' https: rbbloc: http://rbbloc.localhost` ; `script-src` inchangé.
- `controle-hors-ligne.test.sh` : `frame-src rbbloc:` admis, `img-src rbbloc:` refusé.
- `oi69-bloc-hote-navigateur.mjs` (Chromium, `serve({ headers: { "content-security-policy": coqueCsp() }, headersFor: (p) => p === "/bloc-hote.html" ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null })`),
  page d'essai injectée par `page.setContent` sur l'origine du banc puis navigation vers `index.html` :
  1. **`srcdoc` rouge (P1)** : un cadre `srcdoc` `sandbox="allow-scripts"` dont le script fait `parent.postMessage("vu","*")` : aucun message en 2 s, et un `securitypolicyviolation` ou un message de console CSP relevé.
  2. **poignée de main** : cadre `sandbox="allow-scripts"` vers `/bloc-hote.html` ; `pret` reçu avec `event.source === frame.contentWindow` ; envoi `{rb:1,type:"code",html:"<button id=b>0</button><script>document.title='h'</script>",css:"button{color:red}",js:"b.onclick=()=>b.textContent=+b.textContent+1",settings:{},actif:true}` ; clic dans le cadre → `1` ; **compteur de `load` = 1** après montage (DA-5).
  3. **pause** : même envoi avec `actif:false` et `html` qui porte `onclick`, `<a href="javascript:…">`,
     `<meta http-equiv="refresh" content="0;url=/espion">`, `<link rel="prefetch" href="/espion2">` et `<base href="/x/">` :
     clic sans effet, aucun `<script>`, `meta`, `link`, `base` ni attribut `on…` relevé dans `body` par `frame.evaluate`,
     **aucune requête** vers `/espion` ni `/espion2` (relevé `page.on("request")` pendant 3 s), compteur de `load` = 1.
  4. **origine opaque** : cadre **sans** attribut `sandbox` : `frame.evaluate(() => self.origin)` vaut `"null"`, `localStorage` lève.
  5. **cadrage hostile** : second `serve` (autre port) qui sert une page cadrant `http://127.0.0.1:<port1>/bloc-hote.html` : le cadre est bloqué (`frame-ancestors`, contenu absent, message de console relevé).
  6. **page ouverte seule** : `page.goto("/bloc-hote.html")` : aucun `pret` envoyé, `window.roomboard` absent.
  Sortie finale `OI69 bloc-hote : OK` ; sinon code 1. Ajouté à `scripts/verifier.sh` dans le bloc `--e2e`
  (`node scripts/essais/oi69-bloc-hote-navigateur.mjs`).

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 cargo test -p roomboard-shell -j 2 bloc 2>&1 | tail -20
cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 cargo check -p roomboard-desktop -j 2 2>&1 | tail -5
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/web/bloc-csp.test.ts 2>&1 | tail -8
cd /home/adminjd/.cache/tmp/oi69-clone && bash scripts/tests/coque-csp.test.sh; echo code=$?; bash scripts/tests/controle-hors-ligne.test.sh 2>&1 | tail -5; echo code=$?
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/oi69-bloc-hote-navigateur.mjs' 2>&1 | tail -15
```

Motif : `test result: ok. N passed` avec N ≥ 5 et `bloc_csp_meme_texte_que_ts` nommé (`cargo test … -- --list` au
besoin) ; `cargo check` sans `error[` (nom exact du paquet de la coque à lire dans `apps/desktop/src-tauri/Cargo.toml`) ;
`Tests  N passed` ≥ 2 ; deux `code=0` ; `OI69 bloc-hote : OK`.

**Contraintes (recopiées)**

- Aucune CSP de l'application ouverte au-delà de `frame-src 'self' https: rbbloc: http://rbbloc.localhost` ; `script-src`
  inchangé.
- Bloc de code : `sandbox="allow-scripts"` seul.
- Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- Build Rust : `flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 cargo … -j 2` ; aucun `tauri build`.
- Essais navigateur : jamais `verifier.sh --e2e` sous un `flock` hérité ; aucun réseau réel.
- Vocabulaire : chaînes non montrées (CSP, nom de fichier, balises) avec dispense `// vocabulaire : <raison>` ; rien dans
  `vocabulaire-dette.json`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucune commande ajoutée à `generate_handler!` ; aucune permission neuve dans `capabilities/` (texte de
description seulement : « schéma rbbloc : page hôte du bloc de code, un seul chemin, aucune commande ») ; aucun autre
chemin servi par `rbbloc` ; pas de `allow-same-origin` ; pas de `srcdoc` dans le code livré.

**Build web :** T3 tourne en paire avec T4 ou T10 dans le même clone ; lancer `pnpm --filter @roomboard/web build` (et
l'essai) seulement après le dernier commit de l'autre tâche de la paire (le build lit tout `apps/web/src`).

**Terminé :** six points de l'essai verts, tests Rust et TS verts, `coqueCsp()` inchangé pour tout autre chemin.

**Étapes :** (1) `bloc-csp.ts` + test ; (2) `bloc.rs` tests rouges puis code, `lib.rs` ; (3) `main.rs`, `cargo check` ;
(4) CSP coque, `coque-csp.test.sh`, `controle-hors-ligne` ; (5) `bloc-hote.html` ; (6) `commun.mjs` (`headersFor`,
`blocCsp`) ; (7) essai, point 1 d'abord (rouge attendu avec `srcdoc`) ; (8) ligne `verifier.sh` ; (9) preuve, commits.

---

### Tâche T4 — Pose, collage, feuille « Page web », sélection, barre d'objet, pot exclu, carte
<a id="tache-t4"></a>

**Objectif :** poser une page web (feuille au doigt, collage au clavier), la reconnaître à la sélection, lui donner ses
actions et lui retirer « Image » et le pot (décisions 1, 3 à 8, 10, 11, 18, 32, 33).

**Fichiers :** voir la table (ligne T4) ; `board-session.ts` seulement pour créer l'index et le passer au moteur.

**Interfaces**

- Consomme (T1) : `readWebInput`, `MSG_VIDE`, `DEFAULT_W`, `DEFAULT_H`, `encodeWeb`, `withPngText`, `WEB_KEY`,
  `PAGE_ASSET_NAME`, `CODE_ASSET_NAME`, `markOf`, `isTrusted`, `sharedSecret`, `createWebIndex`, `WebIndex`, `WebEntry`.
- Réutilise : `apps/web/src/core/asset-store.ts:17` — `assets.put(blob: Blob): Promise<AssetId>`.
- Réutilise : `apps/web/src/engine/engine.ts:297-299` — `runAll([AddImage, …])` et `runAll([Delete, AddImage, Restack])`.
- Réutilise : `apps/web/src/platform/png-encode.ts:78` — `encodePng(w, h, 4, rgba)`.
- Réutilise : `apps/web/src/platform/paste.ts:34-63` — `PasteSink.pasteWeb(text: string): Promise<boolean>` ; `pastedWeb(e: PasteEventLike): string | null` (étendre).
- Réutilise : `apps/web/src/app/workspace.ts:876` — port `parseHtml` (pour `readWebInput`).
- Réutilise : `apps/web/src/platform/files.ts:145` — `ShellPort.openLink(url)`.
- Réutilise : `apps/web/src/engine/engine.ts:879` ; `ui/item-state.ts:49` ; `app/toolbar-host.ts:13` — `selectionWeb: { id: string; type: "page" | "code"; trusted: boolean } | null` ; `SelectionAction` += `"edit-block" | "open-page"` (étendre).
- Réutilise : `apps/web/src/ui/object-bar.ts:19`, `:49` — entrées `edit-block`, `open-page` dans `OBJECT_ACTIONS` et `SHOWN` (étendre).
- Réutilise : `apps/web/src/toolbar.ts` (catalogue, `ACTION_REQUIRES:634`) — actions `web-page`, `code-block` (étendre).
- Réutilise : `apps/web/src/engine/fill-target.ts:88-95` — `fillCommand` : élément web traité comme un cadre, par un seul prédicat `isWebElement` (étendre ; constat `fill-target.ts:90`).
- Réutilise : `apps/web/src/engine/render/canvas2d.ts:187` — aspect de `paintPlaceholder` recopié pour la carte.
- Produit (`web-card.ts`) : `cardLayout(c: WebContent, w: number, h: number): CardLayout` (pur : libellé « Page web » ou
  « Bloc de code », titre, adresse raccourcie à 60 caractères, couleurs des jetons) ; `drawWebCard(c: WebContent, w: number, h: number): Promise<Uint8Array>`
  (canvas → `getImageData` → `encodePng`, plus grand côté ≤ 1280 px).
- Produit (`web-place.ts`) :

```ts
export interface WebPlaceDeps {
  readonly assets: Pick<AssetStore, "put">;
  runAll(cmds: readonly Command[]): readonly string[];      // ids créés, une étape d'annulation
  element(id: string): ImageElement | null;                 // boîte, matrice, page, rang
  rank(id: string): number;                                  // rang dans la page, pour Restack
  secret(): Promise<CryptoKey>;
  card(c: WebContent, w: number, h: number): Promise<Uint8Array>;
}
/** PNG porteur : carte + iTXt `roomboard-web` ; nom `page-web.png` ou `bloc-de-code.png`. */
export function webAssetBlob(d: WebPlaceDeps, c: WebContent, w: number, h: number): Promise<{ blob: Blob; name: string }>;
/** Pose marquée (contenu créé ici), `look.link` = url pour une page ; id posé ou null. */
export function placeWeb(d: WebPlaceDeps, page: string, c: WebContent, matrix: Matrix, w: number, h: number): Promise<string | null>;
/** Nouvel asset, `Delete` + `AddImage` + `Restack` au même rang, une étape (décision 5) ; jamais `Fill` d'image.
 *  `trust: "marquer"` réécrit la marque (contenu sûr, ou « Activer ») ; `"garder"` recopie l'ancienne marque telle quelle. */
export function replaceWeb(d: WebPlaceDeps, id: string, c: WebContent, trust: "marquer" | "garder"): Promise<string | null>;
```

  `look.link` : par la commande de style existante qui écrit `look.link` (chercher `link` dans `core/api.ts` et
  `engine.ts` ; règle `validLink`).
- Produit (`paste.ts`) : `pastedWeb(e)` rend le texte (`text/plain`, sinon `text/html`) s'il contient `<iframe` ou n'est
  qu'une adresse `http(s)://` sans blanc ; `null` sur cible éditable. Ordre de `handlePaste` (décision 10) : objets →
  `<table>` → **code d'intégration** → **adresse seule si `files.length === 0`** → texte à tabulations → images. Un
  `pasteWeb` qui rend `false` se replie sur les images jointes.
- Produit (`workspace.ts`) : `pasteWeb(text)` : `readWebInput(text, parseHtml)` ; page → `placeWeb` au centre de la vue,
  taille `w ?? DEFAULT_W` × `h ?? DEFAULT_H` ; refus → message (canal d'erreur existant du collage de tableau) ; `null` →
  `false`. `openWebPage(id)` → `ShellPort.openLink(url)`.
- Produit (`engine.ts`) : `EngineDeps.web?: Pick<WebIndex, "peek" | "load" | "onChange">` ; `selectionWeb` calculé par
  `peek` (sur `undefined` : `load` puis nouvel état) ; `selectionImage` vaut `null` pour une image web.
- Produit (`board-session.ts`) : `const webIndex = createWebIndex({ blob: (id) => assets.get(id), secret: sharedSecret })`
  passé à `createEngine({ …, web: webIndex })` ; exposé sur la séance (`session.webIndex`) pour T5.
- Produit (`WebPageSheet.tsx`) : feuille « Page web » : champ « Adresse ou code d'intégration », bouton « Coller »
  (`navigator.clipboard.readText`, absent : le bouton se cache), bouton « Poser » ; Entrée = Poser, Échap = Annuler ;
  `null` → `MSG_VIDE` ; refus → son message ; focus rendu au tableau à la fermeture.
- Actions : `web-page` (icône `globe`, libellé « Page web ») ouvre la feuille ; `code-block` (icône `code-xml`, « Bloc de
  code ») ouvre l'éditeur (T8 ; d'ici là, l'action est déclarée mais son panneau est un emplacement vide, sans libellé
  montré). Barre d'objet : « Ouvrir dans le navigateur » (`open-page`, page) ; « Modifier » (`edit-block`, bloc) ; « Image »
  masquée pour `selectionWeb !== null`.

**Tests rouges**

- `paste.test.ts` (effet de bord 1) : « adresse seule → pasteWeb » ; « adresse et image jointe → image » ; « code
  d'intégration et image jointe → pasteWeb puis repli si false » ; « texte ordinaire ignoré » ; « `<table>` passe avant le
  code d'intégration » ; « cible éditable : null ».
- `web-place.test.ts` : « placeWeb : un AddImage, nom page-web.png, iTXt relu égal, marque vérifiée » ; « look.link =
  url » ; « replaceWeb : Delete, AddImage, Restack au même rang, une seule étape » ; « replaceWeb garder : marque recopiée,
  non vérifiée » ; « aucune commande Fill ».
- `engine.test.ts` : « selectionWeb rempli et selectionImage nul sur une image web » ; « image ordinaire inchangée ».
- `object-bar.test.ts` (effet de bord 3) : « image web : pas d'Image, Ouvrir dans le navigateur (page), Modifier (bloc) » ;
  « image ordinaire : Image présente ».
- `fill-target.test.ts` (effet de bord 3) : « pot sur une image web → contour seulement, jamais ImageFillAt ».
- `WebPageSheet.test.tsx` : « Entrée pose », « Échap ferme », « `<div>bonjour</div>` → MSG_VIDE, rien de posé » (S2),
  « code sans https → MSG_CODE », « cibles ≥ 48 px (classe qui porte `--rb-btn-m`) ».
- `web-card.test.ts` : `cardLayout` (libellés, adresse raccourcie).

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/platform/paste.test.ts src/web/web-place.test.ts src/web/web-card.test.ts src/engine/engine.test.ts src/ui/object-bar.test.ts src/engine/fill-target.test.ts src/ui/WebPageSheet.test.tsx src/vocabulaire.test.ts 2>&1 | tail -20
```

Puis, une fois, les essais à garder verts : `node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && for e in c10b-tableau c2-image c5-image c6b-pot-image; do node scripts/essais/$e-navigateur.mjs || exit 1; done' 2>&1 | tail -20`.

Motif : `Test Files  8 passed`, `Tests  N passed` avec « adresse seule → pasteWeb » nommé ; aucun `FAIL ` ; les quatre
essais finissent en code 0.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : cibles ≥ 48 px (`var(--rb-btn-m)`, jamais le littéral), évènements de pointeur ; chaque
  geste a son équivalent clavier (DA-10 : feuille Entrée/Échap, Ctrl+V sur le tableau).
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul dans un texte montré ; dispense `// vocabulaire :` pour le
  non montré.
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Barres touchées par les données des outils seulement (catalogue `toolbar.ts`, profils `toolbar-profiles.ts`), jamais
  leur mise en page.
- Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés `npx vitest run <fichier>` dans `apps/web` ; suites par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucune commande neuve du cœur ; aucun `Fill` sur une image web ; le code d'intégration n'est jamais
inséré ; pas de troisième copie du Blob (constat `workspace.ts:151`) ; pas de calque ni de cadre vivant (T5).

**Terminé :** preuve verte ; une page posée par la feuille ou par Ctrl+V apparaît en carte, sélectionnable, avec ses
actions.

**Étapes :** (1) `web-card` ; (2) `web-place` (tests rouges, code) ; (3) `paste.ts` ; (4) `workspace.pasteWeb`,
`openWebPage` ; (5) index dans `board-session`, `selectionWeb` dans le moteur, `item-state`, `toolbar-host` ;
(6) `object-bar`, `fill-target` ; (7) actions de barre, `WebPageSheet`, `App.tsx`, `web.css` ; (8) preuve, commits.

---

### Tâche T5 — Calque des cadres de page web
<a id="tache-t5"></a>

**Objectif :** cadres vivants des pages web, placés selon la caméra, avec bande, repos et usage, sélection masquée,
onglet et page masqués, hors ligne, délai, sites qui refusent, page venue d'ailleurs en carte, oracle (décisions 12 à 17,
38, 39 ; DA-4).

**Fichiers :** `apps/web/src/app/web-frames.ts` (neuf) et son test, `apps/web/src/app/board-session.ts`, `apps/web/src/ui/rb.css`.

**Interfaces**

- Consomme (T1) : `WebIndex`, `WebEntry`, `siteVerdict`, `markOf`, `sharedSecret` ; (T4) `session.webIndex`, `replaceWeb`,
  `openWebPage`.
- Réutilise : `apps/web/src/app/text-editor.ts:120` — `cssMatrix(camera, matrix)`.
- Réutilise : `apps/web/src/platform/files.ts:145` — `ShellPort.openLink(url)` (par `openWebPage`).
- Produit :

```ts
export type FrameState = "cadre" | "carte" | "hors-ligne" | "ne-repond-pas" | "masque" | "attente";
export interface WebFramesDeps {
  readonly stage: HTMLElement;                       // #stage
  readonly index: WebIndex;
  camera(): Camera;
  visible(): readonly { id: string; assetId: string; assetName: string; matrix: Matrix; w: number; h: number }[]; // images de la page montrée
  selection(): readonly string[];
  replace(id: string, c: WebContent, trust: "marquer" | "garder"): Promise<unknown>;
  open(url: string): void;
  select(id: string): void;
  menu(id: string, at: { x: number; y: number }): void;
  edit(id: string): void;                             // branché par T8
  online(): boolean;                                   // navigator.onLine
  timers?: { set(fn: () => void, ms: number): number; clear(h: number): void };
  blocHostUrl: string;                                 // T7
}
export interface WebFrames { sync(): void; hide(): void; show(): void; dispose(): void; activate(id: string): void; rest(): void }
export function createWebFrames(deps: WebFramesDeps): WebFrames;
export const MAX_LIVE = 6;      // H2-2
export const LOAD_TIMEOUT_MS = 10_000; // H2-4
export function blocHostUrlFor(g: typeof globalThis): string; // coque : convertFileSrc("bloc-hote.html", "rbbloc") ; sinon new URL("bloc-hote.html", location.href)
```

- Calque : `<div class="rb-web-host">` dans `#stage`, au-dessus des canvas, `pointer-events:none` ; cadres et bandes
  `pointer-events:auto` seulement quand ils sont actifs (bande toujours). Cadre de page : attributs exacts
  `sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"`,
  `allow="fullscreen; picture-in-picture; encrypted-media; autoplay"`, `referrerpolicy="strict-origin-when-cross-origin"`,
  `loading="eager"`, `title=<titre>` (décision 15).
- Bande (48 px, au-dessus de la boîte, `role="toolbar"`) : poignée `grip-horizontal` (glisser = déplacer, capture de
  pointeur), titre (bouton : toucher = sélectionner ; appui long 500 ms ou Maj+F10/Menu = `menu` ; double toucher =
  `edit` pour un bloc), « Ouvrir dans le navigateur », « Utiliser la page », « Afficher la carte » / « Afficher la page »
  (page à marque fausse : `replace(id, c, "marquer")`, décision 25). Jamais imprimée (`@media print { display:none }`).
- États : marque fausse → `carte`, **aucune requête** vers l'adresse ; `card:true` ou `siteVerdict === "refuse"` →
  `carte` ; hors ligne (`online()` faux ou évènement `offline`) → `hors-ligne` + « Pas de connexion », remonté sur `online` ;
  pas de `load` en 10 s → `ne-repond-pas` (« La page ne répond pas ») ; sélectionné → `visibility:hidden` (rien
  rechargé) ; plus de 6 vivants → carte et bouton « Afficher ».
- Repos et usage (décision 38) : repos par défaut ; « Utiliser la page » rend actif ; toucher hors du cadre, Échap
  (focus sur la bande), changement de page ou d'onglet → repos ; cadre juste posé actif.
- Oracle : `#stage[data-web]` = JSON `[{ id, type, state, active, result? }]` trié par id.
- `board-session.ts` : crée le calque (`createWebFrames`), `sync` à chaque rendu de caméra et changement de document,
  `hide()` au masquage d'onglet (`board-session.ts:915`), `show()` au retour, `dispose` à la fermeture.

**Tests rouges (`web-frames.test.ts`, jsdom, minuteries injectées)**

« monte un cadre par page web visible, attributs exacts de la décision 15 » ; « image ordinaire : rien » ; « marque
fausse : carte, aucun cadre créé, aucune adresse posée en `src` » ; « Afficher la page → replace marquer » ;
« card:true → carte » ; « site qui refuse → carte » ; « sans load en 10 s → ne-repond-pas » ; « offline → hors-ligne, online → remonté » ;
« sélection → visibility hidden, même élément (pas de rechargement) » ; « hide démonte, show remonte » ; « 7 pages → 6 cadres
+ Afficher » ; « repos : pointer-events none ; Utiliser la page : auto ; pointerdown hors du cadre : repos » ; « Échap
sur la bande : repos, focus au tableau » ; « appui long sur le titre → menu » ; « oracle data-web à jour » ; « bande :
boutons ≥ 48 px (`--rb-btn-m`) ».

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/app/web-frames.test.ts src/engine/zone-s6-banc.test.ts src/vocabulaire.test.ts 2>&1 | tail -20
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/s2-navigateur.mjs && node scripts/essais/fichiers-navigateur.mjs && node scripts/essais/c14-media-navigateur.mjs' 2>&1 | tail -20
```

Motif : `Tests  N passed` avec N ≥ 16 (`web-frames.test.ts` ≥ 14) ; essais en code 0 (effet de bord 5 : `s2-navigateur.mjs`
rejoue le tracé avec le calque présent et vide).

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : cibles ≥ 48 px (`var(--rb-btn-m)`, jamais le littéral, constat `rb.css:203`), appui long
  et évènements de pointeur (capture) ; chaque geste a son équivalent clavier (DA-10).
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul dans un texte montré ; dispense `// vocabulaire :` pour les
  attributs et sélecteurs.
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Aucune CSP de l'application ouverte au-delà de `frame-src 'self' https: rbbloc: http://rbbloc.localhost`.
- Aucun seuil ni délai relevé (10 s et 6 cadres sont les valeurs du cadrage), aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés `npx vitest run <fichier>` dans `apps/web` ; suites par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** pas de `allow-popups` ni `allow-top-navigation` ; pas de capture du doigt au repos ; pas de cadre de bloc
(T7) ; aucune requête vers l'adresse d'une page à marque fausse.

**Terminé :** preuve verte ; une page posée en T4 s'affiche vivante dans le banc.

**Étapes :** (1) tests rouges ; (2) calque et placement (`cssMatrix`) ; (3) bande, gestes, clavier ; (4) états et
minuteries ; (5) oracle ; (6) branchement `board-session` ; (7) `rb.css` ; (8) preuve, commits.

---

### Tâche T6 — Essai navigateur S1, S2
<a id="tache-t6"></a>

**Objectif :** prouver S1 et S2 de bout en bout dans Chromium, sans réseau réel (décision 37).

**Fichiers :** `scripts/essais/oi69-integration-navigateur.mjs` (neuf), `scripts/verifier.sh` (une ligne dans `--e2e`).

**Interfaces**

- Réutilise : `scripts/essais/commun.mjs` — `serve({ headers: { "content-security-policy": coqueCsp() }, headersFor })`, `blocCsp()`, `TAB`.
- Consomme : oracle `#stage[data-web]` (T5) ; libellés de T4 et T5.
- Produit : script à drapeaux `--s1 --s2 --s3 --s4 --s5 --p4a --p4b` (sans drapeau : tous ceux écrits) ; chaque scénario
  imprime `S<n> : OK` ; échec → message et code 1. `page.route("https://exemple.test/**")` sert une page simple ;
  `page.route("https://refuse.test/**")` sert `X-Frame-Options: DENY` ; `https://lent.test/**` ne répond jamais (route
  suspendue) ; l'essai déclare `refuse.test` refusant en posant la clé de données d'essai prévue par T5 (si T5 n'en offre
  pas : `card:true` par « Afficher la carte », écrit en écart dans le rapport).

**Tests (S1, S2 du cadrage, tels quels)**

- S1 : « Page web » au doigt (`page.touchscreen.tap`), coller `https://exemple.test/`, « Poser » → `data-web` état `cadre` ;
  glisser la poignée → matrice déplacée ; enregistrer, fermer, rouvrir → même place, même taille, même `url` ; autre onglet
  puis retour → démonté (`data-web` vide) puis remonté ; au repos, pincement (`gestes.mjs`) sur le cadre → zoom du tableau
  changé ; clavier : Ctrl+V de l'adresse, Tab jusqu'au titre, Entrée, flèches → déplacé.
- S2 : collage du code exact de S2 → boîte 640 × 360, `url` = `https://www.youtube-nocookie.com/embed/abc123?start=5`,
  aucun `dialog` Playwright reçu ; `<div>bonjour</div>` dans la feuille → `MSG_VIDE` affiché, aucun élément ajouté ;
  `https://refuse.test/` → état `carte`, jamais `cadre` vide ; `https://lent.test/` → `ne-repond-pas` après le délai
  (attente réelle de 10 s + marge, aucun délai raccourci).

**Commande de preuve bornée**

```bash
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/oi69-integration-navigateur.mjs --s1 --s2' 2>&1 | tail -20
```

Motif : `S1 : OK` et `S2 : OK`, code 0.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : chaque scénario rejoué au doigt puis au clavier.
- Essais navigateur : jamais `verifier.sh --e2e` sous un `flock` hérité ; l'e2e attend seul sa place ; aucun réseau réel,
  sites simulés par `page.route`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** pas de capture d'écran réécrite ; pas de seconde copie de `coqueCsp`.

**Build web :** T6 tourne en paire avec T7 ; lancer le build web et l'essai seulement après le dernier commit de T7.

**Terminé :** `S1 : OK`, `S2 : OK` ; ligne `node scripts/essais/oi69-integration-navigateur.mjs` dans le bloc `--e2e`.

**Étapes :** (1) squelette et routes ; (2) S1 au doigt puis au clavier ; (3) S2 ; (4) ligne `verifier.sh` ; (5) preuve, commit.

---

### Tâche T7 — Pont du bloc
<a id="tache-t7"></a>

**Objectif :** monter les blocs de code dans le calque et tenir leur canal `postMessage` (décisions 20, 25 à 28 ; DA-2,
DA-5, DA-6 ; écart 5). Subagent `concepteur-critique`.

**Patron à ne pas reprendre :** un écouteur `message` global qui filtre par `event.origin` (l'origine est `"null"` pour
tout bloc, et pour tout autre cadre opaque) ou qui fait confiance à `data.type` seul. Le filtre est
`event.source === frame.contentWindow`, objet simple, clés fermées. Ne pas envoyer le code au `load` (course avec
l'amorce) : seulement après `pret`. Chemin de référence de la poignée de main côté cadre :
`apps/web/public/bloc-hote.html` (amorce de T3).

**Fichiers :** `apps/web/src/web/bloc-bridge.ts` (neuf) et son test ; `apps/web/src/app/web-frames.ts` et son test.

**Interfaces**

- Consomme (T1) : `CodeBlock`, `settingValues`, `decodeWeb`, `isTrusted`, `markOf` ; (T3) `BLOC_HOST_PATH`,
  `blocHostUrlFor` (T5) ; (T5) `WebFramesDeps.replace`, oracle.
- Produit (`bloc-bridge.ts`), filtres en code exact :

```ts
export type FinResult = { readonly score?: number; readonly total?: number; readonly elements?: number };
/** DA-6 : objet simple, clés `rb`, `type`, `score`, `total`, `elements` seulement ; nombres finis bornés. */
export function readFin(data: unknown): FinResult | null {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return null;
  if (Object.getPrototypeOf(data) !== Object.prototype) return null;
  const o = data as Record<string, unknown>;
  if (o.rb !== 1 || o.type !== "fin") return null;
  const out: { score?: number; total?: number; elements?: number } = {};
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (k === "rb" || k === "type") continue;
    if (k === "score") {
      if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1e6) return null;
      out.score = v;
    } else if (k === "total" || k === "elements") {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 1e6) return null;
      out[k] = v;
    } else return null;
  }
  return out;
}
export const isPret = (data: unknown): boolean =>
  data !== null && typeof data === "object" && !Array.isArray(data) && (data as Record<string, unknown>).rb === 1 && (data as Record<string, unknown>).type === "pret" && Object.keys(data).length === 2;

export interface BlocBridgeOptions {
  readonly block: CodeBlock;
  readonly active: boolean;                 // marque sûre et non arrêté
  readonly win: Pick<Window, "addEventListener" | "removeEventListener">; // fenêtre de l'application
  onResult(r: FinResult): void;
  onStopped(reason: "navigation"): void;
  now?: () => number;                        // fenêtre d'un message par seconde
}
export interface BlocBridge {
  readonly state: "attente" | "envoye" | "arrete";
  sendSettings(values: Record<string, SettingValue>): void; // seulement en "envoye"
  dispose(): void;
}
export function createBlocBridge(frame: HTMLIFrameElement, opts: BlocBridgeOptions): BlocBridge;
```

  Règles de `createBlocBridge` : écoute `message` sur `opts.win` ; ignore tout `e.source !== frame.contentWindow` ; `pret`
  accepté une fois → `frame.contentWindow.postMessage({ rb: 1, type: "code", html, css, js: active ? js : "", actif: active, settings: settingValues(block) }, "*")` ;
  le code n'est envoyé qu'une fois **`pret` reçu et premier `load` vu** (l'un ou l'autre peut arriver d'abord) ;
  **tout `load` après le premier** → état `arrete`, `onStopped("navigation")`, plus aucun `postMessage` ; `fin` via `readFin`, au plus un par seconde (`now`), le reste ignoré ; tout autre message ignoré.
- Produit (`web-frames.ts`) : cadre de bloc `sandbox="allow-scripts"` (seul jeton), `src = blocHostUrl`, aucun `allow` ;
  états de bloc ajoutés : `pause` (marque fausse : « Scripts en pause », bouton « Activer les scripts de ce bloc » →
  avertissement puis `replace(id, c, "marquer")`), `actif`, `arrete` (« Arrêter » : cadre recréé, code renvoyé sans JS,
  « Scripts arrêtés », « Relancer »), `navigation` (« Ce bloc a voulu changer de page : arrêté ») : le cadre est vidé (`src = "about:blank"`) puis
  retiré du calque, la carte s'affiche avec « Relancer » ; `lastResult(id)` en
  séance, affiché « Score : 7 / 10 » dans la bande, lu par l'oracle (`result`) ; rien d'écrit dans le document ; état de
  séance gardé au masquage d'onglet (décision 39). Bloc hors ligne dans le navigateur : monté seulement si `online()` ;
  sinon carte et « Pas de connexion » (H1-11) ; déjà monté : il continue.

**Tests rouges**

- `bloc-bridge.test.ts` (faux cadre : `contentWindow` espion, évènements `load` déclenchés à la main) : « rien envoyé
  avant pret » ; « pret d'une autre source ignoré » ; « pret avant le premier load : rien envoyé ; au load, un seul message code, cible `*`, vers ce contentWindow » ;
  « load puis pret : un seul envoi au pret » ;
  « second pret ignoré » ; « inactif : js vide et actif false » ; « second load → arrete, onStopped, plus aucun envoi
  (sendSettings muet) » ; « readFin accepte {rb:1,type:"fin",score:3,total:5} » ; « readFin refuse 1e309 » ; « refuse
  score 1e6+1 » ; « refuse total 2.5 » ; « refuse clé en plus » ; « refuse un tableau » ; « refuse un objet à prototype
  null » ; « 1 000 fin en une seconde → un seul onResult » ; « fin d'une autre source ignorée » ; « {type:"run"} ignoré » ;
  « dispose retire l'écouteur ».
- `web-frames.test.ts` : « bloc : sandbox vaut exactement allow-scripts » ; « marque fausse → pause, bouton Activer » ;
  « Activer → replace marquer » ; « Arrêter → cadre recréé, actif false » ; « Relancer → actif true » ; « navigation →
  état navigation et message » ; « navigation → plus de cadre dans le calque, carte et Relancer » ; « Score : 3 / 5 dans la bande et l'oracle » ; « résultat gardé après hide/show ».

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/web/bloc-bridge.test.ts src/app/web-frames.test.ts src/vocabulaire.test.ts 2>&1 | tail -20
```

Motif : `Test Files  3 passed`, `bloc-bridge.test.ts` ≥ 16 tests dont `readFin refuse 1e309`, aucun `FAIL `.

**Contraintes (recopiées)**

- Bloc de code : `sandbox="allow-scripts"` seul.
- Aucune CSP de l'application ouverte au-delà de `frame-src 'self' https: rbbloc: http://rbbloc.localhost` ; `script-src`
  inchangé.
- Tactile d'abord puis clavier : boutons de la bande ≥ 48 px (`var(--rb-btn-m)`), Tab + Entrée pour chacun.
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul dans un texte montré.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés `npx vitest run <fichier>` dans `apps/web`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucun filtre par `event.origin` seul ; aucun message du bloc rejoué comme commande ; aucun résultat écrit
dans le document ; `allow-same-origin`, `allow-popups`, `allow-forms`, `allow-modals` jamais posés.

**Terminé :** preuve verte (le comptage au toucher est prouvé par S3, en T9).

**Étapes :** (1) `readFin`, `isPret` (tests rouges puis code) ; (2) `createBlocBridge` ; (3) états de bloc dans
`web-frames` ; (4) preuve, commits.

---

### Tâche T8 — Éditeur du bloc, « Modifier »
<a id="tache-t8"></a>

**Objectif :** écrire, prévisualiser, poser et modifier un bloc de code, sans contourner la pause (décisions 29, 30, 25 ;
DA-7).

**Fichiers :** `apps/web/src/ui/CodeBlockEditor.tsx` (neuf) et son test, `apps/web/src/ui/web.css`, `apps/web/src/ui/App.tsx`,
`apps/web/src/app/workspace.ts`.

**Interfaces**

- Consomme : `CodeBlock`, `encodeWeb`, `decodeWeb` (T1) ; `placeWeb`, `replaceWeb` (T4) ; `createBlocBridge` (T7) ;
  `WebFramesDeps.edit` (T5) ; action `code-block` et `edit-block` (T4).
- Réutilise : `apps/web/src/engine/engine.ts:297-299` — `runAll([Delete, AddImage, Restack])` (par `replaceWeb`).
- Produit (`CodeBlockEditor.tsx`) :

```ts
export interface CodeBlockEditorProps {
  readonly initial: CodeBlock | null;      // null : nouveau bloc
  readonly trusted: boolean;               // marque vérifiée
  readonly blocHostUrl: string;
  onPlace(b: CodeBlock): void;             // nouveau : « Poser »
  onSave(b: CodeBlock, trust: "marquer" | "garder"): void; // « Enregistrer »
  onCancel(): void;
}
```

  Feuille plein écran : zones « Structure — HTML », « Apparence — CSS », « Comportement — JavaScript », « Réglages »
  (JSON vérifié par `decodeWeb` sur un bloc d'essai ; une erreur par message clair, ex. « Réglage 2 : le nom doit faire
  1 à 40 lettres ou chiffres. ») ; `spellcheck=false`, `autocapitalize=off`, police à chasse fixe ; aperçu par la même
  page hôte, recréé 400 ms après la dernière frappe, actif seulement si `trusted || initial === null` ou après « Activer
  les scripts de ce bloc » dans l'éditeur ; « Poser » / « Enregistrer » et « Annuler » ; Ctrl+Entrée = Poser ou
  Enregistrer ; Échap = Annuler (confirmation si changé) ; bornes de la décision 31 affichées en erreur avant écriture.
  `trust` de `onSave` : `"marquer"` si `trusted` ou « Activer » touché, sinon `"garder"`.
- `workspace.ts` : `placeCodeBlock(b)` (centre de la vue, 640 × 400), `saveCodeBlock(id, b, trust)` (`replaceWeb`) ;
  `App.tsx` : ouvre l'éditeur sur `code-block`, `edit-block` et le double toucher de la bande.

**Tests rouges (`CodeBlockEditor.test.tsx`)**

« quatre zones avec leurs libellés » ; « Ctrl+Entrée pose » ; « Échap après changement demande confirmation » ;
« Réglages JSON invalide : message, Poser refusé » ; « html+css+js > 256 Kio : message, Poser refusé » ; « bloc en
pause : aperçu sans JS (message code avec actif false) » ; « bloc en pause : Enregistrer → trust garder » (S4) ;
« Activer dans l'éditeur → aperçu actif, Enregistrer → trust marquer » ; « aperçu recréé une fois 400 ms après la
dernière frappe (minuteries simulées) » ; « zones spellcheck false ».

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/ui/CodeBlockEditor.test.tsx src/vocabulaire.test.ts 2>&1 | tail -20
```

Motif : `Test Files  2 passed`, `CodeBlockEditor.test.tsx` ≥ 8 tests dont « bloc en pause : Enregistrer → trust garder ».

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : cibles ≥ 48 px (`var(--rb-btn-m)`), chaque geste a sa touche (Ctrl+Entrée, Échap).
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul (« Structure — HTML » est le libellé du cadrage).
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Bloc de code : `sandbox="allow-scripts"` seul (aperçu compris).
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés `npx vitest run <fichier>` dans `apps/web`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucun `srcdoc` pour l'aperçu ; aperçu d'un bloc en pause par la même amorce (`actif:false` : ni
script, ni `meta`, `link`, `base`) et test « aperçu en pause : `<meta http-equiv=refresh>` retiré, aucune navigation » ; aucune marque écrite pour un bloc en pause sans « Activer » ; pas de
formulaire de réglages par type (chapitre 16).

**Terminé :** preuve verte ; un bloc se pose et se modifie dans le banc.

**Étapes :** (1) tests rouges ; (2) composant ; (3) `workspace` ; (4) `App.tsx` ; (5) `web.css` ; (6) preuve, commits.

---

### Tâche T9 — Essai S3, S4, fabrique du fichier piégé
<a id="tache-t9"></a>

**Objectif :** prouver S3 et S4 tels qu'écrits au cadrage (DA-2 de bout en bout).

**Fichiers :** `scripts/essais/oi69-integration-navigateur.mjs`, `scripts/essais/fabriques/web.mjs`, `scripts/essais/fabriques/web.d.mts`.

**Interfaces**

- Réutilise : `scripts/essais/fabriques/images.mjs` (patron des fabriques et de leur `.d.mts`) ; `commun.mjs`.
- Produit (`fabriques/web.mjs`) : `webPng({ content, w, h }): Uint8Array` (PNG + `iTXt` `roomboard-web`, écrit en JS
  dans la fabrique, sans importer le TS) ; `boardWithWeb(items): Uint8Array` (`.roomboard` d'essai, patron des fabriques
  existantes) ; marque fausse = 64 `0`.

**Tests (S3, S4 du cadrage, tels quels)**

- S3 : « Bloc de code » → trois zones remplies (bouton, couleur, compteur) ; l'aperçu suit ; « Poser » ; toucher →
  compteur à 1 ; `roomboard.finDePartie({ score: 3, total: 5 })` → bande « Score : 3 / 5 » et `data-web[].result` ;
  « Arrêter » → le compteur ne répond plus ; « Relancer » → il repart ; enregistrer, rouvrir → même code, actif ;
  `context.setOffline(true)` → le bloc monté compte toujours.
- S4 : fichier de `boardWithWeb` à marque fausse → « Scripts en pause » ; « Activer les scripts de ce bloc » ; puis par
  `frame.evaluate` chaque tentative échoue : `parent.document`, `top.location = …`, `localStorage`, `fetch` vers le banc,
  `__TAURI_INTERNALS__`, `window.open`, envoi de formulaire, image distante, 1 000 messages `{rb:1,type:"fin",score:1e309}`
  et `{type:"run"}` ; côté application : `doc.version` inchangée, aucune `popup`, aucune requête au banc hors des fichiers
  de l'application (relevé `page.on("request")`), `localStorage["roomboard.bloc.secret"]` inchangé, au plus un résultat
  borné ; second bloc `location = "https://exemple.test/?x"` → « arrêté » ; troisième en boucle sans fin → « Arrêter »
  répond en moins de 2 s, sinon impression `H1-3 mesurée : <ms>` (limite consignée, pas un vert maquillé) ; ce bloc dans
  l'éditeur : aperçu sans JS, « Enregistrer » garde la marque fausse ; page web à marque fausse : carte, aucune requête
  vers son adresse avant « Afficher la page » ; avant « Activer », le bloc piégé porte
  `<meta http-equiv="refresh" content="0;url=/espion">` : aucune requête vers `/espion`, aucun `load` de plus ;
  tentative `new RTCPeerConnection()` relevée et imprimée (limite écrite, refus non exigé).

**Commande de preuve bornée**

```bash
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/oi69-integration-navigateur.mjs --s3 --s4' 2>&1 | tail -25
```

Motif : `S3 : OK`, `S4 : OK` (ou `S4 : OK` précédé de `H1-3 mesurée : …`), code 0.

**Contraintes (recopiées)**

- Essais navigateur : jamais `verifier.sh --e2e` sous un `flock` hérité ; aucun réseau réel, sites simulés par `page.route`.
- Tactile d'abord puis clavier : S3 au doigt.
- Aucun seuil ni délai relevé (2 s est la valeur de S4), aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucun fichier de Jérôme ouvert ou écrit ; aucune tentative de S4 retirée parce qu'elle échoue mal.

**Terminé :** `S3 : OK`, `S4 : OK` ; S1 et S2 toujours verts.

**Étapes :** (1) fabrique ; (2) S3 ; (3) S4, tentative par tentative ; (4) preuve, commits.

---

### Tâche T10 — CLI : `state.web`, `FORMAT_LOTS`, tests, `cli-essai.mjs`
<a id="tache-t10"></a>

**Objectif :** la CLI voit les pages web et les blocs de code (décision 33, profil § CLI, D15).

**Fichiers :** `apps/cli/src/state.ts`, `apps/cli/src/state.test.ts`, `apps/cli/src/formats.ts`, `apps/cli/src/formats.test.ts`,
`scripts/essais/cli-essai.mjs`.

**Interfaces**

- Réutilise : `apps/cli/src/state.ts` — `ElementState.web?: WebState` (étendre).
- Consomme (T1) : `readWebAsset`, `blockTitle` (import de `apps/web/src/web/web-file.ts` et `platform/png-text.ts`, comme
  la CLI importe déjà d'autres modules de `apps/web/src`).
- Produit : `type WebState = { type: "page"; url: string; title: string; card: boolean } | { type: "code"; title: string; size: number; settings: number }`
  (jamais le code ni la marque dans l'état) ; `FORMAT_LOTS` : note de la ligne `.roomboard` « pages web et blocs de code
  en images (OI69) ».

**Tests rouges**

- `state.test.ts` : « image page-web.png avec iTXt → web.type page, url » ; « bloc → web.type code, size, settings » ;
  « image ordinaire → pas de web » ; « iTXt invalide → pas de web ».
- `formats.test.ts` : note OI69 présente.
- `cli-essai.mjs` : un `.roomboard` temporaire avec une page et un bloc fabriqués ; `state` rend `web.type` pour chacun ;
  `export` PDF : code 0.

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/cli && npx vitest run src/state.test.ts src/formats.test.ts 2>&1 | tail -15
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && pnpm --filter @roomboard/cli build && node scripts/essais/cli-essai.mjs' 2>&1 | tail -10
```

Motif : `Test Files  2 passed`, « image page-web.png avec iTXt → web.type page » nommé ; `CLI : OK`.

**Contraintes (recopiées)**

- CLI (D15) : un champ d'état neuf met à jour la CLI, sa ligne de `FORMAT_LOTS`, ses tests et `scripts/essais/cli-essai.mjs`.
- Écritures de la CLI seulement sur des fichiers temporaires.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Suites par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucun code d'export neuf (la carte est une image) ; aucune commande CLI neuve.

**Terminé :** preuve verte.

**Étapes :** (1) tests rouges ; (2) `state.ts` ; (3) `FORMAT_LOTS` ; (4) `cli-essai.mjs` ; (5) preuve, commits.

---

### Tâche T11 — Aide et touches, S5, captures, essai coque manuel
<a id="tache-t11"></a>

**Objectif :** chaque geste et sa touche dans l'Aide (décision 36, DA-10), S5 prouvé, essai coque écrit (H1-5, H1-6).

**Fichiers :** `apps/web/src/ui/HelpPanel.tsx` et son test, `apps/web/src/ui/shortcuts.ts` et son test,
`scripts/essais/oi69-integration-navigateur.mjs`, `docs/essais/oi69-coque.md` (neuf), `docs/design/captures/oi69/` (neuf).

**Interfaces**

- Réutilise : `apps/web/src/ui/shortcuts.ts:18` ; `apps/web/src/ui/HelpPanel.tsx` — lignes de DA-10 (étendre).
- Produit : une ligne d'aide par rangée de DA-10 (geste au doigt, puis touche) ; ligne « Si la page reste vide :
  Afficher la carte » (DA-4) ; touches : Ctrl+Entrée (éditeur), Échap (feuille, éditeur, sortie d'usage), Maj+F10/Menu
  (titre de la bande), Entrée sur un bloc seul sélectionné → éditeur (H2-7).
- `docs/essais/oi69-coque.md` : essai Mac et PC ; critère H1-5 mot pour mot (appel `open_link` sans clé par `fetch` vers
  `ipc://` et `http://ipc.localhost`, `window.ipc.postMessage`, `webkit.messageHandlers.ipc.postMessage`,
  `chrome.webview.postMessage` : refusé, aucun navigateur ouvert, refus au journal ; sinon JS des blocs coupé dans la
  coque) ; H1-6 YouTube ; limite `RTCPeerConnection` (hors CSP, comme H1-8) ; limite `frame-ancestors` de
  l'application (hors lot) ; `rbbloc` hors ligne ; `rbbloc://localhost/autre` → 404.
- Captures 2x : `docs/design/captures/oi69/{feuille,page,bloc,editeur,pause}.png` (option de capture propre à l'essai,
  jamais dans `verifier.sh`).

**Tests rouges**

- `HelpPanel.test.tsx` : « lignes Page web, Bloc de code, Utiliser la page, Afficher la carte » ; `shortcuts.test.ts` :
  « Ctrl+Entrée et Maj+F10 déclarés ».
- S5 (essai, cadrage tel quel) : page web, code d'intégration et bloc montés ; `context.setOffline(true)` → pages en
  carte « Pas de connexion », bloc toujours actif ; export PDF → pixels non blancs dans chaque boîte ; même fichier par la
  CLI (`node apps/cli/dist/roomboard.mjs state` et `export`) → `web.type` pour chacun, même résultat ; même fichier relu
  sans lecture de `roomboard-web` (index neutralisé par l'essai) → trois images, rien de perdu.

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/ui/HelpPanel.test.tsx src/ui/shortcuts.test.ts src/vocabulaire.test.ts 2>&1 | tail -15
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && bash scripts/verifier.sh --e2e' 2>&1 | tail -40
```

Motif : `Test Files  3 passed` ; sortie de l'e2e avec `S1 : OK` à `S5 : OK`, `OI69 bloc-hote : OK`, `CLI : OK`, code 0,
aucun `FAIL ` ni `error[` ; marge Wasm principal ≥ 34 115 o dans la sortie de `verifier.sh`.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : chaque geste a son équivalent clavier, et l'Aide les nomme tous.
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json` ;
  jamais « iframe », « embed », « sandbox », ni « HTML » seul.
- Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- Essais navigateur : jamais `verifier.sh --e2e` sous un `flock` hérité ; l'e2e attend seul sa place ; aucun réseau réel.
- Aucun seuil ni délai relevé, aucun test désactivé ; aucun `tauri build` (l'essai coque est manuel, écrit seulement).
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** pas de capture réécrite par `verifier.sh` ; pas de mise en page de l'Aide changée.

**Terminé :** `verifier.sh --e2e` vert de bout en bout ; `oi69-coque.md` prêt pour Jérôme.

**Étapes :** (1) Aide et touches (tests rouges, code) ; (2) S5 ; (3) captures ; (4) `oi69-coque.md` ; (5) suite e2e, commits.

---

### Tâche T12 — « Écrire dessus » : trou de scène, cadre au repos sous les canvas
<a id="tache-t12"></a>

**Objectif :** l'encre posée sur un cadre au repos devient visible (décision 35a, DA-8).

**Fichiers :** `apps/web/src/engine/render/canvas2d.ts` et son test, `apps/web/src/engine/engine.ts`,
`apps/web/src/app/web-frames.ts` et son test, `apps/web/src/app/board-session.ts`, `scripts/essais/oi69-integration-navigateur.mjs`.

**Interfaces**

- Réutilise : patron du port `ModelFrames` (chercher `ModelFrames` dans `engine.ts` et `canvas2d.ts`).
- Produit : `interface WebHoles { live(id: string): boolean }` ; `EngineDeps.webHoles?: WebHoles` ; `canvas2d` dessine
  une image web vivante en trou (`globalCompositeOperation = "destination-out"` sur sa boîte) ; les éléments au-dessus se
  dessinent normalement. `web-frames` : cadre au repos sous les canvas (z-index du calque bas), cadre actif au-dessus ;
  `live(id)` vrai pour un cadre monté au repos. Bouton « Écrire dessus » (`pen-line`) inutile : le repos suffit ; aucun
  bouton ajouté.

**Tests rouges :** `canvas2d.test.ts` « élément web en trou (destination-out sur sa boîte) » ; « sans WebHoles : rendu
inchangé » ; `web-frames.test.ts` « repos : calque sous les canvas ; actif : au-dessus » ; `zone-s6-banc.test.ts` vert
(empreinte S6 inchangée) ; essai `--p4a` : trait posé sur un cadre au repos → pixels du trait visibles par-dessus la
page (capture d'écran Playwright, couleur du trait relevée), imprime `P4a : OK`.

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/engine/render/canvas2d.test.ts src/app/web-frames.test.ts src/engine/zone-s6-banc.test.ts 2>&1 | tail -15
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/oi69-integration-navigateur.mjs --s1 --p4a && node scripts/essais/s2-navigateur.mjs' 2>&1 | tail -15
```

Motif : `Test Files  3 passed` dont « élément web en trou » ; `S1 : OK`, `P4a : OK`, code 0.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : au repos, doigt, stylet, pincement et molette vont au tableau.
- Marge Wasm principal ≥ 34 115 o ; rien dans `crates/roomboard-core`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Tests isolés `npx vitest run <fichier>` dans `apps/web` ; suites par `node ~/.claude/scripts/vm/suite-vm.cjs -- <commande>`.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** aucun changement du rendu sans élément web ; pas de trou dans l'export PDF ni la miniature (la carte y
reste dessinée).

**Terminé :** preuve verte. **Étapes :** (1) tests rouges ; (2) port et trou ; (3) ordre du calque ; (4) essai ; (5) commits.

---

### Tâche T13 — Image de secours choisie, QR code sur la carte
<a id="tache-t13"></a>

**Objectif :** l'utilisateur choisit l'image de la carte ; la carte d'une page porte un QR code (décision 35b, DA-9).

**Fichiers :** `apps/web/src/web/web-card.ts` et son test, `apps/web/src/engine/qr.ts` (neuf) et son test,
`apps/web/src/ui/object-bar.ts` et son test, `apps/web/src/app/workspace.ts`, `scripts/essais/oi69-integration-navigateur.mjs`.

**Interfaces**

- Réutilise : `apps/web/src/platform/png-encode.ts:78` — `encodePng` (image choisie ré-encodée en PNG avec le bloc).
- Réutilise : `apps/web/src/web/web-place.ts` — `replaceWeb(d, id, c, "marquer" | "garder")` (T4).
- Produit : `qrMatrix(text: string): boolean[][] | null` (mode octet, niveau M, versions 1 à 10, 213 octets au plus,
  masque par pénalité ; au-delà : null) ; `drawWebCard(c, w, h, opts?: { image?: ImageBitmap; qr?: boolean })` (QR à
  droite, 30 % de la hauteur) ; action de barre d'objet `web-card-image` (« Image de la carte », icône `id-card`) →
  sélecteur de fichier → `replaceWeb` avec la marque recopiée selon la confiance.

**Tests rouges :** `qr.test.ts` ≥ 6 vecteurs connus écrits en clair (versions 1, 2, 5, 10 ; « 214 octets → null » ;
masque choisi) ; `web-card.test.ts` « QR présent pour une page, absent pour un bloc » ; `object-bar.test.ts` « Image de
la carte sur une image web seulement » ; essai `--p4b` : `BarcodeDetector` s'il existe dans Chromium, sinon comparaison à
la matrice de référence → `P4b : OK`.

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/engine/qr.test.ts src/web/web-card.test.ts src/ui/object-bar.test.ts src/vocabulaire.test.ts 2>&1 | tail -15
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && flock ~/.cache/tmp/roomboard-build-1.lock env CARGO_BUILD_JOBS=2 nice -n 19 pnpm --filter @roomboard/web build && node scripts/essais/oi69-integration-navigateur.mjs --s5 --p4b' 2>&1 | tail -15
```

Motif : `Test Files  4 passed`, `qr.test.ts` ≥ 6 tests ; `S5 : OK`, `P4b : OK`.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : action ≥ 48 px, Tab + Entrée.
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json`.
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Aucune dépendance ajoutée (QR écrit à la main) ; aucun seuil ni délai relevé, aucun test désactivé.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** QR illisible à l'essai → carte sans QR (H2-9), pas de bibliothèque.

**Terminé :** preuve verte. **Étapes :** (1) `qr.ts` par vecteurs ; (2) carte ; (3) action ; (4) essai ; (5) commits.

---

### Tâche T14 — Liste de sites autorisés dans les Réglages
<a id="tache-t14"></a>

**Objectif :** une liste de sites autorisés, vide par défaut (tout permis) (décision 35c).

**Fichiers :** `apps/web/src/ui/SettingsPanel.tsx` et son test, `apps/web/src/device-settings.ts`,
`apps/web/src/app/web-frames.ts` et son test.

**Interfaces**

- Réutilise : `apps/web/src/device-settings.ts:10-88` — `export const WEB_SITES_KEY = "roomboard.pages-web.sites"` (JSON
  `string[]` d'hôtes ; illisible → liste vide) (étendre).
- Réutilise : `apps/web/src/ui/SettingsPanel.tsx:48` — nouvelle section « Pages web » (étendre).
- Produit : `readWebSites(kv: KeyValue | null): string[]` ; `isSiteAllowed(url: string, sites: readonly string[]): boolean`
  (liste vide → vrai ; hôte égal ou sous-domaine) ; `web-frames` : page d'un site non autorisé → carte « Site non
  autorisé dans les Réglages », aucune requête.

**Tests rouges :** `SettingsPanel.test.tsx` « sites autorisés : ajouter, retirer, enregistré sous la clé » ;
`web-frames.test.ts` « site hors liste → carte, aucun src » ; « liste vide → tout permis ».

**Commande de preuve bornée**

```bash
cd /home/adminjd/.cache/tmp/oi69-clone/apps/web && npx vitest run src/ui/SettingsPanel.test.tsx src/app/web-frames.test.ts src/vocabulaire.test.ts 2>&1 | tail -15
node ~/.claude/scripts/vm/suite-vm.cjs -- bash -c 'cd /home/adminjd/.cache/tmp/oi69-clone && bash scripts/verifier.sh --e2e' 2>&1 | tail -40
```

Motif : `Test Files  3 passed` dont « sites autorisés » ; e2e complet en code 0 avec `S1 : OK` à `S5 : OK`.

**Contraintes (recopiées)**

- Tactile d'abord puis clavier : cibles ≥ 48 px (`var(--rb-btn-m)`), Tab + Entrée.
- Vocabulaire : chaque chaîne montrée passe `apps/web/src/vocabulaire.test.ts` ; rien dans `vocabulaire-dette.json`.
- Icônes Lucide trait 1,5 ; jetons de `docs/design/charte.md`.
- Aucun seuil ni délai relevé, aucun test désactivé.
- Essais navigateur : jamais `verifier.sh --e2e` sous un `flock` hérité ; l'e2e attend seul sa place.
- Commits un fichier à la fois (`git -C /home/adminjd/.cache/tmp/oi69-clone add <fichier>`, jamais `-A`, `.`, ni
  `commit -a`), puis `git -C /home/adminjd/.cache/tmp/oi69-clone commit -m "…" -- <fichiers>` (chemins explicites : l'index est partagé entre tâches parallèles), messages anglais terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` ; aucun push.
- Rapport : `Réutilisation : appelé <module>` ou `Réutilisation : écart — <pourquoi>` par ligne `Réutilise :`.

**Interdits :** la liste n'ouvre rien (elle restreint seulement) ; aucune CSP changée.

**Terminé :** preuve verte. **Étapes :** (1) tests rouges ; (2) clé et lecture ; (3) section ; (4) `web-frames` ; (5) commits.
