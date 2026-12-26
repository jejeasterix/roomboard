# Cadrage — ot79-des-suite

**Demande** : l'enseignant jette un dé à cent faces, ajoute un bonus, choisit l'opération, ou fabrique un dé avec ses mots ou ses
images, sans quitter la fenêtre des dés ; un bouton donne le résultat sur la page. Jérôme, 25/12 : « Ajoute Le dé à cent faces,
les dés à images ou à mots, et les bonus du type « + 3 ». », puis « L'utilisateur choisit le type d'opération entre eux et un bouton
donné le résultat directement sur le Canva ». **Gabarit** : chantier. Base : `origin/main` @ `56ecc369`.

## Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Modèle | Un `Die` a un ou deux `DieSkin` (forme physique, faces, couleurs). Un résultat garde son `Die` : modifier ou supprimer un dé ne change pas un résultat déjà montré (les dés posés, au vieux dessin, se rangent). La physique ne connaît que `DieKind`. | OT76 #17 ; brief | oui |
| 2 | Cent faces | Deux dés à dix faces, « 00 » à « 90 » et « 0 » à « 9 », opposées de somme 9 ; 00 et 0 valent 100. Compte pour deux. Toucher l'un relance les deux. | brief 1 | oui |
| 3 | Deux cent faces ensemble | Chaque paire a ses couleurs (bleu nuit et blanc, violet, gris), sinon on ne sait pas quel dé va avec lequel. | hypothèse H1 | oui |
| 4 | Calcul | Module pur `chance/dice/reckon.ts`. Une seule opération, puis le bonus. « − » et « ÷ » : deux valeurs exactement, la plus grande d'abord. Reste : « 17 = 5 × 3 + 2 », bonus éteint. Aucune parenthèse n'est jamais utile : le bonus vient après. | brief 2, 8 | oui |
| 5 | Opération impossible | Bouton éteint, qui dit pourquoi quand on le touche. L'opération choisie est gardée : si le jet ne la permet plus, « + » sert, et elle revient quand il la permet. | brief 8 ; H2 | oui |
| 6 | Réponse cachée | Fenêtre et bandeau montrent « 4 × 3 = ? ». Le bouton écrit le calcul sur la page ; la fenêtre montre alors la réponse et le bandeau s'en va. **Renverse** le point 5 d'OT76 (total affiché seul) et « Poser sur la page ». | brief 9 | oui |
| 7 | Doublon | Même jet et même calcul, texte encore sur la page montrée : rien n'est écrit. Texte annulé ou effacé : le bouton l'écrit de nouveau. Opération ou bonus changés : c'est un autre calcul. | brief 9 | oui |
| 8 | Place du résultat | Partie visible de la page, hors barres, fenêtres, dés et objets de la page ; grand (9 % du petit côté de l'écran), réduit seulement faute de place. Si le panneau d'options prend la seule place, il se replie. Rien n'est choisi ensuite : l'outil en main reste. | brief 9 | oui |
| 9 | Mots et images | Jamais dans le calcul. Même bouton, nommé « Poser sur la page » sans calcul. Avec un calcul : le calcul, puis mots et images dessous. Une seule étape à annuler (`runAll`). | brief 6 ; H3 | oui |
| 10 | Mot | 20 caractères au plus, trois lignes au plus sur la face, taille réduite pour tenir. | brief 3 | oui |
| 11 | Image | Réduite à 512 px au plus, 300 Ko au plus ; l'original n'est pas gardé. | brief 5 | oui |
| 12 | Faces vides | 2, 3 ou 6 faces remplies. 2 ou 3 sont répétées en nombre égal ; 1, 4 ou 5 sont refusées avec une phrase. | brief 5 | oui |
| 13 | Où vivent les dés | IndexedDB de l'application, racine « dice » de `LibraryFiles`, sur le web **et** dans la coque : un dossier Documents demanderait une portée et du code Rust neufs, sans gain. 24 dés au plus. | brief 5 ; coffre 0263 | oui |
| 14 | Écriture sûre | Un dé = un seul fichier, images comprises ; modifier écrit un fichier neuf, puis retire l'ancien. Place pleine : l'ancien dé reste. | brief 5 | oui |
| 15 | Bibliothèque | « Mes ressources » et « Ressources partagées », rendues à 512 px par `renderThumbnail`. | brief 4 | oui |
| 16 | Bandeau | Sa vraie taille est mesurée avant le jet et sa place gardée libre, dés immobiles compris. Trois tailles ; la plus petite montre encore tout le calcul. Il ne cache plus un dé tant qu'une place existe. | brief, contexte | oui |
| 17 | Lisibilité | Dé à huit faces : gris clair, chiffres bleu nuit. Dé à quatre faces : pointe et chiffre plus grands. | brief, contexte | oui |

## Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `chance/dice/{kinds,look,shapes,mesh}.ts`, tests | oui | dés, couleurs, pointe du dé à quatre faces | V |
| `chance/dice/throw.ts`, `physics.ts` | non | formes seules ; `mille-*.test.ts` à garder verts | V |
| `chance/session.ts`, `chance/place.ts`, tests | oui | composition, bonus, opération ; pose du résultat | V |
| `platform/dice-3d.ts`, `platform/dice-three.ts` | oui | images par `DieSkin` | V |
| `platform/library-files.ts`, `app/library.ts` | oui | racine « dice » | V |
| `app/thumbnail.ts`, `app/workspace.ts` | oui | ressource rendue en grand | V |
| `ui/{DiceWindow,DieFace}.tsx`, `ui/dice-table.ts`, `ui/dice.css` | oui | fenêtre, bandeau, relance par dé | V |
| `ui/ClassWindow.tsx` | oui | la fenêtre reste dans l'écran quand son contenu grandit (`bindFit`, facultatif) | V |
| `ui/App.tsx`, `main.ts`, `ui/shortcuts.ts` | oui | montage, aide | V |
| `scripts/essais/oh15…`, `ot76…`, `scripts/verifier.sh` | oui | total remplacé par le bouton ; essai neuf | V |
| `crates/`, `apps/cli`, coque, format de fichier | non | textes et images ordinaires | V |

**Effets de bord** : total plus affiché seul (`DiceWindow.test.tsx`) ; `placeText` de la fenêtre des dés remplacé, celui des autres
appelants inchangé (`place.test.ts`) ; vignettes de la bibliothèque toujours à 128 px (`thumbnail.test.ts`).
**Chantiers en cours** : OT73 (PR 269 : `App.tsx`, `shortcuts.ts`, `verifier.sh`, `rb.css`).
**Termes cherchés** : `DieKind`, `dieFace`, `totalOf`, `data-dice-total`, `data-dice-place`, `placeText`, `LibraryRoot`, `renderThumbnail`, `pickFiles`, `runAll`, `idsInRect`.
**Modules à réutiliser ou à étendre** :
- hasard · `chance/random.ts` `rollDice` · réutiliser
- jet · `chance/dice/throw.ts` · réutiliser
- stockage · `platform/library-files.ts` `createIdbLibraryFiles` · étendre (racine)
- lecture d'une image · `platform/image-import.ts` `sniffImage`, `decodeImage` · réutiliser
- choix d'un fichier · `Workspace.pickFiles` · réutiliser
- rendu d'une ressource · `app/thumbnail.ts` `renderThumbnail` · étendre (taille)
- écriture en une étape · `Engine.runAll` · réutiliser
- avis avec « Annuler » · `ui/toast.ts` `showToast` · réutiliser
- dés gardés · nouveau module `app/my-dice.ts` : `my-backgrounds.ts` range un compagnon et une image en deux fichiers, donc pas d'écriture d'un seul coup.

## Hypothèses à revoir
Visibles : H1 couleurs par paire de cent faces ; H2 retour à « + » ; H3 libellé « Poser sur la page » sans calcul ; H4 refus d'un dé à
une seule face remplie. Autre : IndexedDB dans la coque.

## Scénarios d'acceptation
- S1 Cent faces : deux dés roulent, une valeur de 1 à 100, celle qu'on lit sur les dés ; toucher l'un relance les deux.
- S2 Bonus + 3 puis 0 ; les quatre opérations, reste compris ; la réponse n'apparaît qu'au bouton.
- S3 « Donner le résultat » écrit « 4 × 3 = 12 » en grand, sans rien recouvrir ; second appui : rien ; un seul Annuler l'enlève.
- S4 Fabriquer un dé à mots et un dé à images, recharger, les retrouver, modifier, copier, supprimer, annuler la suppression.
- S5 Jeter un mélange, tout poser, tout annuler d'un geste.

## Hors périmètre
Opérations différentes dans un même jet, échange de dés entre appareils, autre nombre de faces, règles de jeu.

## Portes immédiates
Aucune.
