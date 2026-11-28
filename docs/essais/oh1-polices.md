# OH1 — Polices livrées de même largeur : essais et mesures

Cadrage : `docs/plans/oh1-polices-cadrage.md`. Essai : `scripts/essais/oh1-polices-navigateur.mjs`.

## Pré-essai H1-10 (LibreOffice lit `<profil>/user/fonts/`)

Machine : VM, `soffice --version` → `LibreOffice 26.2.6.3 620(Build:3)`. Carlito-Regular.ttf de `google/fonts`
(commit 605c9f29dd57, licence OFL 1.1 lue, SHA-256 `f6418f708baede9789daef5d458c0f53d2a888af9820e8062934e504fedc6595`),
dans un profil jetable, jamais installée dans le système.

| profil | polices du PDF (`/BaseFont`) |
|---|---|
| sans `user/fonts/` | `/BaseFont/BAAAAA+NotoSans-Regular` |
| avec `user/fonts/Carlito-Regular.ttf` | `/BaseFont/BAAAAA+Carlito-Regular` |

Verdict : H1-10 confirmée (variante : profil neuf, polices copiées dans `user/fonts/` avant le premier lancement ; aucun second lancement nécessaire).
