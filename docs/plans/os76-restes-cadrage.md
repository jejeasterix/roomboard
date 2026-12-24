# OS76 — cadrage : défauts trouvés sous Windows et restes de la revue

## Demande
Corriger 8 points (brief OS76, Jérôme 23/12), chacun avec un test rouge puis vert, sans autre changement visible. Gabarit : courte.

## Décisions
| # | point | décision | source | réversible |
|---|---|---|---|---|
| 1 | essai vidéo | morceaux de 50 ms, redessin à chaque pas, fin dès la première donnée, borne 3 s ; reste non bloquant | brief ; `recording.ts` ; décision 0406 (l'essai de 250 ms change, pas la règle) | oui |
| 2 | Présenter | le moteur retient s'il montre encore son dernier ajustement ; la présentation réajuste au redimensionnement ; sortie : 2 s | brief ; `engine.ts` resize | oui |
| 3 | `.rtf` à image liée | aucun réglage de Word connu, sûr et limité à la conversion, ne passe l'avis : sécurité inchangée, message plus clair au délai | brief ; `office/com.rs` | oui |
| 4 | taille | deux décimales quand les deux nombres se confondent | brief | oui |
| 5 | même fichier, deux onglets | commande de coque qui compare deux chemins déjà accordés ; documents accordés aussi retenus sous leur forme canonique | brief ; note OS18 « lecteur réseau » | oui |
| 6 | PageUp/Down | « Outils de classe » garde ces touches, comme les autres panneaux | `App.tsx` keepPageKeys | oui |
| 7 | « Modifier dans l'application d'origine » | `.docx`, `.odt` avec relation externe non hypertexte : même accord ; un modèle joint sur un disque à lettre ne demande rien | brief ; `originals.rs` | oui |
| 8 | étalements | `reduce` sur les tableaux de taille libre | P2-7 | oui |

## Carte d'impact
`recording.ts`, `present.ts`, `engine.ts` (fitPage, fitBounds, followTop ; rien du repeint, PR 255), `App.tsx`, `container.ts`, `workspace.ts`, `host-tauri.ts`, `main.ts`, `office-import.ts`, coque (`lib.rs`, `main.rs`, `originals.rs`, `liens.rs`), `pdf-board.ts`, `pdf-tables.ts`. CLI : aucun format ni commande changé.

## Scénarios (à essayer sous Windows : OS77)
S1 « Enregistrer » est présent dans la coque. S2 « Présenter » ajuste la page au plein écran, puis à la sortie. S3 le même fichier par `Z:\` puis UNC : un second onglet sans cible, avec l'avis « déjà ouvert » (comportement OS14). S4 `.docx` à image externe : question avant Word.
