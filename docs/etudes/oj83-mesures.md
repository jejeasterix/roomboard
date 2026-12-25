# OJ83 : mesures du détourage (premier lot)

Date : 2026-12-07. Machine : la VM du bureau (Xeon Silver 4110 à 2,1 GHz, 8 cœurs, sans GPU), Chromium sans tête de
Playwright, charge de la VM entre 6 et 8 pendant la mesure (d'autres ouvriers tournaient). Commande :

```sh
node scripts/essais/oj83-detourage-mesure.mjs
```

Elle sert l'application construite (`apps/web/dist`) et une page qui crée **le Worker de l'application**
(`assets/detourage-worker-*.js`) et lui demande des détourages comme le fait le panneau. Photos fabriquées (fond
bruité, disque au centre) de 1, 3 et 12 Mpx. Chaque temps compte tout : décodage de la photo, calcul, agrandissement,
encodage du PNG et copie d'affichage.

## Temps d'un « Retirer le fond »

Sans isolation (comme l'application aujourd'hui : 1 fil) :

| photo | 1er passage, chargement compris (ms) | médiane des 3 suivants (ms) | un trait du pinceau (ms) |
|---|---|---|---|
| 1 Mpx (1000 × 1000) | 4233 | 3194 | 53 |
| 3 Mpx (2000 × 1500) | 3232 | 3267 | 116 |
| 12 Mpx (4000 × 3000) | 3895 | 3812 | 436 |

Page isolée (COOP/COEP : 4 fils) :

| photo | 1er passage, chargement compris (ms) | médiane des 3 suivants (ms) | un trait du pinceau (ms) |
|---|---|---|---|
| 1 Mpx (1000 × 1000) | 2277 | 1029 | 52 |
| 3 Mpx (2000 × 1500) | 1157 | 1191 | 119 |
| 12 Mpx (4000 × 3000) | 1785 | 2062 | 478 |

- Chargement du moteur et du modèle, une fois par séance : ≈ 1,0 s sur 1 fil (4 233 − 3 194 ms), ≈ 1,2 s sur 4 fils.
- 4 fils : 2 à 3,2 fois plus rapide. L'application ne pose pas COOP/COEP : elle tourne sur 1 fil (D5 du cadrage).
- Un trait du pinceau : 0,05 à 0,5 s, encodage du PNG compris (le Worker garde les pixels décodés).
- Essai navigateur `oj83-detourage-navigateur.mjs` sur la même VM : premier détourage d'une photo de 320 × 240 en
  4,0 à 4,2 s, chargement compris.
- L'étude OI89 mesurait 3,6 à 4,2 s sur 1 fil dans Node ; même ordre ici dans un vrai navigateur.

## Poids ajouté au paquet de l'application

Comparaison des `apps/web/dist` de `origin/main` (5bc79a69) et de la branche, construits sur la VM :

| fichier | avant | après | chargé |
|---|---|---|---|
| `assets/index-*.js` (paquet du démarrage) | 1 432 710 o | 1 444 758 o (+12 048 o) | au démarrage |
| `assets/detourage-worker-*.js` | — | 10 815 o | au premier « Retirer le fond » |
| `assets/ort.wasm.bundle.min-*.js` | — | 77 401 o | au premier « Retirer le fond » |
| `assets/ort-wasm-simd-threaded-*.wasm` | — | 14 848 852 o | au premier « Retirer le fond » |
| `assets/u2netp-*.onnx` | — | 4 574 861 o | au premier « Retirer le fond » |
| **dist entier** | 49 698 128 o | 69 222 105 o (+19 523 977 o, ≈ +19,5 Mo) | |

Les modules Wasm du cœur ne changent pas (aucune ligne Rust touchée) : tailles dans la PR (`scripts/verifier.sh`).

## Mesurer sur l'iPad et le PC de classe (geste de Jérôme)

1. Sur la VM (ou toute machine du réseau qui a le dépôt construit) : `node scripts/essais/oj83-detourage-mesure.mjs --serveur --reseau`
   (port 8083 par défaut, `--port N` pour un autre). La commande affiche les adresses à ouvrir.
2. Sur l'iPad (Safari) ou le PC (Edge) : ouvrir `http://<adresse>:8083/mesure`, toucher « Mesurer », attendre « fini »
   (une minute environ), photographier le tableau et l'en-tête (navigateur, cœurs, fils).
3. `?isole=1` ne donne plusieurs fils que dans un contexte sûr (https ou `localhost`) : depuis l'iPad, par une adresse
   `http://` du réseau, la page reste sur 1 fil, comme l'application.
4. Arrêter le serveur par Ctrl+C.
