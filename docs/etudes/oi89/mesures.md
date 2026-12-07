# OI89 : retrait du fond hors ligne, mesures de l'essai

Essai jetable sur la VM. Tout est en millisecondes sauf mention contraire. Les scripts sont dans `essai/`.

## Environnement

- CPU : Intel Xeon Silver 4110 @ 2,10 GHz (Skylake-SP, AVX2, pas d'AVX-512 testé), 8 cœurs logiques, 11 Mio de L3, pas de GPU, 30 Go. Le noyau tourne à une fréquence proche de 2,1 GHz nominal. Cœurs de serveur anciens : un iPad récent ou un PC de bureau actuel est probablement 1,5 à 3 fois plus rapide en monofil (extrapolation de l'étude, non mesurée ici).
- Moteur : `onnxruntime-web` **1.31.1** (MIT) dans Node 22.22.1, backend `wasm`. Le binaire livré est `ort-wasm-simd-threaded.wasm` : il n'existe plus de variante sans SIMD, donc le SIMD est actif (`ort.env.wasm.simd` renvoie `undefined`, la valeur n'est plus exposée). Les fils sont de vrais fils (workers) quand `numThreads` > 1.
- Entrées : une même photo (chat, cas « animal ») redimensionnée avec `sharp` aux trois tailles : 1155×866 (1 Mpx), 2000×1500 (3 Mpx), 4000×3000 (12 Mpx, agrandie depuis 2000 px de large donc sans détail supplémentaire). Le décodage et le redimensionnement de `sharp` sont hors mesure (≈370 ms, 420 ms, 970 ms ; fixes par processus).
- Chaîne mesurée en JS, un seul fil principal, à partir d'un tableau RGBA décodé : réduction (préfiltre en boîte à pas entier quand le facteur dépasse 2, puis bilinéaire), normalisation en Float32 NCHW (« Pré ») ; inférence (« Inférence ») ; normalisation du masque (min-max si nécessaire), agrandissement bilinéaire à la taille d'origine et écriture du canal alpha (« Post »). Médiane de 5 passages après 1 de chauffe (5 passages mesurés sauf IS-Net à 1 fil : 2 passages mesurés après chauffe, la « médiane » est alors le plus grand des deux ; SlimSAM à 1 fil : 3 mesurés).
- Normalisations : u2netp 320×320, moyenne/écart-type ImageNet, division par 255 (et non par le maximum comme `rembg`) ; MODNet : côté court 512, multiples de 32, (x-0,5)/0,5 ; IS-Net : 1024×1024, moyenne 0,5, écart-type 1 ; SlimSAM : côté long 1024, remplissage à zéro en bas et à droite, ImageNet.
- Mémoire : un processus par (modèle, taille, fils) sous `/usr/bin/time -v` (« Maximum resident set size »). Elle comprend le processus Node, `sharp` et son tampon RGBA (48 Mo à 12 Mpx) et sa copie : pas la mesure d'une page web. Les « ArrayBuffers » sont `process.memoryUsage().arrayBuffers` en fin de run (la mémoire linéaire WASM y est comptée), un ordre de grandeur du tas WASM plus des tampons JS ; la taille exacte du tas WASM n'est pas lue séparément.
- SlimSAM : inférence = encodeur (une fois par image) + décodeur (à chaque tap). Le point « garder » est au centre de l'objet (un seul point, masque au meilleur score IoU parmi les trois).

## Poids téléchargés (octets exacts)

| Fichier | Octets |
|---|---|
| `u2netp.onnx` | 4 574 861 |
| MODNet `onnx/model_quantized.onnx` | 6 632 188 |
| MODNet `onnx/model_fp16.onnx` | 12 984 781 |
| SlimSAM `onnx/vision_encoder_quantized.onnx` | 8 882 165 |
| SlimSAM `onnx/prompt_encoder_mask_decoder_quantized.onnx` | 4 903 810 |
| `isnet-general-use.onnx` (exclu, licence) | 178 648 008 |

SlimSAM complet : 13 785 975 octets (encodeur + décodeur).

## Temps, mémoire (tableau brut)

