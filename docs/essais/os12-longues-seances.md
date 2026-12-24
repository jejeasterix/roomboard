# Longues séances : mesures (OS12 ; revue OR90, E3-5, E3-6, E3-7, U3-4, W2-6)

Mesures sur la VM, 24/12/2026, Chromium sans tête et sans carte graphique, mémoire lue dans `/proc` (somme ou pic du processus nommé).

| point | cas | avant | après |
|---|---|---|---|
| E3-6, U3-4 | une heure de vidéo au débit visé (1,1 Go), gardée en morceaux | +1,1 Go dans le navigateur, puis +1,1 Go dans la page à « Arrêter » | coque : fichier provisoire, un morceau d'une seconde en mémoire ; navigateur : 1 Go au plus, sans la copie |
| E3-7 | « Retirer le fond » puis un trait, photo de 12, 24, 48, 99 Mpx (pic de la page) | 0,7, 0,9, 1,4, 2,4 Go | 0,7 et 0,9 Go ; refus au-delà de 25 Mpx, sans rien décoder |
| W2-6 | 30 photos de 12 Mpx décodées pour l'export en images | toutes ensemble : 1,5 Go | celles d'une page à la fois : 0,2 Go l'une après l'autre |
| E3-5 | processus graphique tué | page et encre effacées jusqu'au prochain geste, un trait neuf seul sur du vide | repeintes sans geste |

## Vidéo du tableau
- Coque : chaque seconde part par `save_piece` dans `videos/` du cache de l'application (`video_open`). « Arrêter » ouvre la boîte, puis
  `video_save` recopie la vidéo au chemin choisi, avec le remplacement sûr des documents. Un échec la garde : « Enregistrer la vidéo ».
- Disque plein ou muet : l'enregistrement s'arrête, le dit, et garde ce qui précède. Sans place pour une copie sur le même disque, la vidéo
  y est déplacée ; vers un autre disque, il en faut la taille.
- Navigateur : la barre prévient à 90 % d'un gigaoctet, puis la vidéo s'arrête seule et part au téléchargement. Au débit visé, cela fait
  près d'une heure ; un tableau qui change peu tient bien plus longtemps.
- Un réglage qui recharge la page demande d'abord, si une vidéo est en cours ou pas encore enregistrée.

## Non prouvé ici
- WebView2 et WKWebView : la perte de contexte et une heure réelle de vidéo restent à jouer sur le PC et le Mac.
- Quitter pendant la recopie d'une vidéo peut laisser un `.roomboard-….tmp` à côté du fichier choisi.
- Une vidéo provisoire laissée par un arrêt brutal est effacée au lancement suivant, sans être proposée.

## Laissé
L'export vectoriel garde deux copies des fichiers d'images compressés (JPEG, PNG) : quelques mégaoctets par photo, contre 50 décodée. Il
n'est pas repris.

## Contrôle au PC
| # | essai | geste | attendu | lu, date |
|---|---|---|---|---|
| V1 | Longue vidéo | Alt+Maj+E, écrire de temps en temps 30 min, Alt+Maj+E, choisir un fichier | la mémoire de RoomBoard ne monte pas avec la durée ; la vidéo se lit en entier | |
| V2 | Boîte annulée | Même geste, « Annuler » dans la boîte, puis « Enregistrer la vidéo » | la vidéo est toujours là et s'enregistre | |
| V3 | Écran perdu | Tableau rempli, `Win+Ctrl+Maj+B` (relance du pilote graphique) | le tableau revient entier sans geste | |
