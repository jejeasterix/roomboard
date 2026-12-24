# Ce qui peut tourner gratuitement sur les machines de GitHub

Relevé du 04/12/2026 (OJ14). Règle : profil `.claude/chantier.md`, sous le bloc `interdits` : machines de GitHub permises tant que le dépôt est public (`gh repo view jejeasterix/roomboard --json visibility` rend `"PUBLIC"`). Ce fichier liste. OJ15 a déplacé les lignes 1, 2, 3 et 5 ; la colonne « Où aujourd'hui » le dit. Si le dépôt redevient privé, chaque tâche de ces workflows est sautée (`if: ${{ !github.event.repository.private }}`, `release.yml` compris).

## Ce que GitHub donne à un dépôt public (doc lue le 04/12/2026)

- Machines standard gratuites et sans plafond de minutes : « free and unlimited on public repositories » ([choisir la machine](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job), [facturation](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)). Les « larger runners » restent payants, même en public.
- Ressources en dépôt public : `ubuntu-latest` et `windows-latest` 4 CPU, 16 Go de RAM, 14 Go de disque ; `macos-latest` 3 CPU (M1), 7 Go, 14 Go.
- Limites ([limites](https://docs.github.com/en/actions/reference/limits)) : 6 h par tâche ; 20 tâches en parallèle pour un compte Free, dont 5 macOS ; cache de 10 Go par dépôt.
- Non affirmé par la doc : la gratuité du stockage des artefacts en dépôt public.

## La liste, par gain pour la VM

| # | Essai | Où aujourd'hui | Gratuit sur GitHub ? | Ce qu'il faudrait | Gain pour la VM |
|---|---|---|---|---|---|
| 1 | e2e Playwright (`verifier.sh --e2e`, 88 essais `*-navigateur.mjs`, Chromium, les uns après les autres) | GitHub depuis OJ15 : tâche `e2e` de `.github/workflows/ci.yml` (`ubuntu-latest`, `ROOMBOARD_HORS_VM=1`, `ROOMBOARD_SANS_ESSAIS_TEMPS=1` saute `c8-pot-zones`, `oh29-fluidite`, `og99-pdf-modifiable` ; `ROOMBOARD_E2E_SAUTER` saute les essais listés et justifiés dans `ci.yml`, dont `oi69-bloc-hote`, sensible à la charge ; `ROOMBOARD_E2E_REJOUER=1` rejoue une fois un essai rouge, puis relève tous les rouges avant de rendre 1), à chaque PR vers `main` et push sur `main`. La VM la joue toujours, essais à seuil compris : c'est la preuve de fusion (15 à 20 min, `docs/plans/usage-c2-depot-PLAN.md:4343`, après une attente de charge sous 6 jusqu'à 40 min, ligne 356) | oui | `ubuntu-latest` ; 30 à 45 min estimées (non mesuré) ; aucun secret ; installer Playwright et Chromium et poser `PLAYWRIGHT_MODULE` (`scripts/essais/commun.mjs:48-57`), LibreOffice pour les essais Office ; écarter la règle de charge (verrous `~/.cache/tmp`, `/proc/loadavg`) ; les essais à seuil de temps (`c8-pot-zones`, `oh29-fluidite`, `og99-pdf-modifiable`) sont calibrés sur la VM au repos : NON CONCLUANT probable sur une machine partagée, à garder sur la VM ou à recalibrer | fort : le plus long et le plus contraint des essais de la VM ; deux e2e au plus en même temps aujourd'hui (`ROOMBOARD_E2E_AUTRES_MAX`, `scripts/regle-charge.sh:246`) |
| 2 | Suite sans e2e (`verifier.sh` : fmt, clippy, cargo test, Wasm, vitest, build web, CLI, licences) | GitHub depuis OJ15 : tâche `suite` de `.github/workflows/ci.yml` (`ubuntu-latest`, LibreOffice installé, Office non sauté). La VM la joue toujours dans son e2e (environ 10 min, `docs/plans/usage-c2-depot-PLAN.md:3163`, sous verrou de build) | oui | `ubuntu-latest` ; 15 à 25 min estimées sans sccache (cache Actions possible, 10 Go) ; aucun secret ; `rustup target add wasm32-unknown-unknown`, `wasm-bindgen-cli` à la version de `Cargo.lock`, `wasm-opt`, pnpm 12.18.0, Node 22 ; LibreOffice et `roomboard-office` pour la partie Office de `scripts/essais/cli-essai.mjs` (ou `ROOMBOARD_SANS_SOFFICE=1`, qui la saute) ; vérifier que `regle-charge.sh` passe hors de la VM | moyen à fort : seulement si la CI devient la preuve de fusion (profil : « CI couverte par la suite complète : non » à changer) ; sinon elle double la VM sans la soulager |
| 3 | Construction Tauri Linux (`pnpm --filter @roomboard/desktop tauri build`) | GitHub depuis OJ15 : `.github/workflows/build-desktop.yml`, tâche `linux`, à la main (`gh workflow run build-desktop.yml --ref <branche>`), `.deb`, `.rpm` et `.AppImage` en artefacts. Plus sur la VM (7,5 Go de RAM) | oui | `ubuntu-latest` (16 Go) ; 20 à 30 min estimées (non mesuré) ; aucun secret ; `libwebkit2gtk-4.1-dev` et les paquets système de Tauri ; même préparation Wasm que la ligne 2 | moyen : libère le build le plus gourmand en RAM ; il est rare aujourd'hui |
| 4 | Construction Windows (`scripts/release/windows.ps1`) | déjà sur `windows-latest` par `.github/workflows/release.yml` (run 47287082371, environ 18 min : construction et artefact passés, essai d'installation silencieuse en échec, corrigé par OJ13 mais pas encore rejoué) ; avant : PC, environ 45 min (`docs/releases/procedure-windows.md:4`) | oui, déjà en place | un run vert après OJ13 ; installeur non signé (`procedure-windows.md:87`) | nul pour la VM (elle ne construit pas Windows) ; gain pour le PC, acquis dès un run vert |
| 5 | Construction macOS (`tauri build`) | GitHub depuis OJ15 : `.github/workflows/build-desktop.yml`, tâche `macos` (`macos-latest`, non signée, non notarisée), `.dmg` en artefact. Avant : Mac de Jérôme, à la main, 30 min dont 15 de construction (`docs/essais/coque-macos.md:3`) | oui | `macos-latest` (3 CPU, 7 Go, 5 tâches macOS en parallèle au plus) ; 20 à 30 min estimées ; aucun secret tant que l'app n'est ni signée ni notarisée (Gatekeeper la bloque alors) ; un workflow à écrire sur le modèle de `release.yml` | nul pour la VM ; gain pour le Mac |
| 6 | Essais WebKit | nulle part en automatique : « Playwright WebKit non posé sur la VM ; essai sur le Mac » (`scripts/essais/s34-navigateur.mjs:20`) ; essais manuels (`docs/essais/coque-macos.md`) | oui | `ubuntu-latest` ou `macos-latest` ; lanceurs `webkit.launch` à écrire (aucun aujourd'hui) | nul pour la VM : couverture nouvelle, pas un déplacement |
| 7 | Coque (`src-tauri`) compilée et testée, `roomboard-shell` sous Windows | GitHub depuis OS8 : tâche `coque` de `.github/workflows/ci.yml` (`ubuntu-latest` et `windows-latest`), à chaque PR ; plus tôt : seulement au `tauri build` d'une release | oui | en place ; durées dans la PR d'OS8 | nul pour la VM : couverture nouvelle |

Les durées « estimées » sont des suppositions ; seules les durées citées avec leur source sont relevées.

## e2e de GitHub : essais sautés et runs ciblés (OJ15-R)

Run ciblé : `gh workflow run ci.yml --ref <branche> -f essais="<essai>-navigateur.mjs …"` ; la tâche `suite` est sautée, l'e2e ne joue que les essais nommés (`ROOMBOARD_E2E_SEULS` de `scripts/verifier.sh`). Sur une PR et sur `main`, tous les essais sont joués.

Essais sautés sur GitHub seulement (`ROOMBOARD_E2E_SAUTER` et `ROOMBOARD_SANS_ESSAIS_TEMPS` de `.github/workflows/ci.yml`) ; la VM les joue tous :

| Essai | Raison |
|---|---|
| `c8-pot-zones`, `oh29-fluidite`, `og99-pdf-modifiable` | seuils de temps calibrés sur la VM au repos (OJ15) |
| `oi69-bloc-hote` | 3c « départ annoncé » : sous charge, `depart` arrive après le départ du document, limite écrite dans l'essai (OJ15) |
| `oh13-cacher-montrer` | panneau d'options du Crayon ouvert, le premier toucher sur « Outils de classe » ne fait que fermer le panneau ; le second ouvre le menu (diagnostic du run 47381952480). Rouge deux fois sur deux sur GitHub, vert sur la VM (OJ15-R) |
| `geometrie` | même course probable : en S3, une passe sur deux, l'outil Rectangle ne prend pas au toucher et la sélection reste à 0 (OJ15-R) |

Défaut probable de l'app sur machine lente : un toucher sur un bouton de l'îlot, panneau d'options ouvert, peut être perdu. Non corrigé, reste `[moyen]` de la PR OJ15-R.

Rouges corrigés par OJ15-R : `oi82-activites` et `oi69-integration` (« NaN pages », S5) : `poppler-utils` absent (`pdftotext`, `pdfinfo`), installé par la tâche `e2e` ; `oi69-secours` : capture écrite dans un chemin de la VM, désormais dans un dossier temporaire propre à l'essai ; `oi61-barres` (S4) : place lue avant que la barre se repose après le redimensionnement, l'essai attend jusqu'à 5 s puis exige la même place.
