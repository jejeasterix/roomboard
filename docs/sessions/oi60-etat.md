# État du chantier oi60 — barre Pages étroite

Étage : 3 — depuis 2026-11-30 18:02
Objectif : barre « Pages » plus étroite au premier lancement, réglages de taille en icônes seules, largeur réglable au doigt, à la souris et au clavier, gardée sur l'appareil.
Gabarit : courte (cadrage tranché par le brief OI60, choix ci-dessous)
Questions à Jérôme : —
Terminé quand : fusionné dans main avec `verifier.sh --e2e : OK`.

## Choix tranchés
1. Icônes seules (Paysage, Portrait, Écran 4:3, Infini ; Petites, Moyennes, Grandes) : libellé dans l'infobulle et le nom lu (décision 0294). [Jérôme]
2. Largeur : min 196 (4 icônes de 44 + 3 écarts de 4 + 8 de marge du segment), défaut 216 (vignette Moyennes de 176 + 40 de marge, et 4 cibles de 48 au doigt), max 480. [brief, règle tactile]
3. Poignée sur le bord intérieur, événements de pointeur, double-tap ou double-clic : défaut ; clavier : Tab, flèches par pas de 16, Maj+flèche par 64, Origine. Gardée dans les réglages de l'appareil (0301), jamais dans le fichier. [Jérôme ; 0301]
4. Les vignettes suivent la largeur : Petites, Moyennes, Grandes fixent la largeur maximale de la vignette ; elle rétrécit si la barre est plus étroite. Choisir une taille élargit la barre si elle est trop étroite pour elle (gabarit + 40 de marges de ligne : Grandes → 280 au défaut), jamais l'inverse, et la largeur est gardée dans le réglage ; Petites et Moyennes ne rétrécissent pas la barre.
6. Poignée : zone de prise de 28 px sur toute la hauteur (4 px de marge de l'îlot + 24 px vers l'extérieur), sans recouvrir le contenu ; trait visible fin. Un seul doigt pilote le glisser (filtre `pointerId`).
5. Aucun changement du cœur ni du format.
