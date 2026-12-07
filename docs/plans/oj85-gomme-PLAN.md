# OJ85 — La gomme : plan

Cadrage : `docs/plans/oj85-gomme-cadrage.md`. Gabarit : courte. Tout par la session, à la suite (les tâches partagent
`engine.ts`, `toolbar-host.ts`, `App.tsx` : aucun lot parallèle).

| id | titre | dépend | fichiers touchés | preuve |
|----|-------|--------|------------------|--------|
| T1 | Paume : trois doigts sans taille | — | `engine/input/contact.ts`, `contact.test.ts`, `router.test.ts`, `scripts/essais/gomme-paume-navigateur.mjs` (S6 seulement) | vitest des deux fichiers, rouge puis vert ; essai navigateur gomme-paume joué |
| T2 | Relevé des touchers | T1 | `engine/input/contact-log.ts` (+ test), `router.ts`, `app/board-session.ts`, `ui/SettingsPanel.tsx` (+ test), `ui/settings.css`, `ui/App.tsx` | vitest des fichiers, rouge puis vert |
| T3 | Gomme « objet entier » | — | `engine/tools/eraser.ts` (+ test), `engine/engine.ts`, `engine/tools/tool.ts`, `app/annotation-page.ts`, `app/toolbar-host.ts`, `toolbar.ts` (`ANNOTATION_REMOTE_ACTIONS`) (+ tests) | vitest, rouge puis vert |
| T4 | Rangée Gomme, effacer la page, avis Annuler, raccourcis | T3 | `ui/Toolbar.tsx`, `ui/item-state.ts`, `ui/icons.ts`, `ui/rb.css`, `ui/toast.ts`, `ui/Toasts.tsx`, `engine/input/keys.ts`, `ui/App.tsx`, `app/toolbar-host.ts`, `ui/HelpPanel.tsx`/`shortcuts.ts` (liste de l'Aide) + tests ; `scripts/essais/personnalisation-2-navigateur.mjs` (S8.4 : zéro confirmation, avis) | vitest, rouge puis vert ; `tsc` |
| T5 | Essai navigateur, captures, protocole | T1–T4 | `scripts/essais/oj85-gomme-navigateur.mjs` (nouveau, ajouté à `verifier.sh --e2e`), `docs/design/captures/gomme/`, `docs/essais/gomme-paume.md` | essai joué localement (navigateur seul, sans `--e2e`), puis CI de la PR |

## T1 — Paume
- Test rouge `contact.test.ts` : `isTightCluster` de trois boîtes 0 × 0 serrées → vrai ; trois écartées (> 160 px) → faux ; deux → faux.
- Test rouge du routeur : trois touchers sans `contact` posés en 100 ms à moins de 160 px, outil Stylo → `begin(id<0, "eraser")`, aucun trait gardé.
- Code : retirer l'exigence de géométrie de `isTightCluster`. L'annulation (`onClose`, `cancel`) reste sans écriture (déc. 2).
- Essais OG25 qui affirment le contraire de la déc. 1 : `router.test.ts` (déc. 11) et S6 de `gomme-paume-navigateur.mjs` (1 × 1 serrés : maintenant un anneau et un trait coupé) ; seules ces assertions changent.

## T2 — Relevé
- `contact-log.ts` : `createTouchLog(max = 5)` : `start(id, w, h)`, `grow(id, w, h)`, `palm(id)`, `refuse(id, why)`, `end(id, cancelled)`, `entries()`, `clear()`, `subscribe(fn)`. Entrée : `{ width, height, sized, eraser, cancelled, why? }` (plus grande taille vue ; `why` : `tool:<nom>`, `late`, `busy`, `off`, `retouch`).
- Routeur : dépendance facultative `touchLog` ; `tryPalm` dit pourquoi il refuse un toucher large ; appelle `start` / `grow` / `palm` / `refuse` / `end` pour les seuls touchers. Test rouge : refus par outil Sélection relevé.
- Session : un relevé par fenêtre (`sharedTouchLog()`), passé au routeur. Panneau Réglages : section « Relevé des touchers » (props `touchLog`).
- Textes : « Touchez l'écran avec un doigt, puis avec la paume : la taille lue s'affiche ici. » (vide) ; ligne : « 34 × 30 px », « l'écran ne donne pas la taille », « · gomme », « · annulé par l'écran » ; « La paume gomme à partir de 80 px. » ; bouton « Vider le relevé ».

## T3 — Objet entier
- Test rouge `eraser.test.ts` : avec `whole() === true`, un passage sur un trait → `runAll([Delete [trait]])` seul ; aperçu `hidden` contient le trait ; tableau jamais ; `whole() === false` : inchangé.
- Test rouge aussi : aperçu en objet entier, `erasers[].mode === "object"` (le rendu ne coupe aucun trait).
- `ToolContext.eraserWhole?()` lu au `begin` ; moteur : `eraserWhole` dans l'état, `setEraserWhole(on)`.
- Actions : `eraser-whole`, `eraser-part` (choisissent la gomme et le mode), dans `ANNOTATION_REMOTE_ACTIONS`. Vue publiée d'annotation : `eraserWhole`, `elementCount`. Tests : `toolbar-host.test.ts`, `annotation-page.test.ts`, `annotation.test.ts` (relais).

## T4 — Rangée, avis, clavier
- `EraserRow` (comme `MagnetRow`) : outil gomme → séparateur, deux `IconButton` (`data-eraser-mode="part|whole"`, `pressed`), puis `data-eraser-clear` (grisé page vide). CSS : 48 px au moins.
- `ToastMessage.action?: { label, run }` : bouton dans l'avis, `pointer-events: auto`, 48 px.
- `keys.ts` : `eraserModeKey` (Maj+E seule) ; `appShortcut` : Ctrl/Cmd+Maj+X → `page-clear`. `App.tsx` : branchés hors annotation. Aide : les deux raccourcis listés.
- `page-clear` : plus de `confirm` (`PAGE_CLEAR_MESSAGE` retiré s'il ne sert plus) ; `HostTargets.notify?(m)` montre l'avis « Page effacée. » + « Annuler » ; « Annuler » ne défait que si la version du document n'a pas bougé ; `page-clear` dans `ANNOTATION_REMOTE_ACTIONS` ; `annotation-page.ts` donne ses vrais `pageElementIds`. Tests `item-state`, `profile-edit` revus pour `page-clear` en annotation.

## T5 — Essai et captures
- Essai navigateur S1–S5 du cadrage (Playwright, `deviceScaleFactor` 2, motifs de `gomme-paume-navigateur.mjs`), captures avant (main d'origine) et après dans `docs/design/captures/gomme/`.
- Jugement `impeccable` de la rangée et du relevé.
- `docs/essais/gomme-paume.md` (existant) : mise à jour, protocole court pour Jérôme sur l'ENI, dont le réglage Windows des gestes à trois et quatre doigts.
