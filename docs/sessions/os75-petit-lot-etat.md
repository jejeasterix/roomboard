# État — os75-petit-lot

Statut : en cours
Gabarit : courte
Objectif : Le même fichier ouvert par deux chemins est reconnu sous Windows, et `serde_json` est à jour, avant la 0.1.4.
Avancement : 0/3 tâches terminées
Étage : 3 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os75-petit-lot   Branche : feat/os75-petit-lot   Base : origin/main @ 1f2684c3
Cadrage et plan : dans ce fichier (brief complet, aucune décision ouverte)

## Décisions
- Identité Windows par `GetFileInformationByHandle` (crate `windows`, déjà dépendance de `roomboard-shell`).
- Taille et date d'écriture comparées en plus du volume et du numéro : deux disques clonés partagent volume et numéro.
- Volume nul, numéro nul ou tout à 1, erreur : « différent ».

## Référence
main @ 1f2684c3 : CI verte (run 51667844545).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Tâches
| id | objet | état | preuve |
|----|-------|------|--------|
| T1 | même fichier par deux chemins | en cours | |
| T2 | serde_json | à faire | |
| T3 | état os76 | à faire | |
