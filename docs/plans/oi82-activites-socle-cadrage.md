# OI82 — Créateur d'activités (chapitre 16) : socle, Quiz, Vrai ou faux, Cartes, Activités prêtes — cadrage

## 1. Demande et gabarit

Demande (Jérôme, 30/11 vers 18:45, sur le chapitre 9, mot pour mot) : « oui c'est peut etre même le coeur de l'outil qui
pourrai proposé à l'utlisateur de construire du contenu. Tu peux proposer du contenu pre integrer et une solution qui
permet à l'enseignant de construire divers activités? […] le builder doit rester simple pour des utlisateur sans
connaissance technique. Homogeinité reste la clé. » — puis, à « Tu suis les trois recommandations de l'étude OI70 ? » :
« Oui les 3 ». En une phrase : l'enseignant crée, pose et joue au doigt puis au clavier des Quiz, Vrai ou faux et Cartes
à retourner, tournant dans le bloc cloisonné du chapitre 9, et trouve des activités prêtes dans la Bibliothèque.

Gabarit : **lots** (40 questions au plus ; 40 consommées, une par décision ci-dessous). Mode autonome : aucune question
posée à Jérôme. Rapport qui fait foi : `~/etudes-roomboard/oi70/index.html` (§ 1, 4, 5, 6, 7, 8). Les trois décisions de
Jérôme et les règles du § 7 ne se rouvrent pas. Cadrage écrit **en supposant l'essai jetable réussi** (priorité 1, mené
à part dans `exp/oi82-essai-jetable`). **L'essai a réussi** (commit `44734e24`, `scripts/essais/oi82-quiz-essai.mjs`) : doigt,
deux doigts, clavier, PDF, coque (CSP réelle, forme Windows `http://tauri.localhost`) et 820 px en Chromium tactile. Les
décisions qui en dépendaient (D12, D14, D19, D37) sont tranchées ; écarts assumés ci-dessous.

Écarts assumés avec l'essai (jetable, aucun de ses fichiers n'entre tel quel) :

- **E1. Noms** : l'essai nomme la liste `questions` et ses colonnes `juste`, `faux1..3`, la clé du fichier `reglages` ; le
  socle garde `lignes`, `bonne`, `mauvaise1..3` et `settings` (DA-6), plus proches de l'écran et du `CodeBlock` d'OI69.
- **E2. PDF** : l'essai écrit la vue imprimable en traits PDF ; le socle garde sa mise en page et l'imprime en image (D37).
- **E3. Moteur** : l'essai n'a qu'un `quiz.js` ; le socle sépare `moteur/1/moteur.js` (règles du § 7) et un plateau par type
  (DA-3), et ajoute le message `plein-ecran`.
- **E4. iPad** : l'essai prouve 820 px en Chromium tactile (`isMobile`), pas WebKit : hypothèse H1-14 et essai manuel
  Safari (Mac, iPad) à faire par Jérôme, consigné comme reste.
- **E5. Gestes** : l'essai n'a pas de limite de débit pour `geste` ; le socle n'en ajoute pas (bornes des valeurs seules).

Prémisses du brief et du rapport démenties ou précisées par le code de `main` (9b6bfcfe) :

- **P1. Le réglage « lignes » et le message de fin de partie existent déjà.** `lignes` (colonnes texte, image, nombre,
  choix ; `max` 1..100, 12 par défaut) : `apps/web/src/web/web-file.ts:21`, `:80-91`. Fin de partie : prélude
  `roomboard.finDePartie` (`apps/web/public/bloc-hote.html:33-38`), lecture bornée `readFin`
  (`apps/web/src/web/bloc-bridge.ts:13-33`), effet `lastResult` (`apps/web/src/app/web-frames.ts:49`). Le lot 0 ne les
  ajoute pas ; il ajoute quatre messages propres aux activités (DA-4), sans rien changer à ceux-là ni au prélude.
- **P2. « Chargement du code du modèle par adresse » ne peut pas se faire dans le bloc.** La CSP de la page hôte est
  `script-src 'unsafe-inline'` sans source d'adresse (`apps/web/src/web/bloc-csp.ts:2-3`) et la coque ne sert que
  `bloc-hote.html` (`crates/roomboard-shell/src/bloc.rs`, décision 19 d'OI69). Un `<script src>` y serait refusé, et
  l'autoriser ouvrirait la CSP du bloc. Le risque que l'étude voulait écarter (un `srcdoc` hérite de la CSP de l'app,
  piège `srcdoc-herite-csp-du-parent`) est déjà réglé par la page hôte d'OI69 (décision 0395). Donc : la page de
  l'application lit le code du modèle **à son adresse** (`./activites/…`, comme les fonds par `fetchPackFiles`,
  `apps/web/src/app/backgrounds-apply.ts:33`), puis l'envoie au bloc par le message `code` existant. Aucune CSP ne
  change (DA-2).
- **P3. Un RoomBoard sans le chapitre 16 ne perd rien et montre mieux qu'« ignoré ».** Patron d'OI69 (P3, DA-1) : l'activité
  est une image PNG ordinaire qui porte ses réglages. Un RoomBoard plus ancien, avec ou sans le chapitre 9, voit l'image :
  c'est la carte « Activité : Quiz » (DA-7).
- **P4. « Dans la coque » se prouve sans `tauri build` sur la VM.** Le brief interdit `tauri build` ; le banc sert déjà la
  CSP réelle lue dans `tauri.conf.json` (`scripts/essais/commun.mjs:282`, `coqueCsp()`) et celle du bloc (`blocCsp()`,
  `:290`). L'essai automatique tourne sous ces deux règles ; l'essai dans une vraie coque (Mac, PC) est manuel et écrit
  (`docs/essais/oi82-coque.md`), comme `docs/essais/oi69-coque.md`.
- **P5. Les six mots à interdire sont déjà présents dans 58 textes de 27 fichiers TS** (mesure de cadrage : la règle
  `motEntier` de `vocabulaire.test.ts:126` rejouée sur `apps/web/src`, hors tests ; Rust relevé par `git grep`).
  Côté Rust, trois textes montrés : « script ignoré », « widget non lu » (avis d'import, `crates/roomboard-formats/src/board/read.rs:87`,
  `:95`) et le refus de mise en forme du cœur (`crates/roomboard-core/src/commands.rs:526`, recopié par
  `apps/web/src/core/fake-core.ts:259`). Côté TS, quinze textes sont montrés (liste en DA-10), dont deux avertissements d'import
  OpenBoard (« widget non lu », `olf-read.ts:22`) ; les 43 autres sont des chaînes jamais montrées (`"allow-scripts"`,
  `"bloc-hote.html"`, `"application/json"`…). Les ajouter à la liste interdite est donc un travail
  de reformulation et de dispenses, pas une ligne de JSON (DA-10).
- **P6. « Modifier l'activité » se branche sur une table, la barre ne bouge pas.** `OBJECT_ACTIONS` et `SHOWN`
  (`apps/web/src/ui/object-bar.ts:19`, `:59`) sont des données ; « Modifier » du bloc y est déjà (`:36`, `:74`).
