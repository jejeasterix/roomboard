# Cadrage — OT36, finitions des outils (C22 à C26, C28, tablette)

Demande : corriger sept petits défauts de la revue OS90, sans autre changement. Gabarit : courte.

| # | point | décision | source | réversible |
|---|---|---|---|---|
| 1 | C22 | « Tirer » et « Restants » lisent les noms tapés ; l'écriture reste à la sortie de la zone | `DrawWindow.tsx` | oui |
| 2 | C23 | droite, dessous, gauche, dessus, dans la page ; réduit (0,85 à 0,55) ; sinon dans la page par-dessus | hypothèse | oui |
| 3 | C24 | un instrument neuf est ramené dans la place libre entre les barres ; trop grand, centré | hypothèse | oui |
| 4 | C25 | PDF et tableaux importés (`openPdf`, `openBoard`) : retrait du « Sans titre » actif jamais touché ; annotation quittée sans encre : retirée. Un fond capturé ou un document écrit la garde. Cause PDF : `openPdf` ajoute un onglet sans jamais retirer celui du lancement (test rouge) | revue l.139 | oui |
| 5 | C26 | « ^2 », « ^3 » et « - » écrits « ² », « ³ », « − » dans l'étiquette ; le traceur les relit | `expr.rs:103-136` | oui |
| 6 | C28 | un glisser parti du vide pose au milieu du geste, taille fixe (pas de taille naturelle) ; Polygone inchangé (il trace déjà au glisser) | hypothèse | oui |
| 7 | 820 px | tirage limité à 360 px de large sous 900 px : il tient à côté du minuteur | mesure au navigateur | oui |

Scénarios : S1 taper des noms, « Tirer » actif. S2 diagramme d'un tableau au bord droit : dans la page. S3 équerre entière. S4 PDF importé : un seul onglet. S5 glisser « Fractions » : la barre est posée.

Hors périmètre : C21, C27, S2 à S4 (autres lots).