| Modèle | Taille | Fils | Pré | Encodeur | Décodeur | Inférence | Post | Total | Chargement | Pic RSS (Mo) | Pic ArrayBuffers (Mo) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| u2netp | 1155x866 | 1 | 16 | - | - | 3595 | 28 | 3640 | 521 | 442 | 16 |
| u2netp | 2000x1500 | 1 | 28 | - | - | 3594 | 120 | 3739 | 524 | 453 | 30 |
| u2netp | 4000x3000 | 1 | 90 | - | - | 3589 | 478 | 4157 | 525 | 519 | 100 |
| u2netp | 1155x866 | 4 | 15 | - | - | 922 | 28 | 965 | 554 | 506 | 42 |
| u2netp | 2000x1500 | 4 | 30 | - | - | 926 | 80 | 1036 | 558 | 483 | 47 |
| u2netp | 4000x3000 | 4 | 90 | - | - | 927 | 479 | 1495 | 546 | 530 | 100 |
| MODNet quantized | 1155x866 | 1 | 18 | - | - | 2575 | 24 | 2627 | 964 | 586 | 45 |
| MODNet quantized | 2000x1500 | 1 | 54 | - | - | 2576 | 71 | 2701 | 955 | 589 | 36 |
| MODNet quantized | 4000x3000 | 1 | 111 | - | - | 2576 | 434 | 3115 | 971 | 589 | 104 |
| MODNet quantized | 1155x866 | 4 | 18 | - | - | 905 | 24 | 947 | 976 | 622 | 9 |
| MODNet quantized | 2000x1500 | 4 | 54 | - | - | 911 | 71 | 1036 | 973 | 612 | 36 |
| MODNet quantized | 4000x3000 | 4 | 111 | - | - | 912 | 435 | 1447 | 965 | 686 | 104 |
| MODNet fp16 | 1155x866 | 1 | 18 | - | - | 3998 | 24 | 4040 | 710 | 556 | 45 |
| MODNet fp16 | 2000x1500 | 1 | 54 | - | - | 3992 | 71 | 4117 | 715 | 611 | 36 |
| MODNet fp16 | 4000x3000 | 1 | 116 | - | - | 4011 | 435 | 4552 | 748 | 629 | 104 |
| MODNet fp16 | 1155x866 | 4 | 17 | - | - | 1109 | 24 | 1165 | 759 | 589 | 36 |
| MODNet fp16 | 2000x1500 | 4 | 63 | - | - | 1111 | 71 | 1246 | 755 | 660 | 36 |
| MODNet fp16 | 4000x3000 | 4 | 111 | - | - | 1120 | 436 | 1650 | 738 | 654 | 104 |
| SlimSAM (quantized) | 1155x866 | 1 | 52 | 12969 | 298 | 13266 | 24 | 13331 | 1617 | 2110 | 37 |
| SlimSAM (quantized) | 2000x1500 | 1 | 55 | 12989 | 296 | 13285 | 74 | 13391 | 1594 | 2134 | 52 |
| SlimSAM (quantized) | 4000x3000 | 1 | 187 | 12796 | 297 | 13093 | 292 | 13559 | 1594 | 2148 | 67 |
| SlimSAM (quantized) | 1155x866 | 4 | 41 | 3644 | 87 | 3732 | 24 | 3819 | 1653 | 2141 | 74 |
| SlimSAM (quantized) | 2000x1500 | 4 | 41 | 3613 | 89 | 3700 | 78 | 3827 | 1623 | 2100 | 65 |
| SlimSAM (quantized) | 4000x3000 | 4 | 159 | 3650 | 86 | 3736 | 408 | 4291 | 1645 | 2156 | 72 |
| IS-Net (exclu, licence) | 1155x866 | 1 | 78 | - | - | 27197 | 41 | 27306 | 991 | 1181 | 134 |
| IS-Net (exclu, licence) | 2000x1500 | 1 | 83 | - | - | 27186 | 91 | 27356 | 996 | 1155 | 142 |
| IS-Net (exclu, licence) | 4000x3000 | 1 | 218 | - | - | 27445 | 311 | 27964 | 1037 | 1153 | 176 |
| IS-Net (exclu, licence) | 1155x866 | 4 | 46 | - | - | 6974 | 36 | 7070 | 1030 | 1227 | 134 |
| IS-Net (exclu, licence) | 2000x1500 | 4 | 47 | - | - | 6941 | 83 | 7073 | 1023 | 1217 | 142 |
| IS-Net (exclu, licence) | 4000x3000 | 4 | 176 | - | - | 6942 | 493 | 7601 | 1014 | 1197 | 176 |