- **P7. La recherche de la Bibliothèque est commune à toutes les racines** (`apps/web/src/app/library.ts:223`) et l'essai
  `c4-bibliotheque-navigateur.mjs:118-119` attend **un seul** résultat pour « frac ». Une racine de plus dans la même
  recherche pourrait casser ce compte : la recherche se fait dans l'onglet ouvert (D29).

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Où vit l'activité | Image PNG ordinaire (`AddImage`) dont l'asset s'appelle `activite.png` et porte un bloc `iTXt` de clé `roomboard-activite`. Aucun genre d'élément, aucune commande, aucun octet Wasm. | décision 2 de Jérôme ; 0395 ; `oi69-cadrage.md` DA-1 ; `web-place.ts:25-36` | oui (migrable, DA-1) |
| 2 | Clé à part ou type de `roomboard-web` | Clé et nom à part. Un type de plus dans `WebContent` ferait mentir `webStates` de la CLI (`apps/cli/src/state.ts:35-37` : tout ce qui n'est pas `page` y est lu comme `code`) et changerait le contrat d'OI69. | `state.ts:35` ; brief (« sans changer son contrat public ») | oui |
| 3 | Contenu de l'`iTXt` | JSON : `{ v: 1, type: "activite", modele, version, settings: Setting[] }`, `Setting` étant celui d'OI69 tel quel. Aucun code, aucune marque. Format exact en DA-6. | décision 2 de Jérôme (« nom du modèle, sa version, les réglages et les images, jamais de code ») ; `web-file.ts:16-21` | oui (`v`) |
| 4 | Contrôle des réglages et décodage | En deux passes, sans toucher `web-file.ts` : (1) `normalize` d'OI69 sur un bloc vide qui les porte (patron `CodeBlockEditor.tsx:37`, repris par l'essai `scripts/essais/oi82/activite.ts:20-33`) : types, longueurs, noms ; (2) schéma fermé du type (D7, D8). Le décodage a **trois issues** : `connue` (type et version de la liste, réglages valides) ; `inconnue { modele, version }` (bloc `roomboard-activite` lisible, `type: "activite"`, mais type ou version hors liste, ou `v` autre que 1) ; `illisible` (JSON invalide, autre `type`, taille au-delà d'`ITXT_MAX`, ou réglages hors bornes d'un type et d'une version connus). Règle de version : toute forme qu'une version ne lit plus change le numéro de version, donc un fichier plus récent est `inconnue`, jamais `illisible`. | brief, Sécurité ; rapport § 5 ; contre-relecture 1 | oui |
| 5 | Liste des types | Table fermée `MODELES[type][version]` dans `activities/catalog.ts` : `quiz`, `vrai-faux`, `cartes`, version 1 ; elle seule donne une adresse de fichier, jamais le nom lu dans un fichier (patron de l'essai, `activite.ts:9-14`). Hors table : `inconnue`. | rapport § 4 (A1-A3) ; brief, Sécurité (« liste fermée ») | oui |
| 6 | Version et conversion | `version` = version de la forme des réglages d'un type, pas du code. Le code peut changer sans changer la version. Une forme nouvelle lit l'ancienne : table `upgrades[n]` (n → n+1) appliquée à l'ouverture, jamais un réglage retiré ni renommé. Version plus récente que celle connue : carte et note dans la bande (D11). Au lot 1, la table est vide ; un type fictif des tests prouve la chaîne. | brief, Compatibilité ; rapport § 5 | oui |
| 7 | Colonnes par type | Une seule liste `lignes`, 12 lignes au plus (`max: 12`). Quiz : `question`, `bonne`, `mauvaise1`, `mauvaise2`, `mauvaise3`, `image`. Vrai ou faux : `affirmation`, `reponse` (choix `vrai`, `faux`), `explication`, `image`. Cartes : `recto`, `verso`, `image_recto`, `image_verso`. Bornes et libellés en DA-6. | rapport § 4 (« L'enseignant remplit »), § 7 (Taille) ; `web-file.ts:14` | oui (une colonne s'ajoute, jamais ne se retire) |
| 8 | Réglages communs | `titre`, `consigne` (texte), `lignes`, `verifier` (`tout-de-suite` ou `au-bouton`), `melanger` (0 ou 1), `son` (0 ou 1). Les colonnes mises de côté par « Changer de type » vivent dans les lignes mêmes (D24), pas dans un réglage à part. Minuteur : pas au lot 1. | rapport § 5 (Remplir, « Plus de réglages »), § 7 (Vérifier, Son) ; contre-relecture 7 | oui |
| 9 | Images d'une ligne | Recodées à la pose dans la case : 640 points au plus de côté, JPEG qualité 0,8 (WebP si le navigateur l'écrit). Bornes mesurées sur le texte enregistré, donc en base64 (`data:` compris) : 96 Kio par image, 900 Kio pour toutes les images d'une activité, sous `SETTINGS_MAX` (1 Mio de JSON, `web-file.ts:9`) et `ITXT_MAX` (`png-text.ts:5`). Au-delà, refus clair dans l'éditeur. | `web-file.ts:9`, `:26-32` ; hypothèse H2-3 | oui |
| 10 | Image de l'élément | La carte est la **vue imprimable** dessinée depuis les réglages : en-tête « Activité : Quiz » (ou « Vrai ou faux », « Cartes à retourner »), titre, consigne, puis chaque ligne avec ses cases vides : question et **choix triés** (la bonne réponse jamais en première place, par construction, DA-7), « Vrai ☐ Faux ☐ », recto et une ligne vide pour le verso. Aucune marque de la bonne réponse. Mise en page calculée par une fonction pure partagée (`vueImprimable`, idée de l'essai `imprimable.ts:19-42`), peinte au canvas à la pose et à chaque modification, à deux fois la taille de la boîte, 2 048 points au plus de côté. | rapport § 5 (Export PDF) ; essai, point 4 ; décision 0393 (2 048) ; contre-relecture 8 | oui |
| 11 | Carte « Activité : Quiz » de repli | C'est l'image elle-même : un RoomBoard sans le chapitre 16, ou sans le 9, la montre. Un RoomBoard qui connaît le chapitre 16 et lit une activité `inconnue` la garde dans l'index, protégée comme un bloc (ni « Image », ni pot, ni rognage, ni « Modifier l'activité » ; copier, dupliquer, déplacer et supprimer restent), montre la carte sans cadre vivant et, dans la bande, « Cette activité demande une version plus récente de RoomBoard. » Une activité `illisible` redevient une image ordinaire, comme un élément web illisible d'OI69. | rapport § 5 ; P3 ; `object-bar.ts:59`, `fill-target.ts:107-108` ; contre-relecture 1 | oui |
| 12 | Code des types | Fichiers de l'application sous `apps/web/public/activites/` : `moteur/1/moteur.js`, `moteur/1/moteur.css`, `quiz/1/quiz.js`, `vrai-faux/1/vrai-faux.js`, `cartes/1/cartes.js` (dossier par type et version, comme l'essai `activites/quiz/1/`). Lus par la page à leur adresse, prise dans la table fermée (D5), par `fetchPackFiles` dont le message d'absence devient un paramètre (`backgrounds-apply.ts:24`, aujourd'hui « fond introuvable ») ; lus à la première activité montrée, gardés en mémoire, envoyés au bloc par le message `code` (`html: ""`, `css`, `js` = moteur puis plateau). `BLOC_CSP` et la CSP de la coque inchangées. **Tranché par l'essai** (point 5 : coque sous `coqueCsp()`, code lu par `GET http://tauri.localhost/activites/quiz/1/quiz.js`, origine du cadre `"null"` ; patron `srcdoc` refusé). | P2 ; essai `oi82-quiz-essai.mjs:1-9`, `tableau.ts:120-130` ; `bloc-bridge.ts:108` | oui |
| 13 | Confiance | Une activité tourne tout de suite, même venue d'ailleurs : le code est livré avec RoomBoard, les réglages sont la seule entrée non fiable (D4). Pas de marque, pas de pause, pas d'« Activer ». | décision 2 de Jérôme ; rapport § 10 (« sans Activer » du chapitre 9) | oui |
| 14 | Messages entre tableau et jeu | Trois messages du jeu vers le tableau, `rendre`, `plein-ecran`, `geste`, et un du tableau vers le jeu, `main` (envoyé par `bridge.giveHand()`). Format et bornes repris de l'essai (DA-4). Le moteur les envoie par `parent.postMessage`, comme `quiz.js` de l'essai : le prélude de `bloc-hote.html` ne change pas. Acceptés seulement de la fenêtre d'un cadre d'**activité connue** (filtre de l'essai, `tableau.ts:39-41`) ; un bloc ordinaire, sa copie « Voir et modifier le code » comprise, n'est jamais cru. `fin` inchangé. **Tranché par l'essai** (points 2 et 3 : deux doigts, Entrée et Échap ; intrus refusé). | rapport § 5 (points durs) ; essai `tableau.ts:27-46`, `quiz.js:99-172` ; contre-relecture 2, 3, 4 | oui |
| 15 | Moteur commun | Un seul `moteur.js` porte toutes les règles du § 7 ; chaque type n'écrit que son plateau par `rbActivite.plateau({...})` (interface en DA-3). Aucun texte de réglage n'entre par `innerHTML` : `textContent` seulement. | brief (« chacune vit dans le moteur commun ») ; rapport § 7 | oui |
| 16 | Sons | Trois sons (juste, faux, fin) synthétisés par le moteur avec Web Audio (oscillateurs, moins de 400 ms, enveloppe douce), aucun fichier. Licence : celle du dépôt (code écrit pour RoomBoard). Bouton Son de la barre du jeu : coupe pour la séance ; le réglage `son` reste le défaut de l'activité. | brief (« faits pour RoomBoard, licence écrite ») ; rapport § 7 (Son) | oui |
| 17 | Mode enseignant, mode classe | Enseignant : l'activité choisie avec l'outil Sélection (toucher du titre de la bande, ou clic sur la carte) : le cadre **reste visible mais inerte, au repos** (`web-frames.ts:746-749`), gestes et poignées vont au tableau, « Modifier l'activité » dans la barre. Classe : le cadre en jeu ; rien du tableau ne se modifie depuis le jeu, l'état du jeu n'est jamais une étape. Pas de mot de passe. | rapport § 7 (Mode enseignant) ; `web-frames.ts:746-749` | oui |
| 18 | Doigt sur une activité | Une activité montrée est **en jeu** par défaut : le doigt joue (rapport § 5, « Utiliser la page » par défaut). Plusieurs activités peuvent être en jeu ensemble, dans la limite commune de 6 cadres vivants par page (`MAX_LIVE`, `web-frames.ts:54`) ; au-delà, la carte et « Afficher », comme pour OI69. Bouton « Écrire dessus » dans la bande : le cadre passe au repos (DA-8 d'OI69), l'encre va au tableau ; « Jouer » le rend au jeu. Pages et blocs d'OI69 gardent leur repos par défaut (décision 38). | rapport § 5 ; `oi69-cadrage.md` décisions 38, DA-8 ; `web-frames.ts:54` | oui |
| 19 | Main au clavier | Entrée sur une activité seule choisie : `bridge.giveHand()` envoie `{ rb: 1, type: "main" }`, le cadre reçoit le focus, le jeu met le focus sur sa première réponse. Échap dans le jeu (hors plein écran et hors confirmation) : `rendre`, le tableau reprend le focus et l'activité reste choisie. Tant que le focus est dans le cadre, les touches n'atteignent pas le tableau (autre document) : T ne choisit pas l'outil Texte. **Tranché par l'essai** (point 3). | rapport § 5 (Clavier) ; essai `tableau.ts:47-58`, `quiz.js:142-172` ; `engine.ts:2739` ; `keys.ts:303` | oui |
| 20 | Annulation | Ctrl+Z (Cmd+Z) dans le jeu annule le dernier coup du jeu, dans le moteur ; jamais une étape du tableau. L'état du jeu ne s'enregistre jamais : une activité rouverte repart de zéro. Hors du jeu, Ctrl+Z reste celui du tableau. | rapport § 5 (Annulation), § 7 (Recommencer) | oui |
| 21 | Plein écran | Bouton de la barre du jeu : signal `plein-ecran` ; le tableau étend le cadre à toute la scène (au-dessus des barres), la bande se cache, et le tableau pose **hors du cadre** un bouton de sortie (« Quitter le plein écran », 48 px, coin haut droit), toujours atteignable même si le jeu ne répond plus. Échap dans le jeu, ce bouton, ou Échap sur le tableau rendent la page. L'API plein écran du navigateur n'est pas employée (le cadre `allow-scripts` seul ne l'a pas). En mode « Présenter », le cadre reste jouable. | rapport § 7 (Plein écran) ; `web-frames.ts:68` ; contre-relecture 2 | oui |
| 22 | Éditeur | Feuille plein écran à quatre étapes sur un seul écran : Choisir (grille de grandes cartes, une par type), Remplir (titre, consigne, lignes, « Ajouter une ligne », « Plus de réglages » replié), Essayer (aperçu jouable à droite ; dessous sous 900 points de large, donc sur un iPad tenu en hauteur), Poser (« Poser dans la page », ou « Enregistrer » en modification). Détail en DA-9. | rapport § 5 ; brief (priorité 2) | oui |
| 23 | Collage depuis un tableur | Coller dans la liste lit le texte à tabulations par `tsvGrid` (`html-table.ts:180`) : une ligne par élément, colonnes dans l'ordre du type, 12 lignes au plus ; le reste est signalé (« 3 lignes de plus n'ont pas été prises : 12 au plus »). | rapport § 5 (Remplir) | oui |
| 24 | Changer de type | Proposé entre Quiz et Cartes seulement (même forme : un terme, une réponse). Quiz → Cartes : `question`→`recto`, `bonne`→`verso`, `image`→`image_recto` ; `mauvaise1..3` restent **dans chaque ligne**, colonnes gardées de côté du réglage `lignes`. Cartes → Quiz : l'inverse ; `image_verso` reste dans la ligne ; mauvaises réponses reprises de la ligne même, sinon prises dans les `verso` des autres lignes (deux lignes au moins). Au plus 7 colonnes (6 du Quiz + 1, ou 4 des Cartes + 3), sous la limite de 8 de `web-file.ts:83`. Le jeu et la vue imprimable ignorent les colonnes gardées de côté ; enregistrées, elles ne se perdent pas. Vrai ou faux n'est pas proposé. | rapport § 5 (« Changer de type ») ; brief (priorité 3) ; `web-file.ts:83` ; contre-relecture 7 | oui |
| 25 | « Modifier l'activité » | Action de la barre de l'élément ajoutée par les données (`object-bar.ts`), montrée pour une activité seule choisie ; ouvre l'éditeur à « Remplir ». « Enregistrer » remplace l'image en une étape (nouvel asset, même rang, même boîte). Ni « Image », ni « Modifier » du bloc, ni pot sur une activité. | brief ; `object-bar.ts:19`, `:59` ; `fill-target.ts:107-108` ; `web-place.ts:46-54` | oui |
| 26 | « Poser dans la page » | Ferme l'éditeur ; pose au centre de la vue une boîte de 960 × 600 unités du monde (ramenée à 80 % de la vue si elle déborde), en une étape ; l'activité n'est pas choisie et se montre en jeu. | rapport § 5 (Poser) ; hypothèse H2-1 | oui |
| 27 | Racine « Activités prêtes » | `LibraryRoot` gagne `"ready"` (libellé « Activités prêtes »), servie par `createReadyLibraryFiles` : liste et lecture depuis un catalogue TS chargé à la demande, écriture, dossier, suppression et vidage refusés. Dossiers : niveau, puis matière. | décision 3 de Jérôme ; `library-files.ts:10` | oui |
| 28 | Onglets du panneau | Le panneau Bibliothèque gagne deux onglets : « Mes ressources » (les sections actuelles, ouvert par défaut) et « Activités prêtes ». Marqués `data-lib-tab` et `.rb-library-tab`, jamais `data-tab` ni `.rb-tab`, que comptent les essais `c10a`, `c10b`, `c12` et `design-l2`. Les actions d'ajout, d'export, d'import et de vidage n'existent que dans le premier. | décision 3 de Jérôme ; `LibraryPanel.tsx:254-283` ; contre-relecture (mineure) | oui |
| 29 | Recherche | La recherche porte sur l'onglet ouvert : racines `mine` et `shared`, ou `ready`. Même règle (nom, mots-clés, description, sans casse ni accents). | rapport § 6 ; P7 | oui |
| 30 | « Créer une activité » | Bouton en tête du panneau Bibliothèque, au-dessus des onglets, visible dans les deux ; il ouvre l'éditeur à « Choisir ». Aucune tuile dans les Outils de classe, aucune action de barre. | décision 3 de Jérôme ; rapport § 6 (« Pourquoi pas la boîte Outils de classe ») | oui |
| 31 | Poser une activité prête | Glisser la carte sur la page, la toucher deux fois, ou Entrée : l'activité est copiée dans le document (même pose que D26, au point lâché). « Modifier l'activité » en fait la sienne : la Bibliothèque ne change jamais. | rapport § 6 ; `LibraryPanel.tsx:63-69` | oui |
| 32 | Les 12 activités prêtes | Liste en DA-8 : 4 Quiz, 4 Vrai ou faux, 4 Cartes, de la maternelle au lycée, dont les trois que le brief impose. Contenu écrit pour RoomBoard, rien copié ; chaque fait vérifié par une relecture du lot. | brief (priorité 4) ; rapport § 6 | oui |
| 33 | Images des activités prêtes | Aucune au lot 1 : texte seul. Aucune licence à vérifier ; les images viendront avec les lots qui en ont besoin (A5, A9, A4). | brief (« images sous licence libre vérifiée ou dessins faits pour lui ») ; défaut prudent | oui |
| 34 | « Voir et modifier le code » | Dernier bouton de « Plus de réglages » : pose, décalée de 40 unités, une copie en bloc de code ordinaire (`placeWeb`, marquée car créée ici) : `html` vide, `css` du moteur, `js` moteur puis plateau, `settings` de l'activité. L'original ne change pas. La copie suit les règles d'OI69 (repos par défaut, « Arrêter », pause si elle repart ailleurs et revient modifiée). Moteur, plateau et feuille de style tiennent sous 200 Kio (`CODE_MAX`, `web-file.ts:8`, est de 256 Kio). | rapport § 5 (L'enseignant avancé) ; brief (priorité 5) ; `web-place.ts:38` | oui |
| 35 | Vocabulaire | « widget », « template », « HTML », « script », « JSON », « builder » ajoutés à `vocabulaire-interdit.json`. Les quinze textes montrés qui les portent sont reformulés (DA-10) ; les chaînes jamais montrées reçoivent `// vocabulaire : <raison>` ; rien dans `vocabulaire-dette.json`. Mots à l'écran : « activité », « type d'activité », « Créer une activité », « Modifier l'activité », « Poser dans la page », « Changer de type », « Activités prêtes » ; jamais « modèle ». | brief, Vocabulaire ; décision 0340 ; P5 | oui |
| 36 | Aide `?` | Groupe `ACTIVITY_GESTURES` dans `shortcuts.ts` (patron `WEB_GESTURES`, `:320`), lu par `HelpPanel.tsx` : chaque geste et sa touche (DA-11). | brief, Contexte commun ; `oi69-cadrage.md` décision 36 | oui |
| 37 | Export PDF | Aucun code d'export : l'image (vue imprimable) se dessine comme toute image, dans l'app et dans la CLI. Un cadre par page (OI68) l'imprime comme le reste. **Tranché, avec un écart assumé** : l'essai a posé la vue imprimable en traits PDF (pdf-lib, `imprimable.ts:44-54`) ; le socle garde la mise en page de l'essai mais l'imprime en image, pour n'écrire aucun code d'export dans l'app ni dans la CLI et pour que cette image serve de carte aux versions anciennes. | rapport § 5 (Export PDF) ; `oi69-cadrage.md` décision 33 ; essai, point 4 | oui (vers des traits PDF, plus tard) |
| 38 | CLI | `state` gagne `activity` sur les images porteuses : connue, `{ model, version, title, rows, known: true }` ; inconnue, `{ model, version, known: false }` ; illisible, rien ; jamais les textes des lignes ; une note dans la ligne `.roomboard` de `FORMAT_LOTS` ; tests ; `cli-essai.mjs` fabrique une activité, la relit par `state` et l'exporte en PDF. | profil § CLI (D15) ; `state.ts:26-41` ; `formats.ts:74` ; `cli-essai.mjs:1056-1081` | oui |
| 39 | Cœur, Wasm, empreinte, CSP | Dans `crates/`, seulement les trois textes montrés de P5 reformulés et des dispenses (`bloc.rs` compris) ; aucune logique. Module principal : départ 34 716 o de marge (`taille-wasm.md`, OI68), arrêt si elle passe sous 33 692 o (1 024 o perdus), plancher `MARGE_MIN_PRINCIPAL` 32 768 o ; mesuré et écrit dans `taille-wasm.md`. Empreinte S6 inchangée (aucune activité dans le banc). CSP de la coque et `BLOC_CSP` inchangées (`coque-csp.test.sh`, `bloc-csp.test.ts`) ; `bloc-csp.ts` reçoit ses dispenses de vocabulaire. | brief (Taille, interdits) ; décision 0395 ; contre-relecture (mineures) | oui |
| 40 | Essais | Essai navigateur `scripts/essais/oi82-activites-navigateur.mjs` (S1 à S10, deux tailles : bureau 1280 et iPad 820 en Chromium tactile), ajouté à `verifier.sh --e2e`, qui reprend le banc de l'essai (`oi82-quiz-essai.mjs` : app sous `coqueCsp()`, forme Windows `http://tauri.localhost`) ; fabrique du fichier piégé `scripts/essais/fabriques/activite.mjs` ; test statique qui refuse `innerHTML`, `outerHTML`, `insertAdjacentHTML` et `document.write` dans `apps/web/public/activites/**` ; essai coque manuel `docs/essais/oi82-coque.md` ; essai manuel WebKit (Safari du Mac, iPad) à faire par Jérôme, consigné comme reste ; captures 2x dans `docs/design/captures/oi82/`. | brief (Critère de fin) ; `verifier.sh:185` ; essai, point 6 ; contre-relecture 9 | oui |

## 3. Carte d'impact

Le profil n'a pas de ligne « Surfaces d'impact » : rubriques déduites du graphe et de la recherche texte, plus les zones
que le brief nomme. Toutes les lignes sont lues dans le code (V) sauf mention S.

### Persistance et format (`.roomboard`, `.rbitem`, presse-papiers, paquets)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `crates/roomboard-core` (commandes, genres, format) | non | pose par `AddImage`, aucun genre ni commande (D1) | V |
| `crates/roomboard-core/src/commands.rs:526`, `:4305` (texte du refus de mise en forme) | oui (texte) | « script » reformulé (DA-10) ; aucune logique | V |
| `crates/roomboard-formats/src/board/read.rs:87`, `:95`, tests `:2743`, `:3702` | oui (texte) | avis « script ignoré », « widget non lu » reformulés (DA-10) | V |
| `apps/web/src/platform/png-text.ts` (`withPngText`, `readPngText`, `ITXT_MAX` `:5`) | non (réutilisé) | porte le bloc `roomboard-activite` | V |
| `apps/web/src/platform/png-encode.ts:78` (`encodePng`) | non (réutilisé) | PNG de la vue imprimable | V |
| `apps/web/src/web/web-file.ts` (`normalize` `:99`, `settingValues` `:139`, types `:13-24`) | non (réutilisé) | contrôle des réglages par un bloc vide (D4), valeurs envoyées au bloc | V |
| `apps/web/src/activities/activity-file.ts` (neuf) | oui | schéma v1, clé, nom d'asset, contrôle en deux passes, conversion (DA-6) ; sans DOM (la CLI l'importe) | — |
| `apps/web/src/activities/catalog.ts` (neuf) | oui | liste fermée des types, colonnes, libellés, bornes, `upgrades`, Changer de type | — |
| `apps/web/src/web/web-place.ts:25-54` (`webAssetBlob`, `placeWeb`, `replaceWeb`) | oui | extraction de `placeCarrier`/`replaceCarrier` (même comportement), appelés par la pose d'activité | V |
| `apps/web/src/platform/clipboard.ts`, `rbpack.ts`, `.rbitem` | non | une image et son asset voyagent déjà (copier, coller, « Ajouter la sélection ») | S |
| Fichiers enregistrés avant le lot | non | rien ne change à leur lecture ; une image nommée `activite.png` sans le bloc reste ordinaire | V |

