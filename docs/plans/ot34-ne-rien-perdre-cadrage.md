# Cadrage — OT34, ne plus rien perdre

## 1. Demande et gabarit
Après un arrêt brutal de RoomBoard ou du PC, l'enseignant retrouve son travail au lancement suivant ; fermer un onglet modifié
n'oblige plus à perdre ou à annuler. Points C1, C10, C11 et S5 de la revue OS90 (go de Jérôme du 2026-12-25). Gabarit : chantier.

## 2. Décisions
| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| D1 | Sauvegarde automatique | H2-11 du socle est renversée : une copie de reprise est écrite, jamais dans le fichier de l'enseignant | brief OT34 | oui |
| D2 | Contenu | Manifeste et `document.ybin` du cœur (`saveParts`), un en-tête JSON, une empreinte SHA-256, dans un seul fichier `document` ; chaque média à part, une seule fois, nommé par son empreinte | brief (« pas les médias à chaque fois ») ; `asset-store.ts` | oui |
| D3 | Ordre | Médias d'abord, `document` ensuite : une copie visible est toujours complète ; un arrêt pendant l'écriture laisse la précédente | brief | oui |
| D4 | Moment | 1,5 s de calme après le dernier changement, 8 s au plus tard, jamais pendant un contact (doigt, stylet, bouton) ; écart d'au moins 50 fois le coût du dernier encodage | brief ; `Engine.inContact` | oui |
| D5 | Texte en cours de frappe | Écrit dans le document toutes les 10 s par `Engine.checkpoint` (celui de Ctrl+S). Prix : après une longue frappe, Ctrl+Z la défait par tranches | OS4 (H2) | oui |
| D6 | Navigateur | IndexedDB `roomboard-reprise`, transaction `strict` ; propriétaire vivant = verrou Web Locks, rendu par le navigateur à la mort de la page | `platform/idb.ts` | oui |
| D7 | Coque | `<données locales>/reprise/<instance>/<copie>/` ; propriétaire vivant = verrou de fichier du système, rendu à la mort du processus ; écrit par `save::Draft` (temporaire, synchronisation, renommage) | décision coffre 2026-12-23 | oui |
| D8 | Durée et taille | 7 jours après la dernière écriture ; 1 Gio de médias et de contenu au plus par fenêtre, copies en attente comprises ; au-delà, l'enseignant est prévenu | `ORIGINALS_KEEP` ; brief | oui |
| D9 | Disparition | Enregistré, fermé sans enregistrer, reprise refusée : tout est retiré. « Fermer quand même » pendant une écriture, ou cœur en panne : la copie reste | brief | oui |
| D10 | Question de reprise | « Reprendre » (tout, un onglet par document), « Plus tard » (redemandé au lancement suivant), « Supprimer » (à part, confirmé) | maquette 3 ; brief | oui |
| D11 | Cible | Gardée seulement si la taille et la date du fichier sont celles de la dernière ouverture ou du dernier enregistrement ; sinon « Enregistrer » demande où | brief | oui |
| D12 | Fermeture dans le navigateur | Question du navigateur gardée ; la copie n'est retirée au départ que si cette question a été posée (Safari sur iPad ne la pose pas) | brief | oui |
| D13 | Trois choix | Boîte de la page (pas la boîte native) : cibles de 48 px, même aspect partout | charte ; `PdfImportDialog` | oui |
| D14 | « Enregistré » | Bandeau `showToast`, celui de « Vidéo enregistrée. » | revue C11 | oui |
| D15 | Derniers fichiers | Coque seulement. Dans le navigateur, seul Chromium le permet, avec une demande d'accès à chaque fichier rouvert | brief S5 | oui |
| D16 | Liste | Tenue par la coque (`recents.json`) ; un chemin n'y entre que s'il est dans la portée donnée par une boîte ou par le système ; la page ne rouvre qu'un chemin de la liste | brief S5 | oui |
| D17 | Fichier disparu | Dossier présent, fichier absent : dit et retiré. Dossier absent (clé retirée, réseau coupé) : dit et gardé | choix de l'agent | oui |
| D18 | Menu | Une ligne « Derniers fichiers » qui ouvre une sous-liste : le menu dépasse déjà la fenêtre | revue § 6 | oui |
| D19 | Annotation du bureau | La fenêtre d'annotation envoie son encre à la principale, qui en fait la copie de l'onglet d'annotation ; reprise dans un onglet ordinaire | C11a (P13) | oui |

