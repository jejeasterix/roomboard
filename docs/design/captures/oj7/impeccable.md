# OJ7 : critique impeccable des captures APRES

Mode dégradé : le skill `impeccable critique` exige deux sous-agents isolés et une cible unique ; la critique a été faite en un seul contexte, sur les captures `apres-*-{bureau,ipad}.png` (2x, 1440x900 et 820x1180) et sur des mesures du DOM de l'app construite (script `~/.cache/tmp/oj7-captures/mesure.mjs`, hors dépôt). Le détecteur `impeccable detect` n'a tourné que sur les sources (`TimeWindow.tsx`, `PdfImportDialog.tsx`, `ObjectBar.tsx`, `rb.css`), pas sur une URL.

## Sortie brute utile

detect (sources) : `rb.css` lignes 943 et 947 : [overused-font] font-family: Inter (2 constats, ancien et hors périmètre OJ7). Rien sur TimeWindow, PdfImportDialog, ObjectBar.

Mesure DOM, 3 fenêtres (Minuteur, Minuteur, Horloge), bureau puis iPad :
- fenêtres 416x560 chacune, décalage en cascade de 32 px en x et en y (bureau : x 1008, 976, 944 ; y 88, 120, 152 ; iPad : x 388, 356, 324 ; y 204, 236, 268) ;
- icônes : 24 px, trait 1.5, viewBox `-0.25 -0.25 24 24` (demi-pixel de marge pour les traits fins), identiques sur les deux formats ;
- plus petite police dans les fenêtres : 13,33 px ;
- éléments de moins de 48 px : 6 `input` de 24x24 px (3 par fenêtre arrière, cases/boutons radio des réglages du minuteur), les `button` et `label` mesurés font tous 48 px au moins.

## Constats

Bloquant : aucun.

Majeur
- Cascade : seules 32 px de chaque fenêtre arrière dépassent (bande à droite et en haut). On ne voit d'elles que la poignée et le bouton de fermeture : ni l'onglet actif, ni le temps restant d'un minuteur en marche. Avec deux minuteurs, on ne sait pas lequel est lequel sans le ramener devant (voir `apres-fenetres-*.png`, les fenêtres arrière sont des cartes vides). Piste : montrer une ligne de titre ou le temps dans la bande visible, ou un décalage plus grand.
- Cascade : le bouton « fermer » de la fenêtre arrière est à 32 px de celui de la fenêtre avant, mais son agrandissement (coin bas droite) est couvert en partie par la fenêtre du dessus (bureau, coin vers 1900,910 sur la capture) ; cibles tactiles qui se touchent presque, risque de toucher la mauvaise fenêtre au doigt.
- Cascade, suite (placement côte à côte, captures 2x refaites) : sur bureau (1440x900) les trois fenêtres (minuteurs 07:00 et 03:00, horloge) se voient entières, côte à côte à 16 px, sans chevauchement entre elles ni sortie d'écran ; le constat est réglé. Sur iPad (820x1180) il ne tient pas deux fenêtres de 416 px côte à côte ni une seconde rangée (780 + 560 > 1180) : retour à la cascade, les deux minuteurs sont recouverts par l'horloge (seules les poignées et croix dépassent), la fenêtre de devant touche le bord droit ; tout reste dans l'écran, mais les minuteurs ne se distinguent pas.

Mineur
- Les 6 `input` de 24 px des fenêtres arrière : cibles sous 48 px au sens strict ; à confirmer qu'ils sont enveloppés par un `label` de 48 px (les labels mesurés le sont, aucun n'a été relevé en dessous), alors la cible effective est bonne.
- Icônes à 1,5 de trait en 24 px, vues à 2x : nettes sur les captures (barres d'outils, menu « … », bouton œil), y compris sur iPad ; rien à signaler. Le trait fin reste lisible mais peu contrasté sur le fond du menu « … ».
- Menu « … » après lecture : l'entrée « Montrer l'image d'origine » est la dernière du menu, sans séparateur avec les actions de mise en page ; elle est lisible (raccourci Alt+Maj+O visible) mais l'entrée est isolée de son effet (le texte posé sur la page).
- Carte « Pouvoir modifier » : détail « Une page scannée est lue pour en tirer le texte. » en 13-14 px gris sur fond lavande ; lisible, contraste correct à l'oeil, non mesuré.
- Page lue après reconnaissance (bureau) : texte posé plus petit que l'original à l'échelle, le bloc couvre le haut de la page ; la barre d'objet chevauche la première ligne du texte lu (bureau, `apres-lecture-bureau.png`).
- Avant/après `import` : la seconde question « Ce document semble scanné… » a disparu comme voulu (`avant-import-*.png` la montre) ; avant/après `lecture` : la double ligne a disparu (`avant-lecture-*.png`, texte dupliqué visible).

## Limites

Contraste non calculé, pas de passe tactile réelle (clics Playwright sur écran `hasTouch`), un seul contexte au lieu de deux évaluateurs isolés.

## OJ7-R (03/12) — deux minuteurs sur iPad, contour des solides ronds éclatés

Jugement des captures (skill `impeccable`, verbe `critique`, cible `apps/web`, mode « Operate » ; ni PRODUCT.md ni DESIGN.md dans le dépôt : charte `docs/design/charte.md` seule).

- **iPad 820** (`avant-r-fenetres-ipad.png` → `apres-fenetres-ipad.png`) : avant, la deuxième fenêtre recouvre la première ; on ne voit de celle-ci qu'une bande avec la poignée et « Fermer ». Après, les deux fenêtres tiennent entières, côte à côte, rétrécies à 386 points (minimum 384). « Remettre à zéro » passe sur deux lignes, lisible, sans débordement. Les deux temps se lisent d'un coup d'œil (visibilité de l'état : 1 → 3).
- **Repère** : « Minuteur 1 » et « Minuteur 2 » en tête, en 16 px, gras moyen, en gris foncé de la charte, entre la poignée et « Fermer ». Mots de tous les jours, et le nom suit l'onglet (« Chronomètre 2 »). La zone de saisie pour déplacer reste entière. Une seule fenêtre : tête sans titre, comme avant.
- **Bureau** (`avant-r-fenetres-bureau.png` → `apres-fenetres-bureau.png`) : la place ne change pas (côte à côte), le titre s'ajoute ; aucune régression visible.
- **Solides ronds éclatés** (`oj8/eclatee-sept-solides-avant-r-bureau.png` → `oj8/eclatee-sept-solides-bureau.png`) : avant, le flanc du cylindre et du cône et le bord des demi-sphères se fondaient dans l'ombrage. Après, un trait fin, de la couleur et de l'épaisseur des arêtes des solides plans, dessine le flanc. L'écart est discret (1 229 pixels changés sur la capture), mais net au zoom ; la cohérence avec les pièces planes est atteinte.
- **Reste à juger plus tard** : sur iPad, la fenêtre de gauche passe au-dessus du panneau d'options ouvert (comme avant ce lot). Pas de priorité P0/P1 dans ce lot.
