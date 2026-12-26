# État — ou33-geste-fluide

Statut : en cours
Gabarit : correctif
Objectif : Déplacer, tourner ou agrandir une forme reste fluide sur une page de 1 500 traits, sans changer un pixel au repos ni perdre un trait.
Avancement : 1/1 tâches terminées
Étage : 4 — depuis 2026-12-26 20:15   PR : #280
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ou33 (clone dédié)   Branche : feat/ou33-geste-fluide   Base : origin/main @ 381b52af
Branche principale locale au lancement : 381b52af

## Demande
Brief OU33, go de Jérôme du 26/12 : « Corrige d'abord ». Fusion dans `main` couverte ; aucune version publiée.

## Cause (mesurée)
Chaque image d'un geste repeint tous les éléments de la page (`drawScene`). L'essai « Image gardée pendant les gestes » (OS11, OS17), éteint,
l'évitait déjà ; il payait deux scènes entières au début du geste, et n'aidait pas pendant une vidéo.

## Décisions
1. L'image gardée est le défaut. « Diagnostic » l'éteint ; adresse `?essais=sans-gestes` ; l'ancien mot `gestes` est compris, sans effet.
2. Copie prise dès la première image du geste si la page et la vue n'ont pas bougé : une scène entière au début au lieu de deux.
3. À partir de 600 éléments sur la page (`KEEP_MIN`). En dessous, tout reste comme avant. Essayé à 300 d'abord : en 3840 × 2160 sans carte
   graphique, la copie y faisait perdre des images (31 → 27 par geste, plus longue attente 133 → 333 ms).
4. Un simple cadre de sélection au repos ne prend plus de copie en mémoire à sa première image.
5. Vidéo en lecture : ses boîtes sont repeintes dans la copie, par le code d'OS73 ; avant, chaque image de la vidéo jetait la copie.
6. Vue qui bouge, ou redessin demandé (objet 3D, tuile de PDF) : scène entière, pas de copie prise d'avance.

## Relu, sans contradiction
- Deux doigts (OT57, OT73), poignées, groupe, points d'une ligne : tous passent par `hidden` et le calque ; mêmes pixels dans l'essai.
- Lignes d'alignement (OT70) : dans le calque, peintes par-dessus la copie.
- Dés 3D : table à part au-dessus de la scène (`dice-table.ts`). Objet 3D qui tourne : `repaint` à chaque image.
- Rideau, projecteur, loupe : éléments de page au-dessus ; la loupe relit le document, pas la scène.
- Page web vivante : trou percé dans la copie comme dans la scène ; tout changement de trou demande un redessin.
- Trait d'une autre main, annulation : l'écriture jette la copie ; la suivante est reprise aussitôt.
- Changement de page, zoom : la clé de vue change, scène entière.
- Copie de reprise (OT34) : lit le document, jamais la scène.
- Écriture au stylet : aucun chemin partagé (`appendStrokes`, `drawLive` inchangés).

## Scénarios
S1 mêmes pixels à chaque pas, image gardée ou éteinte · S2 l'image sert à chaque geste · S3 vidéo qui avance pendant le geste · S4 réglage éteint :
aucune copie · S5 moins de 600 éléments : aucune copie. Essai `ou33-geste-image-navigateur.mjs`, tests `canvas2d-geste.test.ts`.

## Hors périmètre
- « Fond opaque » (éteint d'origine) change le lissage du texte : l'essai OS17 ne le voit pas, sa page n'a pas de texte.

## Relecture unique
Sur 3a24bd5e : 0 `blocker`, 0 `major`, 2 `minor`, corrigés : la gomme du stylet en Sélection prenait des copies pour rien ; textes restés à
l'ancien comportement. Aucun constat de simplification.

## Preuve
Mesures avant et après, essais et ce qui n'est pas vérifié : description de la PR #280.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-image-gardee-pendant-les-gestes.md`

```markdown
---
id: 2026-12-26-roomboard-image-gardee-pendant-les-gestes
type: decision
summary: "RoomBoard : pendant un geste d'édition, la page est gardée en image par défaut dès 600 éléments ; copie prise à la première image du geste, vidéo repeinte dans sa boîte ; le réglage de « Diagnostic » l'éteint (`?essais=sans-gestes`)."
created: 2026-12-26
status: actif
evidence: "apps/web/src/engine/render/canvas2d.ts (drawScene, KEEP_MIN) ; scripts/essais/ou33-geste-image-navigateur.mjs ; PR 280"
---

# RoomBoard : la page gardée en image pendant les gestes (OU33)

Renverse, pour ce seul réglage, [[2026-12-24-roomboard-essais-de-fluidite-eteints]]. Au PC, avec carte graphique, OS54 l'avait trouvé seul réglage au gain net. Choix pris par l'agent.

- **Cause** : chaque image d'un geste repeignait tous les éléments. 1 500 traits : 12 à 16 images par seconde au PC (OT38).
- **Seuil** : 600 éléments. En 3840 × 2160 sans carte graphique, la copie perd à 300 traits, fait jeu égal à 600, gagne à 1 500.
- **Début du geste** : une scène entière et une copie, au lieu de deux scènes et une copie. En rendu logiciel et en 3840 × 2160, la copie bloque encore plus de 100 ms, une fois.
- **Ce qui jette la copie** : écriture, vue qui bouge, taille, arrivée d'une image ou d'une tuile. Une vidéo y repeint sa boîte.
- **Non vérifié** : aucun écran interactif ; la latence d'un tel écran n'est pas réglée par ce lot.
```
