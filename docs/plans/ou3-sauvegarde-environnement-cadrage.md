# OU3 — sauvegarde complète et restauration : cadrage

## 1. Demande
Un enseignant met tout son environnement dans une seule sauvegarde et le retrouve sur un autre poste, sans compte ni réseau. Gabarit : chantier.
Jérôme, 26/12/2026 : « Il faut un accès à Google drive et la possibilité de sauvegarder ses réglages, profils, ressources, tableaux, export, etc... » ; deux lots, « "Go" dans un premier temps » ; « je ne veux aucun frais pour moi ». Google Drive : OU4.

## 2. Décisions
| # | point | décision | source |
|---|---|---|---|
| 1 | format | Un `.rbbackup` : le conteneur RoomBoard (ZIP sans compression, `manifest.json` `format: roomboard`), `kind: environment`. Dedans, des `.rbprofile`, des `.rbitem` et leurs compagnons, des tableaux tels quels | brief 2 ; `platform/rbpack.ts` |
| 2 | pas de `.rbpack` emboîté | un paquet tient en mémoire et s'arrête à 256 Mio et 1 000 entrées ; ses fichiers (`.rbitem`, `.png`) sont repris tels quels | `ZIP_MAX_BYTES` |
| 3 | bombe ZIP | seules les entrées sans compression, sans chevauchement et sans octet perdu sont lues : une sauvegarde ne se déplie jamais plus grande que son fichier | brief 4 |
| 4 | mémoire | écriture par morceaux dans un `Blob`, lecture par tranches ; 4 Gio au plus (pas de ZIP64) | brief 6 |
| 5 | réglages gardés | choix de l'enseignant ; pas ce qui dépend de l'écran ou du matériel (place des barres, barre en bas, gomme à la paume) | brief 1 |
| 6 | même élément | contenu identique : « déjà là », rien n'est ajouté ; même nom, contenu différent : garder les deux (défaut) ou remplacer, par famille | brief 3 |
| 7 | réglages différents | non cochés par défaut : les cocher les remplace | brief 3 |
| 8 | arrêt au milieu | journal sur le poste : pendant l'ajout, tout se défait au lancement suivant ; après, tout se finit | brief 3 |
| 9 | tableaux et exports | l'enseignant les joint ; à la restauration, chacun s'enregistre où il veut | brief 2 |
| 10 | entrée | Réglages, section « Sauvegarde », et recherche des Outils de classe ; pas le menu ☰, déjà long, qui change tous les profils | OT35 |
| 11 | CLI | rien ne change : elle n'a pas d'environnement, et la table `FORMAT_LOTS` ne porte que les formats d'import (`formats.test.ts`) ; `.rbbackup` y est une extension inconnue | D15 |
| 12 | élément illisible | présent mais illisible (abîmé, version plus récente) : jamais emporté, nommé ; à la restauration, c'est un conflit, jamais un vide | relecture |

## 3. Carte d'impact
Touchés (lus) : `library-files.ts`, `my-backgrounds.ts`, `my-dice.ts`, `profile-store.ts`, `device-settings.ts`, `library.ts` (relire après une restauration), `png-encode.ts` (`crc32` en plusieurs fois), `main.ts`, `ui/{App,SettingsPanel,ClassToolsSheet,HelpPanel,shortcuts}`, `ui/help/pictures.ts`, `toolbar.ts` (deux actions), `src-tauri/main.rs` (`granted_file_size`), `verifier.sh`.
- Effets de bord : catalogue des barres, deux actions de plus (`profile-edit.test`) ; planche des outils inchangée hors recherche (`ClassToolsSheet.test`).
- Chantiers en cours : PR 133 et `oh46-formule`, intouchables ; aucun sur ces fichiers.
- Termes cherchés : `localStorage`, `indexedDB`, `setItem`, `roomboard.`, `lazyDb`, `app_*_dir`, `document_dir`.
- Modules réutilisés : `LibraryFiles`, `createProfileStore`, `profileToFile`/`profileFromText`, `crc32`, `safeLibraryPath`, `folderNameOf`, `probeImage`, `imageSource`, `sendPieces`, `ModalDialog`, `textTooDeep`. Nouveau : `platform/zip-stored.ts` (fflate tient tout en mémoire ; interface : `zipStored(entries)`, `openZipStored(source)`), `environment/`.

## 4. Hypothèses à revoir
H1 (visible) : la gomme à la paume et « Barre en bas » ne suivent pas l'enseignant. H2 : le dossier des ressources partagées n'est pas sauvegardé. H3 : un fichier étranger rangé à la main dans `Ressources` n'est pas pris. H4 : les dossiers vides de « Mes ressources » ne sont pas emportés.

## 5. Décision d'architecture
`EnvironmentPlace` (`list`, `read`, `write`, `remove` d'un élément) est la seule couche entre l'environnement et son lieu. Le poste en est une réalisation, la sauvegarde en est une lue seule. OU4 écrira la sienne ; ni réseau, ni compte, ni abstraction de plus. On restaure depuis un `EnvironmentSource` (`list`, `sizeOf`, `examine`) : contenu contrôlé d'où qu'il vienne.

## 6. Scénarios
S1 sauvegarder un environnement rempli, le restaurer dans un navigateur neuf : tout est là. S2 restaurer deux fois : « déjà là », rien ne double. S3 même nom, contenu différent : garder les deux, puis remplacer. S4 fichier abîmé, tronqué, plus récent, étranger : message, rien ne change. S5 page tuée au milieu : au lancement suivant, l'environnement d'avant. S6 500 Mo.

## 7. Hors périmètre
Google Drive et compte (OU4) ; sauvegarde automatique.
