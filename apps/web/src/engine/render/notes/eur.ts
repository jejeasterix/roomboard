/// <reference path="./inline.d.ts" />
// OT91 : rectos des billets « Europe », fichiers de la BCE recopiés octet pour octet (« Banknotes ES2 Specimen 72dpi.zip », signature
// Lagarde, 72 dpi, mot « specimen » compris). © Banque centrale européenne ; hors de la licence du dépôt (THIRD_PARTY_NOTICES.md).
// Ne pas recompresser, recadrer ni remplacer : `money-notes.test.ts` compare leurs empreintes.
import n5 from "./eur-5.jpg?inline";
import n10 from "./eur-10.jpg?inline";
import n20 from "./eur-20.jpg?inline";
import n50 from "./eur-50.jpg?inline";
import n100 from "./eur-100.jpg?inline";

/** Adresse `data:` par marque de billet (`money-mark.ts`). */
export const EUR_NOTES: Readonly<Record<string, string>> = { "EUR/note/500": n5, "EUR/note/1000": n10, "EUR/note/2000": n20, "EUR/note/5000": n50, "EUR/note/10000": n100 };
