# Fichier du détourage (OJ83)

`u2netp.onnx` : version petite de U²-Net (Qin et al., 2020), convertie en ONNX par le projet `rembg`.

- Code du réseau : https://github.com/xuebinqin/U-2-Net (licence Apache-2.0).
- Fichier ONNX : https://github.com/danielgatis/rembg/releases/tag/v0.0.0 (`u2netp.onnx`), téléchargé le 2026-12-07.
- Taille : 4 574 861 octets.
- SHA-256 : `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`.

**Réserve de licence (acceptée par Jérôme le 2026-12-07)** : les poids n'ont pas de licence écrite propre (l'auteur
les publie hors de son dépôt Apache-2.0) ; leurs images d'entraînement (DUTS) viennent d'ImageNet, dont les
conditions visent « non-commercial research and educational purposes ». Étude : `docs/etudes/oi89-detourage-automatique.md`
(§ 1) ; avis complet dans `THIRD_PARTY_NOTICES.md`.

Le Worker du détourage le cite par `new URL(…, import.meta.url)` : vite le copie tel quel dans l'application construite
(`dist/assets/u2netp-*.onnx`), à côté du moteur d'`onnxruntime-web` : aucun téléchargement à l'exécution.
