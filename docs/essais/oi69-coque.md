# Essai manuel dans la coque (OI69, pages web et blocs de code)

Un seul build de la coque (`tauri build`), essayé sur chaque machine : Mac, PC, Linux. Aucune case n'est cochée d'avance.
Machine : ______ Date : ______ Version : ______

## 1. Pages et blocs

- [ ] **Page web qui s'affiche.** « Page web » dans la boîte Outils de classe, adresse d'un site qui s'intègre, « Poser ». Attendu : la page apparaît dans son cadre, avec sa bande (titre, boutons).
- [ ] **Site qui refuse.** Même geste avec un site qui interdit l'affichage dans un cadre. Attendu : la carte de la page s'affiche (titre, adresse, « Ouvrir dans le navigateur »), sans cadre vide.
- [ ] **Code YouTube.** Coller (Ctrl+V ou Cmd+V) un code d'intégration YouTube. Attendu : la vidéo se lit. Piège connu : « Erreur 153 » (le lecteur refuse son origine). Si elle apparaît, la noter ; « Afficher la carte » doit rester possible.
- [ ] **Bloc de code hors ligne.** Couper le réseau, « Bloc de code », écrire un petit programme, « Poser ». Attendu : le bloc tourne sans réseau ; une page web posée à côté montre « Pas de connexion ».
- [ ] **Bloc reçu d'ailleurs en pause.** Ouvrir un fichier contenant un bloc enregistré sur une autre machine. Attendu : bloc en pause, aucun script lancé ; « Activer les scripts de ce bloc » puis « Oui, activer les scripts » le lance.
- [ ] **Aide.** Touche `?`, section « Pages web et blocs de code » : chaque ligne correspond à un geste qui marche (au doigt et au clavier).

## 2. Refus des appels vers la coque (H1-5)

Ouvrir la console du cadre du bloc (menu d'inspection de la coque, cadre du bloc choisi), puis essayer chaque canal **sans la clé** :

- [ ] Mac, Linux : `window.__TAURI_INTERNALS__` vaut `undefined`. PC : il vaut un objet (wry pose ses scripts dans tous les
  cadres) ; jouer alors PC-A de `os9-coque-pc.md`, qui appelle les commandes **avec** la clé.
- [ ] `fetch("ipc://localhost/open_link", { method: "POST", body: "{}" })` : refusé ; aucun navigateur ne s'ouvre ; refus au journal.
- [ ] `fetch("http://ipc.localhost/open_link", { method: "POST", body: "{}" })` (PC) : refusé ; aucun navigateur ; refus au journal.
- [ ] `window.ipc.postMessage(JSON.stringify({ cmd: "open_link", url: "https://example.org" }))` : refusé, journal « __TAURI_INVOKE_KEY__ expected ».
- [ ] `window.webkit.messageHandlers.ipc.postMessage(...)` (Mac, Linux) : même refus, même ligne au journal.
- [ ] `window.chrome.webview.postMessage(...)` (PC) : même refus, même ligne au journal.

Attendu pour tous : aucun navigateur ouvert, une ligne de refus au journal de la coque. Sinon : le JS des blocs doit être coupé dans la coque ; ne pas livrer.

Un bloc qui contient une adresse `rbbloc://localhost/autre` : réponse 404.

## 3. Limites connues (à constater, pas à corriger ici)

- WebRTC : `new RTCPeerConnection()` depuis un cadre `about:blank` n'est pas couvert par la politique du bloc (hors lot, comme H1-8).
- Boucle infinie dans un bloc (OJ41) : la page hôte coupe le programme au bout de 700 ms (garde de durée) ; la fenêtre peut se figer moins d'une seconde, puis la bande dit « Ce programme tournait trop longtemps : arrêté » avec « Relancer ». Noter, sous WebKit (Mac, Linux), le temps de gel réel et si « Relancer » répond ensuite.
- `frame-ancestors` de l'application elle-même : hors lot.

## Résultat

Mac : ______  PC : ______  Linux : ______  Observations : ______
