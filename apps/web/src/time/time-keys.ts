// OH14 (DA-4, cadrage #12) : touches de la fenêtre du temps, quand elle est choisie (focus dedans). Sans DOM.
// null : la touche remonte (page, Aide, raccourcis) ; "swallow" : arrêtée sans action ; "leave" : Échap.
import { inControl, type KeyLike } from "../engine/input/keys";
import type { IntervalPlan } from "./intervals";
import type { TimeTab } from "./time-tab";

export type TimeCommand =
  | { readonly type: "preset"; readonly min: number }
  | { readonly type: "digit"; readonly d: number }
  | { readonly type: "erase" }
  | { readonly type: "step"; readonly by: 1 | -1 }
  | { readonly type: "start" }
  | { readonly type: "toggle" }
  | { readonly type: "reset" }
  | { readonly type: "watch-toggle" }
  | { readonly type: "lap" }
  | { readonly type: "watch-reset" }
  // OT87 : les trois précédentes sont les boutons du boîtier ; en intervalles, elles mènent la séance.
  | { readonly type: "watch-mode"; readonly intervals: boolean }
  | { readonly type: "plan"; readonly plan: IntervalPlan }
  | { readonly type: "interval-sound"; readonly on: boolean }
  | { readonly type: "hourglass"; readonly on: boolean }
  | { readonly type: "clock-step"; readonly by: 5 | -5 }
  | { readonly type: "clock-random" }
  | { readonly type: "clock-look"; readonly look: "hands" | "digits" | "both" }
  | { readonly type: "clock-mode"; readonly exercise: boolean }
  | { readonly type: "clock-set"; readonly minutes: number };
export type TimeKeyResult = TimeCommand | "leave" | "swallow" | null;

/** Touches qui remontent toujours : Tab (passer d'un bouton à l'autre), pages, Aide. */
const PASS: ReadonlySet<string> = new Set(["Tab", "PageUp", "PageDown", "?"]);
const FN = /^F([1-9]|1[0-2])$/;
/** Touches qu'un contrôle focalisé fait à sa façon (bouton, case, onglet, segment). */
const CONTROL_NATIVE: ReadonlySet<string> = new Set([" ", "Spacebar", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
const UP: ReadonlySet<string> = new Set(["ArrowRight", "ArrowUp"]);
const DOWN: ReadonlySet<string> = new Set(["ArrowLeft", "ArrowDown"]);
const SPACE: ReadonlySet<string> = new Set([" ", "Spacebar"]);

/** Le contrôle focalisé garde la touche ; Entrée sur une case n'a pas d'action propre : elle revient à la fenêtre. */
export function controlTakes(key: string, target: KeyLike["target"]): boolean {
  if (!CONTROL_NATIVE.has(key) || !inControl(target)) return false;
  const box = target?.tagName?.toUpperCase() === "INPUT" && target.type?.toLowerCase() === "checkbox";
  return !(box && key === "Enter");
}

/** Chiffre de la touche : le caractère, sinon la place sur la rangée des chiffres ou le pavé (clavier français sans Maj). */
function digitOf(e: KeyLike): number | null {
  if (/^[0-9]$/.test(e.key)) return Number(e.key);
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code ?? "");
  return m === null ? null : Number(m[1]);
}

export function timeKey(e: KeyLike, tab: TimeTab, onControl: boolean): TimeKeyResult {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return null;
  const key = e.key;
  if (PASS.has(key) || FN.test(key)) return null;
  if (key === "Escape") return "leave";
  if (onControl && CONTROL_NATIVE.has(key)) return "swallow";
  const low = key.length === 1 ? key.toLowerCase() : key;
  if (tab === "timer") {
    if (key === "+" || key === "=") return { type: "step", by: 1 };
    if (key === "-" || key === "−") return { type: "step", by: -1 };
    const d = digitOf(e);
    if (d !== null) return { type: "digit", d };
    if (key === "Backspace") return { type: "erase" };
    if (key === "Enter") return { type: "start" };
    if (SPACE.has(key)) return { type: "toggle" };
    if (low === "r") return { type: "reset" };
  } else if (tab === "stopwatch") {
    if (SPACE.has(key)) return { type: "watch-toggle" };
    if (low === "t") return { type: "lap" };
    if (low === "r") return { type: "watch-reset" };
  } else {
    if (UP.has(key)) return { type: "clock-step", by: 5 };
    if (DOWN.has(key)) return { type: "clock-step", by: -5 };
    if (low === "h") return { type: "clock-random" };
  }
  return "swallow";
}
