# État — ou3-sauvegarde-environnement

Statut : en cours
Gabarit : chantier
Objectif : Un enseignant met tout son environnement dans une seule sauvegarde, et le retrouve sur un autre poste, sans compte ni réseau.
Avancement : 7/7 tâches terminées
Étage : 3 — depuis 2026-12-26 21:20
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ou3   Branche : feat/ou3-sauvegarde-environnement   Base : origin/main @ 381b52af
Cadrage : docs/plans/ou3-sauvegarde-environnement-cadrage.md   Plan(s) : docs/plans/ou3-sauvegarde-environnement-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 0/2

## Scénarios et captures
S1 à S5 et S7 : `scripts/essais/ou3-sauvegarde-navigateur.mjs`, verts sur la VM. S6 (`--gros 500`) : 500 Mo sauvegardés en 12 s, examinés en 4 s,
restaurés en 8 s ; tas de la page 158 Mo au plus (Chromium). Captures : `~/rapports/ou3-oeil/` (VM).

## Pièges trouvés
- Une boîte dont le bouton focalisé se grise perd le focus : Échap ne ferme plus. `keepFocus` le ramène.
- Chromium lancé sans langue réglée ne lit pas un fichier au chemin accentué donné par Playwright : le donner par son contenu.

## Portes
ouvertes : — · passées : —
