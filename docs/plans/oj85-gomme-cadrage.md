# OJ85 — La gomme : paume, gomme d'objet, effacer la page (cadrage)

Demande de Jérôme, 07/12, après ses essais de la release 0.1.2 sous Windows sur des écrans interactifs (ENI), mot pour
mot : « Pour la gomme, je n'ai pas vu que la paume était prise en compte. Il faut ajouter une gomme qui supprime
directement un objet. Et un nettoyage complet de la page ».

Gabarit : courte (5 tâches). Cadrage autonome : aucune question ne parvient à Jérôme pendant le tour.

## 1. Diagnostic de la paume (sans l'écran)

Ce que le code fait aujourd'hui (OG25, `engine/input/router.ts`, `engine/input/contact.ts`) :

- La bascule vers la gomme se fait par **la taille du contact** (`PointerEvent.width` / `height` ≥ 80 px CSS) ou par
  **trois doigts serrés** (centres dans 160 px), dans les 250 ms de la pose.
- `contactGeometry` rend `null` quand la largeur et la hauteur valent 1 ou moins : 1 est le défaut W3C et Chromium,
  0 celui de Windows quand le pilote ne donne pas de rectangle de contact (`rcContact` 0 × 0, doc Microsoft lue en
  OG25).
- La règle des trois doigts exige **au moins un contact avec une taille** (déc. 11 d'OG25, hypothèse H3).
- Un `pointercancel` du dernier contact de la paume ferme la gomme **sans rien écrire** (déc. 22 d'OG25).
- Le réglage est actif par défaut (`device-settings.ts`, clé absente : actif) et transmis à la fenêtre d'annotation.
  `touch-action: none` sur la scène. Aucun de ces deux points n'explique l'absence.

Conséquence : sur un écran qui ne transmet pas la taille du toucher, **rien ne peut jamais basculer**, ni la paume ni
les trois doigts. C'est la cause la plus probable de ce que Jérôme a vu. Elle n'est pas prouvée : seul l'écran le dira.

Deuxième cause possible (H15 d'OG25) : le rejet de paume du pilote Windows annule le contact large. L'anneau
apparaît, la gomme montre son passage, puis le `pointercancel` efface tout au lever. Pour Jérôme : « la paume ne fait
rien ».

Pistes écartées, avec leur raison :
- Réglage coupé par défaut ou par le profil : non, actif par défaut, aucun profil ne le coupe (`git grep palmEraser`).
- Unité physique : Chromium rend `width` en px CSS (témoin CDP d'OG25 : rayon 40 → 80). Non vérifié sous WebView2.
- Geste système : `touch-action: none` sur `.rb-stage`. Un balayage depuis le bord reste à Windows (hors de notre main).
- Seuil de 80 px trop haut (H2) : possible ; le relevé (déc. 3) donne la mesure pour le caler.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| 1 | Trois doigts sans taille | Trois contacts serrés (ou plus) basculent en gomme **même sans taille** transmise. Une paume posée sur un écran sans taille donne souvent plusieurs points : elle gomme alors aussi. Renverse la déc. 11 d'OG25 (H3 le prévoyait : « plusieurs doigts »). | demande de Jérôme ; H3 d'OG25 | oui |
| 2 | Paume annulée par le système | **Inchangé** : un `pointercancel` du dernier contact ferme la gomme sans écrire (déc. 22 d'OG25). Écrire sur annulation a été écarté à la relecture : Windows peut annuler la main qui écrit juste avant le stylet, et la perte de capture ou la fermeture de la session envoient aussi `cancel` ; la gomme effacerait sous la main. Le relevé (déc. 3) montre l'annulation : la mesure dira s'il faut y revenir. | relecture du plan (finding 2) ; H15 d'OG25 | oui |
| 3 | Relevé des touchers | Section « Relevé des touchers » du panneau Réglages (section Saisie) : les 5 derniers touchers, chacun avec sa plus grande taille lue en px (« 34 × 30 px »), ou « l'écran ne donne pas la taille », la mention « gomme » quand la gomme s'est ouverte, « annulé par l'écran » quand le système l'a annulé, et, pour un toucher assez grand qui n'a pas gommé, la raison en mots simples : « outil <nom> : la paume ne gomme pas avec cet outil », « taille atteinte trop tard », « un autre geste était en cours », « gomme à la paume coupée », « retouche d'image en cours ». Rappel du seuil : « La paume gomme à partir de 80 px. » Bouton « Vider le relevé ». Rien n'est gardé après fermeture. Seule la fenêtre principale relève (la fenêtre d'annotation a ses propres touchers). | brief point 1 ; mots de tous les jours (déc. du 28/11) | oui |
| 4 | Mode de la gomme | Deux modes : « Partie » (aujourd'hui : un trait est coupé, un objet plein est effacé entier) et « Objet entier » (tout ce qu'elle touche, trait compris, est effacé entier). État du moteur `eraserWhole` : publié dans l'état et dans la vue d'annotation (`viewOf`) ; actions `eraser-part` et `eraser-whole` ajoutées à `ANNOTATION_REMOTE_ACTIONS` (aujourd'hui seulement `undo`, `redo`) pour être rejouées dans la fenêtre d'annotation. Défaut : Partie, à chaque ouverture. | D-DS6 de `design-cadrage.md` (préréglage de la gomme dans la rangée contextuelle) ; brief point 2 | oui |
| 5 | Objet entier, au cœur | Les traits deviennent des candidats entiers (sonde `hitTestSolid`, déjà utilisée pour les objets) ; une seule commande `Delete`, une étape d'annulation ; aperçu : objets touchés masqués pendant le geste. Tableau et remplissage du pot : jamais (D4 d'OG41). Aucun changement du cœur Rust. | `engine/tools/eraser.ts` ; OG41 | oui |
| 6 | Paume et mode | La paume suit le mode choisi (H6 d'OG25, inchangée). | H6 d'OG25 | oui |
| 7 | Où sont les choix | Rangée « Gomme » de la barre, montrée quand la gomme est l'outil (comme la rangée Aimant) : deux boutons « Gommer une partie » / « Gommer l'objet entier » (un seul enfoncé), puis « Effacer toute la page ». Dans toute barre qui porte les rangées contextuelles (barre d'outils et barre d'annotation), donc dans tous les profils où la gomme existe. | D-DS6 ; brief points 2, 3 | oui |
| 8 | Effacer la page | Sans boîte de confirmation : tous les objets de la page partent en **une étape** ; un avis dit « Page effacée. » avec un bouton « Annuler » (48 px) qui rend tout. Même chemin pour l'entrée « Effacer la page » du menu (elle demandait une confirmation). `page-clear` rejoint `ANNOTATION_REMOTE_ACTIONS` ; la fenêtre d'annotation donne ses vrais `pageElementIds` ; `viewOf` publie `elementCount` (bouton grisé sur une page vide en annotation aussi). Le bouton « Annuler » de l'avis ne défait que si la dernière étape est encore l'effacement (version du document inchangée), sinon il ferme l'avis. Page vide : bouton grisé, rien ne se passe. L'essai S8.4 de `personnalisation-2-navigateur.mjs` (« exactement une confirmation ») change donc : zéro confirmation, l'avis, puis Ctrl+Z rend tout (le reste de l'essai est gardé). | brief point 3 (« mieux, un Ctrl+Z qui rend tout et un message court ») | oui |
| 9 | Clavier | Maj+E : choisit la gomme et passe de « Partie » à « Objet entier » et retour, avec un avis « Gomme : objet entier » ou « Gomme : partie ». Ctrl+Maj+X (Cmd+Maj+X sous macOS) : efface la page. Hors champ de saisie, hors annotation, comme les autres raccourcis de l'application (`App.tsx`). Écartés : Ctrl+Maj+Suppr et Cmd+Maj+Retour arrière (« Effacer les données de navigation » de Chrome et Edge), Ctrl+Maj+Retour arrière (la vignette de page focalisée prend Retour arrière et retire la page, `SideBar.tsx`). Aucun usage de Ctrl+Maj+X dans le dépôt. | règle de Jérôme (tactile d'abord, clavier ensuite) ; `keys.ts` | oui |
| 10 | Cibles | Boutons de la rangée Gomme : au moins 48 px, même dans une barre de taille « s » (44 px). Aucun clic droit nécessaire : tout se fait par un appui. | règle de Jérôme | oui |
| 11 | Icônes | Lucide (ISC) : `eraser` pour « partie », `square-x` pour « objet entier », `trash-2` pour « Effacer toute la page ». `square-x` est copiée dans `icons.ts` si elle manque. | charte, § icônes | oui |

## 3. Carte d'impact

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/engine/input/contact.ts` (`isTightCluster`) | oui | déc. 1 | V |
| `apps/web/src/engine/input/router.ts` (`tryPalm`, lever d'un membre de la paume) | oui | déc. 1, 2 ; relevé (déc. 3) | V |
| `apps/web/src/app/board-session.ts` (création du routeur) | oui | relevé branché sur les touchers | V |
| `apps/web/src/ui/SettingsPanel.tsx` | oui | relevé (déc. 3) | V |
| `apps/web/src/engine/tools/eraser.ts` | oui | objet entier (déc. 5) | V |
| `apps/web/src/engine/engine.ts` (état, outils, actions) | oui | `eraserWhole`, `clearPage` | V |
| `apps/web/src/app/annotation-page.ts` (vue publiée, `pageElementIds`) | oui | `eraserWhole`, `elementCount` vers la barre principale ; effacer la page en annotation | V |
| `apps/web/src/toolbar.ts:800` (`ANNOTATION_REMOTE_ACTIONS`) | oui | `eraser-part`, `eraser-whole`, `page-clear` rejouées en annotation | V |
| `apps/web/src/ui/item-state.ts:174` (`offInAnnotation`), `apps/web/src/profile-edit.ts:169` (`ACTS_IN_ANNOTATION`) | indirect | `page-clear` n'est plus grisé en annotation et peut être proposé aux barres d'annotation | V |
| `scripts/essais/gomme-paume-navigateur.mjs:315-332` (S6 : trois doigts 1 × 1 sans anneau) | oui | déc. 1 renverse cette assertion | V |
| `scripts/essais/personnalisation-2-navigateur.mjs:919-940` (S8.4) | oui | déc. 8 | V |
| `apps/web/src/app/toolbar-host.ts` (`page-clear`, `eraser-whole`) | oui | déc. 4, 8 | V |
| `apps/web/src/ui/Toolbar.tsx`, `item-state.ts`, `icons.ts`, `rb.css` | oui | rangée Gomme (déc. 7, 10, 11) | V |
| `apps/web/src/ui/toast.ts`, `Toasts.tsx` | oui | bouton « Annuler » de l'avis (déc. 8) | V |
| `apps/web/src/engine/input/keys.ts`, `App.tsx` | oui | raccourcis (déc. 9) | V |
| `crates/roomboard-core` | non | `Delete` et `hitTestSolid` existent | V |
| CLI `apps/cli` | non | aucune commande, opération ni champ de document changés (l'état du moteur n'est pas écrit) | V |
| `toolbar.ts` `RETIRED_ACTIONS` (`eraser-mode`) | non | reste retirée des profils ; la rangée Gomme n'est pas une action de profil | V |

Pièges : `page-clear` est couvert par des essais qui attendent la confirmation (à réécrire : changement voulu, dans la
zone) ; les avis sont masqués en annotation (`rb.css:96`) : en annotation, l'effacement se défait par le bouton
Annuler de la barre ou Ctrl+Z.

## 4. Hypothèses à revoir

Niveau 1 :
- **H1** — Cause de la paume : écran sans taille de toucher (déc. 1) ou annulation par Windows (déc. 2). Non vérifié :
  le relevé (déc. 3) le dira à l'essai de Jérôme.
- **H2** — Seuil de 80 px inchangé (H2 d'OG25). À caler d'après le relevé ; aucune valeur changée sans mesure.
- **H3** — Trois doigts sans taille peuvent gommer par accident (trois doigts posés pour autre chose). Aucun geste à
  trois doigts n'existe dans RoomBoard ; Ctrl+Z rend tout ; le réglage coupe la paume.
- **H4** — Une paume annulée par Windows n'écrit toujours rien (déc. 2) : si c'est la cause, la paume continuera de
  « ne rien faire » ; le relevé le montrera. Windows 11 a aussi ses gestes tactiles à trois et quatre doigts (réglage
  système « Gestes tactiles à trois et quatre doigts ») : ils peuvent prendre une paume ou trois doigts (non vérifié).
- **H9** — En mode « Objet entier », les boîtes des objets sont mesurées 4 par image : sur une page de milliers de
  traits, l'aperçu complet arrive en retard ; le relâché, lui, sonde tout (D8 d'OG41 inchangée).
- **H5** — Effacer la page sans confirmation (déc. 8) : l'avis et Annuler rendent tout ; un enregistrement fait
  avant le Ctrl+Z garde la page vide.

Niveau 2 :
- **H6** — Le mode de la gomme n'est pas gardé d'une ouverture à l'autre (déc. 4).
- **H7** — Le relevé ne voit pas les touchers de la fenêtre d'annotation (déc. 3).
- **H8** — WebView2 donne `width` en px CSS comme Chrome (non vérifié sur l'ENI).

## 5. Décisions d'architecture

**A1 — Relevé dans le routeur.** Le routeur connaît le début, la taille, la bascule et la fin de chaque toucher. Il
reçoit une dépendance facultative `touchLog` ; un petit module pur (`contact-log.ts`) garde les 5 derniers touchers
et prévient ses abonnés. La session le crée une fois par fenêtre (module partagé), le panneau Réglages le lit.

**A2 — Mode de la gomme dans le moteur.** Même chemin que la tolérance du pot : état publié, action de barre relayée
à l'annotation. La gomme le lit au début de chaque geste (un geste garde son mode).

**A3 — Effacer la page par l'action existante.** `page-clear` garde `pageElementIds` + `deleteElements` (une étape),
sans `confirm` ; `HostTargets.notify?` montre l'avis (absent en annotation, où les avis sont masqués). La barre, le menu
et le raccourci passent par cette action.

## 6. Scénarios d'acceptation

- **S1 — Paume sans taille** : outil Stylo, des traits ; trois touchers serrés sans `width` ni `height` glissés sur
  un trait : le trait est coupé, aucun trait neuf ; Ctrl+Z le rend.
- **S2 — Paume annulée** : un contact large glissé sur un trait puis annulé par le système (`pointercancel`) : rien
  n'est écrit (inchangé) et le relevé dit « annulé par l'écran ».
- **S3 — Relevé** : deux touchers (un de 30 × 30, un de 120 × 120) puis le panneau Réglages : le relevé montre
  « 120 × 120 px · gomme » et « 30 × 30 px » ; un toucher de 120 × 120 avec l'outil Sélection : « la paume ne gomme
  pas avec cet outil ».
- **S4 — Objet entier** : gomme, « Gommer l'objet entier », un passage sur un trait et un rectangle : les deux
  disparaissent entiers ; Ctrl+Z les rend ; Maj+E revient à « Partie ».
- **S5 — Effacer la page** : « Effacer toute la page » : la page est vide, l'avis « Page effacée. » s'affiche ;
  « Annuler » rend tous les objets. Ctrl+Maj+X fait la même chose.

## 7. Hors périmètre

- Réglage du seuil de la paume par l'utilisateur (à décider après le relevé de Jérôme).
- Repli `Touch.radiusX` (H1 d'OG25).
- Garder le mode de la gomme sur l'appareil.

## 8. Portes immédiates

Aucune.
