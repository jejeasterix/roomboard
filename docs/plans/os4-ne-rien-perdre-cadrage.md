# Cadrage — OS4, ne plus perdre de travail

Demande (Jérôme, 23/12/2026) : « Lance toutes les corrections, amélioration et suggestions que tu as proposées. Travail en
autonomie total je regarde quand tu auras fini. » Source des défauts : revue OR90 du 23/12/2026 (`main` @ `a822b372`, qui est
aussi la base de ce chantier). Gabarit : courte, 6 tâches.

## Décisions (prises par l'agent)

- D1 (H1, R1-1) : `yrs` 0.28.2 dans `Cargo.lock`, test de relecture après annulation.
- D2 (H2, W2-1) : la saisie ouverte est **écrite sans être fermée** (`checkpoint`), avant l'enregistrement, l'export PDF et le
  jugement « modifié » des fermetures. La fermer aurait envoyé la suite de la frappe aux raccourcis clavier. Pendant une
  composition IME, rien n'est écrit et la fermeture compte le document comme modifié ; de même pour un texte existant vidé (le
  cœur le supprimerait sous la zone ouverte), une commande refusée ou un cœur en panne (relecture).
- D3 (H3, W1-1, R8-3) : commande `save_document` de la coque ; logique dans `roomboard_shell::save`. Temporaire du même
  dossier, synchronisation, renommage. Lien symbolique : la cible réelle est écrite, le lien reste. La portée fs est contrôlée
  sur la cible réelle, avant toute écriture. Un fichier protégé en écriture reste refusé.
- D4 (H3, repli) : dossier sans droit de création, ou renommage refusé (fichier tenu par un autre programme sous Windows) :
  écriture sur place, l'ancien contenu gardé en mémoire et remis en cas d'échec. Un arrêt brutal pendant ce repli reste un
  risque. Même repli si les droits ne peuvent pas être recopiés (relecture). Limite du renommage : propriétaire, groupe,
  attributs étendus (étiquettes du Finder) et ACL propres au fichier ne sont pas repris.
- D5 (H4, W1-2) : le contrôleur expose l'écriture en cours (`writing()`). La fermeture de la fenêtre, de l'onglet et Cmd+Q
  l'attendent, puis relisent « modifié ». Navigateur : `beforeunload` retient la page. Titre : « enregistrement en cours ».
  Une seconde demande de fermeture pendant l'attente propose de fermer quand même (écriture sans fin sur un partage coupé).
- D6 (P1-1) : URL du téléchargement gardée 60 s.
- D7 (X1-4) : panique du cœur : boîte (une fois). Autre erreur non rattrapée : avis non modal (une fois). Bruit écarté :
  événements sans `Error` (ResizeObserver), `DOMException` (lecture média interrompue).
  La fenêtre d'annotation n'a pas ce filet : elle n'a ni avis ni boîte ; une panne y rend la sortie muette, donc l'avis d'encre
  non récupérée de la fenêtre principale.
- D8 (R7-1) : `save` et `save_parts` en `&self`. Après une panique pendant une commande, l'enregistrement reste impossible
  (emprunt exclusif perdu) : l'avis le dit.
- D9 (R8-4) : la CLI refuse comme la page (`missingOf`, `UNREAD_ASSETS_MESSAGE`, code 1), y compris un `AddImage` brut dont les
  octets manquent : la page ne pourrait pas réenregistrer ce fichier. Deux pas de `cli-essai.mjs` reçoivent une vraie image.
- D10 (W2-5, R8-7) : la réponse tardive est gardée. Elle remplace le document de l'onglet d'annotation ; s'il a été modifié
  entre-temps, elle s'ouvre dans un nouvel onglet. Une nouvelle entrée l'attend encore 5 s, puis refuse une fois avec un avis.
  Nouvel onglet refusé (12 ouverts) : l'encre est gardée pour l'essai suivant.

## Modules réutilisés

`missingOf` (page), `writeAtomic` de la CLI (patron), `originals::decode_name`, `createCommitGate`, `showNotice`, `ShellPort`.

## Scénarios

- S1 : glisser dans une case, annuler, enregistrer, rouvrir : l'objet est là.
- S2 : taper un texte (boîte, forme, case), Ctrl+S, taper encore : le fichier porte le texte, la frappe continue dans la zone.
- S3 : écriture en échec : l'ancien fichier est intact ; lien, dossier fermé, fichier hors portée, fichier protégé.
- S4 : fermeture pendant l'écriture : elle attend, sans question si tout est enregistré.
- S5 : panique ou erreur : un avis, une fois.
- S6 : CLI, image illisible : refus, fichier inchangé.
- S7 : réponse d'annotation après le délai : l'encre revient.

## Carte d'impact

Touché : cœur (`Cargo.lock`), pont Wasm, coque (`main.rs`, `roomboard-shell`), page (contrôleur, hôtes, moteur, outils Texte
et Tableau, espace de travail, annotation, `main.ts`), CLI. Non touché : formats, rendu, bibliothèque et fichiers typés (PDF,
profils), qui gardent l'écriture du plugin (hors liste).
