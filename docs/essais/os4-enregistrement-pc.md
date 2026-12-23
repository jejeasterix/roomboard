# Essais de plateforme — enregistrer et fermer sans perte (OS4)

À jouer à la main sur le PC (Windows, application installée ou construite depuis `main`). La VM a prouvé la logique sous Linux
(tests de `roomboard_shell::save`, commande `save_document` par le canal de Tauri, essai navigateur
`os4-ne-rien-perdre-navigateur.mjs`) ; la crate de la coque se compile pour Windows, mais n'y a pas été jouée.

Préparer un dossier `C:\essai-os4` et une copie d'un tableau, `cours.roomboard`. Ne jamais prendre un original.

| # | essai | geste | attendu | lu, date |
|---|---|---|---|---|
| P1 | Enregistrer un fichier neuf | Nouveau tableau, un trait, Ctrl+S, `C:\essai-os4\Leçon 1.roomboard` | aucun message ; le fichier se rouvre avec le trait ; aucun `.roomboard-…tmp` dans le dossier | |
| P2 | Remplacer | Ouvrir `cours.roomboard`, un trait, Ctrl+S, fermer, rouvrir | le trait est là, aucun `.tmp` | |
| P3 | Disque plein | Clé USB presque pleine portant `cours.roomboard` ; l'ouvrir, ajouter une photo plus grosse que la place libre, Ctrl+S | « Enregistrement impossible : … », marque « • » gardée ; le fichier de la clé se rouvre tel qu'il était | |
| P4 | Clé retirée | Même clé, tableau lourd (vidéo intégrée), Ctrl+S, retirer la clé pendant l'écriture | message d'échec ; clé remise : l'ancien fichier se rouvre (un `.tmp` peut rester) | |
| P5 | Fichier tenu par un autre programme | `$f=[IO.File]::Open('C:\essai-os4\cours.roomboard','Open','Read','ReadWrite')` dans PowerShell, puis un trait et Ctrl+S, puis `$f.Close()` | l'enregistrement passe (repli sur place), aucun `.tmp` ; le fichier se rouvre avec le trait | |
| P6 | Fichier en lecture seule | `attrib +R C:\essai-os4\cours.roomboard`, un trait, Ctrl+S, puis `attrib -R` | message d'échec, fichier inchangé | |
| P7 | Dossier sans droit de création | `icacls C:\essai-os4 /deny "%USERNAME%:(WD)"` (cmd), un trait dans `cours.roomboard`, Ctrl+S, puis `icacls C:\essai-os4 /remove:d "%USERNAME%"` | l'enregistrement passe (repli sur place) | |
| P8 | Partage réseau et OneDrive | Ctrl+S sur un fichier d'un partage, puis d'un dossier OneDrive en cours de synchronisation | enregistré, relu, aucun `.tmp` | |
| P9 | Lien symbolique | `mklink lien.roomboard cours.roomboard` (cmd administrateur), ouvrir `lien.roomboard`, un trait, Ctrl+S | `cours.roomboard` porte le trait, `lien.roomboard` est toujours un lien | |
| P10 | Fermer pendant l'écriture | Tableau de 300 Mo ou plus (vidéo intégrée) déjà enregistré sur un support lent, un trait, Ctrl+S, Alt+F4 aussitôt | titre « enregistrement en cours », la fenêtre reste jusqu'à la fin puis se ferme sans question ; le fichier se rouvre avec le trait | |
| P11 | Texte en cours, croix de la fenêtre | Outil Texte, taper, cliquer la croix sans quitter la zone | la question « modifications non enregistrées » s'affiche | |
| P12 | Texte en cours, Ctrl+S | Taper « bonjour », Ctrl+S, taper « à tous », Échap, Ctrl+S, rouvrir | un seul texte « bonjour à tous » | |
| P13 | Annotation lourde | Bureau figé sur l'ENI 3840 × 2160, écrire, quitter l'annotation | l'encre est dans l'onglet d'annotation ; si « encre de l'annotation non récupérée » s'affiche, « encre de l'annotation récupérée » suit ; noter le délai | |

Sur iPad (Safari, `?fichiers=repli`) : Ctrl+S, attendre 5 s sur la question de Safari, accepter : le fichier téléchargé s'ouvre (P1-1).

Limite connue : le remplacement par renommage donne au fichier les droits (ACL) hérités de son dossier ; des droits
particuliers posés à la main sur le seul fichier ne sont pas repris.
