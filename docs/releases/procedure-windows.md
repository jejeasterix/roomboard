# Procédure de release Windows (RoomBoard)

Pour : l'ouvrier du PC qui construit et essaie l'installeur (OH88 pour la v0.1.0, OI25 pour la v0.1.1). Machine : le PC Windows.
Durée : environ 45 min, dont 25 de construction.

Ce que fait cette procédure : construire les installeurs NSIS et MSI depuis un clone propre, calculer leurs sommes, essayer l'installation, puis créer un **brouillon** de release GitHub. La publication n'a lieu qu'au go de Jérôme (§ 7). Aucun workflow GitHub : tout se fait sur le PC.

Interdits : aucun `--force`, aucun tag poussé à la main, aucune publication sans le go de Jérôme cité mot pour mot.

## 1. Prérequis

Ceux de `docs/essais/coque-windows.md` § 1 :

- Rust stable (`rustup`), puis `rustup target add wasm32-unknown-unknown`.
- `cargo install wasm-bindgen-cli --version 0.2.130 --locked` : la version doit égaler celle de `Cargo.lock` (le script la contrôle).
- Node 22 et pnpm (`corepack enable`).
- Visual Studio Build Tools (C++), WebView2 (présent sous Windows 11).
- `gh` connecté au compte qui possède `jejeasterix/roomboard` (`gh auth status`).
- Réseau : `tauri build` télécharge NSIS et WiX la première fois.

## 2. Noter la tête de `main`

```powershell
git ls-remote https://github.com/jejeasterix/roomboard.git refs/heads/main
```

Noter le SHA complet affiché : c'est `<sha>` dans toute la suite. Il ne change plus jusqu'à la fin, même si `main` avance.

## 3. Clone propre, sur ce SHA

```powershell
$work = "$env:TEMP\roomboard-release-0.1.2"
git clone https://github.com/jejeasterix/roomboard.git $work
Set-Location $work
git checkout --detach <sha>
git status --porcelain
```

Attendu : `git status --porcelain` n'affiche rien. Vérifier la version, qui doit être `0.1.2` aux quatre endroits :

```powershell
Select-String -Path apps\desktop\src-tauri\tauri.conf.json, apps\desktop\package.json, apps\web\package.json -Pattern '"version"'
Select-String -Path apps\desktop\src-tauri\Cargo.toml -Pattern '^version'
```

## 4. Construire : `scripts/release/windows.ps1`

```powershell
powershell -ExecutionPolicy Bypass -File scripts\release\windows.ps1 -ExpectedSha <sha>
```

Le script, depuis la racine du clone :

