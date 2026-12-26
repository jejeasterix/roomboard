# Cadrage — OT37, trouver et comprendre (lot 5 de la revue OS90)

## 1. Demande
Un enseignant trouve un outil sans connaître son nom, et tout ce qu'il lit lui parle. Gabarit : chantier.
Source de rang 1 : le go de Jérôme du 25/12 sur la revue OS90 (C1 à C28, § 6, S2 à S5) et sa demande sur l'aimant.

## 2. Décisions

| # | Point | Décision | Source | Réversible |
|---|---|---|---|---|
| D1 | Profil « Simple » | Barre d'outils en îlot, en une colonne à gauche, où elle était déjà (décidé en codant : la revue, § 10, dit la rangée du haut hors de portée d'un jeune élève ; deux colonnes seulement sous 765 px de haut environ, mesuré) : Stylo, Gomme, Sélection, Annuler, Couleurs, Outils de classe, Page précédente, Page suivante ; et le Menu. Neuf boutons. La barre des pages n'y est plus | C9, brief 2 | oui |
| D2 | « Couleurs » | Action neuve `colors` : ouvre et ferme la rangée du trait (couleurs, palette, épaisseurs, surligneur). Le surligneur et les épaisseurs manquants d'OT35 sont donc à un toucher, sans dixième bouton. Au choix dans l'éditeur | brief 11 | oui |
| D3 | « Barre en bas », Fonds, Profil, Retirer la page, Annotation dans « Simple » | Dans son menu | brief 11 | oui |
| D4 | Profil personnel | Inchangé : aucune case ajoutée à `CATALOG_ADDITIONS` | brief 2 et 10 | oui |
| D5 | Aimant | Action de profil `magnet` à côté de « Grille ». Page sans grille : grille de carreaux au pas par défaut, `visible: false`, `snap: true` | brief 10 | oui |
| D6 | Deux choix séparés | « Grille » ne change que `visible`, « Aimant » que `snap`. Cacher garde la grille dans la page (avant : elle était retirée). Renverse OG69 G4 et, pour ce bouton, G5 (aimant allumé d'office) ; le Créateur garde G5 | brief 10 | oui |
| D7 | Bouton Aimant de la rangée des formes | Montré seulement si aucune barre du profil ne porte « Aimant » : un profil personnel ne perd rien | brief 10 | oui |
| D8 | Exporter | Le menu groupe au rendu les lignes `export-*` sous « Exporter » (sous-liste, comme « Derniers fichiers »). Aucun profil n'est réécrit | § 6 | oui |
| D9 | Profil | Retiré du menu de « Par défaut » et « Annotation au démarrage » ; gardé dans celui de « Simple », qui n'a pas d'îlot en haut à droite | § 6 | oui |
| D10 | Texte | Outil Texte : couleur, taille et police dans la rangée, avant et pendant la frappe ; le panneau ne les montre plus que pour un texte choisi. Police absente pendant la frappe : le moteur ne la met pas en forme (`FormatAction`), et `engine/` est à OT57 | § 6 | oui |
| D11 | Symboles de maths | Bouton « √ » dans la rangée ; fermé au départ, choix gardé sur l'appareil ; Ctrl+. les ouvre aussi. Renverse H8 | C18 | oui |
| D12 | Tableau | Rangée de commandes seulement avec une case active ; rangée du texte seulement pendant la frappe | C17 | oui |
| D13 | Réglages | Titre, bouton Fermer, phrases ; « Diagnostic » replié porte prédiction, essais, relevé, WebGL2. Clés et adresse inchangées | C13 | oui |
| D14 | « Bloc de code » | Hors de la boîte « Outils de classe » et de sa recherche ; toujours au choix dans l'éditeur de profil. Renverse OI69 et, sur ce point, OT58 D1 | § 6 | oui |
| D15 | Un mot par chose | « Stylo » (et non Crayon ; le compas a une « mine »), « Filmer le tableau » et « Filmer » (« Enregistrer » ne dit plus que garder le document ou la vidéo), « Épaisseur », « Retirer le fond », « Aimant ». Les anciens mots entrent dans `vocabulaire-interdit.json` ; la recherche comprend encore « crayon » et « enregistrer en vidéo ». Renverse OJ61 (nom de l'outil) et OT58 D3 | C20 | oui |

> OT74 (25/12) : le resserrement de la barre à 960 px (`compactOf`) cède devant une taille de barre choisie au curseur du profil. Voir `ot74-taille-barre-cadrage.md`, D6 et D7.

## 3. Carte d'impact

| Endroit | Touché | Pourquoi |
|---|---|---|
| `toolbar-profiles.ts`, `toolbar.ts` | oui, V | D1 à D5, D9 |
| `ui/Toolbar.tsx`, `ui/item-state.ts`, `ui/FormatRow.tsx`, `ui/MathSymbolsRow.tsx` | oui, V | D2, D5 à D7, D10 à D12 |
| `ui/MenuBar.tsx` | oui, V | D8 |
| `ui/SettingsPanel.tsx`, `engine/settings.ts` (libellés) | oui, V | D13 |
| `ui/OptionsPanel.tsx`, `ui/tool-options.ts` | oui, V | D10 |
| `ui/panel-hosts.tsx`, `ui/GridPanel.tsx`, `engine/engine.ts` (`toggleMagnet` seul) | oui, V | D5, D6 |
| `app/table-picker.ts` | oui, V | C17 |
| `crates/`, CLI, formats | non, V | `visible` et `snap` existent déjà dans le format |

- **Effets de bord** : page à grille cachée puis Créateur (choisir un modèle la montre : `GridPanel.test`) ; anciennes copies de profils (`profile-upgrade.test`) ; annotation du bureau, sans style ni symboles (`Toolbar.test`).
- **Chantiers en cours** : OT58 (`ClassToolsSheet`, `HelpPanel`, `import`, `shortcuts`), OT57 (`engine/`, `instruments/`, `InstrumentLayer`).
- **Termes cherchés** : `magnet`, `aimant`, `Magnétisme`, `grid-toggle`, `SIMPLE_PROFILE`, `data-format`, `data-reglage`, `export-pdf`.
- **Modules à réutiliser** : `StyleRow` (D2), `turn` de `MenuBar` (D8), `openRowPicker` d'`OptionsPanel` (D10), `device-settings` (D11), `withKind` et `toGrid` de `grid-edit` (D5).

## 4. Hypothèses à revoir
- Le Stylo ne suit pas l'aimant : une écriture calée serait illisible.
- « Couleurs » reste ouvert jusqu'au toucher suivant.

## 6. Scénarios
- S1 « Simple » : neuf boutons ; Couleurs donne le rouge et le surligneur ; le menu enregistre.
- S2 Aimant sur une page sans grille : rien ne se voit, un rectangle se cale ; éteint, il ne se cale plus ; Grille montrée ou non, l'aimant ne bouge pas.
- S3 Menu à 1280 × 800 : tient en entier ; « Exporter » mène aux quatre formats.
- S4 Texte : taille et couleur choisies avant la frappe sont celles du texte ; « √ » ouvre les symboles, et le choix tient au redémarrage.
- S5 Réglages : phrases, Fermer ; « Diagnostic » montre les essais.
- S6 Tableau : aucune commande avant un tableau ; 5 et 4 saisis montrent « 5 × 4 ».

## 7. Hors périmètre
Recherche d'outil, aide, message de fichier inconnu (OT58). Moteur et instruments (OT57). Release.

## 8. Portes immédiates
Aucune.
