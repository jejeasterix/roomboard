# Essais de fluidité : une visite sur un écran tactile interactif

Durée : 30 minutes. Il faut l'écran, son ordinateur et une version de RoomBoard qui porte « Essais de fluidité » : menu,
« Réglages », puis le bouton « Diagnostic » en bas (OT37, 25/12 ; avant, directement dans « Réglages »). Aucun de ces essais n'a été fait sur un tel écran : le PC et la VM n'en disent rien.

« Image gardée pendant les gestes » est allumée d'origine depuis OU33 (26/12/2026), sur les pages de 600 éléments et plus. Les autres
réglages sont éteints d'origine.

## Avant

1. Ouvrir « Réglages », puis « Diagnostic ». Noter la ligne du bas, « Dessin : … » (moteur, taille de la surface, affichage direct). La
   photographier. « SwiftShader » ou « Basic Render » : l'ordinateur dessine sans carte graphique.
2. Ouvrir un tableau chargé (un PDF, une photo, une page déjà écrite).
3. Écrire « Bonjour la classe » vite, tracer trois longs traits, surligner une ligne, déplacer une sélection, pincer.
   C'est la référence : noter ce qui traîne.

## Essayer, un seul réglage à la fois

Allumer, refaire les mêmes gestes, noter « mieux », « pareil » ou « pire », puis **éteindre** avant le suivant. Pour « Image gardée
pendant les gestes », l'inverse : ouvrir une page de 600 traits ou plus, éteindre, comparer, puis **rallumer**.

| réglage (section « Essais de fluidité ») | à regarder surtout | à signaler |
|---|---|---|
| Effacement limité au trait | retard pendant l'écriture | morceaux de trait qui restent à l'écran |
| Fond opaque | retard pendant l'écriture | écran noir, page web invisible |
| Surligneur peint transparent | surlignage | teinte différente de la référence |
| Image réduite à 1440p | retard partout | texte ou traits flous, gênants ou non |
| Plein écran | retard partout | barres du système revenues |
| Image gardée pendant les gestes | déplacer et sélectionner | à-coup au début du geste |
| Pointe tracée par Windows | la pointe colle-t-elle mieux | double pointe ; « sans effet » : noter |
| Trait en cours par WebGL2 | écriture | « repli Canvas 2D » : noter |

Les deux derniers rechargent la page : enregistrer d'abord.

Avec « Plein écran » allumé, quitter le plein écran pendant « Présenter » ne ferme pas la présentation : la fermer
ensuite (un second Échap).

## Ensuite

Allumer ensemble tous les réglages notés « mieux », refaire les gestes, et le dire. Rien n'est gardé : au prochain
démarrage, chaque réglage revient à son état d'origine. Dire lesquels allumer par défaut.

## Mesures au PC (PowerShell)

Le PC n'est pas un écran tactile interactif. Depuis un clone neuf de `main`, construit comme au § 1 de
`or91-latence-pc.md`, écran branché, sur secteur, aucune autre fenêtre active, souris immobile.

```powershell
$dist = "apps\web\dist"
$sortie = "$env:TEMP\os17-mesures"
New-Item -ItemType Directory -Force $sortie | Out-Null
$essais = @("", "sans-gestes", "effacement", "opaque", "surligneur", "reduite")
foreach ($passe in 1..5) { foreach ($n in 1500, 5000) { foreach ($e in $essais) {
  $nom = if ($e) { $e } else { "sans" }
  $opt = if ($e) { @("--essais", $e) } else { @() }
  node scripts/essais/or91-latence-banc.mjs --dist $dist --traits $n --navigateur msedge --fenetre --vue 1920x1080 --dpr 2 --gestes ecriture,glisser,bande,gomme,pincement --etiquette "$nom-$passe" --json "$sortie\$nom-$n-$passe.json" @opt
} } }
```

Sans écran 3840 × 2160 : `--vue 1920x1080 --dpr 1`, et le dire (« reduite » n'a alors aucun effet : la retirer).
Relever, par réglage et par nombre de traits, la médiane des cinq passes : `images.intervalle.p95`,
`images.part_sup_25ms`, `images.travail_par_image_ms.max`, `gestionnaires_ms.pointerup` (p95), `pose_premier_dessin_ms`.

Mêmes pixels avec et sans essai, sur la carte du PC :

```powershell
node scripts/essais/os17-essais-fluidite-navigateur.mjs
```

« sans » est ici l'application telle quelle, donc avec l'image gardée ; « sans-gestes » l'éteint. Avant OU33, c'était l'inverse (mot
« gestes »).
