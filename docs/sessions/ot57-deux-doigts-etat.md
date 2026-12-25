# État — ot57-deux-doigts

Statut : en cours
Gabarit : chantier
Objectif : Un enseignant pose deux doigts sur un outil de maths et le manie, sans le choisir d'abord et sans que la page bouge.
Avancement : 8/8 tâches terminées
Étage : 4 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot57 (clone dédié)   Branche : feat/ot57-deux-doigts   Base : origin/main @ a8988199
Cadrage : docs/plans/ot57-deux-doigts-cadrage.md   Plan(s) : docs/plans/ot57-deux-doigts-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Relecture unique
Tour 1 sur 5a224b57 : 0 `blocker`, 2 `major` (case active de l'outil Tableau qui rendait le geste à la page ; aimant d'une zone quadrillée
ignoré à la pose), 5 `minor`. Tour 2 sur e6716cb9 : les sept fermés, 3 `minor` neufs, corrigés aussi. Rien d'ouvert.

## Pièges trouvés
- Prémisse du brief démentie : RoomBoard n'a aucun verrou d'objet, donc rien à protéger.
- Paume avec l'outil Solides : défaut reproduit dans le routeur (le geste allait à l'outil), corrigé. Fractions et monnaie basculaient déjà.
- Deux doigts donnent deux événements par image (note de coffre).

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-25-roomboard-deux-doigts-outils-de-maths.md`

```markdown
---
id: 2026-12-25-roomboard-deux-doigts-outils-de-maths
type: decision
summary: "RoomBoard : deux doigts manient tout outil de maths sans le choisir ; fractions et monnaie tournent et changent de taille, solides, droite et table changent de taille, la base dix se déplace seulement ; la page garde son zoom ailleurs."
created: 2026-12-25
status: actif
evidence: "docs/plans/ot57-deux-doigts-cadrage.md ; apps/web/src/engine/tools/object-pinch.ts ; scripts/essais/ot57-deux-doigts-navigateur.mjs"
---

# RoomBoard : les outils de maths se manient à deux doigts (OT57)

Demande de Jérôme, 25/12/2026 : « Étendre le geste à deux doigts partout ». Les règles ci-dessous sont prises par l'agent.

- Un seul chemin : le routeur dit qu'il y a deux doigts, `object-pinch.ts` dit si un outil de maths les prend. Il remplace le pincement du solide choisi (OH49, décision 6, renversée en partie).
- Un doigt touche l'objet, l'autre est à 48 px d'écran au plus de sa boîte. Sinon la page zoome.
- Un objet qui couvre les trois quarts de la vue dans les deux sens laisse le geste à la page. Main et espace tenu aussi.
- Base dix : déplacer seulement, sa taille est sa valeur. Droite et table : jamais de rotation.
- Aimant : il joue tant que le geste n'est qu'un déplacement ; après une rotation ou un changement de taille, plus rien n'accroche jusqu'à la fin du geste. Il joue aussi à la pose (`magnetBox`).
- Instruments : second doigt pris à 48 px du bord, dans les 150 ms du premier, jamais un stylet.
```

Chemin : `04_Pieges/roomboard-deux-doigts-arrivent-l-un-apres-l-autre.md`

```markdown
---
id: roomboard-deux-doigts-arrivent-l-un-apres-l-autre
type: piege
summary: "RoomBoard, geste à deux doigts : chaque doigt a son propre pointermove ; calculer à chaque événement crée un faux écartement entre les deux. Parade : garder les positions et calculer une fois par image et au relâché."
created: 2026-12-25
status: actif
evidence: "apps/web/src/engine/tools/object-pinch.ts (settle) ; essai ot57-deux-doigts-navigateur.mjs, partie aimant : billet déplacé resté hors de la grille"
---

# Deux doigts : un événement par doigt, un calcul par image

**Piège.** Deux doigts qui avancent ensemble donnent deux `pointermove` dans la même image. Entre les deux, l'écart change de quelques pixels. Une règle à mémoire (« a déjà changé de taille ») se déclenche alors à tort : l'aimant se coupait pendant un simple déplacement.

**Parade.** Garder les dernières positions, calculer dans `live()` (une fois par image) et au relâché.

**Piège voisin, essais.** `Input.dispatchTouchEvent` de type `touchEnd` lève les points de sa liste, pas ceux qui manquent ; et un second doigt posé après une pause réelle devient tardif (plus de 150 ms) sous charge : donner `timestamp`.
```
