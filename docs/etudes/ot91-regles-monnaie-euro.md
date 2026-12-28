# Reproduire les pièces et les billets en euros : règles lues à la source (OT91, 2026-12-26)

**Verdict : billets et pièces peuvent prendre leur vrai dessin, sans demande préalable, sous les conditions ci-dessous.** Relevé technique, pas un avis juridique.

## Textes lus
| Texte | Lien | Lu ? |
|---|---|---|
| BCE, « Images and reproduction rules » | https://www.ecb.europa.eu/euro/banknotes/images/html/index.en.html | oui, 2026-12-26 |
| BCE, FAQ de reproduction | https://www.ecb.europa.eu/euro/banknotes/images/html/ecb.faq_reproduction_rules_euro_banknotes.en.html | oui, 2026-12-26 |
| BCE, « Disclaimer & copyright » | https://www.ecb.europa.eu/services/disclaimer/html/index.en.html | oui, 2026-12-26 |
| Décision BCE/2013/10, version consolidée au 2021-01-04, article 2 | http://publications.europa.eu/resource/celex/02013D0010-20210104 | oui, 2026-12-26 (Office des publications ; EUR-Lex ne répondait pas) |
| Commission, règles sur les pièces et les billets | https://economy-finance.ec.europa.eu/euro/euro-coins-and-notes/copyright-and-reproduction-rules-euro-coins-and-notes_en | oui, 2026-12-26 |
| Communication 2011/C 41/03 de la Commission | https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:52011XC0208(01) | **non lue** : EUR-Lex a répondu 503 puis plus rien, l'Office des publications 404. La page de la Commission ci-dessus en donne la règle |

## Billets à l'écran (article 2, § 3, f)
- « the word SPECIMEN […] is incorporated diagonally across the reproduction in Arial font or a font similar to Arial font » ; longueur « at least 75 % of the length of the reproduction », hauteur « at least 15 % of the width », couleur « non-transparent (opaque) […] contrasting with the dominant colour ».
- « the resolution of the electronic reproduction in its 100 % size does not exceed 72 dots per inch ».
- **Ce que fait RoomBoard** : les fichiers de la BCE, octet pour octet. Un billet rendu transparent, recoloré, réécrit, étiré ou retourné perd l'image et reprend le dessin simple.
- **Écart mesuré** : le fichier du 10 € fait 363 px pour 127 mm, soit 72,6 dpi ; ceux de 50 et 100 €, 72,03 et 72,05. C'est l'arrondi de la BCE, qui les publie comme images à 72 dpi. Les réduire serait les modifier : gardés tels quels.

## Billets imprimés (article 2, § 3, a et d)
- Une face : « equal to or greater than 125 % of both the length and width, or equal to or less than 75 % of both ». Deux faces : 200 % ou 50 %.
- Une partie d'une face : « smaller than one third of the original front side ».
- **Ce que fait RoomBoard** : billet posé à 3 unités par mm, soit 46 % sur une page ordinaire en A4 (297 mm pour 1 920 unités) et 66 % si l'A4 est agrandi en A3. Entre 75 % et 125 %, ou coupé par le bord au-delà d'un tiers, l'export prend le dessin simple et le dit (`notePrintable`). Recto seulement.
- **Limite** : l'outil Photo et « Cette page » (fonds) copient l'écran en image ordinaire, comme une capture : la copie d'un billet n'est plus reconnue, donc plus contrôlée à l'impression.
- **Limite** : l'échelle choisie ensuite dans la boîte d'impression n'est pas connue de RoomBoard.

## Droit de livrer ces images dans un dépôt public et une application
- « users of this website may make free use of the information obtained directly from it », distribution et reproduction comprises, si elle « must appear accurately and the ECB must be cited as the source » ; toute modification est dite. Page des images : « You are free to use images of euro banknotes without prior authorisation as long as you comply » avec la décision.
- **Lecture retenue** : le droit est établi pour ces images. Source et absence de modification sont dites dans `THIRD_PARTY_NOTICES.md` et dans l'Aide.
- **À surveiller** : si RoomBoard devient payant, l'acheteur doit être prévenu, avant de payer et à chaque accès, que ces images sont gratuites sur le site de la BCE.

## Pièces
- Permises : « reproductions in a format without relief (drawings, paintings, films) provided that they are not detrimental to the image of the euro ». Droit d'auteur de la face commune : Union européenne, dont l'exercice est confié à chaque État sur son territoire.
- Faces nationales : loi de chaque État émetteur. **Aucune dans RoomBoard.**
- **Ce que fait RoomBoard** : aplats et traits ; le volume (ombre, arête) s'arrête au bord de la pièce.

## Nouvelle série
Les billets de la série suivante ne sont pas encore émis ; à relire quand la BCE donnera une date.
