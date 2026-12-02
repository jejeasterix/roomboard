# OI89 : détourage automatique d'une photo au fond non uni, hors ligne

Date : 2026-12-02. Statut : étude, aucune décision prise, aucun code produit dans `apps/` ni `crates/`. La décision de construire revient à Jérôme.

## Verdict

**Oui, c'est faisable sans réseau, avec `u2netp` (4,6 Mo) exécuté par `onnxruntime-web` (MIT) en WASM, chargé à la demande.** Sur la VM, une photo de 1 à 12 Mpx se détoure en 3,6 à 4,2 s sur un fil ; on estime environ 1,2 à 2 s sur iPad et 9 s sur un PC de classe d'entrée de gamme. La qualité est « utilisable » sur la moitié des cas d'école et faible sur les cheveux, le verre et les fonds chargés : le pinceau « Garder / Retirer » est indispensable dès le premier lot.

Ce qu'il fallait savoir : aucun modèle n'est à la fois de bonne qualité et sans réserve de licence. Les meilleurs modèles généraux (IS-Net, BiRefNet, BEN2) sont entraînés sur DIS5K, dont les conditions interdisent l'usage commercial ; je les écarte. `u2netp` garde une réserve faible : code Apache-2.0, poids publiés dans ce dépôt sans licence propre, données DUTS « All rights reserved » sans clause non commerciale.

---

## 1. Modèles hors ligne possibles

Licences lues à la source le 2026-12-02 (URL en fin de document). « Poids » = le fichier qu'on livrerait.

| Modèle | Code | Poids | Fichier livré | Cas couverts | Verdict |
|---|---|---|---|---|---|
| **u2netp** (U²-Net, petit) | Apache-2.0 | Pas de licence propre ; publiés par l'auteur dans le dépôt Apache-2.0. Données DUTS : « All rights reserved by the original authors », sans clause non commerciale | 4 574 861 o (ONNX fp32, release `rembg`, MIT) | Tout objet saillant | **Retenu**, réserve faible |
| MODNet | Apache-2.0 | Apache-2.0 écrit : « The code, models, and demos in this repository … are released under the Apache License 2.0 » | 6 632 188 o (`Xenova/modnet`, uint8) | Personnes seulement | Retenable, trop étroit seul |
| SlimSAM-77 (SAM distillé) | Apache-2.0 | Carte HF `Xenova/slimsam-77-uniform` : apache-2.0 ; SAM : « The model is licensed under the Apache 2.0 license » | 13 785 975 o (encodeur + décodeur, uint8) | L'objet désigné par un toucher | Retenable, trop lourd en mémoire (§ 2) |
| MediaPipe Selfie | Apache-2.0 | Apache-2.0 (carte de modèle Google) | 249 537 o (tflite) | Personnes seulement | Retenable, non mesuré |
| IS-Net `isnet-general-use` | Apache-2.0 | Aucune licence propre ; entraîné sur DIS5K, dont les conditions disent : « commercial use of this dataset is prohibited even after copying, editing, processing » | 178 648 008 o | Tout objet | **Exclu** (données non commerciales ; mesuré comme référence seulement) |
| BiRefNet, BEN2 | MIT | MIT affiché, mais entraînés sur DIS5K | 224 Mo (BiRefNet_lite), 223 Mo (BEN2) | Tout objet | **Exclus** (même raison, et trop lourds) |
| BRIA RMBG-1.4 / 2.0 | — | Non commerciale (bria-rmbg-1.4 ; CC BY-NC 4.0) | — | — | **Exclus** |

Moteurs : `onnxruntime-web` 1.31.1 (MIT), `@huggingface/transformers` (Apache-2.0), `@mediapipe/tasks-vision` (Apache-2.0), TensorFlow.js (Apache-2.0). La bibliothèque toute faite `@imgly/background-removal` est sous AGPL-3.0 : **exclue**.

Choix et raison : `u2netp` est le seul modèle général qui tient à la fois la licence (aucune clause non commerciale lue), la taille (4,6 Mo) et la qualité (meilleure note moyenne, à égalité avec IS-Net, § 3). Pour lever la réserve, on peut demander une confirmation écrite à l'auteur (xuebinqin) ; je ne l'ai pas fait.

## 2. Mesures

