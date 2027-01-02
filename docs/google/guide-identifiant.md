# Google Drive dans RoomBoard : ce que Jérôme fait, une fois

Sources lues le 27/12/2026. Google change souvent ses écrans : les noms de menu peuvent différer.

## Coût

- API Drive, palier « Standard » : « Usage on this tier never produces charges on a Google Cloud bill. » (https://developers.google.com/workspace/drive/api/guides/limits). La même page annonce un palier « Scaled » payant au-delà d'une franchise à partir du 01/04/2027 : RoomBoard n'en a pas besoin, ne pas le demander.
- Compte de facturation : **aucune page lue ne dit qu'il est obligatoire, aucune ne dit qu'il est interdit de l'exiger.** La page des applications de bureau écrit « If prompted, enable billing » (https://developers.google.com/identity/protocols/oauth2/native-app). Si la console le demande : **arrêter là** et ne rien saisir.
- Aucun serveur, aucun hébergement payant : les données vont dans le Drive de chaque enseignant, sur son quota.

## Étapes

1. https://console.cloud.google.com : créer un projet « RoomBoard », sans organisation ni compte de facturation.
2. « API et services » → « Bibliothèque » → **Google Drive API** → Activer.
3. « Google Auth Platform » → « Branding » : nom « RoomBoard », adresse d'assistance, contact.
4. « Audience » : « Externe ». Rester d'abord en « Testing » et s'ajouter comme testeur.
5. « Data Access » : ajouter **la seule** portée `https://www.googleapis.com/auth/drive.file` (non sensible). Jamais `drive` ni `drive.readonly`.
6. « Clients » → « Créer un client » → type **Application de bureau**. Noter l'identifiant et le « secret » (pour une application de bureau, Google ne le traite pas comme un secret ; la documentation le dit facultatif à l'échange du jeton).
7. Ne rien mettre dans le dépôt. Construire avec les deux variables d'environnement :
   ```
   ROOMBOARD_GOOGLE_CLIENT_ID=...
   ROOMBOARD_GOOGLE_CLIENT_SECRET=...
   ```
   Sans la première, le bouton n'apparaît pas. `release.yml` et `build-desktop.yml` ne les passent pas aujourd'hui : **aucune version publiée ne contient la connexion**. Pour l'ajouter plus tard : deux « variables » du dépôt GitHub, passées en `env` à la construction Tauri.

## Testing, puis production

- « Testing » : 100 testeurs au plus, et l'accès expire après 7 jours (https://support.google.com/cloud/answer/15549945). Suffit pour l'essai, pas pour des enseignants.
- « Production » externe : Google exige une page d'accueil et une politique de confidentialité (« These links are required for all external production apps. », https://support.google.com/cloud/answer/15549049). Textes proposés : `page-accueil.md` et `confidentialite.md`.
- Domaine : « The homepage must be hosted on a verified domain you own » (https://support.google.com/cloud/answer/13464321). Google vérifie le **domaine principal possédé** (« top private domain »), pas un sous-domaine : pour une page sur `sub.example.com`, il demande de vérifier `example.com` (https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification, lue le 28/12/2026).
  - **GitHub Pages (`*.github.io`) : peu probable.** La page ci-dessus n'en parle pas. Un utilisateur dit avoir reçu « Domain not found » pour son adresse `github.io` pourtant vérifiée en « préfixe d'URL » (https://discuss.google.dev/t/google-oauth-domain-not-found-for-verified-github-pages-domain/404025, message du 13/10/2026, sans réponse). C'est un seul témoignage.
  - **Un sous-domaine d'un domaine déjà possédé évite la dépense** : on vérifie ce domaine dans Google Search Console, et la page peut rester hébergée par GitHub Pages avec ce sous-domaine comme adresse.
  - Sans aucun domaine possédé, en acheter un est **une dépense annuelle**, à décider par Jérôme.
- Sans « vérification de marque », l'écran de Google ne montre ni le nom ni le logo de l'application, seulement son domaine (même page). Avec la seule portée `drive.file`, pas d'audit de sécurité.

## Essai avec un vrai compte (reste à faire)

Sous Windows, puis macOS : connexion ; le jeton est dans le Gestionnaire d'identification (ou le Trousseau) sous `org.roomboard.app` ; dossier « RoomBoard » visible dans le Drive ; second poste (seuls réglages, profils et dés personnalisés suivent) ; même profil changé des deux côtés ; suppression d'un profil et d'un dé ; envoi manuel d'un tableau et de la sauvegarde complète ; coupure du réseau ; accès retiré sur https://myaccount.google.com/permissions ; déconnexion d'un poste partagé ; compte d'école ; réseau avec proxy.
