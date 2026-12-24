# OS17 · réglages de rendu du groupe B — cadrage

Demande (brief OS17) : les optimisations de rendu qui dépendent du matériel s'essaient par un réglage, éteint par défaut.
Sources : rapport OR90 de latence § 6 ; `docs/essais/or91-latence-pc.md` ; mesures PC d'OS7 et d'OS16 (brief) ; diff d'OS11.

## Décisions (prises par l'ouvrier)
- D1 · B1, B3, B5 sont faits malgré les mesures du PC (16,7 ms en 3840 × 2160 sur carte Intel) : ces mesures ne disent
  rien d'un écran tactile interactif, qui est la cible. Éteints, ils ne coûtent rien.
- D2 · Une section « Essais de fluidité » dans « Réglages » réunit B1 à B7 et les aperçus d'OS11. La prédiction (É2)
  reste dans « Affichage de l'encre » : elle n'est pas un essai.
- D3 · Les six réglages neufs s'appliquent sans recharger la page (un écran tactile n'a pas de barre d'adresse dans la
  coque, et un rechargement perd le dessin). B2 et B7 rechargent, comme avant.
- D4 · Adresse : `?essais=effacement,opaque,surligneur,reduite,plein-ecran,gestes`. Rien n'est gardé sur l'appareil.
- D5 · B3 : la toile de scène est remplacée par un clone opaque, et revient à alpha dès qu'un cadre web vit sur la page.
- D6 · B5 : au plus 2560 × 1440 pixels de tampon (densité réduite), image étirée par le navigateur.
- D7 · B4 et B1 ne touchent que la toile vive Canvas 2D : avec WebGL2 (B7) ils sont sans effet.
- D8 · B6 : plein écran demandé au toucher ; un refus ou Échap remet le réglage à « éteint ».
- B8 : non fait (brief).

## Modules à réutiliser ou à étendre
`engine/settings.ts`, `ui/SettingsPanel.tsx`, `engine/render/canvas2d.ts`, `platform/fullscreen.ts`, `scripts/essais/or91-latence-banc.mjs`.

## Carte d'impact
Touché : réglages, panneau, rendu 2D, montage de la session, banc, doc. Non touché : cœur Rust, format, CLI (aucun champ
de document), coque (la permission de plein écran existe déjà).

## Scénarios
- S1 réglages éteints : mêmes pixels et mêmes appels au cœur que `main`.
- S2 chaque réglage allumé : mêmes pixels de scène (B5 : mêmes traits, tampon plus petit).
- S3 un réglage allumé puis éteint à chaud revient au comportement de `main`.