Essai jetable : `docs/etudes/oi89/essai/`, chiffres bruts dans `docs/etudes/oi89/mesures.md`. VM : Xeon Silver 4110 à 2,1 GHz, sans GPU. Chaîne complète en JS à partir des pixels décodés : réduction, inférence, agrandissement du masque, canal alpha. Médiane de 5 passages.

**Temps total, `u2netp`, Node 22 + `onnxruntime-web` WASM :**

| Photo | 1 fil | 4 fils |
|---|---|---|
| 1 Mpx | 3 640 ms | 965 ms |
| 3 Mpx | 3 739 ms | 1 036 ms |
| 12 Mpx | 4 157 ms | 1 495 ms |

- L'inférence est fixe (≈ 3 590 ms sur 1 fil) : le modèle travaille toujours en 320 × 320. Seul l'agrandissement du masque croît avec la photo (28 à 478 ms).
- Chargement du modèle : ≈ 520 ms, une fois par séance.
- Vrai navigateur (Chromium sans fenêtre, même moteur) : inférence 3 050 ms sur 1 fil, 790 ms sur 4 fils.
- **Fils** : sans isolation cross-origin (en-têtes COOP/COEP), le moteur retombe seul sur 1 fil (mesuré dans Chromium). RoomBoard ne pose pas ces en-têtes aujourd'hui (`git grep` sans résultat). Le chiffre à retenir pour l'iPad est donc celui à 1 fil.
- **WebGPU** : non mesuré. La VM n'a pas de GPU. WebKit annonce WebGPU dans Safari 26 pour iPadOS (billet de la bêta) ; l'activation par défaut de la version publique n'est pas vérifiée.
- **Mémoire de pointe** (processus Node entier, décodeur `sharp` compris, donc borne haute) : 442 à 519 Mo sur 1 fil, 483 à 530 Mo sur 4 fils. Tampons JS et WASM : 16 à 100 Mo. La mémoire d'une page n'est pas mesurée.
- Pour comparaison (1 fil, 1 Mpx) : MODNet 2 627 ms ; SlimSAM 13 331 ms dont 300 ms par toucher, et 2,1 Go de pointe ; IS-Net 27 306 ms.

**Estimation pour l'iPad et le PC de classe (non mesurée).** Méthode : inférence sur 1 fil dans Chromium (3 050 ms), multipliée par le rapport des scores Geekbench 6 monocœur (VM : 1 072, source CPU-Monkey). Le WASM SIMD de Safari peut s'écarter de Chromium : compter ± 50 %.

| Appareil | Score GB6 | Estimation de l'inférence |
|---|---|---|
| iPad à puce A13 (9ᵉ génération) | ≈ 1 710 | ≈ 1,9 s |
| iPad à puce A14 (10ᵉ génération) | ≈ 2 072 | ≈ 1,6 s |
| iPad à puce A16 | ≈ 2 677 | ≈ 1,2 s |
| iPad à puce M1 | ≈ 2 390 | ≈ 1,4 s |
| PC de classe, Celeron N4120 | ≈ 362 | ≈ 9 s sur 1 fil |

Ajouter 0,1 à 0,5 s pour l'agrandissement du masque. Sur le PC, la coque Tauri pourrait poser les en-têtes COOP/COEP et passer à 4 fils (≈ 3,9 fois plus vite sur la VM) ; c'est à vérifier dans WebView2.

## 3. Qualité

12 photos libres de Wikimedia Commons (`docs/etudes/oi89/credits.md`), aucune photo d'élève. Planches : `docs/etudes/oi89/planche-u2netp.jpg`, `planche-modnet.jpg`, `planche-slimsam.jpg`, `planche-isnet.jpg` ; vue d'ensemble : `apercu.jpg` (colonnes : original, u2netp, MODNet, SlimSAM, IS-Net). Masques bruts, sans retouche.

Notes à l'œil : 0 = inutilisable, 1 = utilisable avec retouche, 2 = bon.