### Zone du bloc de code (chapitre 9, OI69)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/public/bloc-hote.html:31-38` (prélude `roomboard`) | non | les messages d'activité partent du moteur par `parent.postMessage` (D14) ; prélude inchangé | V |
| `apps/web/src/web/bloc-bridge.ts:13-33` (`readFin`), `:62-152` (`createBlocBridge`) | oui | `readSignal`, option `onSignal`, méthode `giveHand()` (DA-4) ; `fin` et la poignée de main inchangés | V |
| `apps/web/src/web/bloc-csp.ts:2-7` (`BLOC_CSP`) | oui (dispenses) | règle inchangée ; dispenses `// vocabulaire :` sur ses chaînes (D39) | V |
| `crates/roomboard-shell/src/bloc.rs` (un seul chemin servi) | oui (dispenses) | aucune logique ; dispenses de vocabulaire seulement (D39) | V |
| `apps/web/src/web/web-index.ts:14-50` (`createWebIndex`, `WebEntry`) | oui | lit aussi `activite.png` ; `WebEntry.activity` (DA-5) ; le pot et la sélection en profitent (`engine.ts:1788`) | V |
| `apps/web/src/app/web-frames.ts:150` (`createWebFrames`), `:788-811` (`rest`, `activate`), `:351`, `:374` (bandes), `:118-128` (textes) | oui | cadres d'activité : en jeu par défaut, plusieurs ensemble, bande propre, plein écran, signaux, note de version (D11, D18, D21) ; textes « scripts » reformulés (D35) | V |
| `apps/web/src/web/web-mark.ts` (marque) | non (réutilisé) | seulement pour la copie « Voir et modifier le code » (D34) | V |
| `apps/web/src/ui/CodeBlockEditor.tsx:37`, `:105`, `:226` | oui (texte) | patron réutilisé par l'éditeur d'activité ; « Structure (HTML) » reformulé (D35) | V |
| `apps/web/src/web/web-card.ts` (jetons `:12-15`) | oui (export) | jetons de la carte exportés pour la vue imprimable | V |

