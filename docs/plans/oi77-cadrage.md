# OI77 — Reconnaître le texte d'une image ou d'une page scannée, hors ligne (cadrage et plan)

Demande de Jérôme (30/11, ~18:20) : « certains pdf issue d'image ne sont pas modifiable. Pas d'ocr ? » ; à « J'ajoute cette
lecture du texte des PDF scannés ? » : « Oui, ajoute-la ». Gabarit : courte (3 tâches, une seule branche, en série : elles
touchent les mêmes fichiers).

## Décisions

Les choix 1 à 6 du canal sont repris tels quels (hors ligne ; Tesseract ; module à part chargé au premier clic ; Worker ;
CSP au plus juste ; vocabulaire). Le reste est tranché ici.

- **D1 Bibliothèque** : `tesseract.js` 7.0.0, version fixée (Apache-2.0) ; son cœur `tesseract.js-core` 7.x vient par sa
  dépendance, résolu depuis `tesseract.js` (pas de cœur déclaré à part : relecture B1). `worker.min.js` embarque `buffer` (MIT) et
  `ieee754` (BSD-3) : écrits dans `THIRD_PARTY_NOTICES.md` ; `worker.min.js.LICENSE.txt` n'est pas émis. Chaque
  dépendance transitive ajoutée est relevée avec sa licence ; aucune GPL, LGPL, AGPL.
- **D2 Données de langue** : jeu `tessdata_fast` (Apache-2.0), `fra` et `eng`, commit `87416418657359cb625c412a48b6e1d6d41c29bd`
  du dépôt `tesseract-ocr/tessdata_fast`. Entrent dans le dépôt, compressées (`.traineddata.gz`, gzip -9), sous
  `apps/web/reconnaissance-langues/`, avec `LICENSE` (Apache 2.0) et `SOURCE.md` (adresse, commit, SHA-256 non compressés :
  fra `ced037562e8c80c13122dece28dd477d399af80911a28791a66a63ac1e3445ca`, eng
  `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`). Poids : fra 608 490 o, eng 1 976 309 o.
  Pourquoi pas `@tesseract.js-data/*` : ce sont les jeux « 4.0.0 » et « best_int », pas le jeu rapide.
- **D3 Ressources servies en local** : un plugin vite (sur le modèle de `pdfjsAssets`) émet sous `reconnaissance/` le
  worker de `tesseract.js`, les trois variantes du cœur que `getCore.js` peut demander
  (`tesseract-core-{relaxedsimd-lstm,simd-lstm,lstm}.wasm.js`) et les deux langues ; il sert aussi `/reconnaissance` en
  développement. Le code
  qui appelle `tesseract.js` est dans un module à part (`apps/web/src/reconnaissance/`), chargé par `import()` au premier
  clic : le module Wasm principal ne change pas, et aucun octet de `tesseract.js` n'entre dans le chunk d'entrée (contrôlé).
- **D4 Worker et CSP** : `tesseract.js` lit dans son propre Worker, créé depuis `./reconnaissance/…` (`workerBlobURL: false`,
  `cacheMethod: "none"`, `gzip: true`, chemins `workerPath`, `corePath`, `langPath` tous locaux et explicites). `script-src
  'self' 'wasm-unsafe-eval'` couvre ce Worker (`new Worker(workerPath)`), ses `importScripts`, le Wasm et le `fetch` des
  langues (`connect-src 'self'`) : **aucune ouverture de CSP**. L'essai sous la CSP de la coque le prouve.
- **D5 Hôtes cités** : les adresses par défaut (CDN) écrites dans le code de `tesseract.js` ne sont jamais chargées, car
  tous les chemins sont donnés ; elles entrent dans `NON_FETCHED_HOSTS` avec cette raison. L'essai navigateur le prouve :
  toute requête hors de 127.0.0.1 est coupée et fait échouer l'essai.
- **D6 Lecture d'une image** : `recognize(img, {}, { blocks: true })` (les lignes ne sortent pas par défaut, relecture
  I4) ; le test de conversion part d'une sortie réelle enregistrée en fixture.
  Ensuite : l'asset de l'image (source, avant retouches) est décodé, rogné et tourné selon ses
  paramètres (`image-params.ts`), puis lu. Chaque ligne lue (confiance > 0, texte non vide) devient un bloc `SetText` :
  coin haut-gauche et largeur de la ligne passés en coordonnées du monde par la matrice de l'image ; taille de police
  ≈ 0,8 × hauteur de la ligne dans le monde ; couleur du style de texte courant. Une image tournée : position par la
  matrice, texte horizontal (limite écrite dans la PR).
- **D7 Une seule annulation** : toutes les commandes passent par un seul `engine.runAll` ; les blocs créés sont
  sélectionnés ensuite. L'image reste.
- **D8 Page entière** : la page courante est lue en une fois : son fond (`pdf-page` rendu par pdf.js à l'échelle 2,
  plafonné à 4000 px de côté, ou fond `image`) puis chacune de ses images. Un seul `runAll` à la fin.
- **D9 Avancement** : une barre en îlot « Lecture du texte en cours… » avec pourcentage (`role="status"`) et un bouton
  « Annuler » de 48 px ; Annuler arrête le Worker, rien n'est posé. Le tableau reste utilisable (lecture hors du fil).
