# État — ot79-des-suite

Statut : en cours
Gabarit : chantier
Objectif : L'enseignant jette un dé à cent faces, choisit l'opération et le bonus, fabrique ses dés à mots ou à images, et donne le résultat sur la page par un bouton.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-26 04:44
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot79   Branche : feat/ot79-des-suite   Base : origin/main @ 56ecc369
Cadrage : docs/plans/ot79-des-suite-cadrage.md   Plan(s) : docs/plans/ot79-des-suite-PLAN.md   PR : 270

## Référence
Complète : CI de `main` verte (run 51880869085, `56ecc369`)

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Tâches
| id | état | preuve |
|----|------|--------|
| T1 dés, calcul, séance | terminée | `reckon.test`, `kinds.test` (200 000 jets), `session.test`, `mille-*.test` |
| T2 dés de l'enseignant | terminée | `my-dice.test`, `words.test`, `face-image.test` |
| T3 rendu | terminée | essai navigateur S1, S5 |
| T4 pose | terminée | `place.test` (vrai cœur compris), S3, S7 |
| T5 table et bandeau | terminée | `DiceWindow.test`, S6 |
| T6 fenêtre et éditeur | terminée | `DiceWindow.test` |
| T7 essais, captures | terminée | `ot79-des-suite-navigateur.mjs` S1 à S8 ; `~/rapports/ot79-oeil/` |

## Relecture unique
Deux zones, tour 1 : 5 `major` (objet qui dépasse de la vue, dé commencé perdu, bouton muet sur une autre page, SVG dans la coque,
résultat effacé) et 13 `minor`, tous corrigés. Tour 2 : aucun `blocker` ni `major` ; 7 `minor`, corrigés avec leurs tests.

## Pièges trouvés
- La fenêtre des dés doit rester sous 398 × 480 px, sinon deux dés et un tirage ne tiennent plus côte à côte (`oh15`, S7) ; vert sur la VM à 408, rouge sur GitHub, où la police élargit le tirage de 413 à 435 px.
- Choisir l'objet posé ouvre son panneau d'options, qui couvre la page : le résultat n'est pas choisi.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-des-operations-et-des-de-l-enseignant.md`

```markdown
---
id: 2026-12-26-roomboard-des-operations-et-des-de-l-enseignant
type: decision
summary: "RoomBoard OT79 : dé à cent faces fait de deux dés à dix faces, une seule opération par jet puis un bonus, réponse cachée jusqu'au bouton « Donner le résultat » qui écrit le calcul sur la page, dés à mots et à images gardés dans IndexedDB, coque comprise."
created: 2026-12-26
status: actif
evidence: "docs/plans/ot79-des-suite-cadrage.md ; apps/web/src/chance/dice/reckon.ts, apps/web/src/app/my-dice.ts, apps/web/src/chance/place.ts ; scripts/essais/ot79-des-suite-navigateur.mjs (S1 à S8)"
---

# RoomBoard : opérations, bonus et dés de l'enseignant (OT79)

Demande de Jérôme, 25/12/2026 : « Ajoute Le dé à cent faces, les dés à images ou à mots, et les bonus du type « + 3 ». », puis « L'utilisateur choisit le type d'opération entre eux et un bouton donné le résultat directement sur le Canva ». Les choix ci-dessous sont pris par l'agent.

- Le total n'est plus montré seul à l'arrêt : la fenêtre et le bandeau posent la question (« 4 × 3 = ? »). Renverse le point 5 d'OT76 et « Poser sur la page ».
- « − » et « ÷ » demandent deux nombres exactement, le plus grand d'abord. Reste : « 17 = 5 × 3 + 2 », bonus éteint. Le bonus vient après l'opération : aucune parenthèse n'est jamais utile.
- Le résultat se pose à une place libre, en grand ; rien n'est choisi ensuite, l'outil en main reste.
- Dés de l'enseignant : IndexedDB partout, coque comprise (un dossier Documents demanderait une portée et du code Rust neufs). Un dé est un seul fichier, images réduites comprises ; modifier écrit un fichier neuf, puis retire l'ancien. Un dé ne suit pas l'enseignant sur un autre appareil.
- Faces remplies : 2, 3 ou 6, pour garder des chances égales.
- Un `Die` a un ou deux `DieSkin` ; un résultat garde son `Die`, donc modifier un dé ne change pas un résultat montré.
```

Chemin : `04_Pieges/roomboard-idsinrect-exige-l-inclusion-entiere.md`

```markdown
---
id: roomboard-idsinrect-exige-l-inclusion-entiere
type: piege
summary: "RoomBoard : `CoreDocument.idsInRect` ne rend que les objets entièrement dans le rectangle ; chercher « ce qui touche l'écran » avec elle ignore tout objet qui dépasse. Parade : `elementIds` puis `bounds`."
created: 2026-12-26
status: actif
evidence: "crates/roomboard-core/src/query.rs:187 (`rect.contains`), test `ids_in_rect_requires_full_inclusion` ; relecture OT79 : résultat posé sur une image qui dépassait de la vue ; correctif apps/web/src/chance/place.ts, test au vrai cœur dans place.test.ts"
---

# `idsInRect` exige l'inclusion entière

**Piège.** `idsInRect(page, vue)` sert au cadre de sélection : un objet qui dépasse d'un pixel n'y est pas. Pour trouver une place libre, un objet à cheval sur le bord de l'écran était donc invisible, et recouvert. La doublure des tests rendait tous les objets : aucun test ne le voyait.

**Parade.** Lire `elementIds(page)`, puis garder ceux dont `bounds([id])` croise la vue. Environ 40 ms pour 1 500 objets, une fois par geste. Un test qui dépend de cette règle passe par le vrai cœur (`test-support/real-core.ts`).
```
