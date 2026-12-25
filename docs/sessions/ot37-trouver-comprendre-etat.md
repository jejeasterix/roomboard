# État — ot37-trouver-comprendre

Statut : terminé
Gabarit : chantier
Objectif : Un enseignant trouve un outil sans connaître son nom, et tout ce qu'il lit lui parle.
Avancement : 12/12 tâches terminées
Étage : 4 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot37   Branche : feat/ot37-trouver-comprendre   Base : origin/main @ a8988199
Cadrage : docs/plans/ot37-trouver-comprendre-cadrage.md   Plan(s) : docs/plans/ot37-trouver-comprendre-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Pièges trouvés
- OT58 (PR à venir) tient `ClassToolsSheet`, `HelpPanel`, `import`, `shortcuts` : T10 et T11 attendent sa fusion.

## Relecture unique (tour 1, tête 311c4397 ; correctifs a8d04478)
- Trois `major`, corrigés : anciennes copies de Simple incomplètes ; cadrage D1 (barre à gauche, voulue) ; « Défaut » enfoncé pour un texte bleu.
- Laissés, à dire au rapport : Pot sur page vide avec aimant caché (`engine/`, OT57) ; copie personnelle du profil par défaut dans la coque qui garde « Profil » ; « √ » hors d'atteinte du doigt barre repliée ; libellés morts d'`engine/settings.ts` ; « Toutes les pages » d'un fond efface la grille cachée ; textes, notes et cadres calés seulement au déplacement.

## Relecture (tour 2, tête 7105269c)
- Aucun `blocker` ni `major` sur « Bloc de code », les mots et les deux derniers placements. Corrigé : la rangée ne peut plus rester masquée après « Remettre les barres à leur place ».
- Laissé (`minor`) : focus perdu si la rangée se masque pendant qu'elle a le focus clavier, éditeur de profil ouvert dans une fenêtre qu'on rétrécit.

## C20, mots changés
- « Crayon » → « Stylo » (Aide) ; « crayon du compas » → « mine du compas ».
- « Enregistrer le tableau en vidéo » et l'action `record` « Enregistrer » → « Filmer le tableau », bouton de départ « Filmer » (`shortcuts.ts:142`, `RecordBar.tsx:17`, `toolbar.ts:231`).
- « Largeur du contour » → « Épaisseur » (`option-choices.ts:29`) ; « Effacer le fond » → « Retirer le fond » (`OptionsPanel.tsx:98`).

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-25-roomboard-un-mot-par-chose.md`

```markdown
---
id: 2026-12-25-roomboard-un-mot-par-chose
type: decision
summary: "RoomBoard : un mot par chose, gardé par vocabulaire-interdit.json ; Stylo, Filmer le tableau, Épaisseur, Retirer le fond, Aimant."
created: 2026-12-25
status: actif
evidence: "apps/web/vocabulaire-interdit.json ; apps/web/src/vocabulaire.test.ts ; docs/plans/ot37-trouver-comprendre-cadrage.md (D15)"
---
« Enregistrer » dit garder le document ou la vidéo, jamais filmer. Le compas a une « mine », pas un crayon.
Les anciens mots font échouer la suite s'ils reviennent dans un texte visible. La recherche d'outil et l'Aide comprennent encore « crayon » et « enregistrer en vidéo ».
Renverse le nom « Enregistrer » d'OJ61. Décidé par l'ouvrier d'après la revue de l'interface (C20) ; à confirmer par Jérôme.
```

Chemin : `02_Decisions/2026-12-25-roomboard-aimant-separe-de-la-grille.md`

```markdown
---
id: 2026-12-25-roomboard-aimant-separe-de-la-grille
type: decision
summary: "RoomBoard : « Grille » ne change que grid.visible, « Aimant » que grid.snap ; une grille cachée reste dans la page et aimante."
created: 2026-12-25
status: actif
evidence: "apps/web/src/engine/engine.ts (toggleMagnet) ; apps/web/src/grid-edit.ts (HIDDEN_MAGNET_GRID) ; scripts/essais/ot37-trouver-comprendre-navigateur.mjs (S2)"
---
Demande de Jérôme : l'aimant agit sans grille visible, et la grille se montre sans aimanter.
Sur une page sans grille, l'aimant pose une grille de carreaux cachée. Un fond sans grille appliqué à « cette page » la garde ; « Toutes les pages » l'efface.
Renverse OG69 G4 et G5 pour ce bouton. Complète la décision 0337.
```

Chemin : `00_Journal/2026-12-25-roomboard-trouver-comprendre.md`

```markdown
---
id: 2026-12-25-roomboard-trouver-comprendre
type: journal
summary: "RoomBoard OT37 : profil Simple à neuf boutons, aimant séparé de la grille, texte réglé à un seul endroit, réglages en phrases, un mot par chose."
created: 2026-12-25
evidence: "docs/plans/ot37-trouver-comprendre-cadrage.md ; docs/sessions/ot37-trouver-comprendre-etat.md"
---
Lot 5 de la revue de l'interface, après OT58 (recherche d'outil et Aide). « Bloc de code » sort des outils de classe et s'ajoute depuis le profil.
Restent : le Pot sur une page vide avec l'aimant caché colore une case (moteur) ; « √ » hors d'atteinte du doigt quand la barre est repliée.
```
