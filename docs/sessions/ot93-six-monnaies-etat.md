# État — ot93-six-monnaies

Statut : PR prête, non fusionnée (la 0.1.5 n'est pas publiée)
Gabarit : courte
Objectif : L'enseignant choisit une monnaie parmi sept et pose ses pièces et ses billets, la livre au vrai dessin et les cinq autres en dessin simplifié.
Avancement : 6/6 tâches terminées
Étage : 4 — depuis 2026-12-26 19:15
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ot93   Branche : feat/ot93-six-monnaies   Base : feat/ot91-monnaie-reelle @ 22720ebf et origin/main @ 381b52af
Cadrage : docs/plans/ot93-six-monnaies-cadrage.md   Plan(s) : dans le cadrage

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 1/2

## Scénarios et captures
S1 à S4 : `scripts/essais/ot93-monnaies-navigateur.mjs`, « OT93 : OK » à 1920 × 1080 et 1280 × 800. Captures : `~/rapports/ot93-oeil/` (VM).

## Poids
Billets en livres : 551 Ko (410 Ko compressés), un fichier à part, chargé au premier billet en livres, livré hors ligne. Dessins simplifiés et table : environ 10 Ko dans le programme principal.

## Relecture unique (tête e9ae618e)
Un `major` (la liste des monnaies perdait le focus à la première flèche) et un `minor` (ombre d'un groupe dans le trou d'une pièce) corrigés, chacun par un essai vu rouge puis vert. Ces correctifs n'ont pas eu de seconde relecture. Deux `minor` gardés, ci-dessous.

## Limites gardées
- Fenêtre d'annotation du bureau : l'outil Monnaie y part de l'euro, sans panneau pour en changer. La monnaie gardée n'y est pas envoyée, comme les autres réglages de cet outil.
- Deux tableaux ouverts : chacun garde sa monnaie ; le choix vaut pour les tableaux ouverts ensuite.

## Pièges trouvés
- L'album d'images de la Banque d'Angleterre mêle deux droits : les vues Charles III sont CC BY-NC-ND 2.0, les anciennes de 10 et 20 £ « tous droits réservés ».
- « ¥ » désigne le yuan et le yen : la monnaie s'écrit en lettres sur l'objet.

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-sept-monnaies.md`

```markdown
---
id: 2026-12-26-roomboard-sept-monnaies
type: decision
summary: "RoomBoard : sept monnaies ; vrai dessin pour l'euro et les billets de la Banque d'Angleterre (CC BY-NC-ND, tant que l'application est gratuite), dessin simplifié pour les pièces britanniques, le dollar, le yuan, la roupie, le rouble et le yen."
created: 2026-12-26
status: actif
evidence: "roomboard docs/etudes/ot93-regles-six-monnaies.md ; apps/web/src/engine/maths/currencies.ts"
---

# RoomBoard : sept monnaies

Jérôme, 2026-12-26 : « Go » à « vrai dessin pour la livre, dessin simplifié pour le dollar, le yuan, la roupie, le rouble et le yen ? ».

- Billets en livres : images officielles Charles III, déjà marquées « SPECIMEN », recopiées octet pour octet. Licence CC BY-NC-ND 2.0 : **si RoomBoard devient payant, les retirer ou obtenir un accord écrit de la Banque d'Angleterre.**
- Pièces britanniques simplifiées : The Royal Mint demande un accord écrit pour ses images, et son accord éducatif ne vise pas une application redistribuée dans un dépôt public.
- Les cinq autres : aucun élément du vrai dessin, billets « pour jouer ».
- La marque de l'objet (`JPY/coin/500`) dit la monnaie ; une monnaie inconnue n'est jamais comptée en euros.

Lien : [[2026-12-26-roomboard-monnaie-au-vrai-dessin]], [[roomboard-carte]]
```
