# État — ot35-page-dabord

Statut : en cours
Gabarit : chantier
Objectif : À l'ouverture, l'enseignant voit toute la page, rien ne la couvre, et ce qui sert à écrire est près du stylo.
Avancement : 9/10 tâches terminées
Étage : 3 — depuis 2026-12-25 15:40
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot35   Branche : feat/ot35-page-dabord   Base : origin/main @ 5b5ea646
Cadrage : docs/plans/ot35-page-dabord-cadrage.md   Plan(s) : docs/plans/ot35-page-dabord-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Relecture unique
Deux zones (moteur, interface), tour 1 sur ca02388b : 1 `blocker` (onglets inactifs inaccessibles à 1280), 4 `major` (page défilée en pleine
largeur puis quittée ; 4:3 coupé en présentation ; rangée du trait dans une barre verticale, profil Simple élargi ; « Barre en bas » sans effet
sur un profil dont la barre n'est pas en haut), tous corrigés avec leur test ; les `minor` corrigés sauf un (encre éphémère qui pâlit pendant un trait de surligneur).

Tour 2 (dernier) sur c63d244d : 0 `blocker`, 1 `major` (rangée d'une barre verticale hors de l'écran), corrigé avec son test ; `minor` corrigés :
annuler un changement de mode recadre, place sous une barre verticale courte, double clic sur un onglet, focus clavier d'un onglet, avis à mi-hauteur.
`minor` consignés, non corrigés : encre éphémère plus pâle pendant un trait de surligneur ; page défilée en pleine largeur qui ne suit pas un
changement de fenêtre (déjà là avant OT35) ; à 820 px, éditeur de profils ouvert, deux boutons de la rangée passent sous le panneau.

## Pièges trouvés
- Chromium sans tête lancé par Playwright cache les barres de défilement (`--hide-scrollbars`) : `ignoreDefaultArgs` pour les voir.
- `position: sticky` sur l'onglet montré, dans une liste à peine plus large que lui, rend tous les autres inaccessibles.
- OT36 (PR 261) touche `App.tsx`, `engine.ts`, `workspace.ts`, `commun.mjs` : intégrer main après sa fusion.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-25-roomboard-page-dabord.md`

```markdown
---
id: 2026-12-25-roomboard-page-dabord
type: decision
summary: "RoomBoard montre la page paysage entière entre les barres ; la pleine largeur est au second appui sur « Ajuster la page » ; couleurs et épaisseurs vivent dans la rangée de la barre."
created: 2026-12-25
status: actif
evidence: "roomboard PR #262 ; docs/plans/ot35-page-dabord-cadrage.md"
---

# RoomBoard : la page d'abord (OT35, prise par l'agent sur la revue OS90)

- Page paysage entière dans la place libre entre les barres. Second appui sur « Ajuster la page » : pleine largeur avec ascenseur. Le portrait garde la pleine largeur (choix de Jérôme du 27/11).
- Quatre couleurs, la palette et trois épaisseurs sont dans la rangée de la barre (P19 renversée) ; le panneau ne les montre plus que pour un objet choisi.
- Le panneau d'options part replié. Il s'ouvre seul pour les réglages qui n'existent que là (maths, cadre, note, média, 3D, élastique).
- Le surligneur est un trait ordinaire, large et transparent : aucun format neuf, un RoomBoard 0.1.4 ouvre le fichier.
- Seule la barre d'outils montre sa poignée en permanence ; les autres au survol, au focus clavier et à l'appui long.
```

Chemin : `04_Pieges/2026-12-25-playwright-cache-les-barres-de-defilement.md`

```markdown
---
id: 2026-12-25-playwright-cache-les-barres-de-defilement
type: piege
summary: "Le Chromium sans tête de Playwright est lancé avec --hide-scrollbars : un essai ne voit jamais une barre de défilement épaisse."
created: 2026-12-25
status: actif
evidence: "roomboard PR #262 ; scripts/essais/ot35-page-dabord-navigateur.mjs"
---

# Playwright cache les barres de défilement

- Symptôme : une capture ne montre pas la barre épaisse que l'utilisateur voit.
- Cause : Playwright ajoute `--hide-scrollbars` en mode sans tête.
- Remède : `chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] })` dans l'essai qui les juge.
```

Chemin : `04_Pieges/2026-12-25-sticky-dans-une-liste-etroite.md`

```markdown
---
id: 2026-12-25-sticky-dans-une-liste-etroite
type: piege
summary: "position: sticky sur l'élément actif d'une liste à peine plus large que lui rend tous les autres inaccessibles."
created: 2026-12-25
status: actif
evidence: "roomboard PR #262 ; apps/web/src/ui/TabsBar.tsx"
---

# `sticky` sur l'onglet actif

- Symptôme : à 1280 px, l'onglet actif reste visible, mais il couvre tous les autres, même en faisant défiler.
- Cause : l'élément collant occupe presque toute la largeur de la liste.
- Remède : ne pas coller l'onglet ; faire défiler la liste jusqu'à lui quand il change, et seulement à ce moment.
```