### Affichage et moteur (`apps/web/src/engine`, `apps/web/src/app`)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/engine.ts:58-62` (`SelectionWeb`), `:1081-1090` (`selectionWebOf`) | oui | `type` gagne `"activite"` et `modele` | V |
| `apps/web/src/engine/engine.ts:2739-2749` (Entrée sur la sélection) | oui | Entrée sur une activité seule choisie : port `play(id)` (D19) | V |
| `apps/web/src/engine/engine.ts:1788` (`isWebAsset` du pot) | non (réutilisé) | une activité est vue par l'index : le pot colore le fond, comme pour un bloc | V |
| `apps/web/src/engine/fill-target.ts:91-108` | non | même prédicat, nourri par l'index | V |
| `apps/web/src/app/board-session.ts:1090-1105` (`visible` des cadres), `:1119`, `:1191-1198` (onglets) | oui | `visible` admet `activite.png` ; port de lecture du code des types | V |
| `apps/web/src/app/workspace.ts:1142-1145` (actions de sélection), `:1006` (`requestBlockEdit`) | oui | `edit-activity`, `requestActivityEdit`, `placeActivity`, `copyActivityAsCode` | V |
| `apps/web/src/main.ts:236-238`, `:484` (branchement de l'éditeur), `:588` (`fetchPackFiles`) | oui | branchement de l'éditeur d'activité et de la lecture du code des types | V |
| `apps/web/src/engine/render/canvas2d.ts` (dessin d'image, trou DA-8) | non | une activité se dessine comme une image ; trou d'OI69 réutilisé pour « Écrire dessus » | V |
| `apps/web/src/engine/zone-s6-banc.test.ts:108` (empreinte S6) | non | aucune activité dans le banc : empreinte inchangée attendue | V |
| Tableau de tri natif (`crates/roomboard-core/src/table.rs`, colonne `accept`) | non | reste en place ; A5 ne le remplace pas (rapport § 5) | V |
| Roue du chapitre 5 (`apps/web/src/chance/`, tirage au sort) | non | servira au lot 5 (A10), pas ici | V |
| Outils de classe (`apps/web/src/class-tools.ts:20-44`) | non | aucune tuile neuve (D30) | V |

### Interface (barres, Bibliothèque, éditeur, Aide, Réglages)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/object-bar.ts:19-55` (`OBJECT_ACTIONS`), `:59-80` (`SHOWN`), `:143` | oui | `edit-activity` « Modifier l'activité » (icône `pen-line`) ; `image` et `edit-block` exclus pour une activité | V |
| `apps/web/src/app/toolbar-host.ts:13` (`SelectionAction`) | oui | `edit-activity` | V |
| `apps/web/src/ui/item-state.ts:51` (`selectionWeb`) | oui | `type` gagne `"activite"` | V |
| `apps/web/src/toolbar.ts`, `toolbar-profiles.ts` (actions et profils des barres) | non | aucune action de barre neuve (D30) ; mise en page des barres (OI61) intacte | V |
| `apps/web/src/platform/library-files.ts:10` (`LibraryRoot`) | oui | `"ready"` | V |
| `apps/web/src/activities/ready-files.ts` (neuf) | oui | `createReadyLibraryFiles` en lecture seule (D27) | — |
| `apps/web/src/activities/ready/catalogue.ts` (neuf) | oui | les 12 activités prêtes, en données (DA-8) | — |
| `apps/web/src/app/library.ts:76` (`ROOT_LABELS`), `:77` (`EXT`), `:126-230` (index, `search`) | oui | libellé « Activités prêtes » ; entrées `.rbactivite` (genre `activite`) pour la racine `ready` seulement ; `search(q, roots)` | V |
| `apps/web/src/ui/LibraryPanel.tsx:21` (`place`), `:30` (`KIND_BADGES`), `:204-283` | oui | onglets, « Créer une activité » en tête, recherche par onglet, pastille du type | V |
| `apps/web/src/ui/resource-drag.ts` (`startResourceDrag`) | non (réutilisé) | glisser une activité prête vers la page | V |
| `apps/web/src/ui/App.tsx:145` (`Panel`), `:1395` (Bibliothèque) | oui | panneau `activity` ; `place` d'une entrée `activite` | V |
| `apps/web/src/ui/ActivityEditor.tsx`, `activity.css` (neufs) | oui | éditeur en quatre étapes (DA-9) | — |
| `apps/web/src/ui/shortcuts.ts:320-336` (`WEB_GESTURES`), `HelpPanel.tsx` | oui | `ACTIVITY_GESTURES` ; ligne `web-scripts` reformulée (D35) | V |
| `apps/web/src/ui/icons.ts` | oui | `list-checks`, `square-check-big`, `gallery-horizontal-end`, `square-plus`, `repeat` existe déjà (Lucide, trait 1,5) | V |
| `apps/web/src/ui/rb.css` | oui | onglets du panneau, cadre en plein écran ; cibles `--rb-btn-m` (48 px) | S |
| `apps/web/src/ui/SettingsPanel.tsx`, `device-settings.ts` | non | aucun réglage du poste | V |
| `apps/web/vocabulaire-interdit.json`, `apps/web/src/vocabulaire.test.ts:126`, `:243-279` (`fichiersSource`, `unitesDeLecture`) | oui | six mots ajoutés (D35) ; le test lit aussi `apps/web/public/activites/**/*.js` (textes du jeu), une unité par fichier ; vert sans dette | V |
| `apps/web/vocabulaire-dette.json` | non | reste vide (`[]`) | V |
| `apps/web/src/platform/olf-read.ts:13`, `:16`, `:22` ; `app/banc.ts:93` ; `proto/stylet.ts:277-287` ; `apps/web/proto-stylet.html:30` | oui (texte) | textes montrés reformulés (DA-10) | V |

### Clavier et gestes

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/keys.ts:170` (`enterAction`) | non (réutilisé) | Entrée sur la sélection, branche dans `engine.ts:2739` | V |
| `apps/web/src/engine/input/keys.ts:303` (`TOOL_KEYS`), `:224-237` (`appKey`) | non | les touches du jeu restent dans le cadre (autre document) ; à garder vertes | V |
| Caméra du tableau (`apps/web/src/engine/camera.ts`, bornes de zoom) | oui | applique un `geste` reçu d'un cadre d'activité connue (D14), dans ses bornes | S |
| `apps/web/public/activites/moteur/1/moteur.js`, `moteur.css` (neufs) | oui | touches et gestes du jeu (DA-11) ; `touch-action: none` | — |

### Export PDF, miniatures et CLI

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/app/pdf-export.ts`, `pdf-overlay.ts`, `thumbnail.ts` | non | l'image se dessine comme toute image (D37) | S |
| `apps/cli/src/exporter.ts`, `pdf-node.ts` | non | même raison | S |
| `apps/cli/src/state.ts:20-41` (`WebState`, `webStates`), `stateOf` | oui | `activity` (D38) ; `web` inchangé | V |
| `apps/cli/src/formats.ts:74` (ligne `.roomboard` de `FORMAT_LOTS`), `formats.test.ts` | oui | note « activités en images (OI82) » | V |
| `apps/cli/src/library.ts:4`, `:46` (racine `mine` seule) | non | la CLI ne sert pas les activités prêtes (Hors périmètre) | V |
| `scripts/essais/cli-essai.mjs:1056-1081` (fabrique `iTXt` d'OI69) | oui | même fabrique, clé en paramètre ; activité importée, `state.activity`, export PDF | V |

### Coque, sécurité, hors ligne

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/desktop/src-tauri/tauri.conf.json:13-25` (CSP) | non | aucune ouverture (D39) | V |
| `apps/desktop/src-tauri/src/main.rs`, `capabilities/default.json` | non | aucun schéma ni commande | V |
| `scripts/tests/coque-csp.test.sh` | non | à garder vert : la CSP ne bouge pas | V |
| `scripts/controle-hors-ligne.mjs` | non | `activites/**/*.js` ne nomment aucune adresse distante ; le contrôle les lit dans `dist` | S |
| `docs/essais/oi82-coque.md` (neuf) | oui | essai manuel Mac et PC : jouer, deux doigts, clavier, PDF | — |

### Tailles et empreinte

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| Module Wasm principal (`docs/essais/taille-wasm.md`, `MARGE_MIN_PRINCIPAL` `commun.mjs:17`) | oui (texte) | quelques octets (un message reformulé), mesurés par `verifier.sh` et écrits dans `taille-wasm.md` ; jamais plus de 1 024 o | V |
| Module formats | oui (texte) | deux avis reformulés ; mesuré, plafond 3 Mio inchangé | V |
| Empreinte S6 | non | inchangée attendue ; si elle bouge, nouveau hash documenté (patron PR 53) | V |
| Poids de démarrage (`scripts/essais/poids-demarrage.mjs`) | non | éditeur, catalogue et code des types chargés à la demande | S |

### Tests et essais

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oi82-activites-navigateur.mjs` (neuf), `scripts/verifier.sh:185` | oui | S1 à S10 ; ajouté au bloc `--e2e` | — |
| `scripts/essais/fabriques/activite.mjs` (neuf) | oui | fichier piégé (S8) | — |
| `apps/web/src/web/bloc-bridge.test.ts`, `web-index.test.ts`, `web-place.test.ts`, `app/web-frames.test.ts` | oui | signaux, lecture d'`activite.png`, extraction de la pose, cadres d'activité ; tous les cas d'OI69 gardés | V |
| `apps/web/src/ui/object-bar.test.ts`, `HelpPanel.test.tsx:97` (somme des groupes), `shortcuts.test.ts` | oui | action neuve ; un terme `ACTIVITY_GESTURES.length` ajouté à la somme | V |
| `apps/web/src/app/library.test.ts`, `platform/library-files.test.ts`, `ui/LibraryPanel.test.tsx:115`, `:147` | oui | racine `ready`, recherche par onglet ; comptes de « Mes ressources » inchangés | V |
| `apps/web/src/ui/CodeBlockEditor.test.tsx`, `web-frames.test.ts` (libellés) | oui (forme) | libellés reformulés (D35) | V |
| `apps/cli/src/state.test.ts`, `formats.test.ts` | oui | `activity` ; note | V |
| `apps/web/src/platform/olf-read.test.ts:117`, `zip-read.test.ts:233`, `zip-worker.test.ts:189`, `:205`, `app/workspace.test.ts:2054-2062` | oui (texte) | avis reformulés | V |
| `apps/web/src/core/fake-core.test.ts:329`, `wasm-core.contract.test.ts:1044` | oui (texte) | refus de mise en forme reformulé | S |
| `scripts/essais/c13-tableaux-navigateur.mjs:343`, `:467`, `:479`, `:490` | oui (texte) | avis d'import cherchés par leur texte | S |
| `scripts/essais/c10a-*`, `c10b-tableau-navigateur.mjs`, `c12-pdf-navigateur.mjs`, `design-l2-*` (comptes de `data-tab`, `.rb-tab`) | non | à garder verts : les onglets de la Bibliothèque ne portent pas ces marques (D28) | S |
| `apps/web/src/activities/no-html.test.ts` (neuf) | oui | aucun `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` dans `public/activites/**` | — |
| `scripts/essais/oi82-quiz-essai.mjs`, `scripts/essais/oi82/` (branche de l'essai) | non | jetables ; le banc et `poserIntrus` sont repris dans l'essai du socle | V |
| `scripts/essais/c4-bibliotheque-navigateur.mjs:118-119`, `:179`, `:187-188` | non | à garder vert : « frac » ne cherche que dans « Mes ressources » (D29) | V |
| `scripts/essais/oi69-integration-navigateur.mjs:656`, `oi69-bloc-hote-navigateur.mjs`, `oi69-ecrire-dessus-navigateur.mjs`, `oi69-secours-navigateur.mjs`, `oi69-captures.mjs` | oui (forme) | à garder verts ; seuls les libellés « scripts » cherchés par texte changent de forme | S |
| `scripts/essais/oh12-outils-classe-navigateur.mjs` (11 outils sous Classe) | non | à garder vert : aucune tuile neuve | V |
| `scripts/essais/barre-objet-navigateur.mjs:252` | non | à garder vert : action montrée pour une activité seulement | V |
| `scripts/essais/c12-pdf-navigateur.mjs`, `oi68-cadres-navigateur.mjs` | non | à garder verts : export d'une image inchangé | V |
| `scripts/essais/cli-essai.mjs` (toutes les étapes d'avant) | oui | étape OI82 ajoutée après OI69 | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` | non | empreinte S6 inchangée | V |
| `apps/web/src/vocabulaire.test.ts` | non (test) | à garder vert avec les six mots, sans dette | V |
| `scripts/tests/verifier-e2e.test.sh` | oui | liste des essais `--e2e` | S |

### Autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `roomflow-site` (documentation publique) | non | Hors périmètre ; une page d'aide pourra suivre | S |
| `roomboard-prive` | non | interdit par le brief | V |

### Effets de bord sur l'existant

- **Textes du bloc de code d'OI69 reformulés** (« Scripts en pause » → « Programme en pause », « Scripts arrêtés » →
  « Programme arrêté », « Activer les scripts de ce bloc » → « Activer le programme de ce bloc », « Oui, activer les
  scripts » → « Oui, activer le programme », avertissement de `web-frames.ts:127`, « Structure (HTML) » → « Structure de la
  page », Aide `shortcuts.ts:332`). Couvert par `vocabulaire.test.ts` (six mots, dette vide), `web-frames.test.ts`,
  `CodeBlockEditor.test.tsx`, `HelpPanel.test.tsx`, et les essais `oi69-*.mjs` rejoués (sélecteurs par libellé mis à jour).
- **Avis d'import reformulés** (OpenBoard, IWB, SVG, `.olf`) : « élément interactif non lu », « programme ignoré »,
  « contenu illisible ». Couvert par `olf-read.test.ts:112-117`, `zip-read.test.ts:232-233`, `workspace.test.ts:2054-2062`,
  les tests Rust `read.rs:2743`, `:3702` (textes attendus mis à jour, rien d'autre) et `vocabulaire.test.ts`.
- **Pont du bloc** : `onSignal` et `giveHand()` de plus, prélude inchangé. Un bloc ordinaire ne voit aucune différence ;
  ses messages `geste`, `rendre`, `plein-ecran` restent ignorés. Couvert par `bloc-bridge.test.ts` (cas d'OI69 inchangés, plus
  signaux d'un autre cadre refusés) et `oi69-bloc-hote-navigateur.mjs`.
- **Index des cadres** : `activite.png` est lu. Une image ordinaire de ce nom, sans bloc `roomboard-activite` lisible,
  reste une image (« Image », pot, rognage) ; une activité `inconnue` est protégée comme un bloc. Couvert par `web-index.test.ts`
  (« activite.png sans bloc : image ordinaire », « type inconnu : entrée protégée »), `fill-target.test.ts`, S6 et S8.
- **`web-frames`** : pages et blocs gardent le repos par défaut et un seul cadre actif à la fois ; seules les activités
  sont en jeu par défaut. Couvert par `web-frames.test.ts` (cas d'OI69 inchangés) et `oi69-integration-navigateur.mjs`.
- **Pose d'un élément web** : `placeWeb`/`replaceWeb` appellent `placeCarrier`/`replaceCarrier` extraits, sans changer
  leurs commandes. Couvert par `web-place.test.ts` (commandes identiques).
- **Bibliothèque** : un onglet de plus, recherche bornée à l'onglet. « Mes ressources » s'ouvre comme avant. Couvert par
  `LibraryPanel.test.tsx` et `c4-bibliotheque-navigateur.mjs`.
- **Entrée sur la sélection** (`engine.ts:2739`) : une activité seule choisie part au jeu ; texte, forme, cadre, tableau
  inchangés. Couvert par `engine.test.ts` (cas existants) et S3.
- **Aide** : un groupe de plus ; la somme de `HelpPanel.test.tsx:97` gagne un terme.

### Chantiers en cours

- Worktrees de la VM (`git worktree list`) : `oi82-clone` (`main`, aucun changement) ; `oi82-wt/essai`
  (`exp/oi82-essai-jetable`, essai jetable en cours, aucun fichier modifié au relevé) ; ce worktree. L'orchestrateur n'a
  donné aucun worktree d'une autre machine.
- PR 133 (OH46 M4, formule, brouillon, « ne pas fusionner avant les essais iPad et Windows ») touche `board-session.ts`,
  `engine.ts`, `App.tsx`, `main.ts`, `HelpPanel.test.tsx`, `shortcuts.ts`, `shortcuts.test.ts`, `icons.ts`, `rb.css`,
  `apps/cli/src/state.ts`, `formats.ts`, `formats.test.ts`, `cli-essai.mjs`, `controle-hors-ligne.mjs`, `verifier.sh`,
  `verifier-e2e.test.sh` : conflits probables sur les tables (Aide, icônes, `FORMAT_LOTS`, étapes de `cli-essai`).
- PR 159 (OH49 patrons, brouillon) touche `board-session.ts`, `App.tsx`, `rb.css`, `shortcuts.ts`, `shortcuts.test.ts`.
- PR 160 (OJ1, Tableau, ouverte) touche `verifier.sh`, `verifier-e2e.test.sh`.
- Conduite : rebaser sur `main` avant les tâches d'interface et avant la tâche des essais ; ajouts en fin de tables.

### Termes cherchés

- Coffre : `chercher.js` « créateur d'activités quiz bloc de code RoomBoard », « bibliothèque racine lecture seule
  RoomBoard », « RoomBoard vocabulaire interdit », « RoomBoard bloc de code réglages nommés OI69 », « RoomBoard piège iframe
  sandbox CSP coque », « RoomBoard export PDF CLI vue imprimable » (recherche non dégradée). Lus : 0395, 0342, 0340, 0393,
  0368, piège `srcdoc-herite-csp-du-parent`, journal C4.
- Graphe : `graphify query "comment la Bibliothèque pose une ressource sur la page et quelles racines elle lit"` (bruité) ;
  `graphify affected` sur `LibraryRoot`, `createResourceLibrary`, `readWebAsset`, `createWebIndex`, `createBlocBridge`,
  `OBJECT_ACTIONS`, `placeWeb`, `fetchPackFiles`, `tsvGrid`, `enterAction`.
- Texte (`git grep`) : `bloc-hote`, `rbbloc`, `lignes`, `"fin"`, `finDePartie`, `lastResult`, `columns`, `backgrounds`
  (racines), `place(entry`, `LibraryPanel`, `selectionWeb`, `edit-block`, `open-page`, `isWebAssetName`, `isWebAsset`,
  `enterAction(`, `Enter`, `?raw`, `font-family`, `tsv`, `rb-library`, `data-lib`, `data-gesture-id`, `toHaveLength`,
  `WEB_GESTURES`, `FORMAT_LOTS`, `roomboard-web` (CLI et essais), `webFrames.hide`, `present`.
- Rust : `git grep` des chaînes contenant `widgets?|scripts?|html|json|templates?|builders?` dans `crates/*/src` et
  `apps/desktop/src-tauri/src`, puis `script ignoré|widget non lu` ; tests qui citent ces avis : `git grep "widget non lu"`.
- Vocabulaire : script de mesure hors dépôt (`~/.cache/tmp/oi82-cadreur/vocab.mjs`), règle `motEntier` de
  `vocabulaire.test.ts:126` sur `apps/web/src` hors tests, formes `widgets?`, `templates?`, `html`, `scripts?`, `json`,
  `builders?` : 58 textes, 27 fichiers.
- PR ouvertes : `gh pr list --repo jejeasterix/roomboard --state open`, puis `gh pr view <n> --json files`.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| Porter les réglages dans le PNG | `apps/web/src/platform/png-text.ts` | `withPngText(png, ACTIVITY_KEY, text)`, `readPngText(png, ACTIVITY_KEY)`, `ITXT_MAX` | réutiliser |
| Contrôler types, longueurs, lignes | `apps/web/src/web/web-file.ts:99` (`normalize`) | `normalize({ v: 1, type: "code", html: "", css: "", js: "", settings })` (patron `CodeBlockEditor.tsx:37`) | réutiliser |
| Valeurs envoyées au bloc | `apps/web/src/web/web-file.ts:139` | `settingValues(b: CodeBlock)` | réutiliser |
| Schéma de l'activité | rien dans `main` (essai `activite.ts`, jetable) ; termes : `roomboard-activite`, `activite`, `quiz` | `ACTIVITY_KEY`, `ACTIVITY_ASSET_NAME`, `encodeActivity(a: Activity): string` (lève), `decodeActivity(text: string): Decoded \| null`, `readActivityAsset(png: Uint8Array, name: string): Decoded \| null`, `Decoded = { etat: "connue"; activity } \| { etat: "inconnue"; modele; version }` | nouveau module `activities/activity-file.ts` (DA-6) |
| Types connus, colonnes, conversion | rien ; termes : `modele`, `catalog`, `upgrade` | `MODELS: readonly ActivityModel[]`, `modelOf(id): ActivityModel \| null`, `upgrade(a): Activity \| null`, `changeType(a: Activity, to: ModelId): Activity` | nouveau module `activities/catalog.ts` |
| Pose et remplacement en une étape | `apps/web/src/web/web-place.ts:31-54` | extraire `placeCarrier(d, page, c: { blob: Blob; name: string }, matrix, w, h): Promise<string \| null>` et `replaceCarrier(d, id, c): Promise<string \| null>` ; `placeWeb`/`replaceWeb` les appellent | étendre |
| Pose de la copie « Voir et modifier le code » | `apps/web/src/web/web-place.ts:38` | `placeWeb(d, page, block: CodeBlock, matrix, w, h)` | réutiliser |
| PNG de la carte | `apps/web/src/platform/png-encode.ts:78` ; jetons `web-card.ts:12-15` | `encodePng(...)` ; `CARD_FILL`, `CARD_STROKE`, `CARD_TEXT`, `CARD_HEADING` exportés | réutiliser ; étendre (export) |
| Peindre la vue imprimable | rien dans `main` ; termes : `printable`, `imprimable`, `paintPlaceholder` | `drawActivityCard(a: Activity, w: number, h: number): Promise<Uint8Array>` (peint `vueImprimable`) | nouveau module `activities/activity-card.ts` (DA-7) |
| Lire le code des types à son adresse | `apps/web/src/app/backgrounds-apply.ts:24`, `:33` (`missingPackFile`, `fetchPackFiles`) | `fetchPackFiles(fetch, "./activites/", (file) => \`type d'activité introuvable : ${file}\`)` (troisième paramètre facultatif, défaut : message actuel) ; `loadModelCode(modele, version): Promise<{ css: string; js: string }>` en mémoire | étendre (+ petite fonction dans `activities/model-code.ts`) |
| Index des images porteuses | `apps/web/src/web/web-index.ts:14` | `WebEntry.activity?: ActivityRef` ; dépendance `activity(png, name): Promise<WebEntry \| null>` ; `load` admet `ACTIVITY_ASSET_NAME` | étendre |
| Cadres vivants, bande, repos, trou | `apps/web/src/app/web-frames.ts:150` | `WebFrames.play(id): void` ; bande d'activité par table ; état « jeu » par élément ; plein écran ; `onSignal` | étendre |
| Pont du bloc | `apps/web/src/web/bloc-bridge.ts:62` | `readSignal(data): BlocSignal \| null` ; option `onSignal?(s: BlocSignal): void` ; `BlocBridge.giveHand(): void` | étendre (DA-4) |
| Prélude du bloc | `apps/web/public/bloc-hote.html:31` | aucun appel neuf : le moteur poste lui-même | réutiliser (inchangé) |
| Vue imprimable | essai `scripts/essais/oi82/imprimable.ts:19` (jetable, hors `main`) | forme `Vue` reprise : `vueImprimable(a: Activity): Vue` | nouveau module `activities/printable.ts` (pur, sans DOM) |
| Vue de sélection | `apps/web/src/engine/engine.ts:58`, `:1081` ; `ui/item-state.ts:51` | `SelectionWeb.type: "page" \| "code" \| "activite"`, `modele?: string` | étendre |
| Entrée sur la sélection | `apps/web/src/engine/engine.ts:2739` ; `keys.ts:170` | port `deps.play?(id: string): boolean` | étendre |
| « Modifier l'activité » | `apps/web/src/ui/object-bar.ts:19`, `:59` ; `toolbar-host.ts:13` ; `workspace.ts:1142` | `a("edit-activity", "Modifier l'activité", "pen-line", null)` ; `SHOWN["edit-activity"] = (v) => some(v) && v.selectionWeb?.type === "activite"` | étendre |
| Collage depuis un tableur | `apps/web/src/platform/html-table.ts:180` | `tsvGrid(text): TableGrid \| null` | réutiliser |
| Aperçu jouable dans l'éditeur | `apps/web/src/ui/CodeBlockEditor.tsx:105-110` (aperçu par `createBlocBridge`) | `createBlocBridge(frame, { block, active: true, ... })` | réutiliser |
| Éditeur en quatre étapes | rien de semblable ; termes : `editor`, `Sheet`, `steps` | `ActivityEditor(props: { initial: Activity \| null; models: readonly ActivityModel[]; place(a): Promise<void>; save(a): Promise<void>; copyAsCode(a): Promise<void>; close(): void })` | nouveau module `ui/ActivityEditor.tsx` (DA-9) |
| Racine en lecture seule | `apps/web/src/platform/library-files.ts:10`, `:15-24` (`LibraryFiles`) | `LibraryRoot` += `"ready"` ; `createReadyLibraryFiles(load: () => Promise<readonly ReadyActivity[]>): LibraryFiles` (`write`, `mkdir`, `remove`, `clear` lèvent `READY_READ_ONLY_MESSAGE`) | étendre + nouveau module `activities/ready-files.ts` |
| Index et recherche | `apps/web/src/app/library.ts:126`, `:223` | entrées `.rbactivite` de genre `activite` (racine `ready`) ; `search(q: string, roots?: readonly LibraryRoot[])` | étendre |
| Panneau | `apps/web/src/ui/LibraryPanel.tsx:87` | onglets ; `createActivity(): void` ; `place` reçoit l'entrée `activite` | étendre |
| Glisser vers la page | `apps/web/src/ui/resource-drag.ts` | `startResourceDrag(e, drop, { label, thumbnail })` | réutiliser |
| Aide | `apps/web/src/ui/shortcuts.ts:320` ; `HelpPanel.tsx` | `ACTIVITY_GESTURES: readonly GridGesture[]` | étendre |
| État CLI | `apps/cli/src/state.ts:26` (`webStates`) | `ActivityState = { model, version, title?, rows?, known }` (lit `decodeActivity`, trois issues) ; `ElementState.activity?` ; lu dans le même parcours | étendre |
| Note des formats | `apps/cli/src/formats.ts:74` | ligne `.roomboard` | étendre |
| Banc et CSP réelles | `scripts/essais/commun.mjs:46` (`serve`), `:282` (`coqueCsp`), `:290` (`blocCsp`) | `serve({ headersFor })` | réutiliser |
| Fabrique `iTXt` des essais | `scripts/essais/cli-essai.mjs:1057` | clé passée en paramètre | étendre |
| Moteur commun du jeu | rien dans `main` (essai `quiz.js`, jetable : gestes, `main`, `rendre`) ; termes : `score`, `Recommencer`, `juste`, `faux` | `rbActivite.plateau(def: Plateau)` dans le bloc (DA-3) | nouveau module `public/activites/moteur/1/moteur.js` |

Constats d'architecture ouverts des zones touchées (`docs/architecture-constats.md`) : ligne 28 (`library-files.ts:21`,
deux portes pour vider une racine) — la racine `ready` refuse `remove("")` et `clear()` toutes deux, le constat ne
s'aggrave pas ; ligne 24 (`fileNameOf`, `library.ts:76`) — non réutilisé ; ligne 39 (`viewOf` de `annotation-page.ts:35`)
— `selectionWeb` n'y passe pas aujourd'hui, l'élargir n'y ajoute rien. Aucun constat à fermer par ce chantier.

## 4. Hypothèses à revoir

Niveau 1 — difficiles à défaire ou visibles des utilisateurs :

- **H1-1** · Format (D1 à D3, DA-6) : clé `roomboard-activite`, nom `activite.png`, schéma v1. Changer après la fusion
  demande une lecture des deux formes.
- **H1-2** · 12 lignes au plus par activité (D7) : le Quiz et les Cartes en voudraient parfois plus. Élever `max` ensuite
  reste lisible par la nouvelle version, pas par celle-ci (une carte s'y montre).
- **H1-3** · Bornes des textes (DA-6) : question 200, réponse 80, recto et verso 120, explication 300 caractères.
- **H1-4** · Vue imprimable en image (D10, D37) : PDF sans trou mais en image de 2 048 points au plus, pas en texte
  sélectionnable (écart E2 avec l'essai).
- **H1-5** · Activité en jeu par défaut et plusieurs en jeu ensemble (D18) : un trait de stylo commencé sur une activité
  va au jeu tant qu'« Écrire dessus » n'est pas touché.
- **H1-6** · Entrée sur une activité = jouer (D19) ; la modification passe par la barre de l'élément.
- **H1-7** · Reformulations du vocabulaire (D35, DA-10) : « programme » pour « script », « structure de la page » pour
  « HTML », « élément interactif » pour « widget » (avis d'import OpenBoard compris).
- **H1-8** · Les 12 activités prêtes (DA-8) : titres, niveaux, matières, contenus, sans image.
- **H1-9** · Sons synthétisés (D16) : timbre et volume jugés à l'essai.
- **H1-10** · « Créer une activité » en tête du panneau Bibliothèque (D30) et nulle part ailleurs.
- **H1-11** · Recherche limitée à l'onglet ouvert (D29).
- **H1-12** · Messages `rendre`, `plein-ecran`, `geste` crus des seuls cadres d'activité connue (DA-4) : la copie « Voir et
  modifier le code » perd le plein écran, Échap et les deux doigts (on sort par la bande, comme un bloc d'OI69).
- **H1-14** · iPad prouvé en Chromium tactile seulement (écart E4) ; WebKit (gestes, Web Audio dans un cadre opaque,
  `touch-action`) reste à essayer à la main sur le Mac puis l'iPad, par Jérôme.
- **H1-15** · Choix de la feuille imprimable triés, la bonne réponse jamais première (D10, DA-7) : un élève attentif peut
  en déduire qu'elle n'est jamais en tête.
- **H1-13** · Mesure du « moins de deux minutes » (S1) : frappe simulée à 4 caractères par seconde et une seconde par
  toucher ; elle approche un enseignant, elle ne le remplace pas (essai réel avec Jérôme).

Niveau 2 — les autres :

- **H2-1** · Boîte posée de 960 × 600 unités (D26).
- **H2-2** · Ordre de lecture des fichiers de types : à la première activité montrée, pas au démarrage.
- **H2-3** · Images recodées à 640 points, 96 Kio chacune, 900 Kio en tout (D9).
- **H2-4** · Icônes Lucide : `list-checks` (Quiz), `square-check-big` (Vrai ou faux), `gallery-horizontal-end` (Cartes),
  `square-plus` (Créer une activité), `pen-line` (Modifier l'activité), `repeat` (Changer de type). Porte visuelle de fin
  de lot.
- **H2-5** · Activités prêtes sans vignette : pastille du type (« Quiz », « Vrai ou faux », « Cartes ») au lieu d'une image.
- **H2-6** · Seuil de 900 points de large pour passer l'aperçu sous la liste.
- **H2-7** · Copie « Voir et modifier le code » décalée de 40 unités, au repos (règle d'OI69).
- **H2-9** · Bouton « Quitter le plein écran » du tableau au coin haut droit (D21).
- **H2-8** · Sans `allow-modals`, la confirmation de R est une barre du jeu (« Recommencer ? Oui · Non »), pas `confirm()`.

## 5. Décisions d'architecture

**DA-1 · L'activité est une image porteuse à part.**
Contexte : pas d'octet Wasm, pas de code dans le fichier (décision 2), un lecteur ancien ne perd rien.
Décision : `AddImage` d'un PNG `activite.png` (la vue imprimable) qui porte `iTXt` `roomboard-activite` ; clé distincte de
`roomboard-web` pour ne rien changer au contrat d'OI69 ni à la CLI.
Conséquences : PDF, miniature, CLI et versions anciennes montrent la vue imprimable ; un genre du cœur reste possible plus tard.

**DA-2 · Code des types : fichiers de l'application, envoyés par message.**
Contexte : P2 — la CSP du bloc refuse toute adresse de script, la coque ne sert qu'une page ; l'essai l'a vérifié.
Décision : `apps/web/public/activites/{moteur/1/moteur.js, moteur/1/moteur.css, quiz/1/quiz.js, vrai-faux/1/vrai-faux.js,
cartes/1/cartes.js}` lus par la page à l'adresse que donne la table fermée (`fetchPackFiles`), concaténés (moteur puis
plateau), envoyés au bloc par `{ rb: 1, type: "code", html: "", css, js, actif: true, settings }`. `moteur.css` pose
`touch-action: none` sur `html` (comme `quiz.css` de l'essai) pour que le doigt reste au jeu et que deux doigts partent en `geste`.
Conséquences : aucune CSP ne bouge. Hors ligne : vrai dans la coque (fichiers livrés) ; dans le navigateur, sans service
worker, comme la page hôte d'OI69 (H1-11 d'OI69), une activité ne se monte pas sans le serveur.

**DA-3 · Moteur commun et plateaux.**
Contexte : règles du § 7 tenues une fois ; un type ne dessine que son plateau.
Décision : `moteur.js` dessine le cadre (titre et consigne en haut à 20 px, plateau, barre du bas de boutons de 48 px :
Vérifier si `au-bouton`, Recommencer, Solution, Plein écran, Son), le retour (coche #27AE60, croix #C0392B, toujours un mot
pour les lecteurs d'écran par `aria-live`, aucun écran rouge plein), le score « 7 sur 10 » puis `finDePartie`, Recommencer
(R, confirmation), Ctrl+Z des coups, sons, Échap et deux doigts, 12 éléments par écran au plus, textes à 28 px au moins.
Interface d'un plateau :
```js
rbActivite.plateau({
  type: "quiz",                                   // nom de la liste fermée
  elements(reglages) { return [...] },            // un élément par ligne ; le moteur mélange si melanger = 1
  dessiner(element, zone, jeu) {},                // DOM par createElement/textContent seulement
  touches: { "1": (jeu) => {}, /* … */ },         // touches propres au type (DA-11)
  solution(element, zone, montrer) {},
});
// jeu : juste(cible), faux(cible, bonne), suivant(), coup(annuler), fin()
```
Conséquences : un plateau ne peut ni oublier le retour, ni le score, ni Recommencer ; les tests vitest chargent le texte des
fichiers dans happy-dom avec un faux prélude.

**DA-4 · Messages entre le tableau et le jeu** (format de l'essai, `tableau.ts:27-46`, `quiz.js:99-172`).
Contexte : deux doigts, Entrée, Échap et plein écran passent la frontière du cadre (rapport § 5, points durs).
Décision, jeu → tableau, objet simple à clés exactes, données seules :
`{ rb: 1, type: "rendre" }` ; `{ rb: 1, type: "plein-ecran", oui: boolean }` ;
`{ rb: 1, type: "geste", dx: number, dy: number, echelle: number }` (cinq clés exactement) : le jeu suit deux doigts par
`screenX`/`screenY` ; `dx`, `dy` = déplacement du milieu des deux doigts depuis le message précédent, `echelle` = rapport de
leurs écarts ; valeurs finies, ramenées à `dx`, `dy` ∈ [−500, 500] et `echelle` ∈ [0,5 ; 2] ; le zoom obtenu reste dans
les bornes de la caméra du tableau ; effet sur la vue seule, jamais une étape. Tableau → jeu : `{ rb: 1, type: "main" }`,
par `BlocBridge.giveHand()` (nouvelle méthode, seulement en état `envoye`). Réception (`readSignal`, option `onSignal` du
pont) : seulement si `event.source === cadre.contentWindow`, bloc actif, code envoyé, **et** cadre d'activité connue ; tout
autre émetteur (bloc ordinaire, copie de code, autre cadre) est ignoré, comme tout message inconnu.
Conséquences : `bloc-hote.html` et le contrat d'OI69 ne changent pas ; S8 envoie chaque message depuis un bloc ordinaire
et un autre cadre et prouve le refus (patron `poserIntrus` de l'essai).

**DA-5 · Cadres d'activité.**
Contexte : D11, D17 à D21, sans changer pages et blocs.
Décision : `WebEntry.activity = { etat: "connue" | "inconnue", modele, version, titre }` ; `illisible` ne crée pas
d'entrée. Connue : `content` = bloc en mémoire (`html: ""`, code des types, `settings`), `trusted: true` ; cadre en jeu par
défaut, plusieurs ensemble (6 au plus par page) ; bande : poignée, titre « Quiz · <titre> » (toucher = choisir),
« Écrire dessus » ou « Jouer ». Inconnue : entrée gardée (protégée comme un bloc : pot, « Image », rognage exclus), aucun
cadre, carte et note de version. `WebFrames.play(id)` : jeu et `giveHand`. Signal `rendre` : focus au tableau, activité
choisie. Choisie : cadre visible inerte (`web-frames.ts:746-749`).
Conséquences : `web-frames.test.ts` garde tous les cas d'OI69 ; une activité inconnue ne peut pas être réécrite sans son bloc.

**DA-6 · Format exact.**
```ts
type Activity = { v: 1; type: "activite"; modele: "quiz" | "vrai-faux" | "cartes"; version: number /* entier ≥ 1 */;
  settings: Setting[] /* Setting d'OI69, web-file.ts:16 */ };
// Réglages attendus, dans cet ordre, tous présents :
//   titre: texte ≤ 120 ; consigne: texte ≤ 200 ; lignes: lignes (max 12, colonnes du type, 1 ligne au moins pour poser) ;
//   verifier: texte "tout-de-suite" | "au-bouton" ; melanger: nombre 0 | 1 ; son: nombre 0 | 1.
// Colonnes de `lignes` : celles du type, dans l'ordre, puis au plus les colonnes gardées de côté par « Changer de type »
//   (celles de l'autre type de même forme, D24) ; 8 au plus (`web-file.ts:83`).
// Colonnes (nom : genre, borne, libellé à l'écran) :
//   quiz      question: texte 200 « Question » · bonne: texte 80 « Bonne réponse » · mauvaise1: texte 80 « Mauvaise réponse »
//             · mauvaise2, mauvaise3: texte 80 « Autre mauvaise réponse » · image: image « Image »
//   vrai-faux affirmation: texte 200 « Affirmation » · reponse: choix ["vrai","faux"] « Vrai ou faux »
//             · explication: texte 300 « Explication (montrée après la réponse) » · image: image « Image »
//   cartes    recto: texte 120 « Recto » · verso: texte 120 « Verso » · image_recto, image_verso: image
// Ligne jouable : quiz = question (ou image), bonne, mauvaise1 ; vrai-faux = affirmation (ou image), reponse ;
//   cartes = recto ou image_recto, verso ou image_verso. Une ligne incomplète se garde dans l'éditeur, pas dans le jeu.
```
Défauts : `verifier` `tout-de-suite`, `melanger` 1, `son` 1. Conversion : `upgrades: Record<ModelId, ((s: Setting[]) => Setting[])[]>`,
version lue < version connue → chaîne appliquée ; > ou type hors table → `inconnue` ; hors bornes d'une version connue → `illisible`.
Décodage : `decodeActivity(text): { etat: "connue"; activity: Activity } | { etat: "inconnue"; modele: string; version: number } | null`
(`null` = `illisible` ; `modele` ≤ 40 caractères, « ? » s'il manque ; `version` entier 1..1000, 0 s'il manque).

**DA-7 · Vue imprimable et carte de repli.**
Contexte : un cadre ne se photographie pas ; la CLI n'a pas de navigateur.
Décision : `vueImprimable(a: Activity): Vue` (pure, sans DOM, forme `Vue` de l'essai : textes et cases) calcule la page ;
`drawActivityCard` la peint au canvas : fond `#FFFFFF`, filet `#E0E0E8`, rayon 12, en-tête « Activité : <type> », titre,
consigne, puis par ligne : Quiz, la question et ses choix triés (`localeCompare` « fr », numérique) chacun devant une case
vide, et **si la bonne réponse arrive première, elle échange sa place avec la deuxième** (jamais première par
construction ; test sur toutes les lignes des 12 activités prêtes et sur des cas forgés) ; Vrai ou faux, l'affirmation et
« Vrai ☐ Faux ☐ » ; Cartes, le recto et une ligne vide. Aucune marque de la bonne réponse, ni explication, ni verso.
Deux colonnes au-delà de six lignes ; police réduite jusqu'à 12 points d'image, puis « … ». Image : 2 × la boîte, 2 048
points au plus. Conséquences : l'export (app et CLI) n'a aucun code neuf ; l'image est la carte de repli.

**DA-8 · Racine « Activités prêtes » et les 12 activités.**
Contexte : décision 3 de Jérôme ; rapport § 6.
Décision : catalogue `activities/ready/catalogue.ts` chargé à la demande ; chemins `<Niveau>/<Matière>/<slug>.rbactivite`
et compagnon `<slug>.rbactivite.json` (`name`, `keywords`, `description`, `kind: "activite"`), servis par
`createReadyLibraryFiles`. Les 12 :

| # | niveau | matière | type | titre | lignes |
|---|---|---|---|---|---|
| 1 | Maternelle | Explorer le monde | Vrai ou faux | Vrai ou faux : les animaux et leurs petits | 8 |
| 2 | Cycle 2 | Mathématiques | Quiz | Quiz : les doubles et les moitiés | 10 |
| 3 | Cycle 2 | Questionner le monde | Quiz | Quiz : les jours, les mois et les saisons | 8 |
| 4 | Cycle 2 | Français | Cartes à retourner | Cartes à retourner : les contraires | 12 |
| 5 | Cycle 3 | Mathématiques | Cartes à retourner | Cartes à retourner : les tables de 6 à 9 | 12 |
| 6 | Cycle 3 | Histoire | Quiz | Quiz : de l'Antiquité au Moyen Âge | 8 |
| 7 | Cycle 3 | Sciences | Vrai ou faux | Vrai ou faux : l'eau dans tous ses états | 8 |
| 8 | Collège | Anglais | Cartes à retourner | Cartes à retourner : vocabulaire anglais du quotidien | 12 |
| 9 | Collège | Français | Quiz | Quiz : les classes de mots | 10 |
| 10 | Collège | Sciences de la vie et de la Terre | Vrai ou faux | Vrai ou faux : le corps humain | 8 |
| 11 | Lycée | Physique-chimie | Vrai ou faux | Vrai ou faux : idées reçues en physique | 10 |
| 12 | Lycée | Mathématiques | Cartes à retourner | Cartes à retourner : les dérivées usuelles | 10 |

Aucun nom, mot-clé ni description ne contient « frac » (essai C4). Textes simples, sans image, écrits pour RoomBoard ;
`verifier` `tout-de-suite` en maternelle et cycle 2, `au-bouton` ailleurs. Conséquences : la Bibliothèque grandit à chaque lot.

**DA-9 · Éditeur.**
Contexte : rapport § 5 ; « moins de deux minutes pour cinq questions » ; iPad 820 px.
Décision : `ActivityEditor`, feuille plein écran. Choisir : grandes cartes (icône, nom, une phrase), un toucher choisit.
Remplir : titre, consigne, tableau des lignes (une colonne par champ, carré d'image à toucher), Tab de case en case, Entrée
sur la dernière case ajoute une ligne, « Ajouter une ligne » (48 px), collage tableur (D23) ; « Plus de réglages » replié :
« Vérifier la réponse : tout de suite / au bouton », « Mélanger », « Son », « Changer de type », « Voir et modifier le
code ». Essayer : aperçu jouable (même pont, même moteur), mis à jour 400 ms après la dernière frappe. Poser : « Poser dans
la page » (ou « Enregistrer »), « Annuler » (confirmation si quelque chose a changé). Ctrl+Entrée pose, Échap ferme.
Conséquences : le même composant sert la création, la modification et les activités prêtes modifiées.

**DA-10 · Vocabulaire.**
Contexte : P5 ; décision 0340 ; brief (« rien ajouté à la dette »).
Décision : six entrées dans `vocabulaire-interdit.json` (formes `widgets?`, `templates?`, `html`, `scripts?`, `json`,
`builders?`, raison et proposition écrites). Quinze textes montrés reformulés : les sept du bloc (effets de bord) ;
`olf-read.ts:22` « widget non lu », « widgets non lus » → « élément interactif non lu », « éléments interactifs non lus » ;
`olf-read.ts:13`, `:16` « content.json illisible », « trop gros » → « contenu illisible », « contenu trop gros » ;
`banc.ts:93` « Télécharger le JSON » → « Télécharger les mesures » ; `proto/stylet.ts:277`, `:283`, `:287` « JSON
téléchargé », « JSON copié » → « Mesures téléchargées », « Mesures copiées ». Les 43 chaînes jamais montrées reçoivent
`// vocabulaire : <raison>`.
Rust : « script ignoré », « scripts ignorés » → « programme ignoré », « programmes ignorés » ; « widget non lu » →
« élément interactif non lu » (mêmes mots que le lecteur TS d'OpenBoard) ; dans le refus de mise en forme, « script » →
« exposant ou indice » (`commands.rs:526`, sa constante de test `:4305`, `fake-core.ts:259`). `apps/desktop/src-tauri/src/main.rs:624`
(`"bloc-hote.html"`) et les autres chaînes jamais montrées : dispense. Tout autre texte montré que le test trouve est
reformulé, jamais mis en dette.
Conséquences : la première tâche du lot 0 fait passer `vocabulaire.test.ts` avant tout texte neuf.

**DA-11 · Gestes et touches** (écrits dans l'Aide `?` et la PR).

| action | au doigt (puis souris) | au clavier |
|---|---|---|
| Créer une activité | Bibliothèque, « Créer une activité » | Tab jusqu'au bouton, Entrée |
| Choisir un type | toucher une carte | flèches, Entrée |
| Remplir | toucher une case ; carré d'image | Tab, Maj+Tab ; Entrée sur la dernière case ajoute une ligne ; Ctrl+V colle un tableau |
| Poser dans la page | « Poser dans la page » | Ctrl+Entrée ; Échap ferme |
| Poser une activité prête | glisser la carte, ou toucher deux fois | Tab jusqu'à la carte, Entrée |
| Jouer | toucher l'activité | choisir l'activité, Entrée |
| Rendre la main au tableau | toucher hors de l'activité | Échap |
| Quiz | toucher une réponse | 1 à 4, ou flèches puis Entrée ; Entrée : question suivante |
| Vrai ou faux | « Vrai » ou « Faux » (96 px au moins) | V ou F ; flèches puis Entrée |
| Cartes à retourner | toucher la carte ; balayer : suivante ; « Je savais » / « À revoir » | Espace retourne ; ← → ; 1 et 2 rangent |
| Vérifier, Recommencer, Solution, Son | boutons de la barre du jeu | Tab, Entrée ; R recommence (confirmation) |
| Annuler un coup | — | Ctrl+Z (Cmd+Z) dans le jeu |
| Plein écran | bouton de la barre du jeu | Tab, Entrée ; Échap en sort |
| Déplacer ou zoomer le tableau | deux doigts, même sur une activité en jeu | flèches, molette, comme avant |
| Écrire dessus | « Écrire dessus » sur la bande, puis « Jouer » | Tab jusqu'au bouton, Entrée |
| Modifier l'activité | toucher le titre de la bande, puis « Modifier l'activité » | Maj+F10, Tab jusqu'à « Modifier l'activité », Entrée |

Cibles de 48 px au moins, 64 px pour les réponses ; aucun appui long obligatoire ; glisser aux évènements de pointeur.

**DA-12 · Découpage en lots** (une branche, une fusion à la fin ; l'essai jetable reste à part).
Lot 0 « socle » : vocabulaire (DA-10), format et catalogue (Quiz seul), pose et carte, signaux et cadres, moteur et plateau
Quiz, éditeur, « Modifier l'activité », Aide, CLI, essais S1-S3, S6-S9 pour le Quiz.
Lot 1 « types » : Vrai ou faux, Cartes, Changer de type, S4. Lot 2 « Activités prêtes » : racine, onglets, bouton, 12
activités, S5. Lot 3 : « Voir et modifier le code », S10. Conséquences : le lot 0 se voit déjà (un Quiz complet).

**DA-13 · Modèle de menace.**
Contexte : un fichier reçu fait tourner le code livré tout de suite.
Décision : seule entrée non fiable, les réglages : contrôle en deux passes (D4), affichage en `textContent`, images en
`data:` d'un type d'image (OI69), nom de type pris dans la liste fermée, signaux bornés à leur cadre (DA-4). Fichier
piégé de S8 : réglage trop long, `<img src=x onerror=…>` dans une question, une mauvaise réponse, une explication, un
verso et le titre, type `bingo`, version 99, `fin`, `geste`, `rendre` et `plein-ecran` venus d'un bloc ordinaire ou d'un
autre cadre, ligne en trop (13). Test statique : aucun `innerHTML`, `outerHTML`, `insertAdjacentHTML` ni `document.write`
dans `apps/web/public/activites/**`. Défenses du bloc d'OI69 (cadre opaque, CSP sans réseau) inchangées.
Conséquences : une activité `illisible` laisse une image (la carte), une `inconnue` une carte protégée ; jamais un jeu à
moitié lu.

## 6. Scénarios d'acceptation

Chacun se joue dans l'essai navigateur au banc (CSP de la coque et du bloc réelles), à 1280 px puis à 820 px de large
(iPad tenu en hauteur), au doigt (évènements tactiles) puis au clavier ; captures 2x.

- **S1 · Créer un quiz de cinq questions en moins de deux minutes.** Ouvrir la Bibliothèque, toucher « Créer une
  activité », toucher « Quiz », taper un titre et cinq lignes (question, bonne réponse, une ou deux mauvaises), en coller
  deux depuis un tableur, regarder l'aperçu jouer, toucher « Poser dans la page ». Chronomètre de l'essai (frappe à 4
  caractères par seconde, une seconde par toucher) sous 120 s ; l'activité est au centre de la vue, en jeu ; Ctrl+Z la
  retire en une étape.
- **S2 · Jouer le Quiz au doigt.** Toucher une bonne réponse : coche verte, réponse fixée ; une mauvaise : croix, la
  bonne s'allume ; finir : « 3 sur 5 », la bande dit « Score : 3 / 5 » ; « Recommencer » mélange et repart ;
  « Montrer la solution » puis « Cacher la solution » ; « Plein écran » couvre la scène, le bouton du jeu la rend, puis
  le bouton du tableau hors du cadre la rend aussi ; deux doigts
  sur l'activité déplacent puis zooment le tableau ; aucune étape du tableau n'a été créée par le jeu.
- **S3 · Jouer au clavier.** Choisir l'activité, Entrée : le tableau envoie `main`, le jeu a la main (focus sur la
  première réponse) ; 1 à 4 répondent, Entrée passe ; T ne
  choisit pas l'outil Texte ; Ctrl+Z annule le dernier coup, l'historique du tableau ne bouge pas ; R puis « Oui »
  recommence ; Échap rend la main, l'activité est choisie, Entrée la reprend.
- **S4 · Vrai ou faux, Cartes, Changer de type.** Créer un Vrai ou faux de trois affirmations, jouer V et F au clavier et
  au doigt, l'explication paraît après la réponse. Créer un Quiz, « Changer de type » vers Cartes : rectos et versos
  remplis sans rien ressaisir ; jouer : toucher retourne, balayer passe, Espace, ←, →, 1, 2 ; revenir au Quiz : les
  mauvaises réponses sont là ; depuis un Vrai ou faux, « Changer de type » n'est pas proposé.
- **S5 · Activité prête depuis la Bibliothèque.** Onglet « Activités prêtes », dossier « Cycle 2 », puis
  « Mathématiques », glisser « Quiz : les doubles et les moitiés » sur la page : il se joue. « Modifier l'activité »,
  changer une question, « Enregistrer » ; Ctrl+Z rend l'ancienne ; la Bibliothèque est intacte. Chercher « anglais » dans
  l'onglet : une carte ; chercher « frac » dans « Mes ressources » : le résultat d'avant, seul.
- **S6 · Enregistrer et rouvrir à l'identique.** Jouer à moitié une activité de chaque type, enregistrer, rouvrir : les
  réglages sont identiques (`state` de la CLI égal avant et après), le jeu repart de zéro (aucun score, aucune carte
  retournée). Un fichier qui porte un type `bingo` et un Quiz de version 99 : chacun montre sa carte et la note de
  version, sans cadre ; le pot et « Image » ne s'y appliquent pas ; enregistré puis rouvert, le bloc
  `roomboard-activite` est intact. Un fichier d'avant le lot s'ouvre à l'identique.
- **S7 · PDF et CLI.** Exporter en PDF depuis l'app une page qui porte un Quiz et des Cartes : la vue imprimable paraît,
  sans trou ni réponse. `node apps/cli/dist/roomboard.mjs state <fichier>` rend `activity` (`model: "quiz"`, `version: 1`,
  `title`, `rows: 5`, `known: true`), jamais les textes des lignes ; `export <fichier> --out x.pdf` code 0 ;
  `cli-essai.mjs` affiche `CLI : OK`.
- **S8 · Fichier piégé.** Ouvrir la fabrique `fabriques/activite.mjs` : `<img src=x onerror=…>` dans le titre, une
  question, une mauvaise réponse, une explication et un verso : le jeu les affiche tels quels, aucun script ne tourne
  (oracle : aucune requête, aucun message de console du piège) ; réglage de 5 000 caractères et 13 lignes dans un Quiz
  v1 : `illisible`, image ordinaire ; type `bingo` et version 99 : `inconnue`, carte protégée et note de version ; un bloc
  ordinaire et un autre cadre envoient `fin`, `geste`, `rendre`, `plein-ecran` : rien ne change (ni caméra, ni focus, ni
  plein écran).
- **S9 · iPad 820 px (Chromium tactile).** L'éditeur passe l'aperçu sous la liste ; chaque cible mesure 48 px au moins (64 px pour les
  réponses) ; la poignée et la bande restent hors du jeu ; S1 à S3 tiennent à cette taille. WebKit (Safari du Mac, puis un iPad) : essai manuel de Jérôme, écrit dans
  `docs/essais/oi82-coque.md`, reste consigné tant qu'il n'est pas fait.
- **S10 · Voir et modifier le code.** Dans « Plus de réglages », « Voir et modifier le code » : une copie en bloc de code
  paraît à côté, avec le programme et les réglages remplis ; l'original est inchangé ; la copie se joue après « Utiliser le
  bloc ».

## 7. Hors périmètre

- Lots 2 à 6 du rapport (A4 à A18), le geste « prendre et poser », le mode équipes, le minuteur des activités.
- Tout ce que le § 9 du rapport écarte : appareils des élèves, bibliothèque en ligne, questions générées par IA, lecture de
  H5P ou Wordwall, reprise de code (L)GPL ou AGPL.
- Mise en page des barres (OI61), cadres (OI68), tableau de tri natif, roue du chapitre 5, Outils de classe.
- Racine « Activités prêtes » dans la CLI (`library`), export d'une activité prête en paquet, vignettes dessinées des
  activités prêtes, images dans les activités prêtes.
- Lecture des conteneurs ActivInspire vers une activité.
- Documentation publique (`roomflow-site`), `roomboard-prive`, `~/RoomFlow`.
- Essai sur un vrai iPad, dans Safari (WebKit) et dans une vraie coque Windows ou macOS : manuel, écrit dans
  `docs/essais/oi82-coque.md`, par Jérôme (Mac, iPad) ou la file du PC ; reste consigné à la clôture tant qu'il n'est pas fait.

## 8. Portes immédiates

Aucune. (La condition posée par Jérôme, un essai jetable réussi, est remplie : commit `44734e24` de `exp/oi82-essai-jetable`.)
