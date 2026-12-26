# Cadrage — OI61 barres flottantes, déplaçables et repliables

## 1. Demande et gabarit

Jérôme, 2026-11-30, mot pour mot : « Les toolbars, doivent être flottantes et déplaçables et pliables (malgré les paramètre de placements)avec un design comme excalidraw. »
Toutes les barres montrées au tableau deviennent des îlots flottants, qui se déplacent et se replient au doigt, à la souris et au clavier ; la place du profil reste la place de départ.

Gabarit : **chantier** (budget 40 questions, 36 consommées, contre-relecture 1 comprise). Mode autonome.

**Prémisse démentie en partie** : le mécanisme existe déjà pour deux barres. La barre d'outils et la barre Pages se déplacent et se replient déjà (poignée, Replier, flèches, appareil : `Island.tsx:139-380`, `island-place.ts:45` `MOVABLE_ROLES = tools, pages`). Le chantier **étend** ce modèle aux autres barres (menu, historique, panneaux), aux barres en bande (`dock` top/bottom/left/right) et au panneau d'options. Il n'en crée pas un second.

## 2. Décisions

| # | point | décision | source | réversible ? |
|---|---|---|---|---|
| D1 | Un seul modèle | Le modèle d'îlot de L2 (`Island`, `IslandLayer`, `island-place.ts`, `device-settings.ts` `island`/`setIsland`) sert à toutes les barres. Aucun second mécanisme. | brief (choix 1) ; 0300 ; 0301 | oui |
| D2 | Barres concernées | Au tableau : les barres du profil montrées, quels que soient leur `dock` et leur rôle (outils, Pages et Calques, menu ☰, historique, panneaux), plus le panneau d'options de l'outil. Hors périmètre : la liste du § 7. | demande (« malgré les paramètres de placement ») ; `App.tsx:844-856` | oui |
| D3 | Bandes (`dock` top/bottom/left/right) | Au tableau, une barre en bande devient un îlot. Son `dock` donne sa place et son orientation de départ : `top` → `top-center` horizontale ; `bottom` → `bottom-center` horizontale ; `left` → `side-start` verticale ; `right` → `side-end` verticale. `layoutFor` ne sert plus qu'à l'annotation. `startOf(bar).anchor` remplace `anchorOf(bar)` partout où `Island` et `IslandLayer` le lisent : `data-anchor` (`Island.tsx:350`), `free`, `byAnchor`, `sides` et `island()` (`:449-456`, `:529`). Sans cela, une bande `left` serait rangée en coin `top-end`, l'ancre par défaut d'un rôle inconnu. Le profil n'est pas réécrit : le champ `dock` reste, l'éditeur le propose toujours, comme place de départ. | demande ; brief (choix 2) ; 0307 ; `layout.ts:9` ; `App.tsx:851-857` | oui |
| D4 | Place de départ | Pour une barre `floating` : `anchorOf(bar)` (`island-place.ts:62`) ; pour une bande : D3. Déplacer une barre ne modifie jamais le profil. | 0307 ; brief (choix 2) | oui |
| D5 | Stockage | Même clé `roomboard.ilot.<profil>.<barre>` (`device-settings.ts:78-81`), même JSON `{x, y, collapsed}`, plus un champ facultatif `orient: "h" \| "v"`. Une valeur déjà écrite se lit à l'identique. Un champ illisible compte comme absent. Panneau d'options : sa clé `…​.options`, déjà écrite pour son repli (`OptionsPanel.tsx:217-223`), reçoit aussi `x`, `y`. | 0301 ; L2-7 ; `device-settings.ts:119-145` | oui |
| D6 | Remettre à sa place | Le choix « Remettre les barres à leur place » est proposé à deux endroits : au menu ☰ (nouvelle action `bars-reset`, groupe `vue` du profil par défaut) et dans Réglages (nouvelle section « Barres », une rangée). Il efface la position, le repli et l'orientation de toutes les barres du profil montré et du panneau d'options, sur l'appareil. Les îlots sont recréés aussitôt : un compteur s'ajoute à la clé du `<Show keyed>` de `IslandLayer` (`Island.tsx:522`). Une seule barre : « Début » ou un double appui sur sa poignée, comme aujourd'hui. | brief (choix 2) ; 0307 ; `Island.tsx:322-327`, `:366` | oui |
| D7 | Poignée | *Renversée en partie (OT35, 25/12/2026, go de Jérôme sur la revue OS90, § 6) : seule la barre d'outils garde sa poignée visible ; celle des autres est une languette montrée au survol, au focus et à l'appui long.* Chaque îlot de barre a une poignée de 6 points, en tête : à gauche s'il est horizontal (icône `grip`, Lucide grip-vertical, déjà là, `icons.ts:47`), en haut s'il est vertical (nouvelle icône `grip-horizontal`, Lucide, trait 1,5). Le glisser part du squelette `startPointerGesture`. Il écrit au lâcher ; Échap et `pointercancel` ramènent au départ. | brief (choix 3) ; 0299 ; L2-9 | oui |
| D8 | Cible au doigt | *Amendée (OT35, 25/12/2026) : barre compactée, 44 px de large, pour tenir sur une rangée à 1 280 px.* La zone de prise de la poignée et du chevron mesure au moins 48 × 48 px sous `(any-pointer: coarse)`. Avec une souris seule, la poignée garde 24 px de large (compacte, à la Excalidraw), sur toute la hauteur de l'îlot. | règle transverse (≥ 48 px au doigt) ; `rb.css:137` | oui |
| D9 | Clavier | La poignée se prend au Tab. Flèches : 16 px ; Maj + flèche : 64 px (`island-place.ts:52-53`), toujours bornés à la case (`placeWithin`, `app/table-picker.ts:29-32`). Début : place de départ. Entrée ou Échap : fin du déplacement, le focus revient à la scène, la position est gardée. Le chevron se commande par Entrée ou Espace (bouton natif). Tout cela est écrit dans l'Aide. | brief (choix 3, 4) ; L2-10 | oui |
| D9 bis | Libellé de la poignée (prise par l'orchestrateur, arbitrage G) | `GRIP_LABEL` (`Island.tsx:26`) devient une fonction de la place de départ. Îlot centré : « Déplacer la barre (flèches ; Maj : grand pas ; Début : recentrer) », comme aujourd'hui. Coin ou côté : « Déplacer la barre (flèches ; Maj : grand pas ; Début : remettre à sa place) ». Panneau d'options : « Déplacer les options (flèches ; Maj : grand pas ; Début : remettre à sa place) ». | message de l'orchestrateur, tour 1 de la contre-relecture | oui |
| D10 | Aimantation | Pendant le glisser et au lâcher, chaque axe s'aimante seul. Si le bord de l'îlot passe à 24 px ou moins de la ligne de marge (16 px du bord de la case, `EDGE`), il se colle à cette ligne. Les deux axes collés en même temps : l'îlot est dans le coin. Le clavier ne s'aimante pas (pas exact), mais il reste borné à la case. Aucune aimantation entre îlots. | brief (choix 3) ; hypothèse H4 | oui |
| D11 | Îlot entier dans la fenêtre | `placeIsland` (`island-place.ts:143`) borne déjà l'îlot à la case. Au redimensionnement, la position gardée est rebornée à l'affichage, jamais réécrite (L2-11). L'observateur unique d'`IslandLayer` (0330) et `watchIslands` restent tels quels. | L2-11 ; 0330 | oui |
| D12 | Orientation | (1) Au lâcher, un îlot aimanté seulement au bord gauche ou droit devient vertical ; aimanté seulement en haut ou en bas, il devient horizontal ; dans un coin ou libre, il garde la sienne. C'est la seule règle de bascule. Aucune mesure de l'autre orientation n'est nécessaire : `orientAfterDrop(cur, edges)` ne lit que les bords aimantés rendus par `snapIsland`. (2) Le redimensionnement ne fait jamais basculer. (3) Cela vaut seulement pour les barres de boutons (`Toolbar`). La barre Pages et Calques reste verticale ; le menu ☰ et le panneau d'options n'ont pas d'orientation. L'orientation est gardée (`orient`, D5). « Sa forme ne tient pas » (brief, choix 6) est traité par D12 bis, sans bascule. | brief (choix 6) ; arbitrage B | oui |
| D12 bis | Barre qui ne tient pas (prise par l'orchestrateur, arbitrage B) | Un îlot vertical plus haut que la case moins 2 × 16 px se range en colonnes (`flex-wrap: wrap`, `max-block-size` = case − 2 × 16 − y), comme la bande gauche d'aujourd'hui (`rb.css:47`, `:533`). Un îlot horizontal plus large que sa voie se range en rangées (après la compaction OG19, `compactOf`). Aucun bouton n'est caché et rien ne défile : cela remplace le défilement de L2-30 a pour les barres de boutons. La poignée et le chevron restent hors du contenu rangé. Exception : la barre Pages garde son défilement vertical de miniatures (`rb.css:222`). | message de l'orchestrateur, tour 1 ; `rb.css:47`, `:132-133`, `:533` | oui |
| D13 | Repli | Le chevron est le dernier bouton de l'îlot (Lucide `chevron-up` en horizontal, `chevron-left` en `side-start` et `chevron-right` en `side-end` en vertical). Replié, l'îlot ne garde que sa poignée et un bouton de réouverture. Ce bouton montre l'icône de l'outil actif si la barre le contient, sinon celle du premier élément visible. Il porte `data-island-collapse` et le libellé « Déplier la barre ». La barre Pages garde ses onglets repliés, qui la rouvrent ; le panneau d'options garde son bouton `sliders-horizontal`. | brief (choix 4) ; `Island.tsx:369-377` ; `SideBar.tsx` (openTab) ; `OptionsPanel.tsx:772` | oui |
| D14 | Barre courte | Une barre de moins de 3 boutons visibles (le menu ☰ et la barre de droite, par défaut) n'a pas de chevron, seulement la poignée. La replier ne gagnerait au plus qu'un bouton, et la rangée du haut n'est élargie que par la poignée (D14 bis). L'historique (4 boutons) a son chevron. Le bouton de réouverture prend son icône par `iconFor(item, stateIcon)` (`icons.ts:363`). | règle déduite ; arbitrage F | oui |
| D14 bis | Îlot d'outils sur la rangée du haut à 1280 (prise par l'orchestrateur, arbitrage F) | Le menu ☰ et la barre de droite ne gagnent qu'une poignée (24 px à la souris, 48 px au doigt), sans chevron (D14). La rangée des coins s'élargit ainsi de 24 à 48 px de chaque côté, au lieu d'environ 80. La règle visée : à 1280 × 800, l'îlot d'outils garde sa place de départ actuelle (y = 16, compacté), comme l'exige `restes-personnalisation-1-navigateur.mjs:84-89`. La tâche 3 le mesure d'abord. Si la place symétrique ne le contient plus avec 48 px de poignée au doigt, l'attendu devient : « îlot d'outils dans la voie suivante, y = 16 + bande + 8 ». La raison : la cible de 48 px au doigt (règle de Jérôme) passe avant la rangée. L'essai et H14 sont revus dans le même commit. | arbitrage F ; L2-30 b ; OG19 | oui |
| D15 | Îlots de coin (menu, historique, panneaux) | À leur place de départ, ils restent dans leur groupe de coin (`IslandLayer`, `Island.tsx:559-573`) : la rangée des coins et les voies centrées se calculent comme aujourd'hui. Pendant un glisser, ou une fois déplacés, ils sortent du flux du groupe (`data-moved="1"`, `position: absolute`). Ils sont posés en px de la case, convertis par l'origine de leur groupe. Voir DA-1. | `rb.css:121-128` ; `Island.tsx:449-463` | oui |
| D16 | Deux îlots non déplacés sur la même ancre | Sur un côté (`side-*`), ils se posent côte à côte, du bord vers l'intérieur : les bandes converties d'abord, puis l'ordre du profil. Cela reprend ce que faisait la grille, par exemple pour le profil simple (outils à gauche, puis Pages). Au centre (`top-center`, `bottom-center`), le second passe dans la voie suivante : sous le premier en haut, au-dessus en bas. Le panneau d'options se pose à droite du plus à droite des îlots `side-start` (`sideStart`, `Island.tsx:429-433`, déjà le cas). | `toolbar-profiles.ts:191-202` (profil simple) ; `island-place.ts:70-73`, `:126-134` | oui |
| D17 | Chevauchement | Un îlot déplacé peut en recouvrir un autre : c'est le choix de l'utilisateur, rien ne le repousse. Le dernier îlot touché (poignée appuyée ou prise au clavier) passe devant (`data-front`, `z-index: 1` dans le calque, non gardé). Menus, listes et panneaux passagers restent au-dessus (`rb.css:118-120`). | L2-30 d ; `belowAbove` (`island-place.ts:126`) | oui |
| D18 | Profil changé | Chaque profil a ses propres positions (clé par profil). Si l'on change de profil puis revient, les positions reviennent. Changer l'emplacement d'une barre dans l'éditeur ne déplace pas une barre déjà déplacée sur cet appareil ; « Remettre les barres à leur place » la ramène. | 0307 ; `Island.tsx:520-527` | oui |
| D19 | Panneau des profils ouvert | Règle inchangée (L2-16) : seul l'îlot d'outils est repoussé dans sa voie, et aucun geste n'agit sur lui tant que le panneau est ouvert. Les autres îlots restent où ils sont. | L2-16 ; `Island.tsx:151` | oui |
| D20 | Barre Pages (OI60) | Seul son îlot change : poignée, chevron et place. Ses boutons, ses onglets et sa poignée de largeur (OI60, `rb-side-grip` sur le bord intérieur) restent tels quels. La poignée de déplacement reste en haut de l'îlot vertical, sans recouvrir celle de largeur. Si OI60 est fusionnée avant nous : rebase, les conflits attendus sont dans `rb.css`, `shortcuts.ts` et `HelpPanel.tsx` (ajouts voisins), et on vérifie que les deux poignées ne se recouvrent pas (S5). | brief (choix 7) ; `git diff origin/main...origin/feat/oi60-barre-pages-etroite` | oui |
| D21 | Design à la Excalidraw (fond : prise par l'orchestrateur, arbitrage A) | Les jetons de la charte seulement. Îlot : rayon XL 12, filet `0 0 0 1px --rf-gray-300` et ombre `--rf-shadow-hover` (déjà là, `rb.css:127`). **Fond blanc opaque `var(--rf-white)`, aucun flou** : Excalidraw a des îlots opaques, la netteté prime, et `rb-css.test.ts:257-259` et `:267-273` ne changent pas (commentaire `rb.css:111-114`). Le « légèrement translucide » du brief cède. Séparateurs de 1 px `--rf-gray-300`. Icônes Lucide, trait 1,5. Aucune bordure épaisse. Poignée en `--rf-gray-500`, violet au survol et pendant la saisie (comme `rb-side-grip` d'OI60). Inspiré d'Excalidraw, jamais copié. | 0291 ; `docs/design/charte.md:44-58` ; brief (choix 5) | oui |
| D21 bis | Éditeur de profils (prise par l'orchestrateur, arbitrage E) | Format inchangé. Le titre de la rangée d'emplacement devient « Place de départ : <barre> » (au lieu de « Emplacement : <barre> », `ProfileEditor.tsx:329`). Les vignettes gardent leurs libellés (`DOCK_LABELS`, `ProfileEditor.tsx:113` : En haut, En bas, À gauche, À droite, Flottante), et les ancres aussi (`:136-142`). « À gauche » (bande) et l'ancre « À gauche » d'une barre flottante donnent désormais la même place de départ ; seule l'orientation de départ diffère pour une barre de boutons. Les deux choix restent, sans changer le format. | arbitrage E | oui |
| D22 | Annotation, Présentation | Inchangées. En annotation, la barre d'annotation reste en bande (la coque mesure sa bande). En Présentation, les barres restent cachées. | `App.tsx:851-856` ; L4-2 | oui |
| D23 | Aide | Nouvelle liste `BAR_GESTURES` dans `shortcuts.ts`, section « Barres » de l'Aide : déplacer (doigt, souris, clavier), replier ou déplier, remettre une barre à sa place, remettre toutes les barres à leur place. | règle transverse (Aide `?`) ; `HelpPanel.tsx:73-75` | oui |
| D24 | Libellés | « Déplacer la barre », « Replier la barre », « Déplier la barre » (déjà là), « Remettre les barres à leur place », section « Barres ». Aucun mot de `vocabulaire-interdit.json` (« îlot » n'apparaît jamais à l'écran) ; rien n'est ajouté à `vocabulaire-dette.json`. | 0340 | oui |
| D25 | Ni le cœur ni le format | Aucun changement du cœur Rust, du format `.roomboard` ni du format `.rbprofile` : `PROFILE_MINOR` reste tel quel, le champ `dock` est relu, jamais réécrit. | brief (choix 8) ; 0301 | oui |
| D26 | CLI | Non touchée : aucune commande, aucune opération, aucun format, aucun champ de l'état ne change (D15 du profil). `ACTION_TABLE` n'est pas lu par `apps/cli/src` (`git grep`). | profil § CLI | oui |
| D27 | Essai navigateur | Nouveau `scripts/essais/oi61-barres-navigateur.mjs`, sur le patron de `design-l2-navigateur.mjs` (Chromium de Playwright, pointeur `touch` par `dispatchEvent` de `PointerEvent` `pointerType: "touch"`, souris, clavier). Il est joué par `verifier.sh --e2e`. | profil ; `scripts/essais/design-l2-navigateur.mjs` | oui |

**OT85 (26/12)**, D12 et D12 bis : la barre d'outils lâchée au bord gauche ou droit se range entre la rangée du haut et celle du bas, comme une barre posée « À gauche » ou « À droite » dans le profil. Elle remonte avant de passer sur une colonne de plus. Avant, elle couvrait ☰, l'onglet, « Annuler » et « Rétablir ». Le bord est gardé sur l'appareil (`side`). Au clavier, monter ou descendre l'y garde ; gauche ou droite l'en décolle. Les autres barres, et une barre loin d'un bord, restent où on les met.

## 3. Carte d'impact

Rubriques déduites (le profil n'a pas de ligne « Surfaces d'impact ») : affichage, persistance sur l'appareil, profil, aide, tests, essais navigateur, CLI, autres dépôts. Graphe interrogé (`~/.cache/graphes/roomboard`, frais à 18:02), puis `git grep`.

### 3.1 Affichage — les barres (liste exhaustive)

| barre | composant · fichier | place aujourd'hui | ce qui manque | touché ? | V/S |
|---|---|---|---|---|---|
| Outils (`outils`, rôle `tools`, `floating`) | `Toolbar` dans `Island` · `ui/Toolbar.tsx:437`, `ui/Island.tsx:139` | ancre du profil ou `top-center` (`island-place.ts:36-43`, `:62`) | poignée 48 px au doigt, aimantation, orientation, icône de réouverture, Entrée/Échap, design | oui | V |
| Pages et Calques (`pages`, rôle `pages`) | `SideBar` dans `Island` · `ui/SideBar.tsx:360` | `side-start` (`island-place.ts:41`), repliée au départ (`toolbar-profiles.ts:30`) | aimantation, poignée 48 px, chevron latéral, design (orientation figée) | oui | V |
| Menu ☰ (`menu`) | `MenuBar` dans `Island`, groupe de coin · `ui/MenuBar.tsx:147` | coin `top-start` (`Island.tsx:560-562`) | poignée, clavier, appareil, sortie du coin (pas de chevron, D14) | oui | V |
| Historique (`historique`, rôle `history`) | `Toolbar` dans `Island`, coin · `toolbar-profiles.ts:75` | coin `bottom-start` (`Island.tsx:571-573`) | poignée, chevron, clavier, appareil, sortie du coin | oui | V |
| Barre de droite (`panneaux`, rôle `panels`) | `Toolbar` dans `Island`, coin · `toolbar-profiles.ts:87` | coin `top-end` (`Island.tsx:568-570`) | poignée, chevron, clavier, appareil, sortie du coin | oui | V |
| Toute barre en bande (`dock` top/bottom/left/right ; ex. profil simple, outils à gauche) | `Toolbar` dans `.rb-slot` · `App.tsx:978` | case de grille (`layout.ts:9`) | tout : devient un îlot (D3) | oui | V |
| Panneau d'options de l'outil | `OptionsPanel` · `ui/OptionsPanel.tsx:764` | `placeOptions` à droite de `side-start` (`:351`), repli sur l'appareil (`:217-223`) | poignée, glisser, clavier, position sur l'appareil | oui | V |
| Navigation des pages (précédente, numéro, suivante) | éléments de la barre d'outils (groupe `pages`, `toolbar-profiles.ts:162`, `:198`) | dans sa barre | rien de propre : elle suit sa barre | non | V |
| Rangée contextuelle (préréglages) | `[data-island-context]` · `Island.tsx:211-241` | sous l'îlot d'outils | rien : elle suit l'îlot, déplacé compris | non | V |
| Onglets des tableaux et `#etat` | `TabsBar` · `Island.tsx:563-566` | groupe `top-start`, posé par `IslandLayer`, jamais par le profil : `tabs` est un identifiant réservé (`toolbar.ts:289`), et sa largeur est la place laissée par l'îlot d'outils (L2-30 c) | hors périmètre (§ 7) | non | V |
| Rideau, projecteur (barres de l'outil) | `CurtainPart.tsx:148-153`, `SpotlightPart.tsx:174-178` | posées sur leur outil | hors périmètre (§ 7, arbitrage D) | non | V |

### 3.2 Affichage — modules et styles

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/Island.tsx:139-380` (`Island`) | oui | le geste passe dans `island-motion.ts` ; `movable` vaut pour toutes les barres ; chevron, icône de réouverture, orientation, `data-moved`, `data-front`, origine du groupe de coin | V |
| `apps/web/src/ui/Island.tsx:411-578` (`IslandLayer`) | oui | `free()` lit l'état déplacé ; voies partagées (D16) ; compteur de remise (D6) ; origines des groupes de coin | V |
| `apps/web/src/ui/island-place.ts:36-73`, `:143`, `:165` | oui | `startOf(bar)` (D3), `snapIsland` (D10), `orientAfterDrop` (D12) ; `nudge` et `placeIsland` réutilisés | V |
| `apps/web/src/ui/island-place.ts:45` `MOVABLE_ROLES` | oui | n'a plus le sens « qui se déplace » : il reste pour « ne se pose pas dans un coin » (`anchorOf`, `ProfileEditor.tsx:315`) ; seul le commentaire change | V |
| `apps/web/src/ui/App.tsx:844-857` (`docked`, `shownDocked`, `grid`) | oui | bandes → îlots au tableau (D3) | V |
| `apps/web/src/ui/App.tsx:944-967` (`BY_ROLE`, `barOf`) | non | le rendu par rôle reste ; l'orientation passe par `data-orient` sur l'îlot | V |
| `apps/web/src/ui/App.tsx:539-555` (`toggleSidebar`) | non | il lit `[data-island="pages"]` et `[data-island-collapse]`, marques gardées | V |
| `apps/web/src/ui/App.tsx:1004` (`OptionsPanel`) | oui | il reçoit le magasin d'îlots et le compteur de remise | V |
| `apps/web/src/ui/OptionsPanel.tsx:217-223`, `:351`, `:764-777` | oui | poignée et glisser par `island-motion.ts` ; position gardée sous `options` | V |
| `apps/web/src/ui/Toolbar.tsx:437` (`data-dock`) | non | `data-dock` reste celui du profil ; l'orientation vient de `.rb-island[data-orient]` | V |
| `apps/web/src/ui/rb.css:46-47`, `:66`, `:75-76`, `:87` (règles `data-dock` left/right) | oui | les mêmes règles valent aussi sous `.rb-island[data-orient="v"]` | V |
| `apps/web/src/ui/rb.css:121-147`, `:277-282` (îlots, coins, chrome) | oui | `data-moved`, `data-front`, rangement en colonnes ou en rangées (D12 bis), poignée 48 px au doigt, chevrons latéraux ; fond inchangé (D21) | V |
| `apps/web/src/ui/icons.ts:47`, `:77`, `:128`, `:141` | oui | ajout de `grip-horizontal` et `chevron-right` (Lucide @7981a0798a, ISC) ; `bars-reset` dans `ACTION_ICONS` (`:287`), icône `reset` réutilisée (`:98`) | V |
| `apps/web/src/ui/SettingsPanel.tsx:148-170` | oui | section « Barres », rangée « Remettre les barres à leur place » | V |
| `apps/web/src/ui/SideBar.tsx` | non | seul son îlot change (D20) | V |
| `apps/web/src/app/island-watch.ts:9-16` (`MOVES`) | oui | `data-orient`, `data-moved` ajoutés aux attributs qui réveillent `fitTop` | V |
| `apps/web/src/ui/layout.ts:9` (`layoutFor`) | non | réutilisé tel quel pour l'annotation | V |
| `apps/web/src/main.ts` (bande de la coque en annotation) | non | annotation inchangée (D22) | S |

### 3.3 Persistance (appareil) et profil

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/device-settings.ts:84-88` (`IslandState`), `:119-145` (`parseIsland`, `islandText`) | oui | champ facultatif `orient` | V |
| `apps/web/src/device-settings.ts:78-81` (`islandKey`) | non | clé inchangée | V |
| `apps/web/src/toolbar.ts:124` (`ACTION_TABLE`) | oui | action `bars-reset` (« Remettre les barres à leur place ») | V |
| `apps/web/src/app/toolbar-host.ts:50`, `:150` | oui | `bars-reset` → `resetBars()` de l'hôte | V |
| `apps/web/src/toolbar-profiles.ts:69` (menu `vue` du profil par défaut) | oui | l'action entre au menu ☰ | V |
| `apps/web/src/toolbar.ts:291`, `:700-720` (`BAR_KEYS`, `serializeProfile`) | non | aucun champ de profil ajouté | V |

### 3.4 Aide

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/shortcuts.ts:159-250` (listes `*_GESTURES`) | oui | `BAR_GESTURES` | V |
| `apps/web/src/ui/HelpPanel.tsx:73-76` | oui | section « Barres » | V |

### 3.5 Tests (une entrée non touchée est un test à garder vert)

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/web/src/ui/Island.test.tsx:60-68`, `:110-135` | oui | chevron et réouverture, rôles sans poignée devenus mobiles | V |
| `apps/web/src/ui/Island.test.tsx` (autres cas) | non | à garder vert (voies, compaction, `track`) | V |
| `apps/web/src/ui/island-place.test.ts` | oui | `startOf`, `snapIsland`, `orientAfterDrop`, voies partagées | V |
| `apps/web/src/device-settings.test.ts:72-142` | oui | `orient` ajouté ; anciennes valeurs relues à l'identique | V |
| `apps/web/src/ui/App.test.tsx:821-828`, `:1324`, `:1604`, `:1687` (`.rb-slot` au tableau) | oui | les bandes deviennent des îlots au tableau ; seuls les cas d'annotation gardent `.rb-slot` | V |
| `apps/web/src/ui/App.test.tsx:1091-1220` (profils à bande `left`/`top`) | oui | attendus de place revus | V |
| `apps/web/src/ui/App.test.tsx:1615` (`[data-island-grip]` : 2) | oui | 5 poignées au profil par défaut (outils, pages, menu, panneaux, historique) ; seul ce nombre change | V |
| `apps/web/src/ui/rb-css.test.ts:257-259`, `:267-273` (fond blanc, aucun flou) | non | à garder vert (D21) | V |
| `apps/web/src/ui/layout.test.ts` | non | à garder vert | V |
| `apps/web/src/ui/OptionsPanel.test.tsx` | oui | poignée, position gardée | V |
| `apps/web/src/ui/SettingsPanel.test.tsx`, `HelpPanel.test.tsx`, `shortcuts.test.ts` | oui | section et liste nouvelles | V |
| `apps/web/src/toolbar-profiles` / `toolbar.test.ts` (profils fournis) | oui | `bars-reset` au menu par défaut | S |
| `apps/web/src/ui/ProfileEditor.test.tsx` | non | à garder vert (`MOVABLE_ROLES` gardé) | V |
| `apps/web/src/ui/SideBar.test.tsx` | non | à garder vert | V |
| `apps/web/src/engine/zone-s6-banc.test.ts` (empreinte S6) | non | à garder vert : aucun changement du moteur | V |
| `apps/web/src/app/island-watch.test.ts` | oui | attributs `data-orient`, `data-moved` | S |

### 3.6 Essais navigateur

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `scripts/essais/oi61-barres-navigateur.mjs` (neuf) | oui | S1 à S5 | — |
| `scripts/essais/c1-profils-navigateur.mjs:124-247` | à vérifier | `[data-dock="left"]` reste vrai ; un attendu de place de bande, s'il y en a, est revu | V |
| `scripts/essais/design-l1-navigateur.mjs:162-171`, `design-l2-navigateur.mjs:267-402`, `design-l3-navigateur.mjs:202-220` | à vérifier | profil simple et bandes : la scène couvre toute la fenêtre, la barre est un îlot | V |
| `scripts/essais/design-l2-navigateur.mjs:38`, `:290` (`MENU_ROWS`, liste exacte du menu ☰) | oui | `bars-reset` ajouté à sa place dans le groupe `vue` ; seule cette ligne change | V |
| `scripts/essais/design-l2-navigateur.mjs:498-504` (S6 768 : 736 px et contenu qui défile) | oui | nouvel attendu : 736 px au plus, `scrollWidth === clientWidth`, deux rangées (D12 bis) | V |
| `scripts/essais/restes-personnalisation-1-navigateur.mjs:84-89` (joué par `verifier.sh:224`) | à mesurer | règle : y = 16 et compacté à 1280 × 800 gardés ; sinon, nouvel attendu de D14 bis | V |
| `scripts/essais/personnalisation-1a-navigateur.mjs`, `restes-og27-navigateur.mjs`, `restes-og19-og14-og24-navigateur.mjs` | non | à garder verts (îlots d'outils et Pages, `fitTop`) | V |

### 3.7 CLI et autres dépôts

| endroit | touché ? | pourquoi | V/S |
|---|---|---|---|
| `apps/cli/src` | non | aucun champ, aucune opération (D26) | V |
| `crates/` (cœur Rust) | non | D25 | V |
| autres dépôts (roomflow2, roomflow2-web) | non | rien de partagé | S |

### Effets de bord sur l'existant

- **Profil simple et profils à bande** : la barre n'est plus une bande qui rétrécit la scène. C'est un îlot posé sur la scène, qui couvre toute la fenêtre. Couvert par `App.test.tsx` (cas à bande revus) et par S4.
- **Menu, historique, panneaux** : ils gagnent une poignée, et l'historique un chevron. La rangée du haut s'élargit de 24 px (souris) ou 48 px (doigt) de chaque côté (D14 bis). Couvert par `Island.test.tsx`, `restes-personnalisation-1-navigateur.mjs:84-89` et `restes-og19-og14-og24-navigateur.mjs`.
- **Repli de la barre d'outils** : le bouton Déplier montre l'icône de l'outil actif, plus `down`. Couvert par `Island.test.tsx:60-68` revu.
- **Panneau d'options** : déplacé, il ne suit plus la barre latérale (`placeOptions` ne sert qu'à la place de départ). Couvert par `OptionsPanel.test.tsx`.
- **Barre trop longue** : elle se range en rangées ou en colonnes au lieu de défiler (D12 bis). Le profil simple retrouve ses colonnes. L'îlot d'outils en 768 passe sur deux rangées au lieu de défiler. Couvert par `design-l2-navigateur.mjs:498-504` (attendu revu) et S4.
- **Fond** : inchangé, blanc opaque (D21). `rb-css.test.ts:257-273` reste vert sans retouche.
- **Menu ☰ du profil par défaut** : une ligne de plus. Couvert par le test des profils fournis.

### Chantiers en cours

- `origin/feat/oi60-barre-pages-etroite` (OI60, pas dans `main`) : `SideBar.tsx`, `rb.css`, `device-settings.ts`, `shortcuts.ts`, `HelpPanel.tsx`, `HelpPanel.test.tsx`, `SideBar.test.tsx`. **Communs** : `rb.css`, `device-settings.ts` (champ `width` de `SidebarState`, voisin de `IslandState`), `shortcuts.ts`, `HelpPanel.tsx`, `HelpPanel.test.tsx`.
- `origin/feat/oh48-nombres` (OH48, à l'étage 1, aucun code poussé). **Communs probables** : `shortcuts.ts`, `HelpPanel.tsx`, `rb.css`, `icons.ts`, `App.tsx`.
- PR #133 (OH46, formule, brouillon) : `App.tsx`, `rb.css`, `shortcuts.ts`, `icons.ts`, `HelpPanel.test.tsx`. **Communs** : les mêmes.
- Worktrees de ce clone : aucun autre (`git worktree list`).

### Termes cherchés

Graphe : `graphify affected "setIsland"`, `graphify affected "MOVABLE_ROLES"` (`--graph ~/.cache/graphes/roomboard/graphify-out/graph.json`).
Texte (`git grep`) : `MOVABLE_ROLES|anchorOf|ISLAND_ANCHORS` ; `roomboard.ilot|islandKey|ISLAND_KEY_PREFIX` ; `data-island-grip|data-island-collapse` ; `rb-slot` ; `dock: "left"|dock: "top"|data-dock` (`apps/web/src`, `scripts/essais`) ; `"simple"` (`scripts/essais`) ; `role: "(menu|tools|panels|history|pages|annotation)"` ; `ACTION_TABLE|isKnownAction` (`apps/cli/src`) ; `grip|chevron|collapse|down|reset` (`icons.ts`) ; `*_GESTURES` (`shortcuts.ts`) ; `rb-corner|rb-island|backdrop|box-shadow` (`rb.css`) ; `data-present-bar`. Coffre : « roomboard îlots barres déplaçables repliables », « roomboard piège îlot poignée glisser pointeur ». Contre-relecture 1 : `background|backdrop|blur` (`rb-css.test.ts`) ; `placeWithin` (`app/table-picker.ts`) ; `MENU_ROWS|S6 768|scrollWidth` (`design-l2-navigateur.mjs`) ; `y === 16` (`restes-personnalisation-1-navigateur.mjs`) ; `data-island-grip` (`App.test.tsx`) ; `DOCK_LABELS|ANCHOR_LABELS|Emplacement` (`ProfileEditor.tsx`) ; `RESERVED_BAR_IDS` ; `iconFor`. Constats : `docs/architecture-constats.md` (îlot, barre, Toolbar, OptionsPanel, SideBar) : aucune ligne ouverte sur ces zones.

### Modules à réutiliser ou à étendre

| besoin du chantier | module existant (chemin:ligne) | interface appelée ou étendue | décision |
|---|---|---|---|
| glisser au pointeur (doigt, souris, stylet) | `ui/pointer-gesture.ts:19` | `startPointerGesture(e, { move, finish })` | réutiliser |
| borner l'îlot à la case | `ui/island-place.ts:143` | `placeIsland(anchor, size, area, at, corners)` | réutiliser |
| pas clavier 16 / 64 px | `ui/island-place.ts:165` | `nudge(at, key, big)` | réutiliser |
| place de départ d'une bande | `ui/island-place.ts:62` (`anchorOf`) | nouveau `export function startOf(bar: Toolbar): { readonly anchor: Anchor; readonly orient: Orient }` : `floating` → `{ anchorOf(bar), orient: isSide ? "v" : "h" }` ; `top` → `top-center`/`h` ; `bottom` → `bottom-center`/`h` ; `left` → `side-start`/`v` ; `right` → `side-end`/`v` | étendre |
| aimantation | `ui/island-place.ts` | nouveau `export function snapIsland(p: Point, size: Box, area: Box, reach?: number): { readonly at: Point; readonly edges: { readonly x: "start" \| "end" \| null; readonly y: "start" \| "end" \| null } }` (`reach` = 24 par défaut, ligne de marge `EDGE`) | étendre |
| orientation au lâcher | `ui/island-place.ts` | nouveau `export type Orient = "h" \| "v"` ; `export function orientAfterDrop(cur: Orient, edges: SnapEdges): Orient` (D12 : bords aimantés seulement, aucune mesure) | étendre |
| voies partagées (même ancre) | `ui/island-place.ts:70` (`sideCorners`), `:126` (`belowAbove`) | `Corners` gagne `beside?: number` (largeur des îlots `side-*` déjà posés du même côté, écart compris) ; `laneOf` décale `x` de `beside` ; voie centrée : `above` (déjà au type) est lu aussi pour `top-center`/`bottom-center` | étendre |
| garder position, repli, orientation | `device-settings.ts:84`, `:156-158` | `IslandState` gagne `readonly orient?: Orient \| null` ; `island()` et `setIsland()` inchangés | étendre |
| geste, clavier, repli, écriture, partagés par `Island` et `OptionsPanel` | code de `Island.tsx:296-343` (`write`, `commit`, `startDrag`, `onGripKey`, `toggle`) | **nouveau module** `ui/island-motion.ts`, extrait d'`Island.tsx` (deuxième utilisateur : `OptionsPanel`) ; interface DA-2 | nouveau module (extraction) |
| bouton de chrome (poignée, chevron) | `Island.tsx:83` (`ChromeButton`) | exporté tel quel pour `OptionsPanel` | réutiliser |
| recalage au redimensionnement | `Island.tsx:487-504` (`sizes`, `track`), `app/island-watch.ts` | inchangés ; `MOVES` gagne `data-orient`, `data-moved` | réutiliser |
| remise à la place du profil | `Island.tsx:522` (`profile` keyed) | clé `[profileId, epoch]` ; `IslandLayerProps.epoch?: Accessor<number>` | étendre |
| icône du bouton de réouverture | `ui/icons.ts:363` | `iconFor(item, stateIcon)` sur l'outil actif de la barre, sinon sur son premier élément visible | réutiliser |
| ranger en colonnes ou en rangées | `rb.css:47`, `:533` (bande verticale en colonnes), `:133` (`data-wrap`) | mêmes règles sous `.rb-island[data-orient]` | réutiliser |
| icônes | `ui/icons.ts:47`, `:128`, `:141`, `:287` | `grip-horizontal`, `chevron-right` ajoutés ; `reset` réutilisée | étendre |
| raccourcis de l'Aide | `ui/shortcuts.ts:159-250`, `HelpPanel.tsx:73` | `BAR_GESTURES: readonly GridGesture[]` ; `GestureSection` | étendre |

## 4. Hypothèses à revoir

**Niveau 1 — visibles des utilisateurs ou difficiles à défaire**

- **H1** Les barres en bande deviennent des îlots au tableau (D3) : le profil simple perd sa bande pleine hauteur. Repli : une case « Barres fixes en bande » dans Réglages, qui rend la grille pour les `dock` non `floating`.
- **H2** Une barre trop longue se range en rangées ou en colonnes, jamais par défilement (D12 bis, arbitrage de l'orchestrateur). Visible en 768 px. Repli : `data-wrap` seulement sous le panneau des profils, comme avant.
- **H3** Bouton de réouverture = icône de l'outil actif, ou du premier élément (D13). Repli : chevron `down` comme aujourd'hui.
- **H4** Seuil d'aimantation de 24 px vers la ligne de marge de 16 px (D10). Repli : une constante.
- **H5** Orientation par le bord aimanté seulement, au lâcher (D12). Repli : orientation figée à celle de départ.
- **H14** Îlot d'outils à 1280 × 800 : y = 16 visé ; s'il descend à cause des poignées de 48 px au doigt, l'attendu change (D14 bis).
- **H15** La rangée d'emplacement de l'éditeur s'intitule « Place de départ : <barre> » (D21 bis).
- **H6** Changer l'emplacement dans l'éditeur ne déplace pas une barre déjà déplacée (D18). Repli : effacer l'état de l'appareil de cette barre à chaque changement d'emplacement dans l'éditeur.
- **H7** « Remettre les barres à leur place » rend aussi le repli et l'orientation du profil, et ne touche que le profil montré (D6).

**Niveau 2**

- **H8** Entrée et Échap sur la poignée rendent le focus à la scène, sans annuler les pas déjà faits (D9).
- **H9** Poignée de 24 px de large à la souris, 48 px sous `any-pointer: coarse` (D8).
- **H10** Dernier îlot touché devant, non gardé (D17).
- **H11** La clé `…​.options` du panneau d'options peut entrer en collision avec une barre de profil d'identifiant `options` (défaut déjà présent, non créé ici). Repli : ajouter `options` à `RESERVED_BAR_IDS` (`toolbar.ts:289`).
- **H12** Le menu ☰ et la barre de droite n'ont pas de chevron (moins de 3 boutons, D14).
- **H13** Deux îlots centrés de même ancre : le second passe dans la voie suivante (D16).

## 5. Décisions d'architecture

**DA-1 — Îlot de coin déplacé : hors du flux, même composant.**
Contexte : le menu, l'historique et les panneaux sont posés en flex dans leur groupe de coin, dont la largeur sert aux voies centrées.
Décision : non déplacés, ils restent dans le groupe. Pendant un glisser ou une fois déplacés, `data-moved="1"` les sort du flux (`position: absolute`). Ils sont posés en px de la case moins l'origine du groupe : `top-start` `{16, 16}`, `top-end` `{area.w − 16 − endBox.w, 16}`, `bottom-start` `{16, area.h − 16 − bottomBox.h}`. `Island` reçoit pour cela `origin?: Accessor<Point>`.
Conséquences : aucun remontage pendant le geste, le groupe se rétrécit seul et les voies se recalculent. Le calcul des coins (`topCorners`, `bottomCorners`) ne change pas.

**DA-2 — `ui/island-motion.ts`, un seul geste pour tous les îlots.**
Contexte : `OptionsPanel` doit se déplacer comme les barres ; recopier `startDrag`, `onGripKey`, `toggle` et `write` serait une duplication nette d'`Island.tsx:296-343`.
Décision : `export function createIslandMotion(o: { readonly store?: IslandStore; readonly profileId: string; readonly id: string; readonly start: { readonly collapsed: boolean; readonly orient: Orient }; readonly shown: () => Point | null; readonly place: (p: Point) => Point; readonly area: Accessor<Box>; readonly size: Accessor<Box>; readonly locked?: () => boolean; readonly reorients?: boolean }): IslandMotion`, avec `interface IslandMotion { readonly at: Accessor<Point | null>; readonly drag: Accessor<Point | null>; readonly collapsed: Accessor<boolean>; readonly orient: Accessor<Orient>; readonly front: Accessor<boolean>; onGripDown(e: PointerEvent): void; onGripKey(e: KeyboardEvent): void; home(): void; toggle(): void; expand(): void; stop(): void }`.
Conséquences : `Island` et `OptionsPanel` l'appellent ; l'aimantation et l'orientation (`snapIsland`, `orientAfterDrop`) n'y vivent qu'une fois.

**DA-3 — Remise par recréation des îlots.**
Contexte : `Island` lit l'appareil une fois, à sa création (`Island.tsx:140-142`).
Décision : `resetBars()` (dans `App`) écrit `NO_ISLAND` pour chaque barre du profil montré et pour `options`, puis incrémente `epoch`. `IslandLayer` met la clé de son `<Show keyed>` à `[profileId, epoch]`, et son `equals` (`Island.tsx:522`, qui ne compare aujourd'hui que `a[0]`) compare aussi `a[1]`, et `OptionsPanel` relit l'appareil quand `epoch` change.
Conséquences : aucun signal de magasin à ajouter à `DeviceSettings` ; le même chemin que le changement de profil (T11), déjà testé.

**DA-4 — Bandes converties au tableau, grille gardée pour l'annotation.**
Contexte : la demande veut des barres flottantes « malgré les paramètres de placement » ; la coque mesure la bande d'annotation.
Décision : `shownFloating` reçoit toutes les barres du tableau ; `shownDocked` ne rend plus que la barre d'annotation. `startOf(bar)` traduit le `dock` en ancre et en orientation.
Conséquences : le format du profil et l'éditeur restent tels quels. Le repli de H1 est une seule condition dans `App.tsx`.

## 6. Scénarios d'acceptation

Joués par les tests vitest des modules touchés et par `scripts/essais/oi61-barres-navigateur.mjs` (Chromium de Playwright, `?fichiers=repli`, 1280 × 800 sauf mention).

- **S1 — Chaque barre au doigt.** Profil par défaut, 1280 × 800, contexte `hasTouch`. Choisir l'outil Stylo (le panneau d'options s'affiche). Pour l'îlot d'outils, Pages, menu ☰, historique, barre de droite et panneau d'options :
  - glisser la poignée au doigt (`PointerEvent` `pointerType: "touch"`) de 200 px vers le bas et 150 px vers la droite : l'îlot suit, entier dans la fenêtre ;
  - la zone de prise de la poignée mesure au moins 48 × 48 px.
  Replier, en touchant le bouton de repli de chacun :
  - outils et historique (chevron) : il ne reste que la poignée et le bouton de réouverture, dont l'icône est celle du Stylo pour les outils, d'Annuler pour l'historique ;
  - Pages : il reste la poignée et les onglets Pages et Calques ;
  - panneau d'options : il reste la poignée et le bouton `sliders-horizontal` ;
  - le menu ☰ et la barre de droite n'ont pas de chevron (D14).
  Recharger la page, puis choisir à nouveau le Stylo : mêmes places, mêmes replis. `localStorage` contient `roomboard.ilot.defaut.<barre>` pour chacune, et `roomboard.ilot.defaut.options`. Captures 2x pour la porte visuelle (fond blanc opaque, ombre, séparateurs).
- **S2 — Souris, aimantation, orientation.** 1280 × 800, souris.
  - Glisser la poignée de l'historique jusqu'à ce que son bord gauche soit à 30 px du bord de la fenêtre (14 px de la marge, sous 24) : au lâcher, `left` vaut exactement 16.
  - Glisser la barre de droite (2 boutons, environ 180 px de haut en vertical) jusqu'au bord gauche, à y = 300 (mi-hauteur, loin du haut et du bas) : au lâcher, `x = 16`, `data-orient="v"`, l'îlot est plus haut que large et entier dans la fenêtre.
  - La glisser au bord bas, à x = 600 : `data-orient="h"`, le bas de l'îlot est à 800 − 16.
  - Commencer un glisser de la barre de droite, avancer de 100 px, puis appuyer sur Échap : l'îlot revient au départ, et sa clé reste celle d'avant.
  - Profil simple : la barre d'outils verticale, plus haute que 800 − 32 px, se range en deux colonnes ou plus ; `Profil` et `Réglages` sont visibles et touchables ; `scrollHeight === clientHeight` (D12 bis).
- **S3 — Clavier seul.** 1280 × 800, barre de droite à sa place de départ (son bord droit à 1280 − 16). Lire sa position `(x0, y0)`, avec y0 = 16.
  - Tab jusqu'à sa poignée ; ← trois fois : `x = x0 − 48`, `y = 16` ; Maj + ↓ : `y = 80`. Recharger : `(x0 − 48, 80)`.
  - Entrée : le focus revient à la scène, et la touche P choisit le Stylo.
  - Tab jusqu'au chevron de l'historique, Espace : il se replie ; Entrée sur le bouton de réouverture : il se déplie.
  - Début sur la poignée de la barre de droite : retour à `(x0, 16)` ; son libellé dit « Début : remettre à sa place » (D9 bis).
  - L'Aide (`?`) montre la section « Barres » avec ces gestes.
- **S4 — Fenêtre redimensionnée, profil simple, remise.**
  - Déplacer l'îlot d'outils en bas à droite, puis passer la fenêtre de 1280 × 800 à 800 × 600 : l'îlot reste entier dans la fenêtre ; revenir à 1280 × 800 : il est à sa place gardée (elle n'a pas été réécrite).
  - Choisir le profil simple : la barre d'outils (bande `left`) est un îlot vertical à gauche, et Pages est posée à sa droite sans la recouvrir ; aucun `.rb-slot` ; la barre se déplace.
  - Revenir au profil par défaut : places gardées. Menu ☰ → « Remettre les barres à leur place » : toutes les barres reviennent à la place du profil, dépliées selon le profil, et les clés `roomboard.ilot.defaut.*` sont effacées. Même résultat par Réglages → Barres.
- **S5 — Rien dans le fichier, rien dans le profil, Pages intacte.** Après S1 :
  - enregistrer le tableau : le `.roomboard` est identique, octet pour octet, à celui d'avant les gestes ;
  - exporter le profil : le `.rbprofile` ne contient ni position, ni `orient`, ni `collapsed` changé ;
  - un fichier ancien s'ouvre à l'identique ;
  - barre Pages : ses boutons, ses onglets et (OI60 fusionnée) sa poignée de largeur répondent toujours ; les deux poignées ne se recouvrent pas ;
  - mode annotation : la barre d'annotation reste en bande ;
  - l'empreinte S6 est inchangée.

## 7. Hors périmètre

- La barre d'annotation (bande mesurée par la coque) et la barre de Présentation (`PresentLayer.tsx:103`, `data-present-bar`).
- Les barres attachées à leur cible, qui la suivent (arbitrage D) : barres du rideau et du projecteur (`CurtainPart.tsx:148-153`, `SpotlightPart.tsx:174-178`), barre d'objet (`ObjectBar`), barre d'instrument (`InstrumentBar`), rangée des symboles de maths (`MathSymbolsRow`), commandes de média et de modèle 3D (sections du panneau d'options, 0331), rangée contextuelle des préréglages (elle suit l'îlot d'outils).
- Les fenêtres déjà déplaçables par leur propre geste : calculatrice, temps, hasard (`ToolWindow`, `CalculatorLayer`). Les ramener au modèle d'îlot serait un autre chantier.
- L'îlot des onglets des tableaux et `#etat` : ils ne sont pas une barre du profil (`tabs` est réservé, `toolbar.ts:289`), et leur place se déduit de l'îlot d'outils (L2-30 c).
- Les boutons de la barre Pages et sa largeur (OI60).
- Toute écriture de la position dans le profil (repli de 0307, seulement si Jérôme le demande).
- L'aimantation entre îlots.
- Le cœur Rust, le format `.roomboard`, le format `.rbprofile`, la CLI.

Estimation pour le plan : **8 tâches**.
1. `island-place.ts` : `startOf`, `snapIsland`, `orientAfterDrop`, voies partagées.
2. `device-settings.ts` : champ `orient`.
3. `island-motion.ts` (extraction) et `Island` (toutes les barres mobiles, chevron, réouverture, orientation, origine de coin, avant-plan).
4. `App` : bandes converties et `resetBars`, avec l'action `bars-reset`, `toolbar-host`, le profil par défaut et la section de Réglages.
5. `OptionsPanel` mobile.
6. Styles et icônes (`data-orient`, rangement sans défilement, poignée 48 px, chevrons ; fond inchangé).
7. Aide : `BAR_GESTURES`.
8. Essai navigateur `oi61-barres-navigateur.mjs` et essais existants revus.

Les tâches 1 et 2 sont parallèles. La 3 dépend des deux. Les 4, 5 et 6 dépendent de la 3. La 7 est libre. La 8 vient en dernier.

## 8. Portes immédiates

Aucune.
