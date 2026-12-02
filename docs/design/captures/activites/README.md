# Captures des activités (OI82) — 2x

Facteur d'échelle 2 (Chromium headless, `deviceScaleFactor: 2`), application construite (`apps/web/dist`).

- `quiz-*` : essai `scripts/essais/oi82-activites-navigateur.mjs` (socle et Quiz, bureau 1280 × 900 et iPad 820 × 1180).
- `types-*` : essai `scripts/essais/oi82-types-navigateur.mjs` (Vrai ou faux, Cartes, « Changer de type », Bibliothèque,
  « Voir et modifier le code »).

## Refaire les captures (OJ11)

Sans option, les deux essais prennent les mêmes captures dans un dossier temporaire hors du dépôt (`roomboard-captures-*`
sous le dossier temporaire du système), retiré si l'essai réussit ou si le dossier est vide, sinon gardé et nommé dans
la sortie ; un essai interrompu par un signal le laisse en place sans le nommer. Un
`scripts/verifier.sh --e2e` ne réécrit donc aucune capture de ce dossier.

Pour réécrire les captures de ce dossier, après la construction de l'application (`scripts/verifier.sh`, ou au moins
`pnpm --filter @roomboard/web build` et `pnpm --filter @roomboard/cli build`) :

```sh
node scripts/essais/oi82-activites-navigateur.mjs --captures
node scripts/essais/oi82-types-navigateur.mjs --captures
git status --porcelain docs/design/captures/activites
```

Relire les images changées avant de les commiter. Les autres essais suivent la même règle : une capture n'est écrite dans
le dépôt qu'avec `--captures` (ou l'option d'écriture que donne l'en-tête de l'essai) ; l'aide `dossierCaptures` de
`scripts/essais/commun.mjs` la porte pour les essais qui prennent leurs captures à chaque passage.
