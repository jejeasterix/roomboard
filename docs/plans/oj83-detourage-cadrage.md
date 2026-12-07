# Cadrage — OJ83 : retirer le fond d'une photo (premier lot)

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

## 1. Demande et gabarit

Décision de Jérôme, 07/12, mot pour mot : « Le détourage d'une photo (PR 168, en brouillon) : on le construit ». Il
répondait à la recommandation : `u2netp`, réserve de licence moyenne (code Apache-2.0, poids sans licence écrite)
acceptée. Premier lot : retirer le fond d'une photo posée sur le tableau, corriger au doigt, sans réseau, sur le PC de
classe et sur iPad.

Gabarit : **chantier** (10 tâches estimées). Cadrage autonome (aucune question ne parvient à Jérôme pendant le tour).

## 2. Décisions

| # | Point | Décision | Source | Réversible ? |
|---|---|---|---|---|
| D1 | Modèle et moteur | `u2netp` (4 574 861 o, SHA-256 `309c8469…f4ddd8`, conversion ONNX de `rembg` v0.0.0) exécuté par `onnxruntime-web` 1.31.1 (MIT), en WASM, sans WebGPU. | Jérôme 07/12 ; étude OI89 § 1, § 2 | oui |
| D2 | Écriture du résultat | **Destructive, comme le pot sur image (C6b)** : un PNG neuf (alpha du fond à 0, bords doux) entre au magasin et la commande `Fill` existante (cible image, couleur `null`) le pose. `sourceAsset` garde l'original ; luminosité, contraste et couleur transparente sont cuits avant (comme le pot). Une étape : Ctrl+Z rend la photo d'origine ; « Rétablir l'original » aussi. **Aucun changement du cœur Rust** : le module Wasm principal ne bouge pas. | coffre 0259 (pot destructif, gardé par Jérôme le 30/11) ; brief (« marge ~41 Ko ») ; `image.rs:309-358` (`cmd_fill_image`) | oui (le format ne change pas) |
| D3 | Où tourne le calcul | Un **Worker dédié** (`detourage/worker.ts`), créé au premier « Retirer le fond », séparé du Worker de pixels (le moteur de 15 Mo ne s'y charge jamais). Il charge le moteur et le modèle à sa première demande de détourage, puis les garde tant qu'il vit. | brief (« jamais au démarrage », « dans un Worker ») ; `pixel-runner.ts` (patron du lanceur) | oui |
| D4 | Fichiers livrés | `u2netp.onnx` déposé dans `apps/web/detourage-modele/` avec `SOURCE.md` ; le Worker le cite par `new URL(…, import.meta.url)` et importe `onnxruntime-web/wasm` (variante groupée) : vite émet lui-même le modèle et `ort-wasm-simd-threaded.wasm` à côté du Worker (une copie chacun, noms empreintés), servis en local en développement. **Révisé à l'exécution** : le plugin prévu (patron `reconnaissanceAssets`) aurait fait une seconde copie du moteur de 14,8 Mo, que vite émet de toute façon. | `reconnaissance-langues/SOURCE.md` ; build constaté (`dist/assets`) | oui |
| D5 | Fils | `numThreads` = 1 sans isolation cross-origin ; sinon min(4, cœurs). L'application ne pose pas COOP/COEP (inchangé) : 1 fil dans l'app. La mesure couvre 1 et 4 fils. | étude § 2 (« Fils ») | oui |
| D6 | Calcul du fond | Réduction 320 × 320 (moyenne par blocs puis bilinéaire), normalisation ImageNet, sortie normalisée min-max, agrandie en bilinéaire à la taille de la photo, **multipliée** par l'alpha d'origine. | étude `essai/lib.mjs` (`toTensor`, `maskToAlpha`) | oui |
| D7 | Pinceau « Garder / Retirer » | Après un « Retirer le fond », deux boutons à bascule et une réglette « Taille du pinceau » (en px d'écran). Un geste sur l'image (doigt, stylet, souris) est un trait ; au relâchement, le trait est calculé dans le Worker et écrit en **une étape** (`Fill`). « Retirer » met l'alpha à 0 sous le pinceau ; « Garder » recopie les pixels d'avant le détourage. Aperçu du trait pendant le geste par le calque de la gomme (`EraserPreview`). | étude § 4 ; `engine.ts` (`liveTools`), `renderer.ts:43` | oui |
| D8 | Source de « Garder » | Les pixels d'avant le détourage, gardés par l'onglet tant que l'image en descend (asset produit par la séance, ou l'asset de départ). Sinon (fichier rouvert) : `sourceAsset`, à défaut l'asset courant. | déduit de D2 ; H1 | oui |
| D9 | Attente et arrêt | Dans le panneau : texte « Je prépare l'outil… » (premier chargement) puis « Je retire le fond… », barre animée, bouton « Arrêter » (48 px) qui reçoit le focus. Arrêter = Worker arrêté (rien écrit) ; le suivant recharge. `#stage[data-detourage]` porte l'état pour les essais. Le tableau reste utilisable. | brief ; `image-fill.ts` (`data-pot`) | oui |
| D10 | Document changé pendant le calcul | Jeton `doc.version()` lu au départ, vérifié à l'arrivée et avant l'écriture : s'il a changé, le résultat est jeté sans étape. | `image-fill.ts:4-7` (B13) | oui |
| D11 | Place dans le panneau | Nouvelle section « Fond » en **tête** du panneau de retouche ; la section « Couleur transparente » reste telle quelle (essais existants intacts). | étude § 4 ; brief (« comportement inchangé hors de ta zone ») | oui |
| D12 | Clavier | Tab atteint « Retirer le fond », Entrée l'active. Panneau focalisé : `Échap` = Arrêter pendant un calcul ; `G` Garder, `R` Retirer ; flèches = déplacer le pinceau sur l'image ; `P` pose puis lève le pinceau (un trait) ; taille par la réglette (Tab, flèches). Hors du panneau, ces touches gardent leur sens du tableau. **Écart à l'étude** : pas d'Espace maintenu (Espace = déplacement de la page, `main.ts:519-537`) ni `+`/`-` (Maj requise sur AZERTY, refusée par `panelKeyDown`). | étude § 4 ; `panel-keys.ts` ; `keys.ts:86,98,262,278,307` | oui |
| D13 | Conflits de touches | `G` (sélecteur d'arrière-plan, `objectKey`), `R` (Rectangle, `TOOL_KEYS`), `Échap` (moteur) : le panneau les prend seulement quand le focus y est et que le geste a un sens (sinon la touche passe), `stopPropagation` avant l'écoute de la fenêtre (bulle). Prouvé par test. | `panel-keys.ts:5-9` ; `main.ts:524` | oui |
| D14 | Cibles | Contrôles neufs de 48 px au moins (taille M de D-DS3). Aucun clic droit ; aucun appui long nécessaire. | brief ; design-cadrage D-DS3 | oui |
| D15 | Mots à l'écran | « Fond », « Retirer le fond », « Je prépare l'outil… », « Je retire le fond… », « Arrêter », « Fond retiré. Corrige au pinceau si besoin. », « Le fond n'a pas pu être retiré. Corrige au pinceau. », « Garder », « Retirer », « Taille du pinceau », « Pour une photo seulement. » Aucun terme technique. | décision du 28/11 ; brief | oui |
| D16 | Image vectorielle (SVG) | « Retirer le fond » refusé avec « Pour une photo seulement. » (un dessin a déjà un fond transparent). | H3 | oui |
| D17 | PR 168 | Ses documents entrent dans ce lot (`docs/etudes/oi89*`), puis elle est fermée en citant la PR du lot : l'étude est la source des décisions et de la réserve de licence. | brief (au choix) | oui |
| D18 | Licences | `THIRD_PARTY_NOTICES.md` : onnxruntime-web (MIT) et ses dépendances, u2netp (code Apache-2.0, poids sans licence écrite, données DUTS/ImageNet : réserve écrite). `controle-licences.mjs` vert. | brief ; étude § 1 | oui |
| D19 | Mesure | `scripts/essais/oj83-detourage-mesure.mjs` sert l'application construite sur le réseau local (avec ou sans COOP/COEP) et une page de mesure qui fait tourner **le Worker de l'application** sur des images de 1, 3 et 12 Mpx ; joué sur la VM (Chromium sans tête, 1 et 4 fils), prêt pour l'iPad et le PC. | brief | oui |
| D20 | CLI | Aucune commande, opération, format ni champ d'état neuf (`Fill` existe) : CLI inchangée. | profil § CLI (D15) | — |

## 3. Carte d'impact

### Interface (apps/web)

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/ImagePanel.tsx` | oui | section « Fond », attente, pinceau, touches | V |
| `apps/web/src/engine/tools/image-edit.ts` | oui | mode `brush` (gestes, curseur clavier, aperçu) | V |
| `apps/web/src/engine/engine.ts` (`liveTools`, `traceBlocked`, touches en mode) | oui | aperçu du pinceau peint ; Échap sort du mode | V |
| `apps/web/src/app/board-session.ts` | oui | contrôleur de détourage par onglet, état `data-detourage` | V |
| `apps/web/src/app/stage-tags.ts` | oui | marquage `data-detourage` | S |
| `apps/web/src/ui/App.tsx` (`imagePanelFor`) | oui | passe le contrôleur au panneau | V |
| `apps/web/src/main.ts` | oui | fabrique du Worker de détourage (patron `pixels`) | S |
| `apps/web/src/ui/icons.ts` | oui | icône Lucide `brush` | V |
| `apps/web/src/ui/rb.css` (ou feuille du panneau) | oui | styles de la section | S |
| `apps/web/vite.config.ts` | non (révisé, D4) | vite émet seul moteur et modèle | V |
| `apps/web/src/app/image-fill.ts` | non | réutilisé comme patron, pas modifié | V |
| `apps/web/src/platform/pixel-runner.ts` | non | `bake` réutilisé tel quel | V |

### Cœur, export, persistance

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/image.rs` (`cmd_fill_image`) | non | réutilisé : asset, `sourceAsset`, cuisson | V |
| Export PDF/PNG, enregistrement `.roomboard` | non | l'image porte un PNG ordinaire | V |
| CLI `apps/cli` | non | D20 | V |

### Paquet et contrôles

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/package.json`, `pnpm-lock.yaml` | oui | `onnxruntime-web` | V |
| `THIRD_PARTY_NOTICES.md`, `scripts/licences-acceptees.json` | oui (notice) / à voir | D18 | V |
| `scripts/controle-hors-ligne.mjs` | peut-être | hôtes cités par le code d'onnxruntime | S |
| `scripts/verifier.sh` (tailles Wasm) | non | plafonds inchangés | V |
| `apps/desktop/src-tauri/tauri.conf.json` (CSP) | non | `script-src 'self' 'wasm-unsafe-eval'` suffit au Worker et au WASM | V |

### Tests (à garder verts)

| Endroit | Touché ? | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/ImagePanel.test.tsx` | ajout | section Fond, touches | V |
| `apps/web/src/engine/tools/image-edit.test.ts` | ajout | mode pinceau | S |
| `scripts/essais/c5-image-navigateur.mjs`, `c6b-pot-image-navigateur.mjs` | non | doivent rester verts | V |
| `apps/web/src/ui/icons.test.ts` | ajout | `brush` nommée dans la notice | V |
| `apps/web/src/reconnaissance/serveur-dev.test.ts` | non | patron du test du plugin | V |
| nouvel essai `scripts/essais/oj83-detourage-navigateur.mjs` | ajout | S1-S4 dans un vrai navigateur | — |

### Effets de bord sur l'existant

- Le panneau de retouche gagne une section en tête : ses tests et `c5-image-navigateur.mjs` restent verts (sélecteurs `data-image-action` inchangés).
- `liveTools` peint le geste de la retouche en mode pinceau seulement : `image-edit.test.ts` et l'essai navigateur ; le rognage et la pipette inchangés (`c5-image-navigateur.mjs`).
- Une touche `G`, `R`, `P`, flèche ou `Échap` dans le panneau hors pinceau et hors calcul passe comme avant : `ImagePanel.test.tsx` (« touche laissée »).

### Chantiers en cours

PR #168 (étude, docs seulement, reprise ici). Aucun autre worktree de cette machine sur ces fichiers (`git worktree list` du clone : le seul).

### Termes cherchés

`graphify` (graphe présent), puis `git grep` : `sourceAsset`, `cmd_fill_image`, `createFillQueue`, `pixel-runner`, `bake(`, `reconnaissanceAssets`, `wasmPaths`, `panelKeyDown`, `TOOL_KEYS`, `objectKey`, `createSpacePress`, `EraserPreview`, `liveTools`, `imageEdit.mode()`, `start === "background"`, `COOP|Cross-Origin`.

### Modules à réutiliser ou à étendre

| Besoin | Module existant | Interface | Décision |
|---|---|---|---|
| Écrire un PNG neuf sur une image, une étape, original gardé | `cmd_fill_image` (`image.rs:309`) via `Fill` | `{ type: "Fill", target: { kind: "image", id, asset } , color }` | réutiliser |
| Cuire luminosité, contraste, couleur transparente | `PixelBakeRunner.bake` (`pixel-runner.ts`) | `bake(slot, job)` | réutiliser |
| Adopter le bitmap rendu | `ImageCache.adopt` | `adopt(id, bitmap)` | réutiliser |
| Jeton de version, ordre des effets | `image-fill.ts` | patron (pas d'import : file propre au pot) | réutiliser le patron |
| Pixel source sous un point | `sourcePixelAt`, `screenScale` (`image-params.ts`) | tels quels | réutiliser |
| Émettre des fichiers livrés | émission d'assets de vite (`new URL(…, import.meta.url)`) | telle quelle | réutiliser (révisé, D4) |
| Touches du panneau | `panelKeyDown` | carte de touches | réutiliser |
| Aperçu d'un trait large | `EraserPreview` du calque en cours | `{ path, radius, mode }` | réutiliser |
| Worker de détourage et calcul des pixels | aucun (termes : `onnx`, `segment`, `mask`, `alpha` dans `apps/web/src`) | `detourage/pixels.ts` (fonctions pures), `detourage/worker.ts`, `app/detourage.ts` (contrôleur) | nouveau module (§ 5, A1) |

## 4. Hypothèses à revoir

Niveau 1 (visibles ou difficiles à défaire) :
- **H1** Source de « Garder » hors séance (fichier rouvert) : `sourceAsset`, donc sans les réglages cuits avant le détourage. Rare ; repli assumé.
- **H2** Un trait = une étape, avec un PNG réencodé : sur 12 Mpx, une à deux secondes par trait sur la VM (mesuré au lot). Repli si trop lent : écriture regroupée.
- **H3** SVG refusé (D16).

Niveau 2 :
- **H4** Les temps sur iPad et sur le PC de classe ne sont pas mesurés : page prête (D19), geste de Jérôme.
- **H5** Pas d'entrée « Retirer le fond » dans le menu de l'image (étude § 4 : « peut ») : hors lot.

## 5. Décisions d'architecture

- **A1 Trois couches neuves.** `detourage/pixels.ts` : fonctions pures (préparer l'entrée, appliquer le fond, peindre un trait), testées sans navigateur. `detourage/worker.ts` : décode, charge le moteur à la demande, rend PNG et bitmap. `app/detourage.ts` : contrôleur d'onglet (état, jeton de version, magasin, `Fill`, cache) avec le Worker injecté, testé avec un faux. Raison : mêmes trois étages que le pot (pur, Worker, file).
- **A2 Destructif plutôt qu'un masque dans le cœur.** Le masque rangé à part (étude § 5) demandait un champ Rust, son rendu, l'export PDF/PNG et la CLI, et entamait la marge Wasm. Le PNG neuf réutilise tout. Conséquence : le pinceau « Garder » a besoin des pixels d'avant (D8).
- **A3 Moteur hors du paquet de démarrage.** Le Worker est créé par `new Worker(new URL(…), { type: "module" })` au premier clic ; `onnxruntime-web` n'est importé que dans le Worker, et seulement à la première demande de détourage (`import()`).

## 6. Scénarios d'acceptation

- **S1** Poser une photo, ouvrir « Retouche de l'image », toucher « Retirer le fond » : l'attente s'affiche avec « Arrêter » ; le tableau reste utilisable ; la photo revient sans son fond (coins transparents, sujet gardé).
- **S2** Ctrl+Z : la photo d'origine revient, entière. Ctrl+Y : le fond retiré revient.
- **S3** Après S1, choisir « Retirer », passer le doigt sur une zone du sujet : elle disparaît ; « Garder », repasser : elle revient. Chaque trait s'annule par Ctrl+Z.
- **S4** Au clavier seul : Tab jusqu'à « Retirer le fond », Entrée ; puis `R`, flèches, `P`, flèches, `P` : un trait retiré ; `Échap` pendant un calcul l'arrête sans rien écrire.
- **S5** Couper le réseau (essai : toute requête hors de 127.0.0.1 refusée) : S1 réussit ; le premier écran ne charge aucun fichier `detourage/`.

## 7. Hors périmètre

- Accélération (WebGPU, COOP/COEP dans la coque, moteur réduit) : lot 3 de l'étude, après mesure sur iPad.
- Entrée dans le menu de l'image (H5).
- Mesure sur un vrai iPad et sur le PC de classe (geste de Jérôme).

## 8. Portes immédiates

Aucune.
