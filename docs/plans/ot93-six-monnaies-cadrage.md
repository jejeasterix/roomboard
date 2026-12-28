# Cadrage — OT93 : livre, dollar, yuan, roupie, rouble et yen

> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

## 1. Demande et gabarit
L'enseignant choisit une monnaie parmi sept et pose ses pièces et ses billets : la livre au vrai dessin, les cinq autres en dessin simplifié propre à RoomBoard. Gabarit : courte. Règles : `docs/etudes/ot93-regles-six-monnaies.md`.

## 2. Décisions
| # | Point | Décision | Source |
|---|---|---|---|
| D1 | Réglage de l'outil | la marque de l'objet à poser (`EUR/coin/100`) remplace `cents` : 1 yuan, 10 et 20 roupies existent en pièce et en billet | relevé du 26/12 |
| D2 | Choix de la monnaie | liste déroulante de 56 px en tête de la section, comme l'éditeur de profil ; nom et symbole ; une ligne dit si le dessin est vrai ou simplifié | brief point 2 ; `ProfileEditor.tsx` |
| D3 | Mémoire | seule la monnaie est gardée sur l'appareil (`roomboard.monnaie`) ; chaque séance repart de l'unité (1 €, 1 £…) | brief point 2 |
| D4 | Lecture | la marque donne la monnaie, le texte la valeur ; marque inconnue : pas de monnaie reconnue ; sans marque : euro d'avant OT91 seulement | brief point 6 |
| D5 | Total | RoomBoard n'affiche aucun total ; `readMoney` rend la monnaie avec la valeur | code lu |
| D6 | Billets en livres | images de la Banque d'Angleterre, octet pour octet, chargées à part de celles de l'euro | étude |
| D7 | Pièces en livres | dessin simplifié : droit de redistribution non établi | étude ; brief point 3 |
| D8 | Dessin simplifié | peint en aplats et en texte (`plain-money.ts`), jamais en image ; unité en lettres ; contour à 7 ou 12 côtés, vrai trou | brief point 4 |
| D9 | Objet simplifié modifié | recoloré, transparent, étiré ou retourné : forme simple avec sa valeur, comme l'euro | D5 d'OT91 |
| D10 | Impression | la règle de taille ne vise que les billets au vrai dessin (euro, livre) | étude |

## 3. Carte d'impact
Table `maths/currencies.ts` (neuve) ; `maths/money.ts`, `maths/kind.ts` ; `render/money-art.ts`, `plain-money.ts` (neuf), `money-notes.ts`, `image-cache.ts`, `relief.ts` (trou dans l'ombre) ; `app/pdf-export.ts` ; `engine.ts`, `board-session.ts`, `main.ts`, `device-settings.ts` ; `MathsOptions.tsx`, `shortcuts.ts`, `help/pictures.ts`, `HelpPanel.tsx`, `tool-search.ts` ; CLI (`formats.ts`, essai) ; notices. Cœur : inchangé, la marque accepte déjà toute monnaie.
Modules réutilisés : `money-mark.ts`, `ReliefFace` (contour réel), magasins d'images et `notePrintable` d'OT91, `rb-select`. Aucune dépendance.

## 4. Scénarios
- S1 : choisir chaque monnaie, poser ses valeurs extrêmes ; la marque et le texte disent monnaie et valeur ; recharger : la monnaie est gardée.
- S2 : billets en livres à l'écran et dans le PDF : fichiers intacts ; près de la taille réelle : dessin simple et avis.
- S3 : les cinq autres dans le PDF, à toute taille : dessin simplifié, « pour jouer », aucun avis.
- S4 : fichier avec une monnaie inconnue : affiché sans erreur, pas compté en euros ; anciens fichiers inchangés.

## 5. Tâches
T1 table et lecture · T2 dessin simplifié · T3 billets en livres, impression · T4 choix et mémoire · T5 Aide, recherche, notices, CLI · T6 essais navigateur et captures.

## 6. Hors périmètre
Pièces britanniques au vrai dessin (accord écrit de The Royal Mint), versos, conversion entre monnaies, total.