1. refuse un clone pas propre (seul un dossier `dist-release/` laissé par un essai précédent est toléré) et une tête différente de `<sha>` ;
2. refuse une CLI `wasm-bindgen` différente de `Cargo.lock`, avec la commande d'installation ;
3. affiche les versions de `rustc`, `node`, `pnpm` et `wasm-bindgen` ;
4. lance, avec `CARGO_BUILD_JOBS=2`, les commandes de `docs/essais/coque-windows.md` § 2, dans le même ordre (`pnpm install --frozen-lockfile`, les deux modules Wasm, les deux `wasm-opt -Oz`, `pnpm --filter @roomboard/desktop tauri build`) ;
5. trouve un seul installeur de chaque sorte sous `apps\desktop\src-tauri\target\release\bundle\` : `nsis\RoomBoard_0.1.2_*-setup.exe` et `msi\RoomBoard_0.1.2_*.msi` ;
6. recrée `dist-release\` avec les deux installeurs et `licences-tierces.md`, puis écrit `dist-release\SHA256SUMS.txt` (format de `sha256sum`) ;
7. affiche les chemins, les tailles et les sommes.

Il s'arrête à la première commande qui échoue : la sortie de la commande s'affiche telle quelle, puis une ligne `ÉCHEC : code <n> : <commande>`. Il ne crée ni tag, ni release.

Garder toute la sortie du script : elle va dans le rapport (§ 8).

**Repli si le script échoue sans raison claire** : depuis `$work`, après `$env:CARGO_BUILD_JOBS = '2'`, lancer à la main les commandes de `docs/essais/coque-windows.md` § 2 **de `pnpm install` à `tauri build`** (pas `git clone` ni `git checkout main` : le clone est déjà sur `<sha>`), puis faire à la main les étapes 5 à 7 :

```powershell
Remove-Item dist-release -Recurse -Force -ErrorAction Ignore
New-Item -ItemType Directory dist-release
Copy-Item apps\desktop\src-tauri\target\release\bundle\nsis\RoomBoard_0.1.2_*-setup.exe, apps\desktop\src-tauri\target\release\bundle\msi\RoomBoard_0.1.2_*.msi, docs\releases\licences-tierces.md dist-release\
$sums = Get-ChildItem dist-release -File | Get-FileHash -Algorithm SHA256 | ForEach-Object { "$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)" }
[IO.File]::WriteAllText("$work\dist-release\SHA256SUMS.txt", (($sums -join "`n") + "`n"))
```

## 5. Essayer l'installeur

Sur le PC, compte ordinaire. Un installeur construit sur place n'a pas la marque « venu d'Internet », donc Windows ne l'avertit pas. Pour voir ce que verra l'enseignant, poser d'abord cette marque (la somme SHA-256 ne change pas, la marque est hors du contenu du fichier) :

```powershell
Get-ChildItem dist-release -Include *.exe, *.msi -Recurse | ForEach-Object { Set-Content -Path $_.FullName -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3" }
```


| # | geste | attendu |
|---|---|---|
| R1 | double-clic sur `dist-release\RoomBoard_0.1.2_x64-setup.exe` | « Windows a protégé votre ordinateur » (installeur non signé) ; « Informations complémentaires », puis « Exécuter quand même » : l'installation se lance |
| R2 | finir l'installation, lancer RoomBoard depuis le menu Démarrer | la fenêtre `RoomBoard` s'ouvre, on trace un trait au stylet ou à la souris |
| R3 | Ctrl+S, enregistrer `Documents\release-0.1.2.roomboard`, fermer | fichier écrit |
| R4 | double-clic sur `release-0.1.2.roomboard` dans l'Explorateur | RoomBoard s'ouvre sur le fichier, le trait est là |
| R5 | Paramètres → Applications → RoomBoard → Désinstaller | RoomBoard disparaît du menu Démarrer ; le `.roomboard` reste dans Documents |
| R6 | même chose avec `RoomBoard_0.1.2_x64_en-US.msi` (nom exact : celui de `dist-release\`) | mêmes résultats que R1 à R5 ; le MSI installe pour toute la machine : une demande d'élévation (compte administrateur) est attendue |

Les deux installeurs sont en anglais (`tauri.conf.json` ne fixe pas de langue) : ce n'est pas un écart. Si le temps le permet : les gestes de `docs/essais/coque-windows.md` § 3 et § 6 sur la version installée.

Rapporter chaque geste : conforme / écart (une ligne). Capture : `release-0.1.2-smartscreen.png` (R1).
Un écart à R1, R2 ou R4 arrête la procédure : pas de brouillon, rapport à Jérôme.

## 6. Brouillon de release

Depuis la racine du clone :

```powershell
gh release create v0.1.2 --repo jejeasterix/roomboard --draft --target <sha> --title "RoomBoard 0.1.2" --notes-file docs/releases/v0.1.2.md (Get-ChildItem dist-release -File).FullName
```

Un brouillon ne crée pas encore le tag `v0.1.2` : GitHub le crée sur `<sha>` à la publication. Vérifier :

```powershell
gh release view v0.1.2 --repo jejeasterix/roomboard --json isDraft,targetCommitish,assets --jq '{isDraft, targetCommitish, assets: [.assets[].name]}'
```

Attendu : `isDraft` vaut `true`, `targetCommitish` vaut `<sha>`, quatre fichiers (deux installeurs, `licences-tierces.md`, `SHA256SUMS.txt`).

## 7. Publication : seulement au go de Jérôme

La demande de go porte une section `## Preuve` : la sortie du script (sommes comprises), le tableau R1 à R6, la capture R1, la sortie de `gh release view`. Le go reste à Jérôme ; la preuve ne le remplace pas.

Au go, cité mot pour mot :

```powershell
gh release edit v0.1.2 --repo jejeasterix/roomboard --draft=false
```

Cette commande est publique : la release et le tag `v0.1.2` deviennent visibles de tous. Vérifier ensuite `gh release view v0.1.2 --repo jejeasterix/roomboard --json isDraft` : `false`.

Repli avant publication : `gh release delete v0.1.2 --repo jejeasterix/roomboard` supprime le brouillon (aucun tag n'existe encore). Après publication, ne rien supprimer sans décision de Jérôme.

## 8. Rapport et ménage

Rapport : `<sha>`, sortie du script, tableau R1 à R6, état du brouillon (`gh release view`). Ménage : désinstaller RoomBoard s'il reste installé, puis supprimer `$work` (le clone) une fois le brouillon vérifié.