Lecture rapide (4 fils / 1 fil, total, de 1 à 12 Mpx) : u2netp 1,0 à 1,5 s / 3,6 à 4,2 s ; MODNet quantifié 0,95 à 1,45 s / 2,6 à 3,1 s ; MODNet fp16 1,2 à 1,65 s / 4,0 à 4,6 s (plus lent que le quantifié sur ce CPU) ; SlimSAM 3,8 à 4,3 s / 13,3 à 13,6 s dont le décodeur seul ≈ 90 ms (4 fils) ou 300 ms (1 fil) à chaque tap ; IS-Net 7,1 à 7,6 s / 27,3 à 28,0 s. L'inférence ne dépend pas de la taille de la photo (entrée fixe) ; seul le post-traitement monte avec la taille (jusqu'à ≈ 0,5 s à 12 Mpx pour l'agrandissement du masque en JS). Le passage de 1 à 4 fils divise l'inférence par 3 à 4.

## Vrai navigateur (Chromium sans fenêtre, `agent-browser` 0.42.0, Chrome 159)

Page locale (`essai/page-navigateur.html`, servie par `essai/server.cjs`), même `onnxruntime-web` 1.31.1. Inférence seule sur un tenseur synthétique (320×320 pour u2netp, 512×512 pour MODNet quantifié), médiane de 5 passages après chauffe. `navigator.gpu` existe (true) mais n'a pas été utilisé ; `hardwareConcurrency` = 8.

| Modèle | Isolation cross-origin | Fils demandés | Fils réels | Chargement | Inférence |
|---|---|---|---|---|---|
| u2netp | oui (COOP/COEP) | 1 | 1 | 571 | 3 050 |
| u2netp | oui | 4 | 4 | 381 | 790 |
| u2netp | non | 4 | **1** (repli automatique) | 565 | 3 046 |
| MODNet quantifié 512×512 | oui | 1 | 1 | 764 | 1 800 |
| MODNet quantifié | oui | 4 | 4 | 767 | 655 |
| MODNet quantifié | non | 4 | **1** (repli automatique) | 698 | 1 820 |

