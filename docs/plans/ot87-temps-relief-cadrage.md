# OT87 — Le temps en relief et le chronomètre de coach

## 1. Demande et gabarit
Jérôme, 26/12 : « Le design des dés est magnifique, peux-tu utiliser ce style pour les autres outils ? », « Go pour les sept outils », puis « Go avec changements. Il faut aussi un chronomètre de coach sportif », puis « Ajoute aussi les séances par intervalles au chronomètre ». Ce lot : horloge, minuteur, chronomètre. Gabarit : courte. Aucune version publiée.

## 2. Décisions
| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | chronomètre | celui d'OH14 (`time/stopwatch.ts`, même onglet) ; la logique ne change pas, l'affichage passe aux centièmes ; plafond 99:59:59,90 inchangé (une 0.1.4 refuse au-delà) | brief, point 1 ; `fenetres-file.ts` | oui |
| D2 | boutons | deux boutons au boîtier, comme demandé : en haut Démarrer, Pause, Reprendre ; de côté Tour en marche, Remettre à zéro à l'arrêt. Remplace les trois boutons d'OH14 (#19). R remet toujours à zéro, même en marche | brief, « Gestes » | oui |
| D3 | bouton qui s'enfonce | le dessin bouge, pas la cible : un toucher au bord du bouton reste un appui | code (`click` perdu si la cible fuit le doigt) | oui |
| D4 | place des tours | toujours réservée, avant le premier tour : le bouton « Tour » ne bouge jamais sous le doigt | usage au bord du terrain | oui |
| D5 | plus rapide, plus lent | en toutes lettres, dès deux tours de temps différents ; à égalité, le premier | brief | oui |
| D6 | intervalles | module neuf sans DOM `time/intervals.ts` : une séance est une suite de phases, la place dans la suite se lit sur l'horloge, comme le chronomètre | brief ; patron `stopwatch.ts` | oui |
| D7 | dernier repos | pas de repos après le dernier effort d'une série : 20 s et 10 s huit fois durent 3 min 50 après la préparation | choix : on ne se repose pas pour finir | oui |
| D8 | boutons en intervalles | haut : Démarrer, Pause, Reprendre ; côté : Phase suivante en marche, Recommencer à l'arrêt. Mêmes touches : Espace, T, R | brief | oui |
| D9 | réglages | montrés tant que la séance n'est pas partie, cachés ensuite : tout l'écran sert à la phase ; « Recommencer » les ramène | lecture à cinq mètres | oui |
| D10 | son | trois signaux ajoutés au son de fin (`platform/chime.ts`) : bref aux trois dernières secondes, montant pour l'effort, grave et descendant pour le repos ; fin de séance : le son de fin. Case « Son » toujours visible | brief | oui |
| D11 | retard | au réveil, un seul signal, le dernier passé, et seulement s'il a moins d'une seconde | brief : « sans signaux en rafale » | oui |
| D12 | enregistrement | deux champs facultatifs de plus par fenêtre dans `fenetres.dat`, version 1 gardée : `intervals`, `hourglass`. Une 0.1.4 lit les champs qu'elle connaît. Un champ abîmé est écarté seul, la fenêtre reste | `parseSession` | oui |
| D13 | dessin | horloge et sablier en SVG ; boîtiers en CSS (dégradés, ombres). Ni `three`, ni filtre de flou | brief, point 4 ; `voie-technique.md` | oui |
| D14 | police du boîtier | unités de conteneur CSS (`cqw`, `cqh`), avec une taille fixe avant pour un moteur qui ne les lit pas | mesure de l'écran sans code | oui |
| D15 | coût | l'affichage ne se redessine que si son texte change ; rythme 70 ms pour que les centièmes vivent, un sur trois pendant qu'on écrit sur la page | brief, point 4 | oui |
| D16 | taille à l'ouverture | le chronomètre s'ouvre en 512 × 720, bornée à l'écran ; les autres gardent 416 × 560 | lecture de loin, réglages au doigt | oui |
| D17 | sablier | case « Montrer le sablier », éteinte au départ, gardée avec la fenêtre | brief, point 3 | oui |

## 3. Carte d'impact
| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `time/stopwatch.ts`, `time/intervals.ts` (neuf), `time/time-keys.ts` | oui | D1, D5, D6 | V |
| `app/time-session.ts`, `app/fenetres-file.ts` | oui | D6, D11, D12 | V |
| `platform/chime.ts` | oui | D10 | V |
| `ui/TimeWindow.tsx`, volets neufs `ui/Time*.tsx`, `ui/time.css`, `ui/rb.css` | oui | D2 à D4, D9, D13 à D17 | V |
| `ui/App.tsx` (`openTime`) | oui | D16 | V |
| `ui/shortcuts.ts`, `ui/tool-search.ts` | oui | Aide et recherche | V |
| `scripts/essais/oh14-le-temps-navigateur.mjs`, essai neuf d'OT87, `scripts/verifier.sh` | oui | essais | V |
| cœur Rust, CLI, PDF | non | `fenetres.dat` est lu côté page seulement | V |

Effets de bord : dixièmes devenus centièmes (`stopwatch.test.ts`), trois boutons devenus deux (`TimeWindow.test.tsx`), taille d'ouverture (`App.test.tsx`).
Chantiers en cours : PR 270 (OT79, dés) et 271 (OT85, barres) touchent `App.tsx`, `verifier.sh` : garder les deux à l'intégration. OT75 (Aide illustrée) n'est pas dans `main`.
Termes cherchés : stopwatch, TimeWindow, fenetres, data-watch, data-hand, chronomètre, formatElapsed.
Modules réutilisés : `stopwatch.ts` (étendre), `chime.ts` (étendre), `ToolWindow`, `RadioChoices`, `IconButton` (réutiliser). Neuf : `intervals.ts` ; `countdown.ts` ne sait compter qu'une durée.

## 4. Hypothèses à revoir
D7, D9, D16.

## 5. Décisions d'architecture
D6, D12 : ci-dessus.

## 6. Scénarios d'acceptation
- S1 Au doigt : bouton du haut, trois tours par le bouton de côté, arrêt : centièmes, tours, « Le plus rapide », « Le plus lent » ; remise à zéro.
- S2 Intervalles, 20 s et 10 s huit fois : phases dans l'ordre, signaux différents, « Répétition 3 sur 8 », « Terminé ».
- S3 Page ralentie quarante secondes : bonne phase, un signal au plus.
- S4 Enregistrer, rouvrir : tours, réglages et place dans la séance reviennent ; la 0.1.4 ouvre le fichier.
- S5 Horloge : aucun chiffre ne touche une graduation ; l'exercice marche comme avant. Minuteur : sablier éteint, puis montré.

## 7. Hors périmètre
Plusieurs chronomètres dans un boîtier ; dessin de l'Aide (OT75) ; les quatre autres outils.

## 8. Portes immédiates
Aucune.
