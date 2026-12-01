# Essai des cadres (OI68, T11)

Essai : `node scripts/essais/oi68-cadres-navigateur.mjs` (branché dans `verifier.sh --e2e`). État : vert, 110 lignes `ok —`, code 0 (bureau 1 280 px et iPad 820 px, 2x).

## Gestes au doigt et touches
| Geste au doigt | Touche |
|---|---|
| Outil Cadre : Outils de classe, « Cadre », glisser un rectangle | W |
| Cadre A4 portrait / paysage : options de l'outil Cadre | Entrée / Maj+Entrée |
| Choisir un cadre : toucher son nom ou son bord | — |
| Glisser un cadre par son nom (le contenu suit) | — |
| Renommer : « Renommer » dans la barre de l'élément, ou deux toucher sur le nom | Entrée sur le cadre choisi |
| Ordre des diapos | Ctrl+↑, Ctrl+↓ |
| Présenter les cadres : barre de l'élément ; glisser gauche/droite | Ctrl+Maj+Entrée ; flèches, Échap |

## Relevés
- S1 bureau et iPad : deux cadres dessinés, texte « Bonjour » posé en zone libre, trait coupé au bord (pixel hors du cadre = couleur de la page), glisser par le nom emporte 3 éléments (bureau et iPad), Ctrl+Z, deux vrais toucher sur le nom l'ouvrent (deux `touchscreen.tap` ; l'aide `doubleTouch` de gestes.mjs espace ses contacts de ~400 ms, trop pour l'application), refus du chevauchement avec le message attendu, renommer par la barre de l'élément.
- S1 clavier : W, Entrée, Maj+Entrée ; Ctrl+↑ monte Diapo 1 (elle devient Diapo 2), Ctrl+↓ la redescend (les noms suivent le rang : l'ordre se lit dans `data-frame-rects`, pas dans `data-frames`) ; Entrée sur le cadre choisi ouvre le nom.
- S2 : Mettre dans un cadre, Ctrl+Z/Y, Retirer, Ctrl+D, Suppr : verts.
- Après un A4 posé, l'outil repasse en Sélection (Maj+Entrée exige W de nouveau) : l'essai presse W.
- Texte iPad : l'ancien point tombait sous les options de l'outil Texte ; l'essai choisit désormais un point libre une fois l'outil pris (`elementFromPoint`).

## Résultats finaux
- S3 : export PDF relu : 2 pages, MediaBox 595,28 × 841,89 puis 841,89 × 595,28 ; texte de chaque page sans celui de l'autre, sur bureau et iPad (la vue est éloignée jusqu'à ce que les deux cadres y tiennent) ; « pages entières » : 1 page ; CLI : 2 pages, `--pages-entieres` : 1 page. Un rectangle posé hors des cadres fait dire à l'export « du contenu hors des cadres n'est pas exporté » (bureau et iPad) ; sur le web, l'avis est une boîte `alert` du navigateur (shell-web.ts), relevée dans `dialogs`.
- S4 : « Présenter les cadres » par le bouton de la barre de l'élément au doigt (bureau et iPad, plus de repli), glisser gauche, flèches, Échap ; chemin clavier Ctrl+Maj+Entrée (bureau).
- S5 : réouverture : cadres, noms, boîtes identiques ; fichier sans cadre : 1 page.
- Module Wasm principal : 1 538 148 o, marge 34 716 o (au-dessus de 32 768 o).
- Reste non joué : rien du plan.
- Défauts d'appli : aucun relevé. Note d'essai : `watchToasts` de commun.mjs lit `.rb-toast-text`, absent de l'interface actuelle (les bulles de `Toasts.tsx` portent `[data-toast-text]`) ; non corrigé, hors périmètre ; l'essai lit les refus dans `#etat` et les avis d'export dans les `alert`.
