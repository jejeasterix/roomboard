# Cadrage — OT91 : pièces et billets en euros au vrai dessin

## 1. Demande et gabarit
Un élève reconnaît les vraies pièces et les vrais billets en euros sur le tableau, dans le respect des règles de la BCE et de la Commission. Gabarit : courte. Règles lues : `docs/etudes/ot91-regles-monnaie-euro.md`.

## 2. Décisions
| # | Point | Décision | Source |
|---|---|---|---|
| D1 | Donnée | une forme par objet (disque ou rectangle), marque `look.money` = `EUR/coin/200` ; le cœur contrôle la forme de la marque, pas la liste des monnaies | brief point 5 (OT93 ajoute des monnaies) |
| D2 | Valeur | toujours écrite dans la forme : lecteur d'écran, comptage, version plus ancienne | brief point 5 |
| D3 | Billets | fichiers de la BCE octet pour octet, livrés avec l'application, jamais dans le tableau ; lus au premier billet | brief point 2 ; droit établi (étude) |
| D4 | Pièces | tracé vectoriel à plat, relevé sur les images de la BCE, calé pièce par pièce ; volume au bord seulement | brief point 4 |
| D5 | Objet modifié | couleur, texte, transparence ou tracé changés, billet étiré ou retourné : dessin simple (« specimen » doit rester opaque) | article 2, § 3, f |
| D6 | Impression | 75 % au plus ou 125 % au moins, sinon dessin simple et avis ; coupé : moins d'un tiers | article 2, § 3, a et d |
| D7 | Tailles | billets 3 unités par mm (46 % en A4, 66 % agrandi en A3) ; pièces 5 (4 avant) : lisibles à cinq mètres | choix de l'agent, captures |
| D8 | Texte du dessin simple | « 5 € spécimen » pour les billets neufs ; « pour jouer » reste lu sur les anciens | brief point 7 |

## 3. Carte d'impact
Cœur et pont : `element.rs`, `style.rs`, `roomboard-wasm/lib.rs`, `look.ts`, `wasm-core.ts`. Peinture : `relief.ts` (visage), `canvas2d.ts`, `money-art.ts`, `euro-coins.ts`, `money-notes.ts`, `image-cache.ts`. Exports : `pdf-export.ts`, `pdf-overlay*.ts`, `thumbnail.ts`, `pdf-convert.ts`. Outil : `maths/money.ts`. CLI, Aide, notices.
Modules réutilisés : volume et copies d'écran d'OT90, magasins d'images, assemblage du PDF. Aucune dépendance.

## 4. Scénarios
- S1 : poser les treize valeurs ; couleurs vraies ; une forme par objet.
- S2 : PDF ordinaire : billets au vrai dessin, fichiers intacts, aucun avis.
- S3 : billet proche de sa taille réelle : dessin simple dans le PDF, avis.
- S4 : ancien fichier : dessin gardé, valeurs reconnues.
- S5 : mille pièces : mesure avant et après, écriture par-dessus.

## 5. Hors périmètre
Autres monnaies (OT93), faces nationales, versos.
