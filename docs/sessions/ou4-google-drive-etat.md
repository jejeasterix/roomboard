# État — ou4-google-drive

Statut : en cours
Gabarit : chantier
Objectif : un enseignant qui se connecte à Google retrouve son environnement sur chaque poste, sans frais et sans rien changer pour qui ne se connecte pas.
Avancement : 5/5 tâches terminées
Étage : 4 — depuis 2026-12-27 01:09
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/ou4-google-drive   Branche : feat/ou4-google-drive   Base : origin/feat/ou3-sauvegarde-environnement @ d39b8dbc (PR 282 non fusionnée)
Cadrage : docs/plans/ou4-google-drive-cadrage.md   Plan : docs/plans/ou4-google-drive-PLAN.md

## Référence
Complète : CI de la PR 282 sur d39b8dbc (non rejouée : charge de la VM à 15-20 au lancement).

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Relectures
1 (adversariale et sécurité, sur 0ab69642) : 4 bloquants, 8 majeurs (certains communs). 2 (correctifs, sur 1b75c2c6) : 1 bloquant, 4 majeurs. Tous corrigés avec un essai ; le second tour de correctifs n'a pas été relu.

## Scénarios
S1 à S5 : essais automatiques (cloud/session.test.ts, review.test.ts, controller.test.ts) et captures ~/rapports/ou4-oeil/ (faux Drive). Aucun vrai compte.

## Pièges trouvés
- La coque simulée des essais refuse toute commande inconnue : une commande appelée au démarrage s'ajoute à `scripts/essais/coque-simulee.mjs`.
- `ot57-deux-doigts` (solide tourné d'un doigt) : course préexistante de l'essai (appui traité en plus de 500 ms = copie ; relâché avant l'orbite = rien). La base OU3 rougit pareil page ralentie. Essai corrigé ; pourquoi le rouge n'est tombé que sur cette branche : non expliqué (charge supposée).

## Hors périmètre et limites
- Limites d'OU3 non aggravées : certains réglages reviennent à la réouverture ; dossiers vides non gardés.
- Cookies et stockage des pages web cadrées : non retirés à la déconnexion (non vérifié).
- `originaux` tenu par Word : reste dans le cache jusqu'à 7 jours.

## Portes
ouvertes : essai avec un vrai compte (identifiant de Jérôme) · passées : —

## Notes du coffre à poser

Chemin : `02_Decisions/2026-12-27-roomboard-google-drive-un-fichier-par-element.md`

```markdown
---
id: 2026-12-27-roomboard-google-drive-un-fichier-par-element
type: decision
summary: RoomBoard synchronise avec Google Drive (drive.file, réseau dans la coque) un fichier par élément, jamais réécrit ; le neuf nomme celui qu'il remplace.
created: 2026-12-27
status: actif
evidence: apps/web/src/cloud/sync.ts (jejeasterix/roomboard, PR 283)
---
Décision prise par l'agent (OU4). Chaque élément de l'environnement part comme un conteneur `.rbbackup` d'un seul élément, relu et contrôlé par la couche d'OU3.
Aucun fichier n'est réécrit : un envoi crée un fichier qui nomme le remplacé (`of`), seul celui-là va à la corbeille. Deux fichiers vivants d'une même clé = conflit, les deux versions restent.
Une suppression est une marque ; l'autre poste demande avant de retirer. Seul `crates/roomboard-google` nomme des adresses (exception du contrôle hors ligne).
```

Chemin : `04_Pieges/ureq-native-tls-sans-fournisseur-echoue-en-https.md`

```markdown
---
id: ureq-native-tls-sans-fournisseur-echoue-en-https
type: piege
summary: ureq 3 avec la seule feature native-tls garde le fournisseur Rustls par défaut ; tout HTTPS échoue, et un faux serveur HTTP local ne le voit pas.
created: 2026-12-27
status: actif
evidence: crates/roomboard-google/tests/faux_google.rs, an_https_address_really_starts_a_tls_handshake
---
ureq 3.6 : `features = ["native-tls-no-default"]` ne suffit pas, il faut `TlsConfig::builder().provider(TlsProvider::NativeTls)`, sinon `Tls("uri scheme is https, provider Rustls requires feature: rustls")`.
Remède : le fournisseur explicite, et un essai qui ouvre une adresse `https://` locale et attend le premier octet du salut TLS (0x16).
```
