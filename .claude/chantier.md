# Profil de chantier — RoomBoard

## Dépôt et chemins
- Branche principale : `main`
- Dossier des worktrees : `~/projets/roomboard-wt/` (`<sujet>` et `<sujet>--T<n>`)
- Fichier d'état : `docs/sessions/<sujet>-etat.md`
- Cadrage : `docs/plans/<sujet>-cadrage.md` · Plans : `docs/plans/<sujet>-PLAN.md`
- Fichiers locaux à copier : aucun
- Installation d'un worktree neuf : `pnpm install --frozen-lockfile` (à la racine)
- Parallélisme : écriture du code en parallèle ; **un seul build Tauri à la fois** (7,5 Go de RAM mesurés sur la VM).
  Aucun build Android tant que KVM manque.

## Build et tests
- Build : `cargo build --workspace` puis `pnpm -r build` (le build web inclut la compilation Wasm)
- Tests rapides : `cargo test --workspace 2>&1 | tail -20` · `pnpm -r test 2>&1 | tail -20`
- Tests complets : `scripts/verifier.sh` (fmt, clippy `-D warnings`, cargo test, wasm, tests de l'interface, build web)
- Le script tient la règle de charge (OG87, `scripts/regle-charge.sh`) : d'abord une charge sur 5 min sous 16, attendue sans billet ni verrou (OH38 : un e2e qui attend la charge ne bloque personne ; relue une fois le verrou pris, rendu si elle est remontée), puis une file par ordre d'arrivée (OH33, billets dans `~/.cache/tmp/roomboard-build-file/`, `ROOMBOARD_FILE` vide pour la couper), puis verrou `~/.cache/tmp/roomboard-build-1.lock` ou `-2.lock`, ou `-3.lock` si les deux sont pris et que la charge sur 5 min est sous 10 (OG98, `ROOMBOARD_CHARGE_MAX_3`), ou `-4.lock` sous 12 (OH23, `ROOMBOARD_CHARGE_MAX_4`) ; celui de l'appelant s'il le tient déjà (1 à 4) ; `CARGO_BUILD_JOBS` 2, nice 19. Puis cache Rust commun (OG48) : `RUSTC_WRAPPER=sccache` seulement si un serveur sccache démarre et répond (sinon compilation sans cache), cache disque `~/.cache/sccache` borné à 10 Go partagé par les worktrees, un serveur par passe arrêté au rendu du verrou ou à la sortie, `ROOMBOARD_SANS_SCCACHE=1` pour l'écarter (installation : `claude-config/scripts/vm/installer-sccache.sh`). Le verrou n'est tenu que pendant les étapes Rust (OH33) : `regle_charge_rendre` le rend avant wasm-bindgen, pnpm, vitest et vite build (sauf un verrou hérité de l'appelant, gardé jusqu'à la fin). Les essais de la CLI lisent `apps/cli/vitest.config.ts`, pas `vite.config.ts` (OH38) : `ssr.noExternal: true` du build faisait transformer pdf.js et three.js par vite à chaque passe (~10 s de CPU, hook dépassé sous charge) ; aucun délai relevé. OH44 : sous une famine de CPU (10 % laissé au processus), `nodePdfEngine — 3 pages` montait à 5,2 s (délai 5 s) à cause du chargement à froid de pdf-lib (~0,4 s de CPU) dans son corps, et S4 à 3 s à cause de la préparation de ses `.rbitem` ; ces chargements passent dans des `beforeAll` (`pdf-node.test.ts`, `library.test.ts`), un hook par chargement (`pdf.test.ts`, `boards.test.ts` aussi : réunis, ils dépassaient 10 s). Essai : `systemd-run --user --scope -p CPUQuota=10% nice -n 19 npx vitest run …` (un fichier à la fois : le quota est partagé entre les fichiers joués en parallèle). Ligne 376 : un test unitaire à seuil de temps passe par `apps/web/src/test-support/duree-sous-charge.ts` (même garde que `scripts/essais/mesure-charge.mjs` : rouge sous 6 reste rouge, rouge à 6 ou plus rejoué une fois ou NON CONCLUANT, attente de 30 s au plus). `verifier.sh --e2e` lancé sous un verrou hérité (`flock …-N.lock bash scripts/verifier.sh --e2e`) est refusé tout de suite, code 4, avec la commande à relancer sans verrou (`regle_charge_e2e_refuser_verrou_herite`) : il ne peut pas rendre un verrou ouvert par son appelant.
- Ligne 356 (départ des e2e et mesures de temps) : `verifier.sh --e2e` attend, avant son bloc e2e, une charge sur 5 min sous 6 et au plus un autre `verifier.sh --e2e` plus ancien (toutes ses formes, OS8) (`regle_charge_e2e_attendre`, relevé toutes les 30 s, 40 min au plus, refus en code 4 avec la charge et le nombre d'e2e vus) ; un brief dit seulement « l'e2e attend seul sa place ». Les essais `c8-pot-zones`, `oh29-fluidite` et `og99-pdf-modifiable` (S5), qui comparent une durée à un seuil, passent par `scripts/essais/mesure-charge.mjs` : rouge sous 6, il reste rouge ; rouge à 6 ou plus, il est rejoué une fois charge revenue sous 6, sinon « NON CONCLUANT », code 3, jamais un vert. Aucun seuil de temps relevé.
- Motif d'échec : `test result: FAILED`, `error[`, `FAIL `, code de sortie non nul
- Build Tauri Linux (lourd, un seul à la fois) : `pnpm --filter @roomboard/desktop tauri build` ; plus sur la VM depuis OJ15 : `gh workflow run build-desktop.yml --ref <branche>` (Linux et macOS sur GitHub)

- Banc « annuler puis relire » (OS8) : `crates/roomboard-core/src/undo_reload.rs`. Dans les tests du cœur, chaque commande passée par `Document::apply` est rejouée sur une copie, annulée, relue, rétablie, relue ; une commande neuve entre dans sa séance (le `match` ne compile plus sans elle).
- Aucun essai navigateur ne se rejoue lui-même (OS8) ; deux reposent un toucher perdu et l'écrivent (« REPOSÉ — », `oi68-cadres`, `og91-texte-fidele`) ; seul `ROOMBOARD_E2E_REJOUER` rejoue, sur GitHub, et le dit.

## Preuve visuelle
Aucune automatique pour l'instant. Essais manuels : ENI avec Jérôme, Mac, PC (file d'attente du PC).

## Sources du cadrage
- `docs/plans/socle-cadrage.md` une fois écrit ; décisions de Jérôme citées dans le brief OC26.
- Coffre : `~/SecondBrain/06_MOC/actcraft.md` (prédécesseur, pièges stylet).

## Interdits
```interdits
toujours :: \bgit(?:\.exe)?(?:\s+(?:-[Pp](?=\s)|-[Cc]\s+(?:"[^"]*"|'[^']*'|[^\s"']\S*)|--[\w-]+(?:=\S+)?))*\s+push\b(?:[^|;&\n]|[\\\x60]\r?\n)*(\s--force|\s-[A-Za-z0-9]*f[A-Za-z0-9]*(?![\w-])|\s["']?\+\S) :: jamais de push forcé
toujours :: \bgit(?:\.exe)?(?:\s+(?:-[Pp](?=\s)|-[Cc]\s+(?:"[^"]*"|'[^']*'|[^\s"']\S*)|--[\w-]+(?:=\S+)?))*\s+push\b(?:[^|;&\n]|[\\\x60]\r?\n)*\s(--m(?:i(?:r(?:r(?:o(?:r)?)?)?)?)?|--pru(?:n(?:e)?)?)(?![\w-]) :: jamais de push --mirror ni --prune (ils écrasent ou suppriment des branches distantes)
toujours :: \bgit(?:\.exe)?(?:\s+(?:-[Pp](?=\s)|-[Cc]\s+(?:"[^"]*"|'[^']*'|[^\s"']\S*)|--[\w-]+(?:=\S+)?))*\s+push\b(?=(?:[^|;&\n]|[\\\x60]\r?\n)*(\s--de(?:l(?:e(?:t(?:e)?)?)?)?(?![\w-])|\s-[A-Za-z0-9]*d[A-Za-z0-9]*(?![\w-])))(?:[^|;&\n]|[\\\x60]\r?\n)*[\s"'](?:refs/)?(?:heads/)?(master|main)(?![\w/.-]) :: jamais de suppression de master ou main
toujours :: \bgit(?:\.exe)?(?:\s+(?:-[Pp](?=\s)|-[Cc]\s+(?:"[^"]*"|'[^']*'|[^\s"']\S*)|--[\w-]+(?:=\S+)?))*\s+push\b(?:[^|;&\n]|[\\\x60]\r?\n)*\s["']?:(?:refs/)?(?:heads/)?(master|main)(?![\w/.-]) :: jamais de suppression de master ou main (:master)
toujours :: \bgit(?:\.exe)?\b(?:[^|;&\n]|[\\\x60]\r?\n)*\s(-c\s+|config\s+(--[\w-]+\s+)*)["']?(remote\.\S+\.(mirror|push)\b|alias\.\S*push) :: pas de réglage git qui change ce qu'un push écrase (remote.*.mirror, remote.*.push, alias de push)
toujours :: \bgit\s+add\s+(-A|--all|\.)(\s|$) :: ajouter les fichiers un par un
toujours :: \bgit\s+commit\b.*\s-a\b :: pas de commit -a
toujours :: \bgh\s+repo\s+edit\b.*--visibility :: la visibilité du dépôt ne change pas sans Jérôme
toujours :: \bgit\s+tag\b(?!\s+(-[afs]\s+)*v\d) :: un tag s'écrit git tag v<version> <commit>, avec le go consigné par go-release.cjs
toujours :: \bgit\s+push\b.*refs/tags/(?!v\d) :: un tag poussé s'appelle v<version>
```
Workflows GitHub Actions : machines de GitHub (`ubuntu-latest`, `windows-latest`, `macos-latest`) permises tant que le dépôt est public. Décision de Jérôme, 04/12/2026, canal RoomBoard : « Dorénavant, d'ailleurs, étant donné que le dépôt est public et gratuit, les actions pouvant être faites gratuitement sur github seront systématiquement faites ainsi pour roomboard ». Avant d'ajouter un workflow sur une machine de GitHub, vérifier que le dépôt est public : `gh repo view jejeasterix/roomboard --json visibility` doit rendre `"PUBLIC"`. Seules les machines standard sont gratuites (les « larger runners » sont payants même en public). Si le dépôt redevient privé : retour au seul runner de la VM (`runs-on: [self-hosted, linux, vm]`) ; chaque workflow sur une machine de GitHub repasse sur la VM ou n'est plus lancé (depuis OJ15, ses tâches sont sautées par leur `if` ; aucun runner de la VM n'est enregistré au 04/12/2026, D35 de `docs/plans/socle-cadrage.md`). Ce qui peut y passer : `docs/ci/github-gratuit.md`. En place depuis OJ15 : `.github/workflows/ci.yml` (tâches `suite` et `e2e` sur `ubuntu-latest`, tâche `coque` sur `ubuntu-latest` et `windows-latest` depuis OS8 : `cargo test` de `src-tauri`, jamais joué par `verifier.sh`, à chaque PR vers `main`, push sur `main` ou à la main ; `ROOMBOARD_HORS_VM=1` écarte la règle de charge, `ROOMBOARD_SANS_ESSAIS_TEMPS=1` saute les trois essais à seuil de temps et `ROOMBOARD_E2E_SAUTER` les essais listés et justifiés dans `ci.yml`, tous joués par la VM ; `ROOMBOARD_E2E_REJOUER=1` rejoue une fois un essai e2e rouge, relève tous les rouges et l'écrit dans le résumé du run, jamais sur la VM) et `.github/workflows/build-desktop.yml` (Tauri Linux et macOS non signé, à la main, artefacts seulement). Toute tâche sur une machine de GitHub porte `if: ${{ !github.event.repository.private }}` (`release.yml` compris) : sautée si le dépôt redevient privé. La preuve de fusion reste l'e2e de la VM ; `ci.yml` la double. OJ48 : quand la passe `ci.yml` de la PR prouve la tête, `bash scripts/verifier.sh --e2e` ne rejoue pas les essais déjà joués par la CI. Preuve = la tête contient la pointe de `main` (l'ouvrier intègre `origin/main`, pousse, attend la passe : `gh run watch`), la passe de ce commit exact est verte à sa première tentative, sa tâche `e2e` est verte, la CI n'a rejoué aucun essai (`REJOUÉ`), son journal finit par « e2e OK » et ne saute que les essais prévus (OS8) et l'arbre est propre (`scripts/ci-couvre-e2e.mjs`). Il ne joue alors que les essais que la CI saute (`c8-pot-zones`, `oh29-fluidite`, `og99-pdf-modifiable`, `oi69-bloc-hote`, derrière la règle de charge et le code 3, inchangés) et finit par `e2e OK : couverte par la CI de PR #N, run <id>…`. Sans cette preuve (pas de PR, passe rouge, absente, en cours ou relancée, tête sans `main`, essai rejoué par la CI, `gh` absent), ou avec `--e2e-complet` (ou `ROOMBOARD_E2E_COMPLET=1`), tout l'e2e est joué ici et la raison est dite. Une fusion locale `--no-ff` n'a pas de passe à son nom : lancer `--e2e` sur la branche avant de fusionner..

## Action finale irréversible
```action-finale
\bgh(\.exe)?\s+release\s+(create|edit|upload|delete)\b :: publication, modification ou suppression d'une release
\bgit\s+tag\b :: tag de release (go nominatif consigné par go-release.cjs)
```
Go requis : oui
Porte avant merge : non
CI couverte par la suite complète : non

## CLI
- La CLI `apps/cli` (`node apps/cli/dist/roomboard.mjs`) : construction `pnpm install --frozen-lockfile`, les modules Wasm construits comme `scripts/verifier.sh`, puis `pnpm --filter @roomboard/cli build` ; les fichiers Office passent par `cargo build -p roomboard-shell --bin roomboard-office` (binaire lu dans `target/debug/`, ou `ROOMBOARD_OFFICE=<chemin>`) et LibreOffice.
- Mise à jour obligatoire (D15 du cadrage) : tout chantier qui ajoute ou change une commande, une opération, un format ou un champ de l'état met à jour la CLI, sa ligne de `FORMAT_LOTS`, ses tests **et** `scripts/essais/cli-essai.mjs`.
- Fumée : `node apps/cli/dist/roomboard.mjs --help` (code 0), `version`, `formats`.
- Écritures (`new`, `run --save`, `import`, `export`, `convert`, `library import|export`) seulement sur des fichiers temporaires, jamais sur un fichier de Jérôme ; l'essai type est `node scripts/essais/cli-essai.mjs` (affiche `CLI : OK`), joué par `scripts/verifier.sh` hors `--e2e`.
- Lots restants : aucun. Lots livrés : 2 (`docs/plans/cli-lot2-cadrage.md`), 3, PDF (`docs/plans/cli-lot3-cadrage.md`), 4, Office, médias, 3D, autres images (`docs/plans/cli-lot4-cadrage.md`).
- Codes de sortie : 0 succès ; 1 refus (cœur, fichier, import partiel) ; 2 usage ; 3 variante que la CLI ne lit pas (en-tête d'image ou de média illisible, convertisseur Office absent, format laissé de côté) ; toute écriture de document (`new`, `save`, `--save`, `--out`, `apply`, `import`) vise un `.roomboard`, sinon 2 (D23).

## Règles propres au projet
- Trois couches testables seules : `crates/` (cœur Rust, sans dépendance au navigateur), `apps/web` (interface TS), `apps/desktop` (coque Tauri).
- Le chemin de l'encre ne traverse jamais la frontière page ↔ Rust natif (le cœur tourne en Wasm dans la page).
- Essais de plateforme (Windows, macOS, Android) séparés des tests automatiques de la VM.
