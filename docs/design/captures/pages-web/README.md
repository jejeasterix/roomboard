# Captures OJ41 : sites autorisés et boucle sans fin

Faites par `node scripts/essais/oj41-captures.mjs --prefix avant|apres` (Chromium, 1440×900, échelle 2).

- `avant-reglages.png` : Réglages sans la section « Pages web ».
- `apres-reglages.png` : section « Pages web », liste vide (toutes les pages s'affichent).
- `apres-reglages-sites.png` : deux sites ajoutés, bouton « Retirer » pour chacun, champ et « Ajouter ».
- `apres-reglages-adresse-refusee.png` : une adresse illisible est refusée, le message le dit.
- `apres-page-hors-liste-carte.png` : une page hors liste reste en carte, « Site non autorisé dans les Réglages ».

## Boucle sans fin (pas de capture « avant » : la page figée ne se photographie pas)

Mesure de `scripts/essais/oi69-integration-navigateur.mjs --s4`, bloc `for(;;){}` activé :

| | Avant | Après |
|---|---|---|
| « Arrêter » atteignable | non, aucune réponse en 20 s | le bloc est arrêté en 851 ms |
