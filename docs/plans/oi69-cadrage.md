# OI69 — Intégration HTML : page web, code d'intégration, bloc de code — cadrage

## 1. Demande et gabarit

Demande (Jérôme, 30/11 vers 17:25, à « Le chapitre 9, tu me le décris en deux lignes ? ») : « l'idée ici est d'avoir la
possibilité de mettre des iframes, du code html / css et si tu as d'autre suggestions » — chapitre 9 « Intégration HTML » :
poser dans le tableau une page web, un code d'intégration collé et un bloc de code (HTML, CSS, JavaScript), cloisonnés,
jouables au doigt puis au clavier, enregistrés, rouverts et exportés sans trou.

Gabarit : **chantier** (40 questions au plus ; 39 consommées). Mode autonome : aucune question n'a été posée à Jérôme.

Prémisses du brief démenties par le code de `main` (7c451a46) :

- **P1. Un `srcdoc` sans `allow-same-origin` ne peut pas exécuter le JavaScript du bloc dans RoomBoard.** Un document
  `about:srcdoc` hérite de la CSP de son parent (règle du « policy container » de HTML) ; une `<meta>` CSP dans le srcdoc
  ne fait que s'y ajouter. Or la CSP de la coque est `script-src 'self' 'wasm-unsafe-eval'` (`tauri.conf.json:15`), servie
  aussi par le banc (`commun.mjs:259`, en-tête de chaque réponse, `:44`). Le script en ligne du bloc serait donc refusé,
  et ouvrir `script-src` de l'application est exclu par le brief. Le bloc est servi par une **page hôte** d'adresse non
  locale, qui porte sa propre CSP (DA-3, DA-5). Conséquence : `frame-src` gagne, en plus de `https:`, le schéma de cette
  page hôte (`rbbloc:` et `http://rbbloc.localhost`). Rien d'autre ne s'ouvre. Le premier essai de T3 le prouve (rouge
  attendu avec `srcdoc`).
- **P2. « Préfère ne pas toucher `crates/` » : tenu sans élément neuf dans le cœur.** Un genre d'élément neuf coûte plus
  que les 1 024 o de marge Wasm permis (un champ de vue seul a coûté 3 688 o, `docs/essais/taille-wasm.md:468`). Or la
  marge n'est plus que de 35 139 o (`taille-wasm.md:471`). Le patron de la formule d'OH46 (DA-3 de
  `oh46-maths-cadrage.md:49`) s'applique : une **image PNG ordinaire qui porte son contenu dans un bloc `iTXt`**. Le module
  Wasm ne bouge pas ; seule la coque (`crates/roomboard-shell`, natif) gagne la page hôte.
- **P3. « Ancien lecteur ignore l'élément » : il fait mieux.** Une version d'avant le lot voit une image (la carte), avec
  le badge de lien pour une page web. Aucun cadre inconnu, rien de perdu.
