# État — ot33-reparations

Statut : clos
Gabarit : courte
Objectif : corriger les petits défauts visibles relevés par la revue OS90, sans autre changement.
Avancement : 6/6 tâches terminées
Étage : 4 — depuis 2026-12-25
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/ot33-reparations   Branche : feat/ot33-reparations   Base : origin/main @ 17589fb1
Cadrage : le brief OT33 (revue OS90, points C2, C3, C6, C16, C19, C21, C27, OK42, documents)   Plan : la table ci-dessous

## Référence
Complète (origin/main) : CI du run 51721904036 verte.

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Tâches
| id | dépend | fichiers touchés | qui | état | preuve |
|----|--------|------------------|-----|------|--------|
| T1 | — | ui/rb.css, ui/web.css (C2, C21, C27) | session | terminée | essai ot33 rouge sur main, vert ici |
| T2 | — | ui/rb.css, ui/ClassToolsSheet.tsx (C3) | session | terminée | idem |
| T3 | — | engine, keys, shortcuts, rb.css (C6) | session | terminée | tests unitaires et essai |
| T4 | — | ui/icons.ts (C16) | session | terminée | icons.test.ts |
| T5 | — | platform/import.ts (C19) | session | terminée | import.test.ts |
| T6 | — | oj83-detourage-mesure.mjs, documents (OK42) | session | terminée | essai ot33 |

## Choix tranchés seul
- C19 : une extension acceptée au contenu non reconnu reçoit un autre message (« abîmé »), pas la liste des formats.
- C3 : la boîte est bornée à la fenêtre seule (un premier essai plus serré cachait « Cadre » ; vu rouge en CI, retiré).
- C16 : icône dessinée `page-colored` ; `wallpaper` reste pour le fond de case et l'import de PDF.
- C27 : marge de la première section retirée (le repli est sur la rangée de la poignée), aucun résumé n'est coupé en plus.
- Document OS76 : son état dit déjà « terminé » sur main ; rien à changer.

## Relecture
1 majeur (Ctrl+A oubliait les cadres) corrigé avec son test ; mineurs corrigés. Reste, mineur : sur le web, la liste des formats annonce des formats Office refusés par cet hôte.

## Notes du coffre à poser
Chemin : 04_Pieges/roomboard-document-brut-sans-cadres.md
---
id: roomboard-document-brut-sans-cadres
type: piege
summary: RoomBoard, le document brut du cœur ignore les cadres ; toute sélection passe par frameAwareDoc (selectCtx.doc).
created: 2026-12-25
evidence: apps/web/src/engine/engine.ts (selectCtx, action select-all), test « OT33 : Ctrl+A prend aussi les cadres (diapos) » ; contrat OI68 de wasm-core.contract.test.ts
---
`doc.idsInRect`, `doc.hitTest` et `doc.bounds` ne voient pas les cadres (diapos). Ctrl+A écrit avec `doc` les oubliait,
sans test rouge : les tests ne posaient que des rectangles. Pour toute action sur « tout ce qui se sélectionne »,
passer par `selectCtx.doc` et tester avec un cadre.

## Terminé quand
relecture sans `blocker` ni `major` ouvert · suite complète verte · PR mergée · CI de la PR verte

## Portes
ouvertes : — · passées : —
