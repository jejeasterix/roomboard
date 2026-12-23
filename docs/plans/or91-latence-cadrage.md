# OR91 — latence du stylet et du tactile : cadrage

**Demande** (Jérôme, 23/12) : « Essaye de réviser le code pour optimiser la latence. Des test sur ENI pendant le salon ont
montré une certaine latence désagréable », puis : « Non : on avance avec les mesures de la VM et du PC ».
Gabarit : courte, deux PR. Source : revue OR90 (mesures, `fichier:ligne`), OJ81 (`oj81-latence-stylet-cadrage.md`).

## Décisions

| # | point | décision | source |
|---|---|---|---|
| D1 | A1 | listes d'ids et vues d'éléments gardées par version du document, côté TypeScript ; vignette refaite 700 ms après la dernière écriture | OR90 § 2 |
| D2 | A1, vues partagées | aucune copie : types en lecture seule, liste gelée. Contrôle : suite web entière jouée une fois avec des vues gelées en profondeur | OR90, « Risques » |
| D3 | A1, version | toute écriture passe par `Document::done` ou `bump` ; seule `relink_assets` ne la fait pas avancer, et elle n'écrit que `assets[id].linked`, absent des vues. Aucune mise à jour distante n'entre dans un document ouvert (`from_update_v1` en crée un neuf) | `media.rs`, `commands.rs` |
| D4 | A3 | rejet par boîte dans `erase_with`, avant tout calcul ; même marge que le préfiltre de la gomme d'objet, code partagé (`ink/hit.rs`) | OR90 § 3 |
| D5 | A7, Pot | l'outil quitté retire son curseur de case ; la page changée le garde, comme avant | OR90 § 4 |
| D6 | A7, centre | la marque reste montrée avec le Stylo (OH47 #20 : « changer d'outil le garde ») ; un trait qui ne la touche pas se peint seul | `select.test.ts` OH47 |
| D7 | A8 | seuls des traits venus au-dessus de la pile attendent 700 ms ; tout autre changement refait la liste tout de suite. Un lâcher se repère sur la ligne voisine montrée au début du geste | à revoir (réversible) |
| D8 | A9 | moteur, surface et affichage direct lus sur les contextes ouverts ; une ligne au pied de « Réglages », une au banc | OR90 § 6 |
| D9 | test M14 | défaut du test, pas du diff : il échoue sur `main` dès que l'empreinte SHA-256 prend quelques ms. Il attend maintenant les écritures | mesuré, voir l'état |
| D11 | A2 | l'index des places garde le repère yrs de chaque élément (`Hook`), jamais une référence : un élément supprimé rend `None`. Les écritures gardent la recherche par rang | `yrs` `branch.rs`, « SharedRef … unsafe » |
| D12 | genres | la couche Wasm lit ids et genres d'une page en un parcours par version | mesuré : 6 parcours par relâché |
| D13 | A4 | un trait qui ne touche ni bord ou nom de cadre, ni badge, ni voile de présentation se peint seul, découpé comme dans la scène entière | OR90 § 4 |
| D14 | A5 | un son avance de 0,25 s au moins (un centième pour un son court). Une vidéo repeint toujours la scène à chaque image : la peindre seule changerait l'ordre d'empilement | à revoir |
| D15 | A6 | paliers grossiers omis quand le palier courant est complet, seulement si le navigateur joint les tuiles sans couture (Chromium oui ; WebKit non, mesuré : 64/255) | mesuré |
| D10 | groupe B | rien n'est construit | brief |

## Carte d'impact

- Vues et listes : `core/wasm-core.ts`, partagé avec la CLI (V) ; tests : `src/core`, CLI.
- Gomme : `ink/erase.rs`, `ink/hit.rs`, appelée par `cmd_erase` (V) ; test : équivalence avec et sans rejet.
- Scène : `canvas2d.ts` `appendStrokes` (V) ; test : `canvas2d-append.test.ts`, empreintes du banc.
- Barre latérale : `SideBar.tsx`, `layer-list.ts`, `App.tsx` (V).
- Effets de bord : vignette et liste des calques en retard de 700 ms pendant l'écriture.
- Chantiers en cours : PR 133 (`oh46-formule`), non touchée.
- Réutilisé : `finite_box` (`ink/hit.rs`), `appendStrokes` (OJ81), index des places (OH29), `commun.mjs`.

## Scénarios

- S1 : page de 1 500 traits, écrire : le relâché ne relit pas la page.
- S2 : même page, zoomer, pincer, glisser un trait : aucune relecture par cran.
- S3 : gommer : le relâché ne dépend plus des traits éloignés ; mêmes pixels.
- S4 : barre des pages ou onglet Calques ouvert, écrire : rien n'est refait pendant l'écriture.
- S5 : « Réglages » et `?banc` disent le moteur graphique.

## Hors périmètre

Groupe B, autres défauts d'OR90, latence d'un ENI (aucun n'a été mesuré).
