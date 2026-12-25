# Copie de reprise : où, combien de temps, à quel prix (OT34)

## Où et combien de temps
| | Endroit | Preuve qu'une copie est abandonnée |
|---|---|---|
| Application de bureau | `reprise/<instance>/<numéro>/` dans les données locales : `%LOCALAPPDATA%\org.roomboard.app\` (Windows), `~/Library/Application Support/org.roomboard.app/` (macOS), `~/.local/share/org.roomboard.app/` (Linux) | le verrou de fichier `verrou` se prend : son processus est mort |
| Navigateur | IndexedDB, base `roomboard-reprise`, sur cet appareil | le verrou de page (Web Locks) se prend |

- Une copie disparaît quand le document est enregistré, quand il est fermé sans enregistrer, et quand l'enseignant touche « Supprimer ».
- « Plus tard » la garde jusqu'au lancement suivant. Elle est retirée au premier lancement qui suit **7 jours** sans écriture.
- Au plus **1 Go** par fenêtre, copies en attente comprises. Au-delà, RoomBoard le dit et ne copie pas ce document.
- Le fichier de l'enseignant n'est jamais écrit. Un document repris garde ce fichier pour « Enregistrer » seulement si sa taille et sa date n'ont
  pas changé depuis la dernière ouverture ou le dernier enregistrement.
- Médias d'abord, une seule fois chacun, puis le document, remplacé d'un coup : un arrêt pendant l'écriture laisse la copie d'avant.

## Ce que ça coûte (VM chargée, 25/12/2026, Chromium sans carte graphique, `scripts/essais/ot34-cout.mjs`)
La page n'est occupée que pendant l'encodage. Il part 1,5 s après le dernier changement (8 s au plus tard), jamais pendant un contact.

| Document | Encodage | Première copie | Copies suivantes |
|---|---|---|---|
| vide | 0,5 à 12 ms | 16 ms | 2 à 5 ms |
| normal (1 500 traits) | 34 à 56 ms | 81 ms | 53 ms |
| très chargé (10 000 traits) | 220 à 340 ms | 470 ms | 300 à 340 ms |
| 450 Mo de vidéos | 1 à 8 ms | 2,5 s, page libre | 9 à 11 ms |

Dans la vraie coque (Linux, affichage virtuel), 450 Mo : copie complète 6,2 s après le début du premier trait, puis 1,9 s, attente de 1,5 s
comprise ; aucune vidéo réécrite. Un document coûteux est copié moins souvent : écart de 50 fois la durée de l'encodage, et, si l'on écrit sans
pause, attente portée de 8 s à 200 fois cette durée.

## Contrôle au PC (Windows, application construite)
Documents fictifs seulement. Dossier `C:\essai-ot34`.

| # | Geste | Attendu | Lu, date |
|---|---|---|---|
| R1 | Trois traits, attendre 3 s, tuer `RoomBoard.exe` (Gestionnaire des tâches, « Fin de tâche »), relancer | « Reprendre votre travail ? », vignette ; « Reprendre » rend les traits, onglet « modifié » | |
| R2 | Même essai en coupant le courant du PC (ou arrêt forcé par le bouton) | même résultat | |
| R3 | Enregistrer `C:\essai-ot34\a.roomboard`, un trait, attendre 3 s, tuer, relancer, « Reprendre », Ctrl+S | aucune boîte, « Enregistré » ; `a.roomboard` porte le trait ; `%LOCALAPPDATA%\org.roomboard.app\reprise` ne garde que `verrou` et un dossier d'instance | |
| R4 | Comme R3, mais remplacer `a.roomboard` par un autre fichier avant de relancer | message « le fichier a changé » ; Ctrl+S demande où enregistrer ; `a.roomboard` intact | |
| R5 | Un trait, croix de la fenêtre | trois choix ; « Annuler » garde la fenêtre ; « Enregistrer » puis boîte annulée la garde aussi ; « Ne pas enregistrer » la ferme, `reprise` est vide | |
| R6 | Un trait, arrêter Windows sans fermer RoomBoard | au retour : reprise proposée, ou question avant l'arrêt ; jamais une perte muette | |
| R7 | Annotation du bureau, trois traits, attendre 3 s, tuer, relancer | « Annotation récupérée » proposée, les traits y sont | |
| R8 | Document de 450 Mo de vidéos, écrire au stylet pendant la première copie | aucun retard visible ; la copie grossit dans `reprise` | |
| R9 | Menu, « Derniers fichiers » : rouvrir ; supprimer un fichier puis le toucher ; retirer une clé USB puis toucher son fichier ; vider | ouvert ; dit et retiré ; dit et gardé ; liste vide | |
| R10 | Second lancement pendant que RoomBoard est ouvert et modifié | la première fenêtre revient, aucune reprise proposée | |
