# OH17 · O19 « Enregistrer le tableau en vidéo » : essai réel (2026-12-05)

Verdict : O19 n'est pas écrit. Mise à jour du 2026-12-06 (OJ56) : la coque macOS enregistre en WebM VP8 (section finale) ; reste le point 2 de « À refaire » (Linux) avant d'écrire O19.
Mise à jour du 2026-12-06 (OJ61) : **Linux enregistre aussi** quand GStreamer a ses greffons (`gst-plugins-bad`, `-good`, `libav`), WebKitGTK seul comme dans la coque (section « Essai Linux sur une machine de GitHub ») ; **O19 est écrit** (OJ61), avec un essai du moteur au démarrage qui cache « Enregistrer » là où le moteur refuse (la VM, par exemple). Sur la VM, seul Chromium enregistre. WebKitGTK (moteur de la coque Linux) refuse de
démarrer l'enregistrement, et ni le WebKit de Playwright ni la coque Linux ne se lancent sans paquet système ou sans écran.
La règle du brief s'applique : « Si WebKit refuse le WebM ou si la coque ne se lance pas, n'écris pas O19 ».

## Montage essayé

Celui qu'OH24 et OH30 ont prouvé dans la coque Windows (WebView2 158) : `#scene.captureStream()` donne 0 octet, car
`#scene` n'est repeint qu'à la demande. On enregistre donc une toile tierce qui recopie `#scene` puis `#interaction` à
chaque image (`requestAnimationFrame`), avec `MediaRecorder` et le type WebM accepté. Trois secondes, une pause d'une
demi-seconde au milieu. Code : `scripts/essais/oh17-o19/page.js`, joué par `chromium.mjs` et `webkitgtk.py`.

## Résultats par moteur

