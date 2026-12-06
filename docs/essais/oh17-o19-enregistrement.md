# OH17 · O19 « Enregistrer le tableau en vidéo » : essai réel (2026-12-05)

Verdict : O19 n'est pas écrit. Sur la VM, seul Chromium enregistre. WebKitGTK (moteur de la coque Linux) refuse de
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
| WebKitGTK 2.52.6 (système, moteur de la coque Linux), écran virtuel `broadwayd` | oui | `video/webm` (vp8, vp9, vp8+opus) annoncés ; `video/mp4` non | **refusé** : `NotSupportedError: The MediaRecorder is unsupported on this platform` ; journal : `GStreamer element uritranscodebin not found` | aucun |
| WebKit de Playwright (build 2388) | non joué | — | ne démarre pas : « Host system is missing dependencies » (`libavif.so.16`, `libevent-2.1.so.7`, `libbacktrace.so.0`, `libmanette-0.2.so.0`) ; installer des paquets système est interdit | — |
| Coque Linux (`tauri dev`) | non jouée | — | aucun écran utilisable sur la VM (seuls ceux de l'écran de connexion `gdm`) ; pas de `Xvfb` | — |

Lecture : WebKitGTK annonce le WebM, puis refuse au démarrage, faute d'éléments GStreamer
(`gst-plugins-bad` : `uritranscodebin` ; aucun encodeur VP8 `vp8enc` sur la VM). Sur une machine Linux qui les a, il
enregistrerait peut-être : non vérifié. Sur Mac (WKWebView), le WebM de `MediaRecorder` serait pris depuis Safari 18.4 : souvenir non vérifié, ni dans les
notes de Safari ni dans la coque.

## À refaire avant d'écrire O19

1. Mac (WKWebView) : lancer la coque, ouvrir la console de la page, coller `page.js`, relever `window.__o19`.
2. Linux avec `gstreamer1.0-plugins-bad` et `gstreamer1.0-plugins-good` (vpx) : `webkitgtk.py`, puis la coque.
3. Le micro : permission de la coque (capacités Tauri, `NSMicrophoneUsageDescription` dans `Info.plist` sur Mac),
   seulement si les deux premiers points réussissent.
