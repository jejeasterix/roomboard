# État — os75-petit-lot

Statut : en cours
Gabarit : courte
Objectif : Le même fichier ouvert par deux chemins est reconnu sous Windows, et `serde_json` est à jour, avant la 0.1.4.
Avancement : 3/3 tâches terminées
Étage : 3 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os75-petit-lot   Branche : feat/os75-petit-lot   Base : origin/main @ 1f2684c3
Cadrage et plan : dans ce fichier (brief complet, aucune décision ouverte)

## Décisions
- Identité Windows par `GetFileInformationByHandle` (crate `windows`, déjà dépendance de `roomboard-shell`).
- Identité comparée seulement si un des deux chemins passe par un partage (relecture : disques clonés).
- Taille et date d'écriture comparées aussi ; un clone intact vu par un partage reste le cas non écarté.
- Volume nul, numéro nul ou tout à 1, erreur : « différent ».

## Référence
main @ 1f2684c3 : CI verte (run 51667844545).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | objet | état | preuve |
|----|-------|------|--------|
| T1 | même fichier par deux chemins | terminée | test rouge sur Windows (run 51690765703), vert local 114/114 |
| T2 | serde_json | terminée | 1.0.157, `cargo audit` sans avis serde_json |
| T3 | état os76 | terminée | statut corrigé |