## 3. Carte d'impact
| Endroit | Touché | Pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/platform/controller.ts` | oui | « Enregistré », abonnement à l'enregistrement | V |
| `apps/web/src/app/workspace.ts` | oui | suivi des onglets, fermeture à trois choix, reprise, derniers fichiers | V |
| `apps/web/src/app/container-io.ts` | oui | document rebâti depuis ses parties et ses médias | V |
| `apps/web/src/platform/files.ts`, `host-tauri.ts`, `shell-web.ts` | oui | `guardClose` reçoit la question à trois choix | V |
| `apps/web/src/app/pdf-choice.ts` | oui | sa file de questions devient commune | V |
| `apps/web/src/app/annotation-page.ts`, `platform/annotation-*.ts` | oui | D19 | V |
| `apps/web/src/ui/App.tsx`, `MenuBar.tsx`, `HelpPanel.tsx`, `crash-notice.ts`, `main.ts` | oui | boîtes, menu, aide, câblage | V |
| `crates/roomboard-shell/src/{recovery,recents}.rs`, `apps/desktop/src-tauri/{build.rs,src/main.rs,capabilities/default.json}` | oui | écriture par la coque | V |
| `scripts/essais/coque-simulee.mjs`, `scripts/verifier.sh` | oui | commandes neuves, essai neuf | V |
| `apps/cli` | non | aucune commande, opération ni format du cœur ne change | V |
| `ui/rb.css`, `ui/web.css`, `ui/icons.ts`, `engine/input/keys.ts`, `platform/import.ts` | non | OT33 y travaille ; styles dans `ui/reprise.css` | V |

- **Effets de bord** : fermeture d'un onglet et de la fenêtre (`workspace.test.ts`, `host-tauri.test.ts`) ; enregistrement (`controller.test.ts`) ;
  boîte d'import PDF (`pdf-choice.test.ts`) ; commandes par fenêtre (`main.rs`, `coque-csp.test.sh`).
- **Chantiers en cours** : OT33 (styles, icônes, raccourcis, import) ; PR 133 et `oh46-formule`, à ne pas toucher.
- **Termes cherchés** : `guardClose`, `DISCARD_MESSAGE`, `isDirty`, `checkpoint`, `saveParts`, `indexedDB`, `navigator.locks`, `showToast`, `generate_handler`.
- **Modules à réutiliser** : écriture sûre → `save::Draft`, `Drafts` (réutiliser) ; IndexedDB → `platform/idb.ts` (réutiliser) ; lecture d'un document →
  `createContainerIO` (étendre) ; question en file → `pdf-choice.ts` (étendre) ; vignette → `renderPageThumb` (réutiliser) ; avis → `ui/toast.ts`
  (réutiliser) ; suivi des copies → nouveau module `app/recovery.ts` (« reprise », « recovery », « autosave » : rien trouvé).

## 4. Hypothèses à revoir
- Niveau 1 : 7 jours et 1 Gio (D8) ; « Plus tard » laisse la copie sur un poste partagé (D10).
- Niveau 2 : tranches de 10 s dans l'historique d'un texte long (D5) ; lecteur réseau coupé gardé dans la liste (D17).

## 5. Décisions d'architecture
- **La coque possède les chemins.** La page ne peut ni nommer un fichier à rouvrir, ni écrire la cible d'une copie : la coque vérifie la portée, note elle-même
  le chemin, et ne le rend qu'après contrôle. Conséquence : dix commandes de plus, aucune portée de fichiers élargie.
- **Vivant ou mort se lit dans un verrou**, jamais dans une date ou un numéro de processus : le système le rend à la mort, même brutale.

## 6. Scénarios
- S1 Dessiner, tuer le navigateur, relancer : la reprise est proposée, « Reprendre » rend le dessin, l'onglet est « modifié ».
- S2 Même essai dans la coque (vraie si la VM le permet).
- S3 Fermer un onglet modifié : les trois choix ; un enregistrement annulé ou en échec ne ferme rien.
- S4 Enregistrer : « Enregistré » paraît et la copie disparaît.
- S5 Rouvrir un des derniers fichiers ; un fichier disparu est dit et sort de la liste ; un chemin hors liste est refusé.
- S6 Deux fenêtres : la seconde ne propose pas la copie de la première, encore vivante.

## 7. Hors périmètre
C25 (onglet vide laissé par un import), S6 à S9 de la revue, derniers fichiers dans le navigateur.

## 8. Portes immédiates
Aucune.
