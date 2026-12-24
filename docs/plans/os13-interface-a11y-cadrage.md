# Cadrage — OS13 : interface et accessibilité (revue OR90)

Demande (brief OS13, Jérôme 23/12) : corriger U1-4, U1-5, U1-7 à U1-11, U2-1, U2-2, U2-4 à U2-9, U3-5 à U3-9.
Source : `~/rapports/or90-revue-annexes/zones/{U1,U2,U3}.md`. Dessin actuel gardé, aucune refonte.

Décisions (autonomes) :
- U1-4 : largeur de tampon par page (mode de la page), et non une largeur unique : une page portrait rendue à la largeur paysage coûterait environ 10 fois plus de pixels.
- U1-5 : le moteur annonce chaque écriture (`onWrite`), le cache invalide les pages du `Change` ; le temps mort OR91 reste.
- U2-1 : la feuille attend l'écriture ; onglet d'origine réactivé ; échec dit dans la feuille.
- U2-9 : pas de bouton « Fermer » ajouté aux Réglages (changement de dessin) ; Échap les ferme.