Sans isolation cross-origin (cas Safari iPad sans les en-têtes COOP/COEP), ort-web retombe seul sur 1 fil. Chromium est environ 15 à 30 % plus rapide que Node sur ce CPU (u2netp 3,05 s contre 3,6 s à 1 fil ; MODNet 1,8 s à 512×512 contre 2,6 s à 512×672 environ, donc non comparable à l'identique). Le chiffre « vrai navigateur » est donc proche de celui de Node, un peu meilleur.

## Qualité

Planches : `planche-u2netp.jpg`, `planche-modnet.jpg` (version quantifiée), `planche-slimsam.jpg`, `planche-isnet.jpg` (référence, exclue pour licence) ; `apercu.jpg` : colonnes original, u2netp, MODNet, SlimSAM, IS-Net. Calculées à 4 fils sur les images de 2000 px, sans retouche du masque.

Points SlimSAM « garder » (fractions largeur, hauteur, posés à la main à partir d'une planche-contact) : table (0,33 ; 0,60, un seul dé rouge visé), portrait (0,50 ; 0,90, chemise), pied (0,50 ; 0,45), cheveux (0,55 ; 0,85, pull), animal (0,37 ; 0,41), plante (0,48 ; 0,45), papier (0,50 ; 0,90, la page), tableau (0,67 ; 0,60), verre (0,26 ; 0,55, rejoué après un premier point (0,217 ; 0,50) tombé à côté de la bouteille), jouet (0,27 ; 0,50, bloc vert), fruit (0,43 ; 0,51, une pomme), main (0,52 ; 0,48, le téléphone). Un seul point ne choisit qu'une partie ou un objet : ce n'est pas un détourage de scène entière.

Notes (0 inutilisable, 1 utilisable avec retouche, 2 bon), jugées à l'œil sur les planches :

| Cas | u2netp | MODNet | SlimSAM | IS-Net (réf.) | Défauts notables |
|---|---|---|---|---|---|
| objet sur table (dés) | 2 | 0 | 1 | 2 | MODNet : tout transparent ; SlimSAM : seulement le dé visé |
| portrait | 2 | 2 | 2 | 2 | quelques traces sur les cheveux (MODNet) |
| personne en pied (photo ancienne) | 1 | 2 | 1 | 2 | u2netp et SlimSAM : jambes et canne partiellement transparentes ; IS-Net garde un bout de chaise |
| cheveux longs | 0 | 1 | 0 | 2 | u2netp : seulement les cheveux ; MODNet : visage troué ; SlimSAM : seulement le visage |
| animal (chat) | 2 | 1 | 2 | 2 | MODNet garde l'herbe |
| plante en pot | 2 | 0 | 0 | 2 | MODNet et SlimSAM choisissent des feuilles de fond ; pot absent partout |
| dessin sur papier (page de carnet) | 1 | 1 | 2 | 1 | les modèles de saillance gardent les oiseaux et perdent le papier et le texte ; SlimSAM découpe la page |
| tableau blanc écrit | 2 | 0 | 0 | 1 | MODNet, SlimSAM : vide ; IS-Net : seul le texte reste, le tableau devient transparent |
| bouteille / verre | 1 | 0 | 1 | 1 | verres transparents mal rendus ; SlimSAM : une seule bouteille et une partie seulement |
| jouet sur fond chargé | 0 | 0 | 0 | 0 | le jouet est perdu, les chaussettes de l'enfant sont gardées (notes de u2netp et IS-Net ramenées de 1 à 0 à la relecture : le sujet visé est perdu) |
| fruit sur fond texturé | 2 | 0 | 1 | 1 | IS-Net garde les pieds de la table ; SlimSAM : une pomme |
| main qui tient un objet | 2 | 1 | 2 | 1 | MODNet : trou dans le téléphone ; SlimSAM et IS-Net : téléphone seul, la main est perdue |
| **Moyenne** | **1,42** | **0,67** | **1,00** | **1,42** | |

MODNet est un modèle de portrait : il est bon sur les personnes (portrait, pied) et inutilisable ailleurs, ce qui est attendu. Les notes de SlimSAM dépendent du point choisi, avec un seul tap.

## Ce qui n'a pas marché ou limite la mesure

- L'API de recherche de Commons a limité les requêtes (« too many requests ») : les recherches ont été espacées. Unsplash et Pexels non utilisés.
- Le cas « dessin sur papier » est une numérisation de carnet (domaine public), pas une photo de téléphone ; le cas « personne en pied » est une carte de visite ancienne (noir et blanc, avec bordure) ; ni l'un ni l'autre n'est représentatif d'une photo moderne. Le cas « jouet » montre un enfant ; les images sont de banque libre.
- Aucun test de mémoire dans un vrai navigateur (seule la RSS du processus Node est mesurée).
- IS-Net à 1 fil : 2 passages mesurés seulement (≈ 27 s l'un) pour tenir le temps ; SlimSAM à 1 fil : 3 passages.
- MediaPipe selfie_segmenter : non fait (optionnel).
- La MODNet fp16 tourne bien dans ort-web WASM avec entrées et sorties float32 mais n'apporte rien (plus lourd, plus lent).
- Normalisation de u2netp : division par 255 au lieu du maximum de l'image (comme `rembg`) ; l'effet sur la qualité n'a pas été comparé.
- Mesure d'un seul poste (une seule photo pour les temps), un seul CPU, VM partagée possible : bruit non évalué.

## Reproduire

Dans un dossier de travail : `npm i onnxruntime-web sharp`, poids téléchargés comme dans `essai/` ; `bash matrix.sh` (temps et mémoire), `node quality.mjs <modèle>` puis `node planches.mjs`. Résultats bruts : `essai/matrix.log`, `essai/browser.log`.