| Moteur | `MediaRecorder` | Types acceptés (`isTypeSupported`) | Enregistrement | Fichier |
|---|---|---|---|---|
| Chromium 159 (Playwright, sans tête) | oui | `video/webm` (vp8, vp9, vp8+opus) ; `video/mp4` et `avc1` aussi | oui, pause comprise | 174 Ko, VP8 1 280 × 900, 90 images lues par `ffprobe` ; trait visible (`docs/design/captures/outils-de-classe/garder-une-trace/essai-o19-chromium-image-45.png`) |
| WKWebView (coque macOS, `tauri dev`) | oui | `video/webm` (vp8, vp9, vp8+opus) et `video/mp4` (`avc1`) : les six types essayés sont acceptés | oui, pause comprise (`paused`) ; type produit `video/webm; codecs=vp8` | 52 à 101 Ko, VP8 1 280 × 768, 89 à 90 images lues par `ffprobe` (≈ 3 s) ; trait visible (`essai-o19-mac-image-45.png`, `essai-o19-mac-trait-pendant-image-45.png`) |
| WebKitGTK 2.52.6 (système, moteur de la coque Linux), écran virtuel `broadwayd` | oui | `video/webm` (vp8, vp9, vp8+opus) annoncés ; `video/mp4` non | **refusé** : `NotSupportedError: The MediaRecorder is unsupported on this platform` ; journal : `GStreamer element uritranscodebin not found` | aucun |
| WebKitGTK 2.52.6 avec `gstreamer1.0-plugins-bad`, `-good`, `-libav` (ubuntu-latest de GitHub, `xvfb-run`, OJ61) | oui | `video/webm` (vp8, vp9, vp8+opus) et `video/mp4` (`avc1`) : les six annoncés | oui, pause comprise (`paused`) ; type produit `video/webm; codecs=vp8` | 35 668 octets, VP8 1 280 × 900, 85 images lues par `ffprobe` ; trait visible (`essai-o19-linux-webkitgtk-image-45.png`) |
| Coque Linux (`tauri dev`, même machine, `xvfb-run`, OJ61) | oui | les six annoncés | oui, pause comprise ; `video/webm; codecs=vp8` ; page visible | 50 449 octets, VP8 1 280 × 800, 32 images lues par `ffprobe` (rendu logiciel de l'écran virtuel) ; trait visible (`essai-o19-linux-coque-image-16.png`) |
| WebKit de Playwright (build 2388) | non joué | — | ne démarre pas : « Host system is missing dependencies » (`libavif.so.16`, `libevent-2.1.so.7`, `libbacktrace.so.0`, `libmanette-0.2.so.0`) ; installer des paquets système est interdit | — |
| Coque Linux (`tauri dev`) | non jouée | — | aucun écran utilisable sur la VM (seuls ceux de l'écran de connexion `gdm`) ; pas de `Xvfb` | — |

Lecture : WebKitGTK annonce le WebM, puis refuse au démarrage, faute d'éléments GStreamer
(`gst-plugins-bad` : `uritranscodebin` ; aucun encodeur VP8 `vp8enc` sur la VM). Sur une machine Linux qui les a, il
enregistrerait peut-être : non vérifié. Sur Mac (WKWebView), l'essai du 2026-12-06 le confirme pour le Mac : la coque enregistre en WebM (VP8) la toile tierce de `page.js`.

## À refaire avant d'écrire O19

1. ~~Mac (WKWebView)~~ **Fait le 2026-12-06 : oui, WebM VP8** (section suivante).
2. ~~Linux avec `gstreamer1.0-plugins-bad` et `gstreamer1.0-plugins-good` (vpx) : `webkitgtk.py`, puis la coque.~~ **Fait le 2026-12-06 (OJ61) : oui, WebM VP8, `webkitgtk.py` et la coque** (section « Essai Linux sur une machine de GitHub »).
3. Le micro : permission de la coque (capacités Tauri, `NSMicrophoneUsageDescription` dans `Info.plist` sur Mac),
   seulement si les deux premiers points réussissent.

## Essai dans la coque macOS (OJ56, 2026-12-06)

Machine : macOS 27.2.1 (26B131), arm64 ; Safari 27.2 ; WebKit 22625.2.8.11.9 ; agent utilisateur
`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)`.
Coque lancée par `tauri dev` (interface servie par `vite`, aucun `tauri build`), modules Wasm construits à part. `page.js`
est joué sans geste humain par une balise ajoutée dans un clone jetable (ce banc n'est pas versionné : le chargeur, les `PointerEvent` de B et le carré rouge de C n'y sont pas) ; les traits sont des `PointerEvent` envoyés à `#stage`.
Le résultat part par `fetch` vers un petit serveur local. Fichiers lus par `ffprobe`, image du milieu extraite et regardée.

| Essai | Fichier | Images | Trait sur l'image 45 |
|---|---|---|---|
| A : trait tracé avant l'enregistrement | 51 939 octets, VP8 1 280 × 768 | 89 | visible |
| B : trait tracé pendant l'enregistrement | 71 306 octets | 90 | visible, les deux traits |
| C : comme A, avec un carré rouge qui bouge | 101 228 octets | 89 | visible |

Verdict du point 1 : **O19 est jouable dans la coque macOS** avec le montage de la toile tierce. `MediaRecorder` accepte
`video/webm` (vp8) et `video/mp4` (`avc1`) ; avec `mimeType: "video/webm"` (le choix de `page.js`), le moteur produit `video/webm; codecs=vp8`. L'enregistrement sans aucun type n'est pas essayé. La pause et la
reprise marchent. Le MP4 est annoncé mais non essayé à l'enregistrement.

Piège de l'essai : écran du Mac en veille ou fenêtre masquée, `document.visibilityState` vaut `hidden`, `requestAnimationFrame` s'arrête et les minuteries ralentissent fortement, et la page ne rend qu'**une image** (1 848 octets). Ce n'est pas un défaut du moteur : la
page doit être visible pendant l'enregistrement. L'essai C (toile qui change à chaque image) servait à écarter l'hypothèse d'une toile statique ignorée par WebKit : A suffit déjà, la toile tierce étant repeinte à chaque image.

Captures de l'image 45 : `docs/design/captures/outils-de-classe/garder-une-trace/essai-o19-mac-image-45.png` (essai A) et `essai-o19-mac-trait-pendant-image-45.png` (essai B ; le second trait déborde de la feuille et porte un segment droit, car les `PointerEvent` envoyés à la chaîne se sont espacés : défaut du banc, pas de l'enregistrement). Aucune capture pour C.

## Essai Linux sur une machine de GitHub (OJ61, 2026-12-06)

Run : https://github.com/jejeasterix/roomboard/actions/runs/47604890525 (workflow temporaire `essai-o19-linux.yml`, branche
`essai/oj61-o19-linux`, jamais fusionnée, supprimée après le run). Machine `ubuntu-latest` (Ubuntu 26.04), WebKitGTK
2.52.6 (`libwebkit2gtk-4.1-0` 2.52.6-0ubuntu0.26.04.2), paquets posés sur la machine de GitHub seulement :
`gstreamer1.0-plugins-bad`, `gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-base`, `gstreamer1.0-libav`,
`libwebkit2gtk-4.1-dev`, `xvfb`, `ffmpeg` (et `libxdo-dev`, `libssl-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` pour la coque).

- **WebKitGTK seul** : `xvfb-run python3 scripts/essais/oh17-o19/webkitgtk.py` sur l'interface construite, servie par
  `SERVIR=1 node scripts/essais/oh17-o19/chromium.mjs`. `MediaRecorder` présent, six types annoncés, démarrage, pause
  (`paused`), reprise et arrêt ; 35 668 octets, VP8 1 280 × 900, **85 images** lues par `ffprobe` en 3 s ; image 45 : trait
  visible. Le journal GStreamer ne dit plus `uritranscodebin not found` ; il signale seulement `isobmff` et `fmp4` absents
  (MP4, que RoomBoard n'emploie pas).
- **Coque Linux** : `xvfb-run pnpm tauri dev --no-watch`, lancée et prête en **100 s** (compilation comprise, sous la borne
  de 20 min). `page.js` joué dans une copie jetable de l'interface (balise ajoutée à `dist/index.html`, `connect-src`
  élargi à `http://127.0.0.1:9999` dans la copie seulement), résultat renvoyé par `fetch` à un petit récepteur. Page
  `visible` ; 50 449 octets, VP8 1 280 × 800, **32 images** en ≈ 3 s : l'écran virtuel sans accélération (Mesa : « DRI3
  error ») rend moins d'images que le Mac ; image 16 : trait visible. `ffmpeg` signale un paquet tronqué à la lecture, sans
  gêner l'extraction ; non vu sur WebKitGTK seul.

Lecture : la coque Linux enregistre dès que GStreamer a ses greffons ; sans eux (la VM), le moteur refuse au démarrage.
O19 (OJ61) en tient compte : un essai d'une fraction de seconde au démarrage décide si « Enregistrer » s'affiche.

