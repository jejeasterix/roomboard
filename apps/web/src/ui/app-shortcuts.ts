/** Raccourcis de la fenêtre de l'application, écoutés par `App.tsx` (qui pose et retire l'écoute). */
import type { Accessor, Setter } from "solid-js";
import { appShortcut, calculatorKey, eraserModeKey, coverKey, gridKey, inModal, instrumentKey, photoKey, recordKey, textKey } from "../engine/input/keys";
import type { DeviceSettings } from "../device-settings";
import type { ToolbarHost } from "../app/toolbar-host";
import { PALM_ERASER_LABELS } from "./SettingsPanel";
import { showToast } from "./toast";
import type { AppProps, Panel } from "./App";

export function createShortcutHandler(deps: {
  /** Les props de l'App, lues à la frappe. */
  readonly props: Pick<AppProps, "present" | "backgrounds">;
  readonly annotating: () => boolean;
  readonly presenting: Accessor<boolean>;
  readonly panel: Accessor<Panel | null>;
  readonly setPanel: Setter<Panel | null>;
  readonly leaveEditor: (go: () => void) => void;
  readonly host: ToolbarHost;
  readonly optionSettings: DeviceSettings;
  readonly togglePhoto: (how: "touch" | "key") => void;
  readonly openRecord: (how: "touch" | "key") => void;
  readonly toggleSourceCover: () => void;
}): (e: KeyboardEvent) => void {
  const { props, annotating, presenting, panel, setPanel, leaveEditor, host, optionSettings, togglePhoto, openRecord, toggleSourceCover } = deps;
  const onShortcut = (e: KeyboardEvent): void => {
    const key = { key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey, isComposing: e.isComposing, target: e.target instanceof HTMLElement ? e.target : null };
    // OS13 (U1-10) : sous une boîte modale, aucun raccourci ; seul Ctrl+Maj+F agit (il referme « Fonds »).
    if (inModal(e.target) && (appShortcut(key) !== "backgrounds" || panel() === "code" || panel() === "activity")) return;
    // OG69 (G4, G5 ; HE5 levée) : Ctrl+' bascule la grille, Ctrl+Maj+' ouvre le Créateur, Alt+G bascule l'aimant.
    const grid = annotating() ? null : gridKey(key);
    // Créateur ouvert : la grille du document ne change pas sous le brouillon (Ctrl+', Alt+G sans effet ; Ctrl+Maj+' le ferme).
    if (grid !== null) {
      e.preventDefault();
      // Les actions de la barre (`ACTIONS`) ; Créateur ouvert, seul Ctrl+Maj+' agit (il le ferme).
      if (!e.repeat && (panel() !== "grid" || grid === "grid")) host.runAction(grid);
      return;
    }
    // OH45 (#29) : J, Q, U, C posent un instrument (lettres seules, hors champ, hors annotation).
    const inst = annotating() ? null : instrumentKey(key);
    if (inst !== null) {
      e.preventDefault();
      if (!e.repeat) host.runAction(inst);
      return;
    }
    // OH46 (#21) : N ouvre ou ferme la calculatrice (lettre seule, hors champ, hors annotation).
    if (!annotating() && calculatorKey(key)) {
      e.preventDefault();
      if (!e.repeat) host.runAction("calculator");
      return;
    }
    // OH13 (#20, #21) : Alt+R, Alt+P, Alt+L ; Ctrl+Maj+R dans l'application seulement (`present.f5` = application).
    const cov = annotating() ? null : coverKey(key, props.present?.f5 ?? false);
    if (cov !== null) {
      e.preventDefault();
      if (!e.repeat) host.runAction(cov);
      return;
    }
    // OH17 (O18) : Alt+Maj+P ouvre la Photo, cadre sur la vue entière (hors champ, hors annotation) ; ouverte, la range.
    if (!annotating() && photoKey(key)) {
      e.preventDefault();
      if (!e.repeat) togglePhoto("key");
      return;
    }
    // OJ61 (O19) : Alt+Maj+E lance l'enregistrement (barre montrée), puis l'arrête (hors champ, hors annotation).
    if (!annotating() && recordKey(key)) {
      e.preventDefault();
      if (!e.repeat) openRecord("key");
      return;
    }
    // OI77 (D11) : Alt+Maj+L lit l'image sélectionnée seule, sinon la page (hors champ, hors annotation).
    const texte = annotating() ? null : textKey(key);
    if (texte !== null) {
      e.preventDefault();
      if (!e.repeat) {
        if (texte === "source-cover") toggleSourceCover();
        else host.runAction("recognize-text");
      }
      return;
    }
    const action = annotating() ? null : appShortcut(key);
    if (action === "palm-eraser") {
      e.preventDefault();
      if (e.repeat) return;
      const on = !optionSettings.palmEraser();
      optionSettings.setPalmEraser(on);
      showToast({ text: on ? PALM_ERASER_LABELS.on : PALM_ERASER_LABELS.off });
      return;
    }
    if (action === "class-tools") {
      e.preventDefault();
      if (!e.repeat && !presenting()) leaveEditor(() => setPanel((cur) => (cur === "class-tools" ? null : "class-tools")));
      return;
    }
    if (action === "present") {
      e.preventDefault();
      if (!e.repeat) host.runAction("present");
      return;
    }
    // OJ85 (déc. 9) : Ctrl+Maj+X efface la page ; Maj+E choisit la Gomme et passe de « partie » à « objet entier ».
    if (action === "page-clear") {
      e.preventDefault();
      if (!e.repeat) host.runAction("page-clear");
      return;
    }
    if (!annotating() && eraserModeKey(key)) {
      e.preventDefault();
      if (!e.repeat) host.runAction("eraser-switch");
      return;
    }
    if (props.backgrounds === undefined || action !== "backgrounds") return;
    e.preventDefault();
    leaveEditor(() => setPanel((cur) => (cur === "backgrounds" ? null : "backgrounds")));
  };
  return onShortcut;
}
