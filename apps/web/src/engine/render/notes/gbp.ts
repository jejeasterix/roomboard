/// <reference path="./inline.d.ts" />
// OT93 : rectos des billets Charles III, fichiers de l'album d'images de la Banque d'Angleterre recopiés octet pour octet
// (https://www.flickr.com/photos/bankofengland/albums/72157662787666013, taille « Medium 640 », mot « SPECIMEN » compris).
// © Bank of England, CC BY-NC-ND 2.0 ; hors de la licence du dépôt (THIRD_PARTY_NOTICES.md).
// Ne pas recompresser, recadrer ni remplacer : `money-notes.test.ts` compare leurs empreintes.
import n5 from "./gbp-5.jpg?inline";
import n10 from "./gbp-10.jpg?inline";
import n20 from "./gbp-20.jpg?inline";
import n50 from "./gbp-50.jpg?inline";

/** Adresse `data:` par marque de billet (`money-mark.ts`). */
export const GBP_NOTES: Readonly<Record<string, string>> = { "GBP/note/500": n5, "GBP/note/1000": n10, "GBP/note/2000": n20, "GBP/note/5000": n50 };
