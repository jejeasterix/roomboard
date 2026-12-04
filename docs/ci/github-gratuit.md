# Ce qui peut tourner gratuitement sur les machines de GitHub

Relevé du 04/12/2026 (OJ14). Règle : profil `.claude/chantier.md`, sous le bloc `interdits` : machines de GitHub permises tant que le dépôt est public (`gh repo view jejeasterix/roomboard --json visibility` rend `"PUBLIC"`). Ce fichier liste ; il ne déplace rien. Chaque déplacement est une tâche à part.

## Ce que GitHub donne à un dépôt public (doc lue le 04/12/2026)

- Machines standard gratuites et sans plafond de minutes : « free and unlimited on public repositories » ([choisir la machine](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job), [facturation](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)). Les « larger runners » restent payants, même en public.
- Ressources en dépôt public : `ubuntu-latest` et `windows-latest` 4 CPU, 16 Go de RAM, 14 Go de disque ; `macos-latest` 3 CPU (M1), 7 Go, 14 Go.
- Limites ([limites](https://docs.github.com/en/actions/reference/limits)) : 6 h par tâche ; 20 tâches en parallèle pour un compte Free, dont 5 macOS ; cache de 10 Go par dépôt.
- Non affirmé par la doc : la gratuité du stockage des artefacts en dépôt public.

## La liste, par gain pour la VM

| # | Essai | Où aujourd'hui | Gratuit sur GitHub ? | Ce qu'il faudrait | Gain pour la VM |
|---|---|---|---|---|---|
| 1 | e2e Playwright (`verifier.sh --e2e`, 88 essais `*-navigateur.mjs`, Chromium, les uns après les autres) | VM, 15 à 20 min (`docs/plans/usage-c2-depot-PLAN.md:4343`), après une attente de charge sous 6 (jusqu'à 40 min, ligne 356) | oui | `ubuntu-latest` ; 30 à 45 min estimées (non mesuré) ; aucun secret ; installer Playwright et Chromium et poser `PLAYWRIGHT_MODULE` (`scripts/essais/commun.mjs:48-57`), LibreOffice pour les essais Office ; écarter la règle de charge (verrous `~/.cache/tmp`, `/proc/loadavg`) ; les essais à seuil de temps (`c8-pot-zones`, `oh29-fluidite`, `og99-pdf-modifiable`) sont calibrés sur la VM au repos : NON CONCLUANT probable sur une machine partagée, à garder sur la VM ou à recalibrer | fort : le plus long et le plus contraint des essais de la VM ; un e2e à la fois aujourd'hui |
| 2 | Suite sans e2e (`verifier.sh` : fmt, clippy, cargo test, Wasm, vitest, build web, CLI, licences) | VM, environ 10 min (`docs/plans/usage-c2-depot-PLAN.md:3163`), sous verrou de build | oui | `ubuntu-latest` ; 15 à 25 min estimées sans sccache (cache Actions possible, 10 Go) ; aucun secret ; `rustup target add wasm32-unknown-unknown`, `wasm-bindgen-cli` à la version de `Cargo.lock`, `wasm-opt`, pnpm 12.18.0, Node 22 ; vérifier que `regle-charge.sh` passe hors de la VM | moyen à fort : seulement si la CI devient la preuve de fusion (profil : « CI couverte par la suite complète : non » à changer) ; sinon elle double la VM sans la soulager |
| 3 | Construction Tauri Linux (`pnpm --filter @roomboard/desktop tauri build`) | VM, à la main, un seul à la fois, 7,5 Go de RAM (profil ; `Cargo.toml:4`) | oui | `ubuntu-latest` (16 Go) ; 20 à 30 min estimées (non mesuré) ; aucun secret ; `libwebkit2gtk-4.1-dev` et les paquets système de Tauri ; même préparation Wasm que la ligne 2 | moyen : libère le build le plus gourmand en RAM ; il est rare aujourd'hui |
| 4 | Construction Windows (`scripts/release/windows.ps1`) | déjà sur `windows-latest` par `.github/workflows/release.yml` (run 47287082371, environ 18 min) ; avant : PC, environ 45 min (`docs/releases/procedure-windows.md:4`) | oui, déjà fait | rien de plus ; installeur non signé (`procedure-windows.md:87`) | nul pour la VM (elle ne construit pas Windows) ; gain pour le PC, déjà acquis |
| 5 | Construction macOS (`tauri build`) | Mac de Jérôme, à la main, 30 min dont 15 de construction (`docs/essais/coque-macos.md:3`) | oui | `macos-latest` (3 CPU, 7 Go, 5 tâches macOS en parallèle au plus) ; 20 à 30 min estimées ; aucun secret tant que l'app n'est ni signée ni notarisée (Gatekeeper la bloque alors) ; un workflow à écrire sur le modèle de `release.yml` | nul pour la VM ; gain pour le Mac |
| 6 | Essais WebKit | nulle part en automatique : « Playwright WebKit non posé sur la VM ; essai sur le Mac » (`scripts/essais/s34-navigateur.mjs:20`) ; essais manuels (`docs/essais/coque-macos.md`) | oui | `ubuntu-latest` ou `macos-latest` ; lanceurs `webkit.launch` à écrire (aucun aujourd'hui) | nul pour la VM : couverture nouvelle, pas un déplacement |

Les durées « estimées » sont des suppositions ; seules les durées citées avec leur source sont relevées.
