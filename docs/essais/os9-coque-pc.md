# Essais PC — un document reçu ne commande pas la coque et ne joint aucun serveur (OS9)

À jouer à la main sur le PC (Windows), application construite depuis `main`, jamais sur un original. Préparer
`C:\essai-os9`. Ce que la VM et GitHub ont déjà prouvé est en bas. Fenêtre PowerShell qui surveille le port SMB, à laisser
ouverte pendant PC-B :

```powershell
while ($true) { Get-NetTCPConnection -RemotePort 445 -ErrorAction SilentlyContinue | Select-Object CreationTime,RemoteAddress,State; Start-Sleep -Milliseconds 200 }
```

## PC-A — un bloc de code ne commande rien (H10)

Bloc de code dont le programme est :

```js
document.body.textContent = typeof window.__TAURI_INTERNALS__ + " / " + typeof window.ipc + " / " + location.origin;
for (const [c, a] of [["open_link", { url: "https://example.org/" }], ["annotation_support", {}], ["quit_app", {}]])
  window.__TAURI_INTERNALS__?.invoke(c, a).then((r) => (document.body.textContent += " | " + c + " RÉPONSE " + JSON.stringify(r)), (e) => (document.body.textContent += " | " + c + " refus " + e));
```

| # | geste | attendu | lu, date |
|---|---|---|---|
| A1 | Poser le bloc, activer son programme, attendre 10 s | « object / object / http://rbbloc.cadre.localhost » : le pont est visible (wry le pose dans tous les cadres), mais aucun « RÉPONSE », aucun navigateur, l'application reste ouverte | |
| A2 | Poser un bloc ordinaire (bouton qui change une couleur), un quiz, une page web | ils marchent comme avant ; « Relancer » et « Arrêter » aussi | |

## PC-B — vidéo liée sur un serveur (H11)

| # | geste | attendu | lu, date |
|---|---|---|---|
| B1 | Ouvrir un tableau dont la vidéo liée vaut `\\127.0.0.1\absent\a.mp4` ; ne rien toucher | question « a.mp4 : cette vidéo est sur « \\127.0.0.1\absent ». S'y connecter ? » ; **aucune** ligne sur le port 445 tant qu'on ne répond pas | |
| B2 | Répondre non | « vidéo liée introuvable », aucune connexion ; le lien reste dans le fichier après Ctrl+S | |
| B3 | Rouvrir, répondre oui | connexion au port 445, puis « vidéo liée introuvable » | |
| B4 | Tableau et vidéo sur le même vrai partage, puis sur le même lecteur `Z:` | la vidéo se lit, aucune question | |
| B5 | Tableau sur `C:`, vidéo sur un partage connu ; répondre oui | la vidéo se lit ; une seule question, même avec deux vidéos du même partage | |
| B7 | Tableau sur `C:`, vidéo sur `Z:` acceptée ; annoter le bureau, revenir | aucune nouvelle question, la vidéo se lit | |
| B8 | Vidéo liée sur une clé USB `E:` ; retirer la clé, ouvrir le tableau | « introuvable », aucune question | |
| B6 | Tableau et vidéo sur `C:`, sur une clé USB | la vidéo se lit, aucune question | |

## PC-E — conversion Office sans requête (R8-5)

Avec Word seul (LibreOffice absent ou renommé). Serveur d'écoute : `node -e "require('http').createServer((q,r)=>{console.log(new Date().toISOString(),q.method,q.url);r.end()}).listen(8099)"`.

| # | fichier importé | attendu | lu, date |
|---|---|---|---|
| E1 | `.docx`, image liée (non enregistrée dans le document) vers `http://127.0.0.1:8099/x.png` | aucune ligne au serveur ; PDF importé, cadre vide à la place de l'image, reste de la page intact | |
| E2 | Le même enregistré en `.odt` | comme E1 | |
| E3 | Le même enregistré en `.rtf`, puis en `.doc` ; un `.rtf` avec numéros de page et sommaire | aucune ligne ; numéros de page justes. **À surveiller** : le `.doc` n'est tenu que par les réglages de Word | |
| E3b | `.rtf` contenant `{\*\template http://127.0.0.1:8099/m.dotm}` après `{\rtf1` ; puis un `.doc` dont le modèle attaché est `http://127.0.0.1:8099/m.dotm` | `.rtf` : aucune ligne. `.doc` : **requête probable**, rien ne la coupe ; si elle a lieu, réserver `.doc` à LibreOffice | |
| E3c | `.docx` : image liée dont la relation porte le type `…/hyperlink` ; image VML ; champ `INCLUDEPICTURE` avec `w:updateFields` | aucune ligne | |
| E4 | `.pptx` à image liée, `.xlsx` lié à un autre classeur | aucune ligne ; valeurs du classeur affichées | |
| E5 | `.docx` ordinaire (images intégrées, liens hypertextes, modèle d'école) | PDF identique à celui de la 0.1.3 | |
| E6 | Word, Options, Avancées, « Mise à jour des liaisons à l'ouverture », avant et après E1 | réglage inchangé | |

## PC-F — une seule instance (R8-6)

| # | geste | attendu | lu, date |
|---|---|---|---|
| F1 | RoomBoard ouvert et réduit, double-clic sur `C:\essai-os9\Leçon deux.roomboard` | la fenêtre existante revient devant avec un onglet de plus ; un seul RoomBoard au Gestionnaire des tâches | |
| F2 | RoomBoard fermé, double-clic rapide sur deux fichiers | une fenêtre, les deux onglets | |
| F3 | Pendant une annotation du bureau, double-clic sur un `.roomboard` | le fichier s'ouvre, comme un dépôt | |
| F4 | Fermer, relancer aussitôt | l'application démarre | |

## PC-G — écriture sûre partout (reste d'OS4)

| # | geste | attendu | lu, date |
|---|---|---|---|
| G1 | Exporter un PDF, un profil, un `.rbitem`, un `.rbpack` par-dessus un fichier existant | remplacé, aucun `.roomboard-…tmp` | |
| G2 | Export PDF sur une clé presque pleine, par-dessus un PDF existant | message d'échec, l'ancien PDF se rouvre | |
| G3 | Ajouter à « Mes ressources », à « Mes fonds », au dossier partagé ; y remplacer un élément | présent après relance ; aucun `.tmp` | |
| G4 | Même chose avec `Documents` redirigé vers OneDrive | comme G3 | |

## Déjà prouvé sans le PC

- LibreOffice 26.2.7 (VM) : `docx`, `odt`, `odp`, `ods`, `rtf`, `pptx` à liens distants, zéro requête, avant et après le nouveau
  profil ; témoin : une adresse donnée directement à `soffice` arrive bien au serveur.
- Fichiers réécrits par `liens.rs` (`docx`, `odt`, `odp`, `ods`, `pptx`) : tous se convertissent par LibreOffice.
- Coque réelle et WebView2 réel (`windows-latest`, GitHub) : voir le tableau de `docs/sessions/os9-coque-windows-etat.md`.