| Cas | u2netp | MODNet | SlimSAM | IS-Net (exclu) |
|---|---|---|---|---|
| objet sur une table (dés) | 2 | 0 | 1 | 2 |
| portrait | 2 | 2 | 2 | 2 |
| personne en pied (photo ancienne) | 1 | 2 | 1 | 2 |
| cheveux longs | 0 | 1 | 0 | 2 |
| animal (chat) | 2 | 1 | 2 | 2 |
| plante en pot | 2 | 0 | 0 | 2 |
| dessin sur papier | 1 | 1 | 2 | 1 |
| tableau blanc écrit | 2 | 0 | 0 | 1 |
| bouteilles et verres | 1 | 0 | 1 | 1 |
| jouet, fond chargé | 1 | 0 | 0 | 1 |
| fruits, fond texturé | 2 | 0 | 1 | 1 |
| main qui tient un téléphone | 2 | 1 | 2 | 1 |
| **Moyenne** | **1,50** | **0,67** | **1,00** | **1,50** |

En une phrase : `u2netp` réussit les objets nets, les animaux, les plantes, les personnes en buste et même le tableau blanc, mais il rate les cheveux longs (il ne garde que la chevelure), abîme le verre et se trompe d'objet sur un fond chargé.

Deux remarques :
- Le modèle choisit seul ce qui est « le sujet ». Sur le dessin de carnet, il garde les oiseaux et retire la page. L'élève doit pouvoir corriger : c'est le rôle du pinceau.
- SlimSAM est le seul à suivre l'intention (« ceci »), mais il ne découpe qu'un morceau par toucher, met 13 s à préparer l'image sur la VM et monte à 2,1 Go. Je l'écarte pour l'iPad.

## 4. Geste

Règle de Jérôme : « L'ensemble de nos actions doit toujours prendre en compte l'utlisation tactile first et clavier second ». Aucun terme technique à l'écran (décision du 28/11).

**Où vit le bouton.** Dans le panneau de retouche de l'image (`apps/web/src/ui/ImagePanel.tsx`), une section « Fond » remplace l'en-tête « Couleur transparente ». En tête de section, un grand bouton « Retirer le fond » (cible de 44 px, comme les autres). Dessous, repliée, la pipette et ses réglages actuels, sous le titre « Fond d'une seule couleur ». Le menu de l'image peut ouvrir le panneau directement sur ce bouton, comme `start: "background"` arme déjà la pipette.

**Pendant le calcul.** Le calcul tourne dans un Worker : le tableau reste utilisable. Sur l'image, un voile clair animé et le texte « Je retire le fond… ». Un bouton « Arrêter » sous le texte. La première fois de la séance, le texte dit « Je prépare l'outil… » pendant le chargement (≈ 0,5 s sur la VM). En cas d'échec : « Le fond n'a pas pu être retiré. Utilise le pinceau. »

**Le résultat.** Il s'affiche en brouillon, comme les réglages actuels : rien n'est écrit avant « Valider ». « Annuler les réglages » et « Rétablir l'original » gardent leur sens. Le résultat est un masque rangé à part, à côté de l'image d'origine : l'original n'est jamais modifié.

