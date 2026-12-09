# Données de langue de la reconnaissance du texte (OI77)

Jeu `tessdata_fast` du projet Tesseract, licence Apache-2.0 (texte dans `LICENSE`).

- Dépôt : https://github.com/tesseract-ocr/tessdata_fast
- Commit : `87416418657359cb625c412a48b6e1d6d41c29bd`
- Fichiers : `fra.traineddata.gz`, `eng.traineddata.gz` (les `.traineddata` d'origine passés par `gzip -9`).

SHA-256 des fichiers non compressés (`gunzip -c fichier.gz | sha256sum`) :

| Langue | SHA-256 |
|---|---|
| fra | `ced037562e8c80c13122dece28dd477d399af80911a28791a66a63ac1e3445ca` |
| eng | `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2` |

Ces fichiers sont copiés tels quels sous `reconnaissance/` dans l'application construite (plugin `reconnaissanceAssets`
de `apps/web/vite.config.ts`) : aucun téléchargement à l'exécution.

## Ajouter une langue

1. Prendre `<code>.traineddata` du même commit (ou d'un commit relevé ici) dans `tessdata_fast`, noter son SHA-256.
2. `gzip -9 <code>.traineddata`, déposer `<code>.traineddata.gz` dans ce dossier.
3. L'ajouter à la table des langues (`apps/web/src/reconnaissance/langues.ts`), au tableau ci-dessus et aux tests.
