# État — ou3-sauvegarde-environnement

Statut : clos — porte de fin en attente
Gabarit : chantier
Objectif : Un enseignant met tout son environnement dans une seule sauvegarde, et le retrouve sur un autre poste, sans compte ni réseau.
Avancement : 7/7 tâches terminées
Étage : 4 — depuis 2026-12-26 22:02
Questions à Jérôme : —
Worktree : /home/adminjd/taches/ou3   Branche : feat/ou3-sauvegarde-environnement   Base : origin/main @ 381b52af
PR : 282, prête, à fusionner après la publication de la version 0.1.5 seulement
Cadrage : docs/plans/ou3-sauvegarde-environnement-cadrage.md   Plan(s) : docs/plans/ou3-sauvegarde-environnement-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Scénarios et captures
S1 à S5 et S7 : `scripts/essais/ou3-sauvegarde-navigateur.mjs`, verts sur la VM. S6 (`--gros 500`) : 500 Mo sauvegardés en 12 s, examinés en 4 s,
restaurés en 8 s ; tas de la page 158 Mo au plus (Chromium). Captures : `~/rapports/ou3-oeil/` (VM).

## Relecture unique
Tour 1 : 3 `blocker` (dossier d'ici effacé si la casse diffère, nom joint trop long perdu, sauvegarde qui ne se rouvre pas), 6 `major`, 8 `minor`.
Tour 2, sur les correctifs : 3 `major` (journal rejoué après un échec partiel), 6 `minor`. Tous corrigés, un test chacun, rouge puis vert.
Reste connu : sur le web, deux dossiers que seule la casse distingue (`Maths`, `maths`) avec une ressource du même nom : restaurée sur le même
poste, l'une des deux est proposée à l'ajout au lieu de « déjà là ».

## Hors périmètre
- Un profil enregistré dans une fenêtre restée ouverte écrase la liste écrite par une autre (d'avant OU3) ; seule la restauration prévient les autres fenêtres.

## Pièges trouvés
- `IDBTransaction.oncomplete` redéfini deux fois sans `configurable` lève : l'arrêt simulé de S5 devenait un échec, et la restauration se défaisait pendant la mesure.
- Une boîte dont le bouton focalisé se grise perd le focus : Échap ne ferme plus. `keepFocus` le ramène.
- Chromium lancé sans langue réglée ne lit pas un fichier au chemin accentué donné par Playwright : le donner par son contenu.

## Portes
ouvertes : — · passées : —

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-26-roomboard-sauvegarde-environnement.md`

```markdown
---
id: 2026-12-26-roomboard-sauvegarde-environnement
type: decision
summary: "RoomBoard OU3 : tout l'environnement d'un enseignant dans un seul .rbbackup (conteneur ZIP sans compression, kind environment), restauré par ajout ; un journal sur le poste défait ou termine une restauration arrêtée ; la couche EnvironmentPlace attend Google Drive (OU4)."
created: 2026-12-26
status: actif
evidence: "docs/plans/ou3-sauvegarde-environnement-cadrage.md ; apps/web/src/environment/{inventory,place,backup-file,restore}.ts ; scripts/essais/ou3-sauvegarde-navigateur.mjs (S1 à S7, --gros 500)"
---

# RoomBoard : sauvegarde et restauration de l'environnement (OU3)

Demande de Jérôme, 26/12/2026 : « Il faut un accès à Google drive et la possibilité de sauvegarder ses réglages, profils, ressources, tableaux, export, etc... » ; « "Go" dans un premier temps, le "compte Roomboard" pourrait arriver dans le futur » ; « je ne veux aucun frais pour moi ». Les choix ci-dessous sont pris par l'agent.

- Un `.rbbackup` contient des `.rbprofile`, des `.rbitem` et leurs compagnons, les fonds, les dés, et les tableaux joints. Pas de `.rbpack` emboîté : il tient en mémoire et s'arrête à 256 Mio.
- Sans compression et bout à bout, exprès : rien ne se déplie, aucune bombe possible, lecture par tranches. 4 Go au plus.
- Restent sur le poste : place des barres, « Barre en bas », gomme à la paume, dossier partagé, copies de reprise, derniers fichiers, secret d'installation. `inventory.test.ts` échoue pour une donnée neuve non classée.
- Même contenu : « déjà là ». Même nom, autre contenu : garder les deux par défaut. Réglages différents : non cochés.
- Un élément d'ici illisible (abîmé, version plus récente) compte comme présent : jamais écrasé sans accord.
- Entrée dans les Réglages et la recherche d'outils, pas dans le menu ☰, déjà long.
```

Chemin : `04_Pieges/journal-rejoue-efface-le-travail-suivant.md`

```markdown
---
id: journal-rejoue-efface-le-travail-suivant
type: piege
summary: "Un journal de reprise gardé tel quel après un échec partiel, puis rejoué plus tard, efface ce que l'utilisateur a créé entre-temps. Parade : retirer du journal chaque pas fait, tout de suite."
created: 2026-12-26
status: actif
evidence: "RoomBoard OU3, apps/web/src/environment/restore.ts (undo, finish) ; tests M1, N2 et N3 de apps/web/src/environment/backup.test.ts, rouges puis verts"
---

# Un journal rejoué efface le travail fait depuis

**Piège.** Une restauration tient un journal : liste à défaire, ou étapes à finir. Un fichier tenu par un autre programme arrête la reprise, le journal reste. L'utilisateur continue, et réutilise un nom libéré. Au lancement suivant, le journal entier est rejoué : la ressource neuve est retirée, ou prise pour le remplaçant ; la liste des profils gardée dans le journal écrase le profil créé depuis. Un essai qui tue la page à chaque écriture ne le voit pas : il ne crée rien entre l'arrêt et la reprise.

**Parade.** Chaque pas fait sort du journal aussitôt. Une étape en deux temps (écrire, puis retirer la copie) note son premier temps. Tester : échec partiel, travail de l'utilisateur, puis reprise.

**Même chantier.** Sous Windows et macOS, `maths` et `Maths` sont le même dossier : comparer les chemins en NFC et en minuscules avant de retirer un dossier « neuf ».
```