**La retouche au doigt.** Deux pinceaux, en boutons à bascule : « Garder » (repeint l'image) et « Retirer » (efface). Un curseur « Taille du pinceau ». Un doigt peint sur l'image ; deux doigts gardent le déplacement et le zoom du tableau. Le stylet fait comme le doigt. Pendant le tracé, l'aperçu montre la zone retirée en damier.

**L'équivalent clavier.**
- `Tab` atteint « Retirer le fond », `Entrée` le lance, `Échap` arrête le calcul.
- `G` et `R` choisissent « Garder » ou « Retirer » (`I` reste la pipette).
- Les flèches déplacent le pinceau sur l'image ; `Espace` maintenu peint ; `+` et `-` changent la taille.
- `Ctrl+Entrée` valide, comme aujourd'hui.

Vérifié : le panneau n'utilise aujourd'hui que `I`, `Escape` et `Control+Enter`. Non vérifié : les conflits de `G` et `R` avec les raccourcis globaux du tableau ; à contrôler au cadrage.

## 5. Coût

**Poids ajouté, chargé à la demande** (au premier « Retirer le fond », jamais au démarrage) :

| Fichier | Brut | gzip -9 |
|---|---|---|
| `ort-wasm-simd-threaded.wasm` (moteur) | 14 848 852 o | 3 799 585 o |
| `ort.wasm.min.mjs` (colle JS) | 53 725 o | non mesuré |
| `u2netp.onnx` (modèle) | 4 574 861 o | 4 237 634 o |
| **Total** | ≈ 19,5 Mo | ≈ 8,1 Mo |

- Ces fichiers sont livrés avec l'application (coque Tauri) ou servis par le site et gardés en cache pour le hors ligne ; aucun appel réseau tiers.
- Le paquet JS du démarrage ne grossit que d'un `import()` dynamique.
- **Marge Wasm** (35 314 o d'après la commande, non remesurée ici) : le moteur ONNX est un fichier à part, hors du module principal, comme le module `formats`. Seul le champ du masque dans le cœur (`crates/roomboard-core/src/image.rs`, qui lit et écrit déjà `transparent`) coûte au module principal. Estimation non mesurée : 1 à 3 Ko. À mesurer au lot 1.
- Piste d'allègement, non essayée : une version réduite d'onnxruntime limitée aux opérateurs de `u2netp`.

**Lots proposés :**

| Lot | Contenu | Taille estimée |
|---|---|---|
| 1 | Worker de détourage chargé à la demande, bouton « Retirer le fond », attente et arrêt, masque rangé comme asset (`assets/`, empreinte SHA-256), champ du masque dans `image.rs` et dans `ImageParams`, rendu, export PDF et PNG, brouillon, Valider, Rétablir | moyen : ≈ 600 à 900 lignes TS et 80 lignes Rust, tests compris |
| 2 | Pinceau « Garder / Retirer », taille, clavier complet, essai navigateur tactile et clavier | moyen : ≈ 400 à 600 lignes |
| 3 (facultatif) | Accélération : WebGPU si l'iPad le confirme, 4 fils dans la coque (COOP/COEP), moteur réduit | petit à moyen, après mesure sur iPad |

Les lots 1 et 2 vont ensemble : sans pinceau, la moitié des photos reste inutilisable.

## Vérifié / supposé

Vérifié : les licences listées au § 1 (lues à la source) ; les temps, poids et mémoires de la VM (`mesures.md`) ; le repli à 1 fil sans isolation cross-origin (Chromium) ; les notes de qualité, à l'œil, sur les planches.

Supposé : les temps sur iPad et sur PC (rapport de scores) ; la mémoire dans une page ; WebGPU sur iPad ; le coût en octets du champ dans le cœur ; la taille des lots ; la licence implicite des poids de `u2netp`.

Avant de construire, mesurer sur un vrai iPad : une page d'essai suffit (`docs/etudes/oi89/essai/page-navigateur.html`).

## Sources

- U²-Net : https://github.com/xuebinqin/U-2-Net (LICENSE Apache-2.0) ; poids ONNX : https://github.com/danielgatis/rembg/releases/tag/v0.0.0
- DUTS : http://saliencydetection.net/duts/
- DIS / IS-Net et conditions DIS5K : https://github.com/xuebinqin/DIS , https://raw.githubusercontent.com/xuebinqin/DIS/main/DIS5K-Dataset-Terms-of-Use.pdf
- MODNet : https://github.com/ZHKKKe/MODNet , https://huggingface.co/Xenova/modnet
- SlimSAM : https://github.com/czg1225/SlimSAM , https://huggingface.co/Xenova/slimsam-77-uniform ; SAM : https://github.com/facebookresearch/segment-anything
- MediaPipe : https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square
- BiRefNet : https://github.com/ZhengPeng7/BiRefNet ; BEN2 : https://huggingface.co/PramaLLC/BEN2
- BRIA : https://huggingface.co/briaai/RMBG-1.4 , https://huggingface.co/briaai/RMBG-2.0
- Moteurs : https://registry.npmjs.org/onnxruntime-web/latest , https://registry.npmjs.org/@huggingface/transformers/latest , https://registry.npmjs.org/@mediapipe/tasks-vision/latest ; img.ly : https://raw.githubusercontent.com/imgly/background-removal-js/main/LICENSE.md
- Safari 26 et WebGPU : https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/
- Geekbench 6 : https://www.cpu-monkey.com/en/benchmark-intel_xeon_silver_4110-geekbench_6_single_core , https://www.cpu-monkey.com/en/benchmark-apple_a13_bionic-geekbench_6_single_core , https://www.cpu-monkey.com/en/benchmark-apple_a14_bionic-geekbench_6_single_core , https://www.cpu-monkey.com/en/benchmark-intel_celeron_n4120-geekbench_6_single_core ; A16 : https://browser.geekbench.com/v6/cpu/1536159 ; M1 : https://www.macrumors.com/guide/geekbench/2
