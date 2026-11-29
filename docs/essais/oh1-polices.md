# OH1 — Polices livrées de même largeur : essais et mesures

Cadrage : `docs/plans/oh1-polices-cadrage.md`. Essai : `scripts/essais/oh1-polices-navigateur.mjs`.

## Pré-essai H1-10 (LibreOffice lit `<profil>/user/fonts/`)

Machine : VM, `soffice --version` → `LibreOffice 26.2.6.3 620(Build:3)`. Carlito-Regular.ttf de `google/fonts`
(commit 605c9f29dd57, licence OFL 1.1 lue, SHA-256 `f6418f708baede9789daef5d458c0f53d2a888af9820e8062934e504fedc6595`),
dans un profil jetable, jamais installée dans le système.

| profil | polices du PDF (`/BaseFont`) |
|---|---|
| sans `user/fonts/` | `/BaseFont/BAAAAA+NotoSans-Regular` |
| avec `user/fonts/Carlito-Regular.ttf` | `/BaseFont/BAAAAA+Carlito-Regular` |

Verdict : H1-10 confirmée (variante : profil neuf, polices copiées dans `user/fonts/` avant le premier lancement ; aucun second lancement nécessaire).

## Mesures S2 à S5 (VM, Chromium headless, `scripts/essais/oh1-polices-navigateur.mjs --office`)

Commit mesuré : 234bab13 (essai corrigé ensuite : requêtes lues par Playwright, voir plus bas). Trois passages, la VM étant chargée : les durées varient, les lignes de S4 sont stables.

| mesure | valeur |
|---|---|
| requêtes `fonts/` au démarrage | 0 |
| premier import (polices.iwb) : dépôt → onglet dessiné | 632 ms (323 et 365 ms aux deux autres passages) |
| chargement de `comic-relief/ComicRelief-Regular.ttf` | 18 ms |
| chargement de `carlito/Carlito-Regular.ttf` | 25 ms |
| second fichier : dépôt → onglet dessiné | 241 ms (158 et 205 ms) ; requêtes neuves : 0 |
| page 2 puis page 1 (Calibri) | requêtes neuves : 0 |
| lignes du bandeau | `["Police Comic Sans MS absente : remplacée par Comic Relief, de même largeur.","Police Calibri absente : remplacée par Carlito, de même largeur."]` |
| S4 sans polices : coupures de ligne | 9 lignes (6 prévues) : `de l ecole … les` / `enfants … puis` / `dessinent les` / … |
| S4 avec polices : coupures de ligne | 6 lignes = lignes prévues, police Carlito dans le PDF |

Lignes de S4 sans polices : `["de l ecole les graines poussent sous la pluie douce les","enfants mesurent chaque tige avec une regle rouge puis","dessinent les","et tout le monde range calmement le materiel dans la","grande armoire du couloir avant de sortir dans la cour","pour jouer au","tiges et constatent avec joie que certaines ont encore","pousse pendant la nuit tandis que d autres restent","petites et vertes au"]`.
Lignes de S4 avec polices : `["de l ecole les graines poussent sous la pluie douce les enfants","mesurent chaque tige avec une regle rouge puis dessinent les","et tout le monde range calmement le materiel dans la grande","armoire du couloir avant de sortir dans la cour pour jouer au","tiges et constatent avec joie que certaines ont encore pousse","pendant la nuit tandis que d autres restent petites et vertes au"]`.

Chaque mesure peut échouer : S4 exige que « sans » diffère des lignes prévues (sinon la mesure n'est pas probante) et que « avec » leur soit égale ; les largeurs dessinées sont comparées à celles de la face livrée à 0,5 px près ; les requêtes `fonts/` sont comptées par Playwright.

Écart au plan : l'essai du plan lisait les requêtes par le chronométrage de ressources du navigateur ; sous heure figée (`context.clock.setFixedTime`) il reste vide (0 entrée, même quand deux polices sont chargées), ce qui rendait « aucune requête » toujours vrai. L'essai lit donc les événements `request` de Playwright (durée = `request.timing().responseEnd`).

## Ce que les mesures ne prouvent pas

Arial, Times New Roman et Courier New : sur la VM, Liberation est déjà installée (alias de fontconfig) ; avant et après
OH1 sont égaux, le bandeau peut ne pas les citer. Leur preuve est le test de la pile (`core/fonts.test.ts`) et le
rapport de largeur du PDF (S1). Windows et macOS (WKWebView, H1-7) ne sont pas mesurés ici ; la coque (ressources
`fonts/`, H2-8) se vérifie sur le PC et le Mac.

## Taille livrée

`du -sb apps/web/public/fonts` : 8 193 185 octets, 26 fichiers TTF et 5 licences (OFL-1.1 seulement).

## Captures

Captures 2x (deviceScaleFactor 2, fenêtre 1280 × 900) dans `docs/design/captures/imports-polices/`, écrites seulement par
`node scripts/essais/oh1-polices-navigateur.mjs --captures --avant <dist>` (jamais par `verifier.sh`). `<dist>` vient de
`bash scripts/essais/dist-avant.sh <dossier>` (construction de la base du morceau, sans les polices livrées).

| fichier | taille | contenu |
|---|---|---|
| `avant-iwb.png` | 2560 × 1800 | polices.iwb sans polices livrées : Comic Sans MS et Calibri dessinés dans la police de repli (largeurs : 1055,3 et 1002,8 px) |
| `apres-iwb.png` | 2560 × 1800 | même page avec Comic Relief et Carlito, bandeau en bas à droite |
| `bandeau.png` | 1120 × 180 | bandeau seul : pastille grise, icône `text`, une ligne par police (dont « Police Calibri absente : remplacée par Carlito, de même largeur. ») |
