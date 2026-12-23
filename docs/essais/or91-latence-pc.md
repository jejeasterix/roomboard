# OR91 — essais de latence au PC

Pour : un ouvrier du PC, **après la fusion des PR d'OR91** (le dossier « apres » prend `main`). Durée : 1 h 30, dont 40 min de construction.
But : dire ce que vaut le correctif sur un vrai processeur graphique, et si le groupe B d'OR90 (réglages liés au
matériel) mérite un chantier. La VM dessine sans carte graphique : elle ne peut pas le dire.

**Le PC n'est pas un écran interactif (ENI).** Aucun de ces essais ne dit que la latence d'un ENI est réglée.

## 1. Préparer (PowerShell, une fois)

Prérequis : ceux de `docs/essais/coque-windows.md` (§ 1), et Edge. Deux dossiers neufs, jamais un dossier de travail :

```powershell
$racine = "$env:TEMP\or91"
New-Item -ItemType Directory -Force $racine | Out-Null
git clone https://github.com/jejeasterix/roomboard.git "$racine\avant"
git -C "$racine\avant" checkout a822b372
git clone https://github.com/jejeasterix/roomboard.git "$racine\apres"
git -C "$racine\apres" rev-parse HEAD   # à recopier dans les résultats
```

Dans **chacun** des deux dossiers (`Set-Location "$racine\avant"`, puis `Set-Location "$racine\apres"`) :

```powershell
pnpm install --frozen-lockfile
cargo build -p roomboard-wasm --target wasm32-unknown-unknown --release
cargo build -p roomboard-formats-wasm --target wasm32-unknown-unknown --release
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm target/wasm32-unknown-unknown/release/roomboard_wasm.wasm
wasm-bindgen --target web --remove-name-section --out-dir apps/web/src/wasm-formats target/wasm32-unknown-unknown/release/roomboard_formats_wasm.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm/roomboard_wasm_bg.wasm -o apps/web/src/wasm/roomboard_wasm_bg.wasm
pnpm exec wasm-opt -Oz apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm -o apps/web/src/wasm-formats/roomboard_formats_wasm_bg.wasm
pnpm --filter @roomboard/web build
pnpm --filter @roomboard/cli build
```

Le banc est dans `apres` et sert les deux builds (`--dist`). Toutes les commandes suivantes se lancent depuis là :

```powershell
Set-Location "$racine\apres"
$avant = "$racine\avant\apps\web\dist"
$apres = "$racine\apres\apps\web\dist"
```

Écran branché, PC sur secteur, aucune autre fenêtre active. Ne pas toucher la souris pendant une mesure. Le tableau
est fabriqué par le banc (`--traits 1500`) : toujours le même. Chaque geste écrit une ligne JSON ; `--json <fichier>`
garde tout.

## 2. Essais

### PC-1 — Qui dessine : la carte graphique ou le processeur ?

```powershell
node scripts/essais/or91-latence-banc.mjs --dist $apres --navigateur msedge --fenetre --vue 1280x720 --dpr 1 --gestes ecriture --json pc1.json
```

Relever, dernière ligne : `graphique.moteur`, `graphique.vive.desynchronized`, `graphique.scene_alpha`, `graphique.ink`.
Ouvrir aussi `edge://gpu` : lignes « Canvas », « Compositing », « Rasterization ».
Dans l'application, « Réglages » montre la même chose en pied de panneau (« Dessin : … »).

Tranche : un moteur qui contient « SwiftShader » ou « Basic Render » = dessin par le processeur. B5 (borner la surface)
devient alors prioritaire.

### PC-2 — Le coût de la grande surface

```powershell
node scripts/essais/or91-latence-banc.mjs --dist $apres --navigateur msedge --fenetre --vue 1280x720 --dpr 1 --gestes ecriture,ligne --json pc2-petite.json
node scripts/essais/or91-latence-banc.mjs --dist $apres --navigateur msedge --fenetre --vue 1920x1080 --dpr 2 --gestes ecriture,ligne --json pc2-grande.json
```

La seconde demande un écran 3840 × 2160. À défaut : `--vue 1920x1080 --dpr 1`, et le dire.
Relever : `images.intervalle` (p50, p95), `images.part_sup_25ms`, `pose_premier_dessin_ms`.

Tranche : la grande surface garde 16,7 ms entre deux images : B1, B3 et B5 perdent leur intérêt. Elle passe à 33 ms :
ils deviennent le chantier suivant.

### PC-3 — Le correctif, avant et après

