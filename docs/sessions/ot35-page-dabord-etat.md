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
