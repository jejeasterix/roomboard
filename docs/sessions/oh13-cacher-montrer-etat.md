# État — oh13-cacher-montrer

Statut : en cours
Gabarit : chantier
Objectif : Le professeur dispose d'un rideau, d'un projecteur et d'une loupe jouables au doigt puis au clavier, et retrouve le rideau et le projecteur en rouvrant le fichier, y compris un fichier ActivInspire.
Étage : 2 — depuis 2026-11-29 23:35
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/oh13-cacher-montrer   Branche : feat/oh13-cacher-montrer   Base : origin/main @ b8c6d6ae
Branche principale locale au lancement : b8c6d6ae
Cadrage : docs/plans/oh13-cacher-montrer-cadrage.md   Plan(s) : docs/plans/oh13-cacher-montrer-PLAN.md

## Référence
Rapide/Complète (origin/main b8c6d6ae, verifier.sh sans --e2e, 2026-11-29) : OK · Rust 1944 (somme des test result) · web 6437 · cli 311
Wasm avant : principal 1 487 660 o · formats 2 810 455 o · marge principal 107 663 o (relecteur)

## Compteurs
contre-relecture cadrage 1/2 · relecture plan 0/3 · vagues sans progrès 0/2 · correctifs de fin 0/2

## Terminé quand
trois outils jouables au doigt puis au clavier dans l'essai navigateur · rideau et projecteur retrouvés après enregistrement et réouverture · fichier ActivInspire d'essai à rideau ouvert avec son rideau · captures 2x · relecture adversariale sans bloquant · fusionné dans main avec verifier.sh --e2e : OK

## Portes
ouvertes : — · passées : prérequis OH12 fusionné (dd1d7125, PR #102)

## Cadrage
37 décisions, 17 hypothèses (6 de niveau 1), 25 modules à réutiliser, 12 tâches estimées.
S1 rideau au doigt, rouvert · S2 rideau au clavier · S3 projecteur doigt+clavier, enregistré · S4 loupe doigt+clavier, non enregistrée · S5 fichier ActivInspire à rideau + CLI · S6 Présenter et laser.

## Rejeu OH7 sur main (b8c6d6ae, sans le lot)
Journal : ~/.cache/tmp/oh13-oh7-rejeu/journal.txt · captures ~/.cache/tmp/oh13-oh7-rejeu/captures
E1 : barre identique + `class-tools` (OH12). E2 : l'Aide contient « laser » (OH12) ; Rideau, Projecteur, Loupe absents. E3 à E7 : constats inchangés.

## Pièges trouvés
- verifier.sh lit `target/` en dur : CARGO_TARGET_DIR casse wasm-bindgen ; lien `target` -> ~/.cache/tmp/oh13-target (exclu par info/exclude).
- Prémisse démentie : propriétés rideau/projecteur présentes sur toutes les pages ActivInspire réelles ; seule la propriété 27 (outils de la page) décide (H1-1).
- Chantiers sur les mêmes fichiers : OH46 (class-tools, shortcuts, HelpPanel, App, commands.rs, FORMAT_LOTS, cli-essai), OG92 (commands.rs, api.ts, fake-core), OH74 (fake-core), OH73 (main.ts, rb.css, verifier.sh), OH14.