- **D10 Langue** : réglage d'appareil `roomboard.texte.langue` (`fra` par défaut, `eng`), liste « Langue du texte »
  (Français, Anglais) dans les Réglages. Ajouter une langue : déposer son `.traineddata.gz` du jeu rapide dans
  `apps/web/reconnaissance-langues/`, l'ajouter à la table des langues, à `SOURCE.md` et aux tests.
- **D11 Entrées** : action `recognize-text` de la barre d'objet (images, menu « … ») ; action « Reconnaître le texte »
  dans `ACTION_TABLE` de `toolbar.ts` (commande ponctuelle, comme `export-pdf`), **ajoutée au profil par défaut** pour
  qu'un bouton soit visible sur une page scannée (un fond `pdf-page` n'est pas sélectionnable : relecture I1) ; les
  profils enregistrés la reçoivent par la mise à niveau d'OI76. Elle lit l'image sélectionnée, sinon la page courante ; raccourci clavier
  libre (choisi par T2, écrit dans `SHORTCUTS` et donc dans l'Aide). Aucune mise en page des barres touchée.
- **D15 Échecs** : messages fixes en français, jamais l'erreur brute de la bibliothèque : « Aucun texte trouvé. »
  (rien posé), « La lecture du texte n'a pas abouti. » (chargement ou lecture en échec). Mots « Tesseract » et « Wasm »
  ajoutés à `vocabulaire-interdit.json` ; « modèle » n'y entre pas (« modèles 3D » l'emploie), contrôlé par relecture.
- **D12 Lecture à l'import (révisé)** : plus de seconde question ; la carte « Pouvoir modifier le texte et les images » vaut la lecture : un PDF ou document scanné ainsi importé est lu de lui-même (page montrée, avancement et annulation de `recognizeText`) ; « Garder la page telle quelle » ne lit rien ; l'image : inchangée. Réglage `proposeText` et boîte supprimés. Une fois le texte posé, l'image d'origine est cachée dessous (D16, `reconnaissance/cache.ts`) ; « Cacher / Montrer l'image d'origine », menu « … » de la barre d'objet, Alt+Maj+O.
- **D13 Mesure** : page de test fabriquée (texte français connu, accents), rendue en PNG par Chromium avec les polices
  livrées, figée dans `apps/web/src/fixtures/`. Un script node lit la page avec les mêmes données et compte les mots justes
  (≥ 95 % exigé) ; le taux va dans la PR. Comptage : mots séparés par les blancs, ponctuation de bord retirée,
  apostrophes ’ et ' confondues, casse gardée ; alignement par plus longue sous-suite commune ; taux = mots justes / mots
  attendus. Seconde page : la même, dégradée (légère rotation, bruit, flou) pour ressembler à un scan ; son taux est écrit
  aussi. La mesure passe par le cœur livré (celui que résout `tesseract.js`).
- **D14 Fichier** : rien de neuf dans le format : les blocs sont des textes ordinaires. Un fichier ancien s'ouvre à l'identique.

## Scénarios d'acceptation

- S1 : image d'une page sélectionnée → « Reconnaître le texte » → barre d'avancement → blocs de texte posés sur les lignes ;
  un seul Ctrl+Z les retire tous ; l'image reste.
- S2 : Annuler pendant la lecture → rien n'est posé, le tableau reste utilisable pendant la lecture.
- S3 : PDF scanné importé → bouton de la barre d'outils, rien de sélectionné → toute la page lue.
- S4 : Réglages → « Langue du texte » → Anglais → une page anglaise se lit ; le choix survit au rechargement.
- S5 : tout l'essai tourne réseau coupé (toute requête hors de 127.0.0.1 coupée et comptée : zéro), sous la CSP de la coque.
- S6 : enregistrer, rouvrir : les blocs sont là ; export PDF : leur texte est dans le PDF.
- S7 : au doigt (pointeur touch) puis au clavier (raccourci, Tab, Entrée).
- S8 : image sans texte → « Aucun texte trouvé. », rien posé.
- S9 (priorité 4) : import d'un PDF scanné → proposition une fois ; « Ne plus demander » tient.

## Tâches

| # | Tâche | Fichiers | Dépend |
|---|---|---|---|
| T1 | Socle : dépendances, langues, plugin vite, module `reconnaissance/` (lecture, conversion lignes → commandes, pure et testée), hôtes cités, avis de licence, page de test, mesure node | `apps/web/package.json`, `vite.config.ts`, `src/reconnaissance/*`, `reconnaissance-langues/*`, `scripts/controle-hors-ligne.mjs`, `THIRD_PARTY_NOTICES.md`, `scripts/essais/oi77-*` | — |
| T2 | Interface : réglage de langue, action de barre d'objet, outil du catalogue, raccourci et Aide, barre d'avancement et Annuler, page entière, une annulation | `ui/*`, `app/*`, `device-settings.ts`, `toolbar.ts`, `shortcuts.ts` | T1 |
| T3 | Proposition à l'import, essai navigateur (doigt puis clavier, réseau coupé), captures, ligne dans `verifier.sh --e2e` | `app/pdf-*`, `scripts/essais/oi77-*`, `scripts/verifier.sh`, `docs/design/captures/reconnaitre-texte/` | T2 |
