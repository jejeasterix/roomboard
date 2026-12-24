# État — os9-coque-windows

Statut : en cours
Gabarit : courte
Objectif : un document reçu ne peut ni commander la coque Windows ni joindre un serveur sans geste de l'utilisateur.
Avancement : 6/6 tâches terminées
Étage : 4 — depuis 2026-12-24 01:55
Questions à Jérôme : —
Worktree : /home/adminjd/projets/roomboard-wt/os9-coque-windows   Branche : feat/os9-coque-windows   Base : origin/main @ 6bc925f2
Cadrage : docs/plans/os9-coque-windows-cadrage.md   Plan : docs/plans/os9-coque-windows-PLAN.md

## Compteurs
vagues sans progrès 0/2 · correctifs de fin 2/2

## Tâches
| id | état | preuve |
|----|------|--------|
| T1 H11 | terminée | `media_path::tests`, `remembered_media_root…`, vitest « OS9 (H11) » (rouges correctif neutralisé, verts ensuite) ; coque réelle sous Windows |
| T2 H10 | terminée | test Tauri sous Windows (`rbbloc.localhost` obéi, `rbbloc.cadre.localhost` refusé) ; WebView2 réel |
| T3 R8-5 | terminée en partie | `liens::tests` ; 5 documents réécrits, convertis par LibreOffice ; Word non essayé ; `.doc` et `.rtf` : réglages de Word seuls |
| T4 R8-6 | terminée | `second_launch_opens_its_files…` ; deux lancements réels sous Windows |
| T5 reste OS4 | terminée | `own_folders…`, vitest « toute écriture passe par save_document » ; bibliothèque écrite par la coque réelle |
| T6 fiche PC | terminée | `docs/essais/os9-coque-pc.md` |

## Essai réel sous Windows (GitHub, windows-latest, 24/12/2026, run 51476422031, branche jetable)
Coque construite depuis cette branche, pilotée par le port de WebView2. Le compte `Get-NetTCPConnection` vise le port 445.

| essai | lu |
|---|---|
| H11, `\\127.0.0.1\absent\a.mp4`, sans geste | code `server` en 15 ms, 0 connexion |
| H11, témoin, geste donné | 1 connexion pendant l'appel, compte de la session présenté (`Get-SmbConnection`) |
| H10, depuis le cadre servi sous `rbbloc.cadre.localhost` | pont visible (« object / object »), `annotation_support` sans réponse, `fetch` vers `ipc.localhost` refusé, `quit_app` sans effet |
| H10, CSP levée | mêmes résultats, application vivante |
| R8-6, second lancement avec « Leçon deux.roomboard » (chemin relatif) | sorti en code 0, onglet ouvert dans la fenêtre, 1 processus |
| OS4, écriture dans Ressources, puis remplacement ; hors portée ; plugin-fs | écrit ; « fichier non accordé » ; « not allowed » |

## Relectures
1 : 3 majeurs, corrigés. 2 : 1 bloquant (guillemets d'attribut) et 1 majeur (RTF) ; bloquant corrigé et vérifié. Vérification du
second tour : la coupure des RTF se contourne encore ; le morceau est retiré (`.rtf` revient au comportement de `main`, avec
les réglages de Word en plus), aucun troisième tour.

## Hors périmètre
- Une page `https:` affichée peut demander `http://asset.localhost/%5C%5Cserveur%5C…` : Tauri résout le chemin avant de refuser
  (`scope/fs.rs`, `is_allowed`). Une page reçue attend un geste ; à essayer au PC.
- Aucun workflow ne joue les tests Rust sous Windows ; une tâche `windows-latest` gratuite le ferait.
- `frame-src 'self'`, manifeste ACL des commandes, `altChunk` HTML dans un `.docx`.
