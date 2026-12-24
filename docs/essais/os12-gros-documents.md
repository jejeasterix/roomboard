# Gros documents : mesures, et contrôle au PC (OS12, H16)

## Ce qui change
- Le `.roomboard` s'écrit et se lit un fichier à la fois dans le module Wasm (`ContainerWriter`, `ContainerReader`).
- La page l'envoie à la coque par morceaux de 8 Mio (`save_open`, `save_piece`, `save_commit`, `save_abandon`). La cible n'est remplacée
  qu'au dernier appel, comme avec `save_document`, gardé pour un fichier d'un seul morceau.
- Une écriture encore en cours 10 s après une demande de fermeture (fenêtre, Cmd+Q, onglet) fait paraître « Fermer quand même ? » sans second
  geste. Un morceau
  sans réponse pendant 2 min fait échouer l'enregistrement : l'utilisateur peut enregistrer ailleurs.
- Au-delà de 1,5 Go de vidéos, d'images et de PDF, l'enregistrement est refusé avant de commencer, avec la taille et le remède.

## Mesures (VM, 24/12/2026, Node 22 et Chromium sans carte graphique, fichiers de 50 Mo au hasard)

| contenu | avant : écriture | mémoire Wasm | après : écriture | mémoire Wasm | relecture, mémoire Wasm |
|---|---|---|---|---|---|
| 200 Mo | oui, page figée 4,9 s d'un bloc | 952 Mo | oui, blocs de 1 s au plus | 152 Mo | 352 Mo |
| 500 Mo | oui, page figée 12 s | 2 052 Mo | | | |
| 1 000 Mo | **arrêt du module** | 2 552 Mo | | | |
| 1 500 Mo | **arrêt du module** | 3 052 Mo | oui | 202 Mo | 1 702 Mo |
| 2 000 Mo (20 × 100) | | | oui | 402 Mo | 2 402 Mo |

La VM était chargée : les durées valent entre elles, pas en absolu. Ouverture dans Chromium par la page construite : 450 Mo en 10 s
(processus de la page à 1,7 Go au plus), 1 450 Mo en 30 s (4,7 Go au plus). D'où la borne : au-delà, un PC ordinaire ne rouvrirait pas
le document.

## Ce que la VM ne prouve pas
OS16 a vu sous Windows réel, à 453 Mo, un appel `save_document` sans réponse et une fenêtre qui ne se ferme plus. La cause n'est pas établie.
Hypothèse, lue dans Tauri 2.13.1 (`scripts/ipc-protocol.js`) : si WebView2 refuse un corps si gros, Tauri recommence en convertissant le
fichier en texte, ce qui échoue sans prévenir l'appelant. Des morceaux de 8 Mio évitent ce chemin, mais seul un essai au PC le montre.

## Contrôle au PC (Windows, application construite depuis `main`)
Dossier `C:\essai-os12`, avec 2 Go libres. Ne jamais prendre un original. Relever la mémoire dans le Gestionnaire des tâches (groupe RoomBoard).

| # | essai | geste | attendu | lu, date |
|---|---|---|---|---|
| G1 | Enregistrer 450 Mo | Nouveau tableau ; y inclure des vidéos (« Inclure dans le document », 50 Mo au plus chacune, toutes différentes) jusqu'à 450 Mo ; Ctrl+S, `C:\essai-os12\lourd.roomboard` | le titre dit « enregistrement en cours », puis plus ; aucun message ; noter la durée et la mémoire | |
| G2 | Rouvrir | Fermer RoomBoard, rouvrir `lourd.roomboard`, lire une vidéo | toutes les vidéos sont là ; noter la durée et la mémoire | |
| G3 | Remplacer | Un trait, Ctrl+S, pendant l'écriture ouvrir `C:\essai-os12` | un `.roomboard-…tmp` grossit ; `lourd.roomboard` ne change qu'à la fin ; aucun `.tmp` ensuite | |
| G4 | Fermer pendant l'écriture | Copier `lourd.roomboard` sur une clé USB lente, l'y ouvrir, un trait, Ctrl+S, croix aussitôt | écriture finie en moins de 10 s : la fenêtre se ferme ; sinon « Fermer quand même ? » paraît seul | |
| G5 | Répondre Non, puis Oui | Même geste que G4 : « Non », attendre ; recommencer : « Oui » | Non : la fenêtre reste ouverte et l'enregistrement continue. Oui : elle se ferme tout de suite, le fichier de la clé se rouvre tel qu'il était, aucun `.tmp` ne reste | |
| G6 | Clé retirée | Même geste, retirer la clé pendant l'écriture | un message d'échec, en 2 min au plus pendant l'envoi ; la toute fin (mise à l'abri sur le disque) n'a pas de délai, la fermeture reste possible ; « Enregistrer sous » vers `C:` passe | |
| G7 | Trop lourd | Ajouter des vidéos au-delà de 1,5 Go, Ctrl+S | « ce document est trop lourd (…) », aucun fichier touché ; après retrait d'une vidéo, Ctrl+S passe | |

Limite connue : si le fichier ne peut être remplacé que sur place (dossier sans droit de création, fichier tenu par un autre programme),
fermer de force pendant cette réécriture peut l'abîmer. Le cas existait avant (OS4, D4).
