# Plan — OT34, ne plus rien perdre
> Exécution : étage 3 de nouvelle-feature — la session qui a cadré exécute.

**Spec** : `docs/plans/ot34-ne-rien-perdre-cadrage.md`.

| id | titre | dépend de | fichiers touchés | worktree | qui | preuve | scénario | section |
|----|-------|-----------|------------------|----------|-----|--------|----------|---------|
| T1 | Coque : copies et derniers fichiers | — | `crates/roomboard-shell/src/{lib,recovery,recents}.rs`, `apps/desktop/src-tauri/*` | partagé | session | `cargo test -p roomboard-shell recovery recents`, `coque-csp.test.sh` | S2, S5 | #t1 |
| T2 | Format et suivi des copies | — | `app/recovery-file.ts`, `app/recovery.ts` et tests | partagé | session | vitest `recovery` | S1, S6 | #t2 |
| T3 | Rangements IndexedDB et coque | T1, T2 | `platform/recovery-idb.ts`, `platform/recovery-tauri.ts` et tests | partagé | session | vitest `recovery-` | S1, S2, S6 | #t3 |
| T4 | Fermeture à trois choix, « Enregistré » | — | `platform/{controller,files,host-tauri}.ts`, `app/{workspace,question-queue,pdf-choice}.ts`, `ui/CloseDialog.tsx` | partagé | session | vitest `controller`, `workspace`, `host-tauri`, `CloseDialog` | S3, S4 | #t4 |
| T5 | Reprise au lancement | T2, T3, T4 | `app/{workspace,container-io}.ts`, `ui/RecoveryDialog.tsx`, `ui/App.tsx`, `main.ts` | partagé | session | vitest `workspace`, `RecoveryDialog` | S1, S2, S6 | #t5 |
| T6 | Derniers fichiers | T1 | `ui/MenuBar.tsx`, `app/workspace.ts`, `platform/host-tauri.ts` | partagé | session | vitest `MenuBar`, `workspace` | S5 | #t6 |
| T7 | Encre d'annotation | T2 | `app/annotation-page.ts`, `platform/annotation-*.ts` | partagé | session | vitest `annotation` | S1 | #t7 |
| T8 | Essai navigateur, coque, mesures, aide | T1 à T7 | `scripts/essais/ot34-reprise-navigateur.mjs`, `coque-simulee.mjs`, `verifier.sh`, `HelpPanel.tsx`, docs | partagé | session | l'essai affiche `OK` | S1 à S6 | #t8 |

### Tâche T1 — Coque
Réutilise : `save.rs` — `Draft::open`, `Drafts::add`. Tests : verrou d'un vivant, copie d'un mort, 7 jours, noms refusés, cible changée, liste de dix, chemin hors liste.
### Tâche T2 — Format et suivi
Interface : `createRecovery({ store, parts, version, dirty, busy, tell })` → `touch`, `drop`, `adopt`, `move`. Interdit : écrire un média déjà écrit ; écrire pendant un contact.
### Tâche T3 — Rangements
Réutilise : `platform/idb.ts` — `lazyDb`, `finished`, `result`. Un contrat commun joué sur les deux rangements.
### Tâche T4 — Fermeture
Réutilise : `ui/toast.ts` — `showToast` ; `ui/modal-inert.ts` — `inertBehind`. Interdit : fermer après un enregistrement annulé ou en échec.
### Tâche T5 — Reprise
Réutilise : `createContainerIO` (nouvelle entrée `restore`), `renderPageThumb`.
### Tâche T6 — Derniers fichiers
Réutilise : `ws.openDocument`.
### Tâche T7 — Annotation
Réutilise : `createRecovery` côté principal ; la fenêtre d'annotation n'écrit rien elle-même.
### Tâche T8 — Preuves
Processus tué par SIGKILL, puis relance sur le même profil de navigateur ; mesures : document vide, normal, 450 Mo.