```powershell
foreach ($cpu in 1, 4) { foreach ($n in 300, 1500, 5000) { foreach ($v in "avant", "apres") {
  $dist = if ($v -eq "avant") { $avant } else { $apres }
  node scripts/essais/or91-latence-banc.mjs --dist $dist --traits $n --cpu $cpu --navigateur msedge --fenetre --vue 1280x720 --dpr 1 --gestes ecriture,molette,pincement,glisser,gomme --etiquette $v --json "pc3-$v-$n-cpu$cpu.json"
} } }
```

`--cpu 4` : processeur ralenti quatre fois.
Relever : `gestionnaires_ms.pointerup` (p95, max), `gestionnaires_ms.wheel`, `wasm.par_unite`, `images_longues`.

Tranche : les durées donnent le gain réel sur un processeur de bureau. Les appels au cœur (`wasm.par_unite`) doivent
retrouver ceux de la VM (tableau de la PR) : sinon, le build n'est pas le bon.

### PC-4 — La coque (WebView2)

```powershell
pnpm --filter @roomboard/desktop tauri build
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=9222"
Start-Process "$racine\apres\apps\desktop\src-tauri\target\release\roomboard-desktop.exe"
Start-Sleep 5
node scripts/essais/or91-latence-banc.mjs --cdp http://127.0.0.1:9222 --traits 1500 --gestes ecriture,molette,gomme --json pc4.json
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
```

À vérifier d'abord : la variable s'ajoute-t-elle aux arguments de la coque, ou les remplace-t-elle (D4 d'OJ81) ? Si elle
les remplace, le noter ; l'essai reste valable. Le banc recharge la page puis y dépose le tableau : la fenêtre doit
montrer les 1 500 traits. Sinon, relever seulement la ligne `graphique` et le dire. Le mode `--cdp` a été joué sur la VM
avec Chromium, jamais avec WebView2.
Fermer la coque à la fin. Ne pas l'installer.

Tranche : WebView2 dessine-t-il avec la carte graphique, comme Edge ? `graphique.ink` y existe-t-il ?

### PC-5 — Le chemin court de l'encre vive

Servir l'application, puis ouvrir l'adresse affichée dans Edge :

```powershell
node -e "import('./scripts/essais/commun.mjs').then((m) => m.serve()).then((s) => console.log('http://127.0.0.1:' + s.address().port + '/?banc'))"
```

Écrire dix secondes à la souris ou au stylet, dans trois états : barres montrées ; mode « Présenter » (barres
cachées) ; stylo à 50 % d'opacité. Entre deux états, recharger la page (le panneau garde les 600 dernières images).
Relever dans le panneau « Banc » : retard interne p50 et p95, images p95, part au-dessus de 25 ms, « affichage direct ».
Arrêter le serveur par Ctrl+C.

Limite : cela mesure la cadence, pas le retard à l'écran. Trois cadences égales = non concluant, à noter tel quel.

## 3. Résultats (à remplir)

Date : … · PC : … · processeur graphique : … · écran : … · Windows : … · Edge : … · commit « après » : …

| essai | mesure | avant | après |
|---|---|---|---|
| PC-1 | moteur | — | |
| PC-1 | affichage direct (`desynchronized`) / alpha de la scène / `navigator.ink` | — | |
| PC-1 | `edge://gpu` : Canvas, Compositing, Rasterization | — | |
| PC-2 | petite surface : intervalle p50 / p95, part > 25 ms | — | |
| PC-2 | grande surface : intervalle p50 / p95, part > 25 ms | — | |
| PC-3, × 1 | 300 traits : relâché p95 / max, zoom p95, appels par lettre, images longues | | |
| PC-3, × 1 | 1 500 traits : idem | | |
| PC-3, × 1 | 5 000 traits : idem | | |
| PC-3, × 4 | 300 traits : idem | | |
| PC-3, × 4 | 1 500 traits : idem | | |
| PC-3, × 4 | 5 000 traits : idem | | |
| PC-3, × 1 | gomme, relâché, 1 500 traits | | |
| PC-4 | moteur de WebView2, `navigator.ink` | — | |
| PC-4 | 1 500 traits : relâché p95 / max, zoom p95 | — | |
| PC-5 | barres montrées : images p95, part > 25 ms | — | |
| PC-5 | « Présenter » : idem | — | |
| PC-5 | opacité 50 % : idem | — | |

Verdict par essai, une ligne chacun : ce qu'il tranche, ou « non concluant » et pourquoi.

À la fin : `Set-Location ~`, puis supprimer le seul dossier `$racine` créé au § 1.