- **P4. D27 du socle** (`socle-cadrage.md:54`, « aucune ressource réseau à l'exécution ») est amendée sur un point :
  RoomBoard ne charge toujours rien de lui-même. Un cadre Page web charge l'adresse posée par l'utilisateur, et rien
  d'autre. `scripts/controle-hors-ligne.mjs` admet alors `https:` dans `frame-src` seulement.
- **P5. La détection du refus d'affichage ne peut pas être sûre dans la page.** Un cadre bloqué par `X-Frame-Options` ou
  `frame-ancestors` déclenche quand même `load`, et son contenu reste illisible, qu'il soit bloqué ou non. Lire les
  en-têtes depuis la coque demanderait un client HTTP, absent de `Cargo.lock`. Méthode retenue : DA-4.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Où vit l'élément | Image PNG ordinaire (`AddImage`) dont l'asset porte un bloc `iTXt` de clé `roomboard-web`. Aucun genre d'élément, aucune commande, aucun octet Wasm. Noms d'asset : `page-web.png`, `bloc-de-code.png` (filtre rapide avant la lecture des octets). | brief (« préfère ne pas toucher `crates/` ») ; patron `oh46-maths-cadrage.md:49` (DA-3) ; marge `taille-wasm.md:471` | oui (migrable vers un genre du cœur, DA-1) |
| 2 | Contenu du bloc `iTXt` | JSON UTF-8 non compressé, schéma v1 (DA-6). Page : `{v:1,type:"page",url,title,card?,mark?}`. Code : `{v:1,type:"code",html,css,js,settings,mark}`. Lecture défensive : JSON invalide, version inconnue ou borne dépassée → image ordinaire. | canal, choix 4 ; DA-3 d'OH46 | oui (version `v`) |
| 3 | Adresse de la page | Aussi écrite dans `look.link` de l'image (règle du cœur `validLink`, http, https ou mailto, 2 048 caractères au plus), plus https seul côté page. Un ancien lecteur et la CLI ont donc le badge de lien. | `core/look.ts:101` ; T18 (`host-tauri.ts:255`) | oui |
| 4 | Image de l'élément (carte) | PNG dessiné au canvas à la pose (titre, adresse raccourcie, mention « Page web » ou « Bloc de code »). C'est l'image de secours : écran sans cadre vivant, export PDF, miniature, CLI, version ancienne. | canal, choix 6 ; `encodePng` (`png-encode.ts:78`) | oui |
| 5 | Mise à jour du contenu | Nouvel asset (contenu adressé par empreinte) : `Delete` puis `AddImage` puis `Restack` au même rang, en une étape `runAll`. Jamais `Fill` d'image, qui écrirait `sourceAsset`. | `engine.ts:297-299` (T37) ; `image.rs:296-330` | oui |
| 6 | Taille d'une page web | Boîte de l'image ; défaut 960 × 540. Un code d'intégration donne `width` et `height` (entiers, bornés à 160..3840 × 90..2160 ; pourcentage ou absent : défaut). | canal, choix 2 ; hypothèse H2-1 | oui |
| 7 | Entrée « adresse » | Texte collé, une fois rogné, qui est une seule adresse `https://` valide (`URL`, 2 048 caractères au plus) → page web. `http:` refusé : « Seules les adresses sécurisées (https) s'affichent dans un tableau. » | canal, choix 1 et 2 | oui |
| 8 | Entrée « code d'intégration » | Le texte (`text/plain`, sinon `text/html`) contient `<iframe` : lu par `DOMParser` « text/html » (aucun script exécuté, rien chargé). On ne garde que le premier `<iframe>` : `src` en `https://`, `width`, `height`, `title`. Sans `src` https : « Ce code ne contient pas d'adresse de page sécurisée. Collez le code « Intégrer » proposé par le site. » Le code n'est jamais inséré tel quel. | canal, choix 2 ; patron `html-table.ts:3`, port `parseHtml` (`workspace.ts:876`) | oui |
| 9 | Réécritures | `youtube.com/watch?v=ID`, `youtu.be/ID`, `/shorts/ID`, `/embed/ID` → `https://www.youtube-nocookie.com/embed/ID` (`start` gardé, `t=` converti en secondes) ; `vimeo.com/ID` → `https://player.vimeo.com/video/ID`. Les autres adresses restent telles quelles. Table de données `web-sites.ts`. | brief (youtube-nocookie) | oui |
| 10 | Ordre du collage | Objets RoomBoard → `<table>` HTML → **code d'intégration** → **adresse seule** → texte à tabulations → images. L'adresse seule n'est prise que si le collage n'a aucun fichier joint (sinon repli PC9 sur les images) ; une cible éditable n'est jamais prise. | `paste.ts:1-3`, `:49-63` (repli `:52-54`, images `:58-59`) | oui |
| 11 | Entrées au doigt | Deux actions de barre, par les données des outils : « Page web » (feuille : un champ « Adresse ou code d'intégration », bouton « Coller », bouton « Poser ») et « Bloc de code » (éditeur). Aucune touche à la mise en page des barres. | brief (tactile d'abord ; OI60, OI61) ; D22 (`socle-cadrage.md:49`) | oui |
| 12 | Calque des cadres | Un calque DOM `rb-web-host` dans `#stage`, au-dessus des canvas. Un cadre par élément vivant de la page montrée, placé par `cssMatrix(camera, matrice)`. Hors de la page montrée, ou onglet masqué : démonté (décision 39). Au plus 6 cadres vivants par page ; au-delà, la carte et un bouton « Afficher ». | `text-editor.ts:120` ; `board-session.ts:221` ; hypothèse H2-2 | oui |
| 13 | Bande du cadre | Bande DOM de 48 px **au-dessus** de la boîte, hors de la page et hors du document : poignée (glisser = déplacer), titre (toucher = sélectionner), puis les boutons selon le cas : « Ouvrir dans le navigateur », « Arrêter » ou « Relancer », « Activer les scripts de ce bloc » ou « Afficher la page » (venu d'ailleurs), « Utiliser la page » (décision 38). Jamais imprimée. | brief (poignée et barre toujours hors de la page) | oui |
| 14 | Sélection | Élément sélectionné : le cadre est masqué (`visibility:hidden`, rien n'est rechargé) et la carte apparaît, avec les poignées habituelles (déplacer, redimensionner, tourner). Désélection : le cadre revient. | contrainte « jamais capturer le doigt » ; poignées dessinées au canvas sous le calque | oui |
| 15 | Bacs à sable d'une page web | `sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"` (l'origine est celle du site, jamais celle de RoomBoard) ; `allow="fullscreen; picture-in-picture; encrypted-media; autoplay"` ; `referrerpolicy="strict-origin-when-cross-origin"`. Ni `allow-popups` ni `allow-top-navigation` : un lien du site ne s'ouvre pas, « Ouvrir dans le navigateur » le remplace. | canal, choix 1 | oui |
| 16 | Refus d'affichage | DA-4 : sites connus d'emblée en carte, délai de 10 s, bascule « Afficher la carte » enregistrée (`card:true`). | P5 ; brief (méthode réaliste, limite écrite) | oui |
| 17 | Hors ligne | `navigator.onLine` faux, ou évènement `offline` : aucun cadre de page monté. La carte s'affiche, et la bande dit « Pas de connexion ». Au retour en ligne, le cadre est remonté. Le bloc de code déjà monté marche toujours. Coque : `rbbloc` est local, un bloc se monte aussi hors ligne. Navigateur : sans service worker, la page hôte ne se recharge pas sans serveur ; un bloc monté avant la coupure continue, un bloc à monter (ou « Relancer ») hors ligne montre la carte et « Pas de connexion » (limite H1-11). | canal, choix 5 ; contre-relecture I4 | oui |
| 18 | Ouvrir dans le navigateur | `ShellPort.openLink` : commande `open_link` dans la coque, `window.open` dans le navigateur. Aucun code neuf de coque. | `files.ts:145` ; `host-tauri.ts:263` ; `shell-web.ts:20` | oui |
| 19 | Page hôte du bloc | Fichier statique `apps/web/public/bloc-hote.html`. Coque : schéma `rbbloc` (`rbbloc://localhost/bloc-hote.html`, ou `http://rbbloc.localhost/…` sous Windows et Android, par `convertFileSrc(…, "rbbloc")`), qui ne sert que ce seul chemin (tout autre : 404), avec les octets du `frontendDist` et la CSP du bloc en en-tête. Navigateur : même fichier, même origine, servi avec cette CSP (le banc l'envoie, DA-5). | P1 ; `host-tauri.ts:361` (`convertFileSrc`) | oui |
| 20 | Bac à sable du bloc | `sandbox="allow-scripts"` seul : origine opaque, sans `allow-same-origin`, `allow-popups`, `allow-forms`, `allow-top-navigation` ni `allow-modals`. | canal, choix 3 | oui |
| 21 | CSP du bloc | En-tête de la page hôte, avec `sandbox allow-scripts` et `frame-ancestors` (origines de l'application) ; même règle, hors ces deux directives, en `<meta>` statique dans `bloc-hote.html`. L'amorce refuse de travailler si `self.origin !== "null"` (DA-3). | canal, choix 3, étendu ; contre-relecture B1 | oui |
| 22 | CSP de la coque | Ajout de la seule directive `frame-src` : `https:` en T2 (priorité 1), puis `rbbloc: http://rbbloc.localhost` en T3 (bloc) ; `script-src` inchangé. | canal, choix 1 ; P1 | oui |
| 23 | Contrôle hors ligne | `controle-hors-ligne.mjs` : `https:` et `rbbloc:` admis dans `frame-src` seulement ; hôtes des réécritures dans une liste à part, `FRAMED_HOSTS` (« chargés seulement dans un cadre posé par l'utilisateur »), distincte de `NON_FETCHED_HOSTS`. `coque-csp.test.sh` vérifie la ligne `frame-src`. | `controle-hors-ligne.mjs:27-35` ; `coque-csp.test.sh:9-12` | oui |
| 24 | Marque d'origine | HMAC-SHA-256 (Web Crypto) du contenu du bloc et de l'adresse d'une page, sous un secret de 32 octets propre à l'installation, gardé dans les réglages locaux et jamais écrit dans un fichier (DA-7). | canal, choix 3 (à trancher par le cadreur) ; `asset-store.ts:13` (Web Crypto déjà utilisé) | oui |
| 25 | Venu d'ailleurs | Bloc à marque absente ou fausse : scripts en pause (HTML et CSS seuls), bouton « Activer les scripts de ce bloc » (avertissement, marque réécrite, une étape). Page web à marque fausse : carte seule, aucune requête vers son adresse, bouton « Afficher la page » (même règle). L'éditeur ne contourne pas la pause : aperçu sans JS, « Enregistrer » garde la marque fausse tant que « Activer » n'a pas été touché (DA-7). | canal, choix 3 ; contre-relecture I1, I5 | oui |
| 26 | Arrêter | Bouton de la bande sur un bloc actif : le cadre est recréé et le code renvoyé sans JS (« Scripts arrêtés », bouton « Relancer »). État de séance, jamais enregistré. | canal, choix 3 | oui |
| 27 | Navigation du bloc | Un second `load` du cadre d'un bloc (il a changé de page) arrête le bloc : « Ce bloc a voulu changer de page : arrêté ». Dès ce `load`, plus aucun envoi (code, réglages) vers ce cadre. | modèle de menace (DA-2) ; contre-relecture m6 | oui |
| 28 | Réglages et fin de partie | Interface `postMessage` à données seules, format exact en DA-6. Types : texte, nombre, image, liste, lignes. Fin de partie acceptée seulement de son propre cadre, bornée, lisible seulement (bande et oracle). | canal, choix 7 | oui |
| 29 | Saisie des réglages | Dans ce lot : quatrième zone « Réglages » de l'éditeur, en texte JSON vérifié, avec un message clair par erreur. Le formulaire par type appartient au chapitre 16. | canal, choix 7 (« pas d'éditeur d'activités ») ; hypothèse H1-4 | oui |
| 30 | Éditeur du bloc | Feuille plein écran : trois zones (« Structure — HTML », « Apparence — CSS », « Comportement — JavaScript »), plus « Réglages ». Aperçu en direct (même page hôte, 400 ms après la dernière frappe). Boutons « Poser » ou « Enregistrer », et « Annuler ». Zones `spellcheck=false`, `autocapitalize=off`, police à chasse fixe. | brief (priorité 3) ; vocabulaire (jamais « HTML » seul) | oui |
| 31 | Bornes du contenu | `html` + `css` + `js` ≤ 256 Kio (UTF-8) ; `settings` ≤ 1 Mio ; bloc `iTXt` total ≤ 1,5 Mio ; `title` ≤ 200 caractères ; `url` ≤ 2 048. Vérifiées à l'écriture et à la lecture. | canal, choix 7 (« longueurs bornées ») ; hypothèse H2-3 | oui |
| 32 | Actions d'image masquées | Une image web n'a ni « Image » (rognage, luminosité), ni le pot (`fillCommand` la traite comme un cadre). « Modifier » (bloc) et « Ouvrir dans le navigateur » (page) arrivent par la table `OBJECT_ACTIONS`/`SHOWN`. Vue de sélection : champ `selectionWeb: { id, type: "page" \| "code" } \| null` à côté de `selectionImage` (qui vaut alors null), actions `edit-block` et `open-page` dans `SelectionAction`. | `object-bar.ts:19`, `:49`, `:53` ; `engine.ts:879` ; `item-state.ts:49` ; `App.tsx:493` ; `toolbar-host.ts:13` ; `fill-target.ts:88` | oui |
| 33 | Export PDF et CLI | Aucun code d'export : l'image (la carte, ou l'image de secours) est dessinée comme toute image. La CLI ajoute le champ `web` à l'état (`state`), une note dans `FORMAT_LOTS`, ses tests et `cli-essai.mjs`. | canal, choix 6 ; profil § CLI (D15) | oui |
| 34 | Bloc dans le PDF | Toujours la carte « Bloc de code » (titre : `<title>`, sinon le premier `<h1>`, sinon « Bloc de code »). Une image du bloc vivant n'est pas possible sans dépendance (aucune API de capture d'un cadre). | canal, choix 6 (« si possible ») | oui |
| 35 | Suggestions (priorité 4) | (a) « Écrire dessus » : l'encre posée sur un cadre au repos devient visible, par un trou dans la scène (DA-8) ; (b) image de secours choisie par l'utilisateur, ré-encodée en PNG avec le bloc, et QR code sur la carte (module neuf sans dépendance, DA-9) ; (c) liste de sites autorisés dans les Réglages (vide : tout est permis). | brief (priorité 4) | oui |
| 36 | Aide et vocabulaire | Chaque geste et sa touche dans l'Aide `?` (DA-10). Libellés de la décision 30 et de DA-10 ; aucun mot de `vocabulaire-interdit.json`, rien dans `vocabulaire-dette.json`. Les chaînes non montrées (CSP, gabarit de la page hôte) portent la dispense `// vocabulaire :`. | brief ; `vocabulaire.test.ts:1-5` | oui |
| 37 | Essais | Essai navigateur `scripts/essais/oi69-integration-navigateur.mjs` (S1 à S5), ajouté à `verifier.sh --e2e`. Les sites sont simulés par `page.route` (un site qui s'affiche, un site `X-Frame-Options: DENY`) : aucun réseau réel. Essai coque manuel écrit (`docs/essais/oi69-coque.md`, Mac et PC). | `verifier.sh:144-230` ; profil (« essais de plateforme séparés ») | oui |
| 38 | Repos et usage (dès la priorité 1) | Un cadre est **au repos** par défaut : `pointer-events:none`, le doigt, le stylet, le pincement, les deux doigts et la molette vont au tableau, comme sur une image. « Utiliser la page » (ou « Utiliser le bloc ») dans la bande le rend actif : il reçoit le doigt, gestes de vue compris. Toucher hors du cadre, Échap rendu au tableau, changement de page ou d'onglet : retour au repos. Un cadre qui vient d'être posé est actif. Avant P4, l'encre posée sur un cadre au repos est cachée par lui (DA-8 la rend visible). | brief (tactile d'abord, « jamais capturer le doigt ») ; contre-relecture I9 | oui |
| 39 | Onglets | Masquer un onglet (`board-session.ts:915`) démonte ses cadres ; le montrer les remonte (page rechargée, bloc relancé, résultat de fin de partie gardé dans la séance). | `board-session.ts:224`, `:915` ; contre-relecture I8 | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe et de la recherche.

### Persistance et format (`.roomboard`, `.rbitem`, presse-papiers)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core/src/commands.rs:132` (`AddImage`), `:37-430` (commandes) | non | pose par `AddImage`, aucune commande neuve (décision 1) | V |
| `crates/roomboard-core/src/element.rs:171` (`UnknownView`), `media.rs`, `model3d.rs` | non | aucun genre neuf | V |
| `crates/roomboard-core/src/image.rs:296-330` (`cmd_fill_image`) | non | jamais appelé sur une image web (décisions 5 et 32) | V |
| `apps/web/src/core/asset-store.ts:13`, `:17` (`put`, Web Crypto) | non (réutilisé) | asset de la carte ; patron Web Crypto pour la marque | V |
| `apps/web/src/platform/png-encode.ts:78` (`encodePng`), `:26` (`crc32`), `:37-45` (`chunk`) | oui | `chunk` et `crc32` exportés (aucun changement de comportement) ; `encodePng` pour la carte | V |
| `apps/web/src/platform/png-text.ts` (neuf) | oui | recherche de `IEND`, insertion et lecture d'un bloc `iTXt` par clé ; construit le bloc par `chunk` | — |
| `apps/web/src/web/web-file.ts` (neuf) | oui | schéma v1, bornes, lecture défensive ; sans DOM (la CLI l'importe) | — |
| `apps/web/src/platform/clipboard.ts`, `rbpack.ts` | non | une image et son asset voyagent déjà | S |
| `crates/roomboard-wasm` (taille du module) | non | marge inchangée, vérifiée par `verifier.sh` | V |

### Affichage et moteur (`apps/web/src/engine`, `apps/web/src/app`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/board-session.ts:221` (`#stage`), `:224` et `:915` (onglet masqué), `:281` (hôte des médias, caché) | oui | monte le calque `rb-web-host`, le relie à la caméra et à la sélection, le démonte au masquage | V |
| `apps/web/src/engine/engine.ts:879` (`selectionImage`) | oui | `selectionWeb` ; `selectionImage` nul pour une image web | V |
| `apps/web/src/engine/render/canvas2d.ts:187` (`paintPlaceholder`) | non (réutilisé) | aspect de la carte (gris, libellé), recopié en image à la pose | V |
| `apps/web/src/app/web-frames.ts` (neuf) | oui | cadres vivants, bande, états, oracle `#stage[data-web]` | — |
| `apps/web/src/app/text-editor.ts:120` (`cssMatrix`) | non (réutilisé) | placement DOM selon la caméra | V |
| `apps/web/src/engine/render/canvas2d.ts:913` (dessin d'une image) | oui (P4 seulement) | trou de la page en « Écrire dessus » (DA-8) | V |
| `apps/web/src/engine/fill-target.ts:88-95` (`fillCommand`) | oui | une image web n'est pas peinte au pot | V |
| `apps/web/src/engine/engine.ts:297-299` (`runAll`) | non (réutilisé) | remplacement en une étape | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` (empreinte S6) | non | aucun élément web dans le banc ; empreinte inchangée attendue | V |
| `apps/web/src/platform/media-players.ts`, `model-sessions.ts` | non | patrons lus, non modifiés | V |

### Interface (barres, feuilles, Aide, Réglages)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/toolbar.ts` (catalogue d'actions, `ACTION_REQUIRES` `:634`) | oui | actions `web-page` et `code-block` (données) | V |
| `apps/web/src/toolbar-profiles.ts` (profil `defaut`) | oui | place des deux actions, par données | S |
| `apps/web/src/ui/object-bar.ts:19`, `:49`, `:53` (`SHOWN.image`) | oui | « Modifier », « Ouvrir dans le navigateur » ; « Image » masquée | V |
| `apps/web/src/ui/item-state.ts:49` (`ToolbarView.selectionImage`) | oui | champ `selectionWeb` | V |
| `apps/web/src/ui/App.tsx:493` (panneau Image) | oui | ouvre l'éditeur du bloc ; panneau Image jamais ouvert sur une image web | V |
| `apps/web/src/app/toolbar-host.ts:13` (`SelectionAction`) | oui | `edit-block`, `open-page` | V |
| `apps/web/src/ui/WebPageSheet.tsx`, `CodeBlockEditor.tsx` (neufs) | oui | feuille d'adresse, éditeur du bloc | — |
| `apps/web/src/ui/HelpPanel.tsx`, `apps/web/src/ui/shortcuts.ts:18` | oui | gestes et touches (DA-10) | V |
| `apps/web/src/ui/SettingsPanel.tsx:48` (sections), `apps/web/src/device-settings.ts:10-88` (clés) | oui | secret de la marque (clé seulement) ; liste de sites (P4) | V |
| `apps/web/src/ui/icons.ts` | oui | `globe`, `code-xml`, `external-link`, `square-stop`, `play`, `grip-horizontal` (Lucide) | S |
| `apps/web/src/ui/rb.css` | oui | calque, bande, éditeur ; `--rb-btn-m` pour 48 px (constat `rb.css:203`) | V |
| `apps/web/src/vocabulaire.test.ts`, `vocabulaire-interdit.json`, `vocabulaire-dette.json` | non | contrôle à garder vert, dette inchangée | V |

### Collage et entrées

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/paste.ts:49-63` (`handlePaste`), `:34-43` (`PasteSink`) | oui | `pastedWeb` et `PasteSink.pasteWeb` dans l'ordre de la décision 10, seulement sans fichier joint (`:52-54`, `:58-59`) | V |
| `apps/web/src/main.ts:508-516` (écoute `paste`) | non | inchangée, passe par `handlePaste` | V |
| `apps/web/src/app/workspace.ts:876` (`parseHtml`, `pasteTable`) | oui | `pasteWeb` : analyse, pose, message de refus | V |
| `apps/web/src/web/web-address.ts`, `web-sites.ts` (neufs) | oui | adresse, code d'intégration, réécritures, sites connus | — |

### Coque (Tauri) et sécurité

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/desktop/src-tauri/tauri.conf.json:13-24` (CSP) | oui | `frame-src` seul (décision 22) | V |
| `apps/desktop/src-tauri/src/main.rs:613-656` (constructeur) | oui | `register_uri_scheme_protocol("rbbloc", …)`, un seul chemin servi | V |
| `tauri` 2 : schémas enregistrés tenus pour locaux (`tauri-2.12.5/src/webview/mod.rs:1961-2004`), clé d'appel injectée au seul cadre principal (`manager/webview.rs:160-165`) | non | barrière unique de l'IPC devant un cadre `rbbloc` (DA-2) ; cité par la contre-relecture, non relu par le cadreur | S |
| `crates/roomboard-shell/src/bloc.rs` (neuf) | oui | règle pure : chemin admis, en-têtes, refus ; testée par `cargo test` | — |
| `apps/desktop/src-tauri/capabilities/default.json` | oui (texte) | description : schéma `rbbloc` (aucune commande ni permission neuve) | V |
| `apps/desktop/src-tauri/src/main.rs:634` (`generate_handler!`) | non | aucune commande neuve | V |
| `scripts/controle-hors-ligne.mjs:14-35`, `:76-110` | oui | `https:` et `rbbloc:` dans `frame-src` ; hôtes réécrits dans `FRAMED_HOSTS` | V |
| `scripts/tests/coque-csp.test.sh:9-12` | oui | vérifie `frame-src` | V |

### Export, miniatures et CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/pdf-export.ts`, `pdf-overlay.ts`, `thumbnail.ts` | non | l'image se dessine comme toute image | S |
| `apps/cli/src/exporter.ts`, `pdf-node.ts` | non | même raison | S |
| `apps/cli/src/state.ts` | oui | champ `web` des images qui portent le bloc | V |
| `apps/cli/src/formats.ts:17` (`FORMAT_LOTS`, `LOT_LIVRE`) et `formats.test.ts` | oui | note `.roomboard` : pages web et blocs de code en images (OI69) | V |
| `scripts/essais/cli-essai.mjs` | oui | une page et un bloc fabriqués relus par `state` | V |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oi69-integration-navigateur.mjs` (neuf) et `scripts/verifier.sh:144-230` | oui | S1 à S5 ; ajouté au bloc `--e2e` | V |
| `scripts/essais/commun.mjs:44` (`serve`), `:259` (`coqueCsp`), `:17` (`MARGE_MIN_PRINCIPAL`) | oui (`serve`) | en-têtes par chemin : `bloc-hote.html` reçoit la CSP du bloc | V |
| `apps/web/src/platform/paste.test.ts` | oui | ordre du collage, adresse, code d'intégration | V |
| `apps/web/src/ui/object-bar.test.ts`, `HelpPanel.test.tsx`, `shortcuts.test.ts`, `SettingsPanel.test.tsx` | oui | actions, lignes d'aide, réglages | V |
| `scripts/essais/c10b-tableau-navigateur.mjs` (collage `<table>`) | non | à garder vert : le tableau passe avant le code d'intégration | V |
| `scripts/essais/c2-image-navigateur.mjs`, `c5-image-navigateur.mjs`, `c6b-pot-image-navigateur.mjs` | non | à garder verts : images ordinaires inchangées | V |
| `scripts/essais/fichiers-navigateur.mjs`, `c14-media-navigateur.mjs` | non | à garder verts | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 inchangée | V |
| `docs/essais/oi69-coque.md` (neuf) | oui | essai coque manuel, Mac et PC | — |

### Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `roomflow-site` (documentation publique) | non | hors périmètre ; une page d'aide pourra suivre | S |

### Effets de bord sur l'existant

- Coller du texte qui n'est qu'une adresse `https://`, sans fichier joint, sur le tableau ne posait rien ; cela pose
  maintenant une page web. Avec un fichier joint, les images restent prises (repli PC9). Couvert par `paste.test.ts`
  (« adresse seule → `pasteWeb` », « adresse et image jointe → image », « texte ordinaire ignoré ») et par S1.
- La CSP de la coque gagne `frame-src` : couvert par `coque-csp.test.sh` et `controle-hors-ligne.mjs` (test du module).
- Une image dont l'asset porte `roomboard-web` perd « Image » et le pot : couvert par `object-bar.test.ts` et par un test
  de `fillCommand` (`fill-target.test.ts`). Une image ordinaire garde tout : `c5-image-navigateur.mjs`,
  `c6b-pot-image-navigateur.mjs`.
- `serve()` du banc prend des en-têtes par chemin : chaque essai existant garde `coqueCsp()` sur toutes les autres
  réponses. Couvert par le passage complet de `verifier.sh --e2e`.
- Le `#stage` reçoit un calque DOM : sans élément web, il est vide et ne reçoit aucun pointeur (`pointer-events:none`
  sur le calque, `auto` sur les cadres et les bandes seulement). Couvert par `s2-navigateur.mjs`, qui rejoue le tracé.

### Chantiers en cours

- Worktrees de la VM : seulement ce clone (`/home/adminjd/.cache/tmp/oi69-clone`, `feat/oi69-integration-html`).
  L'orchestrateur n'a donné aucun worktree d'une autre machine.
- PR 149 (OI61, barres flottantes, ouverte) touche `toolbar.ts`, `toolbar-profiles.ts`, `HelpPanel.tsx`, `shortcuts.ts`,
  `SettingsPanel.tsx`, `device-settings.ts`, `icons.ts`, `rb.css`, `App.tsx`, `commun.mjs` (pas `object-bar.ts`) :
  conflits probables sur les tables de données. Rebaser sur `main` avant les tâches d'interface (T3, T10, T13).
- PR 133 (OH46 M4, formule, brouillon, « ne pas fusionner avant les essais iPad et Windows ») touche `toolbar.ts`,
  `HelpPanel.tsx`, `shortcuts.ts`, `icons.ts`, `rb.css`, `App.tsx`, `main.ts`, `board-session.ts`, `engine.ts`,
  `controle-hors-ligne.mjs`, `cli-essai.mjs`, `apps/cli/src/state.ts`, `formats.ts`. Elle porte
  `apps/web/src/formula/formula-file.ts`, qui écrit et lit un bloc `iTXt` : `png-text.ts` (T1) en fait la version
  générique. À la fusion de la seconde des deux PR, `formula-file.ts` appelle `png-text.ts` (constat à consigner sinon).

### Termes cherchés

- Graphe : `graphify query "où les images sont dessinées et exportées en PDF, et comment la page pose un calque DOM au-dessus de la scène"` ; `graphify affected "cssMatrix"`, `"handlePaste"`, `"encodePng"`, `"validLink"` (ambigu : `core/look.ts` et `core/fake-core.ts`).
- Texte : `git grep -n -i "iframe"` (rien hors docs) ; `grep -n "csp\|frame" tauri.conf.json` ; `grep -n coqueCsp scripts/essais/commun.mjs` ; `git grep -n "createElement(\"video\")\|createElement(\"textarea\")\|contentEditable\|createElement(\"div\")" -- apps/web/src` ; `grep -n "text/html\|text/plain\|uri-list\|https\?:" paste.ts` ; `grep -n "_KIND: &str" crates/roomboard-core/src` ; `grep "reqwest\|ureq\|hyper\|attohttpc\|qrcode\|minreq" Cargo.lock` (rien) ; `git grep -n -i "qr"` (rien d'utile) ; `git grep -n "CompressionStream\|iTXt\|tEXt\|IEND"` ; `git grep -n "localStorage\|indexedDB"` ; `git grep -n "crypto.subtle"` ; `git grep -n "convertFileSrc"` ; `grep -n "FORBIDDEN_TOKENS\|SCHEME_TOKENS\|NON_FETCHED_HOSTS" scripts/controle-hors-ligne.mjs` ; `grep -n "runAll" engine.ts` ; `gh pr view 149|133 --json files` ; `git show origin/feat/oh46-formule:apps/web/src/formula/formula-file.ts`.
- Coffre : `chercher.js "RoomBoard intégration HTML iframe page web bloc de code" 8`, `"ActCraft webframe loadHtml" 6` → piège `04_Pieges/actcraft-youtube-erreur-153-sans-referer.md`, décision `0258-roomboard-media-lie-en-coque-lecteurs-hors-coeur.md`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Poser l'élément | `apps/web/src/core/asset-store.ts:17` ; `engine.ts:299` | `assets.put(blob)` ; `runAll([AddImage, SetStyle?…])` | réutiliser |
| Remplacer le contenu en une étape | `apps/web/src/engine/engine.ts:297-299` | `runAll([Delete, AddImage, Restack])` | réutiliser |
| Encoder la carte | `apps/web/src/platform/png-encode.ts:78` | `encodePng(w, h, 4, rgba)` | réutiliser |
| Bloc PNG et sa somme | `apps/web/src/platform/png-encode.ts:26` (`crc32`), `:37-45` (`chunk`) | `export function chunk(type: string, data: Uint8Array): Uint8Array` ; `export function crc32(b: Uint8Array): number` | étendre (exporter) |
| Bloc `iTXt` | `png-encode.ts` (ci-dessus) pour le bloc ; rien pour l'insertion et la lecture (`formula-file.ts` n'est que dans la PR 133) ; termes : `iTXt`, `tEXt`, `IEND` | `withPngText(png: Uint8Array, key: string, text: string): Uint8Array` (bloc juste après `IHDR`, par `chunk`) ; `readPngText(png: Uint8Array, key: string): string \| null` (vérifie la somme par `crc32`) | nouveau module `platform/png-text.ts` |
| Schéma du contenu | rien ; termes : `roomboard-web`, `web-file` | `encodeWeb(c: WebContent): string` ; `decodeWeb(text: string): WebContent \| null` ; `isWebAssetName(name)` ; types `WebPage`, `CodeBlock` (DA-6) | nouveau module `web/web-file.ts` |
| Lire une adresse ou un code | `apps/web/src/core/look.ts:101` (`validLink`) ; port `parseHtml` (`workspace.ts:876`) | `readWebInput(text: string, parse: (h: string) => Document): WebInput \| WebRefusal` | nouveau module `web/web-address.ts`, qui appelle `validLink` |
| Ouvrir dans le navigateur | `apps/web/src/platform/files.ts:145` | `ShellPort.openLink(url)` | réutiliser |
| Collage | `apps/web/src/platform/paste.ts:34-63` | `PasteSink.pasteWeb(text: string): Promise<boolean>` ; `pastedWeb(e): string \| null` | étendre |
| Placer un DOM selon la caméra | `apps/web/src/app/text-editor.ts:120` | `cssMatrix(camera, matrix)` | réutiliser |
| Cadres vivants | rien (`mediaHost`, `board-session.ts:281`, est caché et non placé) ; termes : `iframe`, `overlay`, `createElement("div")` | DA-2 : `createWebFrames(deps): WebFrames` | nouveau module `app/web-frames.ts` |
| Pont du bloc | rien ; termes : `postMessage`, `event.source` | `createBlocBridge(frame: HTMLIFrameElement, opts): BlocBridge` (DA-6) | nouveau module `web/bloc-bridge.ts` |
| Marque d'origine (blocs et pages) | `asset-store.ts:13` (patron Web Crypto) ; `device-settings.ts` (`KeyValue`, `profile-store.ts:158`) | `markOf(secret: CryptoKey, c: WebContent): Promise<string>` ; `installSecret(kv: KeyValue \| null): Promise<CryptoKey>` ; `isTrusted(secret, c): Promise<boolean>` (DA-7) | nouveau module `web/web-mark.ts` |
| Vue de sélection | `apps/web/src/engine/engine.ts:879` ; `ui/item-state.ts:49` ; `app/toolbar-host.ts:13` | `selectionWeb: { id: string; type: "page" \| "code"; trusted: boolean } \| null` ; `SelectionAction` += `"edit-block" \| "open-page"` | étendre |
| Actions de la barre d'objet | `apps/web/src/ui/object-bar.ts:19`, `:49` | entrées `edit-block`, `open-page` dans `OBJECT_ACTIONS` et `SHOWN` | étendre |
| Actions de barre | `apps/web/src/toolbar.ts` (catalogue, `:634`) | actions `web-page`, `code-block` | étendre |
| Exclure du pot | `apps/web/src/engine/fill-target.ts:88-95` | `fillCommand` : élément web traité comme un cadre (contour seulement) | étendre (un seul prédicat `isWebElement`, constat `fill-target.ts:90`) |
| Réglages locaux | `apps/web/src/device-settings.ts:10-88` | `BLOC_SECRET_KEY = "roomboard.bloc.secret"` ; `WEB_SITES_KEY = "roomboard.pages-web.sites"` (P4) | étendre |
| Aide et touches | `apps/web/src/ui/shortcuts.ts:18` ; `HelpPanel.tsx` | lignes de DA-10 | étendre |
| Page hôte dans la coque | rien ; termes : `register_uri_scheme_protocol`, `asset_resolver` | `pub fn bloc_response(path: &str, body: Option<Vec<u8>>) -> BlocResponse { status, headers, body }` | nouveau module `crates/roomboard-shell/src/bloc.rs` |
| Serveur du banc | `scripts/essais/commun.mjs:44` | `serve({ headers, headersFor?: (path) => object })` | étendre |
| Contrôle de la CSP | `scripts/controle-hors-ligne.mjs:27-35` | `SCHEME_TOKENS` : `https:` et `rbbloc:` → `frame-src` | étendre |
| QR code (P4) | rien ; termes : `qr`, `qrcode` (`Cargo.lock`, `pnpm-lock.yaml`, sources) | `qrMatrix(text: string): boolean[][] \| null` (octets, niveau M, versions 1 à 10) | nouveau module `engine/qr.ts` (DA-9) |
| État pour la CLI | `apps/cli/src/state.ts` | `ElementState.web?: WebState` | étendre |

Constats ouverts des zones touchées, à ne pas aggraver : `workspace.ts:151` (type d'un Blob écrit deux fois : la carte
passe par `assets.put`, sans troisième copie) ; `fill-target.ts:90` (prédicat « remplissable » répété : l'exclusion web vit
dans un seul prédicat) ; `toolbar.ts:634` (`ACTION_REQUIRES` : une action neuve à capacité y entre) ; `rb.css:203`
(littéral 48 px : utiliser `--rb-btn-m`).

## 4. Hypothèses à revoir

Niveau 1 — difficiles à défaire ou visibles des utilisateurs :

- **H1-1** · Page web et bloc enregistrés en image PNG porteuse (décision 1). Un fichier écrit garde cette forme ; un
  genre du cœur pourrait les relire et les convertir plus tard. Une version ancienne qui rogne, éclaircit ou peint l'image
  efface le contenu sans le dire.
- **H1-2** · Refus d'affichage par liste, délai et bascule (DA-4). Un site inconnu qui refuse montre la page d'erreur du
  navigateur dans le cadre, jusqu'à « Afficher la carte ». La lecture des en-têtes par la coque reste à faire (client
  HTTP nécessaire).
- **H1-3** · Bloc qui boucle sans fin : avec WebKit (macOS, Linux), le cadre partage le fil de la fenêtre. RoomBoard se
  fige et « Arrêter » ne répond plus. Avec Chromium (WebView2, banc), le cadre sandboxé tourne dans son propre processus
  (fonction « IsolateSandboxedIframes »), non vérifié : S4 le mesure. Atténuation : un bloc venu d'ailleurs démarre en
  pause.
  *Levée en grande partie par OJ41 :* la page hôte garde chaque condition de `for` et de `while` du programme d'un bloc ; au-delà
  de 700 ms sans rendre la main, le programme s'arrête et le tableau range le bloc (état `trop-long`). Restent hors garde :
  attributs `on…`, récursion, calculs sans boucle, `try/catch` dans la boucle.
- **H1-4** · Réglages saisis en JSON dans ce lot (décision 29) : pas au doigt, réservés aux créateurs de blocs, jusqu'au
  formulaire du chapitre 16.
- **H1-5** · Commandes de la coque devant un cadre `rbbloc` : Tauri 2 tient tout schéma enregistré pour local
  (`tauri-2.12.5/src/webview/mod.rs:1961-2004`, cité par la contre-relecture) et l'application n'a pas de manifeste ACL de
  ses commandes (`capabilities/annotate.json`, « limite connue »). La seule barrière est la clé d'appel
  `__TAURI_INVOKE_KEY__`, injectée au seul cadre principal (`manager/webview.rs:160-165`). Critère de l'essai coque
  (`oi69-coque.md`) : depuis un bloc actif, un appel à `open_link` **sans clé**, par chaque canal (`fetch` vers `ipc://`
  et `http://ipc.localhost`, `window.ipc.postMessage`, `webkit.messageHandlers.ipc.postMessage`,
  `chrome.webview.postMessage`), est refusé : aucun navigateur ouvert, refus dans le journal de la coque. Si un canal passe,
  le JS des blocs est coupé dans la coque (HTML et CSS seuls) jusqu'au correctif.
  *Corrigé par OS9 :* sous Windows, la clé est injectée dans tous les cadres, la barrière n'était donc pas elle. Les appels
  étaient déjà arrêtés par la CSP du bloc et par WebView2 (un message de cadre n'arrive pas à la fenêtre). Le bloc est servi
  depuis sous `http://rbbloc.cadre.localhost`, que Tauri tient pour distant : toute commande lui est refusée.
- **H1-6** · YouTube dans la coque : la référence envoyée est `tauri://localhost` ou `http://tauri.localhost`, pas une
  adresse https. L'« Erreur 153 » est possible (piège `actcraft-youtube-erreur-153-sans-referer`). Le navigateur n'est pas
  touché. Repli : « Ouvrir dans le navigateur ». Essai coque manuel.
- **H1-7** · Pas de `allow-popups` (décision 15) : les liens internes d'une vidéo ou d'une activité (« Regarder sur
  YouTube ») ne s'ouvrent pas.
- **H1-8** · Un bloc peut encore changer de page une fois (`location = "https://…"`) avant d'être arrêté (décision 27). Il
  n'emporte que son propre contenu et ce que l'utilisateur y a tapé.
- **H1-9** · « Activer les scripts » réécrit la marque et modifie donc le fichier (une étape d'annulation). Le même
  utilisateur voit ses propres blocs en pause sur son autre machine (un secret par installation).
- **H1-10** · Coller une adresse seule, sans fichier joint, pose désormais une page web (effet de bord 1).
- **H1-11** · Navigateur hors ligne : un bloc ne se monte ni ne se relance (page hôte sans service worker) ; il montre la
  carte. La coque n'a pas cette limite.
- **H1-12** · Une page web venue d'un autre appareil s'affiche en carte jusqu'à « Afficher la page » : pas de requête
  sans geste, au prix d'un toucher par page à la première ouverture.

Niveau 2 :

- **H2-1** · Taille par défaut 960 × 540 ; bornes du code d'intégration 160..3840 × 90..2160.
- **H2-2** · Au plus 6 cadres vivants par page.
- **H2-3** · Bornes du contenu (décision 31) et des réglages (DA-6).
- **H2-4** · Délai de 10 s avant « La page ne répond pas ».
- **H2-5** · Liste initiale des sites connus (DA-4) à vérifier au premier essai manuel ; c'est une donnée, corrigible sans
  code.
- **H2-6** · Navigateur hors coque : un hébergeur web devra servir `bloc-hote.html` avec la CSP du bloc. Aucun hébergement
  n'existe aujourd'hui (`.github/workflows` absent) ; le banc le fait.
- **H2-7** · Entrée sur un bloc seul sélectionné ouvre l'éditeur, comme pour un texte (comportement du texte non vérifié).
- **H2-8** · Cadre au repos par défaut, actif juste après la pose (décision 38).
- **H2-9** · Encodeur QR écrit sans dépendance (DA-9). Si l'essai montre un code illisible, la carte reste sans QR.

## 5. Décisions d'architecture

**DA-1 · L'élément est une image qui porte son contenu.**
Contexte : marge Wasm à 35 139 o, budget du lot de 1 024 o ; un genre neuf coûte plusieurs Ko (P2).
Décision : `AddImage` d'un PNG (la carte) avec un bloc `iTXt` `roomboard-web` ; adresse aussi dans `look.link`.
Conséquences : export PDF, miniature, CLI et versions anciennes affichent la carte sans code ; les actions d'image et le
pot sont masqués pour ces images ; un genre du cœur reste possible plus tard (lecture de `roomboard-web` puis migration).

**DA-2 · Modèle de menace et défenses.**
Contexte : fichier de tableau reçu d'un tiers, avec un bloc piégé ou une page web hostile ; code d'intégration collé ; site
tiers (ou page web posée) qui cadre lui-même `bloc-hote.html` pour s'en servir.
Actifs : fichiers de l'utilisateur, document ouvert, commandes de la coque, réglages locaux (dont le secret), réseau.
Défenses : (1) bac à sable sans `allow-same-origin`, **et** `sandbox allow-scripts` dans l'en-tête de la page hôte :
origine opaque même si on la cadre sans attribut ou si on l'ouvre seule (ni `parent.document`, ni `localStorage`, ni
IndexedDB de l'application) ; (2) `frame-ancestors` limité aux origines de l'application : un autre site ou une page web
posée ne peut pas la cadrer ; (3) amorce qui ne fait rien si `self.origin !== "null"` (en-tête absent) ; (4) CSP du bloc
sans réseau ; (5) ni fenêtre surgissante, ni navigation du haut, ni formulaire ; (6) blocs et pages venus d'ailleurs en
pause ou en carte, éditeur compris ; (7) message de fin à données seules, de son seul cadre ; (8) arrêt et silence au
premier `load` inattendu ; (9) code d'intégration réduit à une adresse ; (10) `script-src` de l'application inchangé ;
(11) IPC de la coque : seule la clé d'appel absente du cadre protège (H1-5), à prouver canal par canal.
Limites (H1-3, H1-5, H1-8) : boucle sans fin sous WebKit, IPC à prouver, un changement de page possible. Preuve : S4
(navigateur) et `oi69-coque.md` (coque).

**DA-3 · Règles CSP.**
Coque (`tauri.conf.json`) : ajout de `"frame-src": "https: rbbloc: http://rbbloc.localhost"` ; rien d'autre ne change.
Page hôte du bloc, en-tête : `sandbox allow-scripts; frame-ancestors <origines de l'application>;` (coque :
`tauri://localhost http://tauri.localhost` ; navigateur : `'self'`) suivi de la règle ci-dessous, aussi écrite en `<meta>`
statique dans `bloc-hote.html` (une `<meta>` ne peut porter ni `sandbox` ni `frame-ancestors`) :
`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`.
La règle de la page hôte (sans les deux directives d'en-tête) est une constante unique, `BLOC_CSP`, dans `web/bloc-csp.ts`. Un test Rust vérifie que
`bloc.rs` sert la même chaîne (comparaison au texte du fichier TS lu par le test, comme la parité de `valid_link`).
Conséquence : `controle-hors-ligne.mjs` et `coque-csp.test.sh` sont mis à jour. La CSP du bloc est plus stricte que celle
du canal : `form-action`, `base-uri` et `frame-src` ne suivent pas `default-src`.

**DA-4 · Refus d'affichage d'une page.**
Contexte : refus illisible depuis la page (P5) ; aucun client HTTP dans la coque.
Décision : `web-sites.ts` tient deux listes de données. (1) Hôtes faits pour être intégrés : `www.youtube-nocookie.com`,
`player.vimeo.com`, `www.geogebra.org`, `learningapps.org`, `view.genial.ly`, `wordwall.net`, `h5p.org`, `www.canva.com`,
`docs.google.com` avec `/embed` ou `/preview`. (2) Hôtes connus pour refuser, affichés d'emblée en carte :
`www.google.com`, `accounts.google.com`, `docs.google.com` sans `/embed`, `www.facebook.com`, `x.com`, `twitter.com`,
`www.instagram.com`, `www.linkedin.com`, `github.com`, `www.youtube.com` hors `/embed`.
Hôte inconnu : le cadre est tenté. Sans `load` après 10 s, la carte dit « La page ne répond pas ». « Afficher la carte »
dans la bande écrit `card:true` (une étape).
Conséquence : limite H1-2 écrite dans l'Aide (« Si la page reste vide : Afficher la carte »).

**DA-5 · Transport du code vers la page hôte.**
Contexte : P1 ; `document.open` referait un `load` et effacerait les écouteurs (contre-relecture I3).
Décision : l'amorce de `bloc-hote.html` (en ligne, permise par sa CSP) annonce `{rb:1,type:"pret"}` à `parent`, reçoit une
seule fois `{rb:1,type:"code",…}` de `parent` seulement, puis **construit le document par le DOM** : `<style>` (CSS en
`textContent`), `body.innerHTML = html`, chaque `<script>` du HTML recréé par `createElement` (exécuté dans l'ordre),
prélude `window.roomboard` défini avant, JS en dernier dans un `<script>` créé. Aucun `load` de plus, les écouteurs
restent. Le parent n'envoie qu'après un `pret` dont `event.source` est le `contentWindow` de ce cadre, et compte les
`load` : tout `load` après la poignée de main arrête le bloc (décision 27). T3 essaie les deux points.
Banc : `serve({ headersFor })` donne à `/bloc-hote.html` l'en-tête du bloc au lieu de `coqueCsp()`. Coque : `bloc.rs`
sert ce seul chemin depuis `asset_resolver()`, avec l'en-tête ; tout autre chemin : 404.

**DA-6 · Interface du bloc (format exact).**
Contenu enregistré (`roomboard-web`, v1) :
```ts
type WebPage = { v: 1; type: "page"; url: string /* https, ≤ 2048 */; title: string /* ≤ 200 */; card?: true; mark?: string /* 64 hex */ };
type CodeBlock = { v: 1; type: "code"; html: string; css: string; js: string /* total ≤ 256 Kio */;
  settings: Setting[] /* ≤ 32 */; mark?: string /* 64 hex */ };
type Setting =
  | { name: string; kind: "texte"; value: string /* ≤ 2000 */ }
  | { name: string; kind: "nombre"; value: number /* fini */ }
  | { name: string; kind: "image"; value: string /* data:image/(png|jpeg|webp);base64, ≤ 256 Kio */ }
  | { name: string; kind: "liste"; value: string[] /* ≤ 50 × 200 */ }
  | { name: string; kind: "lignes"; columns: Column[] /* 1..8 */; max?: number /* 1..100, défaut 12 */; value: Row[] /* ≤ max */ };
type Column = { name: string; kind: "texte" | "image" | "nombre" | "choix"; choices?: string[] /* choix : 1..20 × 100 */ };
type Row = Record<string, string | number> /* texte ≤ 500, image comme ci-dessus, nombre fini, choix ∈ choices */;
// name : 1..40 caractères, lettres (accents compris), chiffres, « _ » ; unique dans le bloc et dans ses colonnes.
```
Tableau → bloc : `postMessage({ rb: 1, type: "code", html, css, js /* "" si en pause ou arrêté */, settings: Record<string, Value> }, "*")`, une
fois, puis `{ rb: 1, type: "reglages", settings: Record<string, Value> }` à chaque changement. Les valeurs sont vérifiées
par `decodeWeb` avant l'envoi. `"*"` est obligatoire, l'origine étant opaque ; le message vise le seul `contentWindow`, et plus rien n'est envoyé après un
`load` inattendu.
Prélude dans le bloc : `roomboard.reglages` (copie gelée), `roomboard.surReglages(fn)` (rappel),
`roomboard.finDePartie({ score?, total?, elements? })`.
Bloc → tableau : `{ rb: 1, type: "fin", score?: number, total?: number, elements?: number }`. Il est accepté seulement si
`event.source === cadre.contentWindow` de ce bloc, si l'objet est simple avec ces seules clés, et si les nombres sont
finis : `score` dans [−10⁶, 10⁶], `total` et `elements` entiers dans [0, 10⁶]. Au plus un message par seconde, le reste
étant ignoré. Effet unique : `lastResult(id)` dans la séance, affiché dans la bande (« Score : 7 / 10 ») et lu par
l'oracle `#stage[data-web]`. Jamais écrit, jamais rejoué comme commande. Tout autre message est ignoré.

**DA-7 · Marque d'origine.**
Contexte : distinguer ce qui est créé ici de ce qui vient d'ailleurs, sans qu'un tiers puisse forger la marque.
Décision : secret de 32 octets (`crypto.getRandomValues`), créé au premier besoin, gardé sous `roomboard.bloc.secret`
(`KeyValue` de l'application ; un cadre ne le voit jamais, B1). Marque = `hex(HMAC-SHA-256(secret, "roomboard-web-v1\0" +
JSON.stringify(bloc ? ["code", html, css, js, settings] : ["page", url])))`. Écrite à chaque pose et à chaque
modification **d'un contenu déjà sûr**, vérifiée au montage. Marque fausse ou absente : bloc en pause, page en carte.
« Activer les scripts de ce bloc » ou « Afficher la page » la réécrit (une étape). L'éditeur d'un bloc en pause a le même
bouton ; tant qu'il n'est pas touché, l'aperçu n'a pas de JS et « Enregistrer » laisse la marque fausse.
Conséquences : copier et coller sur la même installation garde la confiance ; changer un caractère hors de RoomBoard
met en pause ; effacer les réglages locaux met tout en pause (H1-9, H1-12).

**DA-8 · « Écrire dessus » (priorité 4).**
Contexte : un cadre au repos (décision 38) laisse passer le doigt mais, au-dessus des canvas, cache l'encre posée sur lui.
Décision : au repos, le cadre passe **sous** les canvas. La scène dessine l'élément web en trou (`destination-out` sur sa boîte, par un port
`WebHoles.live(id)` donné au moteur, comme `ModelFrames`). Les éléments posés au-dessus se dessinent donc sur la page.
Actif (« Utiliser la page »), le cadre remonte au-dessus et reçoit le doigt ; l'encre du dessus est cachée le temps de
l'usage. Sans élément web : rendu identique, empreinte S6 inchangée.

**DA-9 · QR code sans dépendance (priorité 4).**
Contexte : aucun générateur dans le dépôt ; un QR code ne justifie pas une dépendance. Décision : `engine/qr.ts`, mode
octet, niveau M, versions 1 à 10 (jusqu'à 213 octets ; au-delà, pas de QR), masque choisi par pénalité. Testé par des
vecteurs connus et par un décodage dans l'essai (BarcodeDetector s'il existe, sinon comparaison à des matrices de
référence écrites en clair). Conséquence : la carte d'une page web porte le QR à droite, 30 % de la hauteur.

**DA-10 · Gestes et touches.**

| action | au doigt (puis souris) | au clavier |
|---|---|---|
| Poser une page web | « Page web » dans la barre → coller ou taper l'adresse ou le code → « Poser » | Ctrl+V (Cmd+V) sur le tableau d'une adresse ou d'un code ; dans la feuille, Entrée = Poser, Échap = Annuler |
| Poser un bloc de code | « Bloc de code » dans la barre → éditeur → « Poser » | Ctrl+Entrée = Poser ou Enregistrer ; Échap = Annuler (confirmation si le texte a changé) |
| Sélectionner le cadre | toucher le titre de la bande | Tab jusqu'au titre de la bande, puis Entrée |
| Déplacer | glisser la poignée de la bande (évènements de pointeur, capture) | flèches sur l'élément sélectionné (comme toute image) |
| Redimensionner, tourner | poignées de sélection (le cadre est masqué pendant la sélection) | comme toute image |
| Menu de l'élément | appui long sur la bande (au lieu du clic droit) | Maj+F10 ou touche Menu sur le titre de la bande |
| Modifier le bloc | double toucher sur la bande, ou « Modifier » dans la barre d'objet | Entrée sur un bloc seul sélectionné (H2-7) |
| Ouvrir dans le navigateur | bouton de la bande | Tab jusqu'au bouton, Entrée |
| Arrêter, Relancer, Activer les scripts, Afficher la page | boutons de la bande | Tab, Entrée |
| Utiliser la page (ou le bloc) | bouton de la bande ; au repos, pincer, deux doigts et molette sur le cadre agissent sur le tableau | Tab, Entrée |
| Sortir d'une page utilisée | toucher hors du cadre (retour au repos) | Maj+Tab jusqu'à la bande puis Échap : retour au repos, focus au tableau (une touche pressée dans le cadre n'atteint pas le tableau) |
| Afficher la carte | bouton de la bande | Tab, Entrée |

Cibles de 48 px au moins (`--rb-btn-m`). Icônes Lucide, trait 1,5 : `globe`, `code-xml`, `external-link`, `square`
(Arrêter), `play`, `grip-horizontal`, `pen-line` (Écrire dessus), `pointer` (Utiliser la page), `id-card` (carte).

**DA-11 · Découpage (14 tâches, par priorité ; aucune paire parallèle ne partage un fichier).**

| # | priorité | tâche | fichiers | attend |
|---|---|---|---|---|
| T1 | 1 | Modules purs : `chunk`/`crc32` exportés, bloc `iTXt`, schéma v1 et bornes, marque, adresse et code d'intégration, réécritures, sites connus (+ tests) | `platform/png-encode.ts`, `platform/png-text.ts`, `web/web-file.ts`, `web/web-mark.ts`, `web/web-address.ts`, `web/web-sites.ts`, `device-settings.ts` | — |
| T2 | 1 | CSP de la coque `frame-src https:`, contrôle hors ligne (`FRAMED_HOSTS`), test de CSP | `tauri.conf.json`, `controle-hors-ligne.mjs`, `coque-csp.test.sh` | — |
| T3 | 3 | Page hôte (en-tête `sandbox`, `frame-ancestors`, amorce par le DOM, prélude), `BLOC_CSP`, schéma `rbbloc` (un chemin), `frame-src rbbloc:`, `serve({ headersFor })` ; essais : `srcdoc` rouge, aucun `load` de plus, cadrage hostile refusé | `apps/web/public/bloc-hote.html`, `web/bloc-csp.ts`, `crates/roomboard-shell/src/bloc.rs`, `apps/desktop/src-tauri/src/main.rs`, `capabilities/default.json`, `tauri.conf.json`, `coque-csp.test.sh`, `scripts/essais/commun.mjs` | T2 |
| T4 | 1 | Pose, collage, actions de barre (« Page web », « Bloc de code »), feuille d'adresse, vue de sélection `selectionWeb`, barre d'objet, pot exclu, carte | `web/web-card.ts`, `platform/paste.ts`, `app/workspace.ts`, `toolbar.ts`, `toolbar-profiles.ts`, `app/toolbar-host.ts`, `engine/engine.ts`, `ui/item-state.ts`, `ui/object-bar.ts`, `ui/App.tsx`, `ui/WebPageSheet.tsx`, `ui/web.css`, `ui/icons.ts`, `engine/fill-target.ts` | T1 |
| T5 | 1 | Calque des cadres : montage, placement, bande, repos et usage, sélection masquée, page et onglet masqués, hors ligne, délai, sites, page venue d'ailleurs en carte, oracle | `app/web-frames.ts`, `app/board-session.ts`, `ui/rb.css` | T1 |
| T6 | 1-2 | Essai S1, S2 (`page.route`), ajout à `verifier.sh --e2e` | `scripts/essais/oi69-integration-navigateur.mjs`, `scripts/verifier.sh` | T2, T4, T5 |
| T7 | 3 | Pont du bloc : poignée de main, envoi, pause, Arrêter, Activer, `load` inattendu, réglages, fin de partie | `web/bloc-bridge.ts`, `app/web-frames.ts` | T3, T5 |
| T8 | 3 | Éditeur (trois zones, Réglages en JSON, aperçu, pause respectée), « Modifier » | `ui/CodeBlockEditor.tsx`, `ui/web.css`, `ui/App.tsx`, `app/workspace.ts` | T4, T7 |
| T9 | 3 | Essai S3, S4 et fabrique du fichier piégé | `scripts/essais/oi69-integration-navigateur.mjs`, `scripts/essais/fabriques/web.mjs` | T6, T8 |
| T10 | 1-3 | CLI : `state.web`, note `FORMAT_LOTS`, tests, `cli-essai.mjs` | `apps/cli/src/state.ts`, `formats.ts`, `formats.test.ts`, `scripts/essais/cli-essai.mjs` | T1 |
| T11 | 1-3 | Aide `?` et touches, S5, captures 2x, essai coque manuel écrit | `ui/HelpPanel.tsx`, `ui/shortcuts.ts`, `scripts/essais/oi69-integration-navigateur.mjs`, `docs/essais/oi69-coque.md`, `docs/design/captures/oi69/` | T9, T10 |
| T12 | 4a | « Écrire dessus » : trou de scène, cadre au repos sous les canvas | `engine/render/canvas2d.ts`, `engine/engine.ts`, `app/web-frames.ts` | T11 |
| T13 | 4b | Image de secours choisie, QR code sur la carte | `web/web-card.ts`, `engine/qr.ts`, `ui/object-bar.ts`, `app/workspace.ts` | T12 |
| T14 | 4c | Liste de sites autorisés dans les Réglages | `ui/SettingsPanel.tsx`, `device-settings.ts`, `app/web-frames.ts` | T13 |

Vagues : {T1, T2} → {T3, T4, T5, T10} → {T6, T7} → T8 → T9 → T11 → T12 → T13 → T14. La priorité 4 est en chaîne et
peut s'arrêter après chaque tâche. Un seul build Tauri, pour l'essai coque.

## 6. Scénarios d'acceptation

- **S1 · Page web au doigt, enregistrée et rouverte.** Toucher « Page web », coller `https://exemple.test/` (simulé par
  `page.route`, page qui s'affiche), « Poser » : un cadre affiche la page, avec sa bande au-dessus. Glisser la poignée :
  le cadre suit. Enregistrer, fermer, rouvrir : le cadre est à la même place et à la même taille, l'adresse est la même.
  Passer à un autre onglet puis revenir : le cadre est démonté puis remonté. Au repos, pincer sur le cadre zoome le
  tableau. Rejoué au clavier : Ctrl+V de l'adresse sur le tableau, Tab jusqu'au titre de la bande, flèches.
- **S2 · Code d'intégration et refus.** Coller `<iframe width="640" height="360"
  src="https://www.youtube.com/embed/abc123?start=5" onload="alert(1)"></iframe><script>alert(2)</script>` : le cadre fait
  640 × 360, son adresse est `https://www.youtube-nocookie.com/embed/abc123?start=5`, aucune alerte, aucun script.
  Coller `<div>bonjour</div>` : message clair, rien de posé. Poser `https://refuse.test/` (servi avec
  `X-Frame-Options: DENY` et déclaré refusant dans l'essai) : la carte (titre, adresse, « Ouvrir dans le navigateur »),
  jamais un cadre vide. Un hôte inconnu sans réponse donne « La page ne répond pas » après le délai.
- **S3 · Bloc de code hors ligne.** Toucher « Bloc de code », écrire un bouton dans « Structure — HTML », une couleur dans
  « Apparence — CSS », un compteur dans « Comportement — JavaScript ». L'aperçu suit la frappe. « Poser » : le bloc compte
  au toucher. Le bloc appelle `roomboard.finDePartie({ score: 3, total: 5 })` : la bande affiche « Score : 3 / 5 ». « Arrêter » :
  le compteur ne répond plus ; « Relancer » : il repart. Enregistrer, rouvrir : même code, scripts actifs (même
  installation). Puis couper le réseau du contexte (`context.setOffline(true)`) : le bloc déjà monté compte toujours
  (aucune remontée hors ligne exigée en navigateur, H1-11).
- **S4 · Fichier reçu d'un tiers avec un bloc piégé.** Ouvrir un `.roomboard` fabriqué dont le bloc a une marque fausse :
  « Scripts en pause ». Toucher « Activer les scripts de ce bloc » ; le bloc tente alors `parent.document`,
  `top.location = …`, `localStorage`, `fetch` vers le serveur du banc, `__TAURI_INTERNALS__`, `window.open`, un envoi de
  formulaire, une image distante, et 1 000 messages `{rb:1,type:"fin",score:1e309}` ou `{type:"run",…}`. Chaque tentative
  échoue (relevé dans le cadre par `frame.evaluate`). Côté application : document inchangé, aucune fenêtre, aucune
  requête au serveur du banc hors des fichiers de l'application, clé `roomboard.bloc.secret` inchangée, au plus un
  résultat lisible et borné. Un second bloc fait `location = "https://exemple.test/?x"` : il est arrêté. Un troisième boucle
  sans fin : « Arrêter » répond en moins de 2 s dans Chromium, sinon la limite H1-3 est consignée comme mesurée. Ouvrir
  ce bloc piégé dans l'éditeur : aperçu sans JS, « Enregistrer » garde la marque fausse. Une page web du même fichier, à
  marque fausse, s'affiche en carte et aucune requête ne part vers son adresse avant « Afficher la page ». Une page d'une
  autre origine du banc cadre `bloc-hote.html` sans `sandbox` : refusée (`frame-ancestors`) ; l'application la cadre sans
  attribut `sandbox` dans un essai : `self.origin` y vaut `"null"` et `localStorage` y lève une erreur.
- **S5 · Export PDF sans trou, sans réseau, et ancienne version.** Un tableau avec une page web, un code d'intégration et
  un bloc montés, puis `context.setOffline(true)` : les pages web montrent la carte « Pas de connexion », le bloc déjà
  monté marche. Exporter en
  PDF : chaque élément a sa carte (pixels non blancs dans chaque boîte). Même fichier exporté par la CLI : même résultat,
  et `state` donne `web.type` pour chacun. Le même fichier ouvert par le moteur sans lecture de `roomboard-web` (image
  ordinaire) montre trois images et rien de perdu.

## 7. Hors périmètre

- Lecture des en-têtes d'une page par la coque (client HTTP) ; fenêtres surgissantes des sites ; cadres `credentialless`.
- Formulaire des réglages par type et modèles d'activités (chapitre 16) ; éditeur d'activités.
- Hébergement web public de RoomBoard et sa CSP (aucun aujourd'hui, H2-6).
- Barres (OI60, OI61), cadres de page (OI68), outils de maths (OH48) ; mise en page des barres.
- Image du bloc vivant (capture d'un cadre) ; synchronisation du contenu d'une page entre fenêtres.
- Android et iPad (essais de plateforme hors VM) ; documentation publique `roomflow-site`.
- Réunion de `formula-file.ts` (PR 133) et `png-text.ts` : à la fusion de la seconde PR.
- Dépôt d'un lien glissé depuis un navigateur sur le tableau (seuls le collage et la feuille posent une page web).
- Service worker pour monter un bloc hors ligne dans le navigateur (H1-11).

## 8. Portes immédiates

Aucune.
