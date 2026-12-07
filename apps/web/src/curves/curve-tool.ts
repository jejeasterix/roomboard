// OK16 (M15) : ce que l'outil « Courbe » fait sur la page montrée : tracer (et poser le repère s'il manque, même étape),
// modifier, masquer, effacer ; et refaire les courbes quand le repère de la page change. Une étape d'annulation par geste.
import type { Bounds, Change, Command, CoreDocument, GridView } from "../core/api";
import { calcMessage, type Calculator } from "../core/calculator";
import { pageFrame, PAGE_HEIGHT, PAGE_WIDTH } from "../engine/page";
import { axesOf } from "../engine/repere";
import type { Measure } from "../engine/text-layout";
import { gridScaleOf, repereGrid } from "../grid-edit";
import { curveCommands, curvesOf, labelBox, nextCurve, readCurveInput, replaceCurveCommands, type Curve, type CurveCommand, type CurveEnv } from "./curve-model";

export const EMPTY_CURVE = "Écrivez une expression en x, par exemple 2x + 1.";
export const OUTSIDE_CURVE = "Cette courbe ne passe pas dans la page : déplacez l'origine ou changez le pas du repère.";

export interface CurveBoard {
  readonly doc: Pick<CoreDocument, "page" | "element" | "elementIds">;
  readonly engine: {
    state(): { readonly page: string };
    runAll(cmds: readonly CurveCommand[]): Change | null;
    run(cmd: Command): Change | null;
    select(ids: readonly string[]): void;
  };
  readonly measure: Measure;
}

/** Bande tracée : le cadre de la page ; en Infini, deux pages de large et de haut autour de l'origine. */
function clipOf(grid: GridView, page: ReturnType<CoreDocument["page"]>): Bounds | null {
  const axes = axesOf(grid);
  if (axes === null || page === null) return null;
  return pageFrame(page) ?? { x0: axes.originX - PAGE_WIDTH, y0: axes.originY - PAGE_HEIGHT, x1: axes.originX + PAGE_WIDTH, y1: axes.originY + PAGE_HEIGHT };
}

/** Repère et bande d'une page dont la grille est `grid` ; null sans repère. */
export function curveEnvOf(page: ReturnType<CoreDocument["page"]>, grid: GridView | null, calc: Calculator, measure: Measure): CurveEnv | null {
  const axes = axesOf(grid);
  const clip = grid === null ? null : clipOf(grid, page);
  if (axes === null || clip === null) return null;
  return { evaluate: (src, xs) => calc.evaluateAt(src, xs), axes, clip, measure };
}

/** Courbes de la page montrée. */
export const shownCurves = (b: CurveBoard): Curve[] => curvesOf(b.doc, b.engine.state().page);

/** Trace `input` (ou remplace la courbe de texte `editing`) ; pose le repère s'il manque ; la courbe posée est choisie.
 *  Rend null, ou la phrase qui dit ce qui ne va pas. */
export function traceCurve(b: CurveBoard, calc: Calculator, input: string, editing: string | null): string | null {
  const page = b.engine.state().page;
  const view = b.doc.page(page);
  if (view === null) return null;
  const { name, expr } = readCurveInput(input);
  if (expr === "") return EMPTY_CURVE;
  const pre: Command[] = [];
  let grid = view.grid;
  if (axesOf(grid) === null) {
    grid = repereGrid(grid, gridScaleOf(view));
    if (grid !== null) pre.push({ type: "SetGrid", page, grid });
  }
  const base = curveEnvOf(view, grid, calc, b.measure);
  if (base === null) return null;
  const curves = curvesOf(b.doc, page);
  const old = curves.find((c) => c.label === editing) ?? null;
  const others = curves.filter((c) => c !== old);
  const env = { ...base, avoid: boxesOf(b.doc, others) };
  const next = nextCurve(others);
  const spec = {
    name: old?.name ?? (name !== null && !others.some((c) => c.name === name) ? name : next.name),
    color: old?.color ?? next.color,
    expr,
    hidden: old?.hidden ?? false,
  };
  const r = old === null ? curveCommands(page, spec, env) : replaceCurveCommands(b.doc, page, old, spec, env);
  if (!r.ok) return r.error === "outside" ? OUTSIDE_CURVE : calcMessage({ error: r.error, ...(r.sign === undefined ? {} : { sign: r.sign }) }) || EMPTY_CURVE;
  const change = b.engine.runAll([...pre, ...r.cmds]);
  const made = curvesOf(b.doc, page).find((c) => change?.ids.includes(c.label));
  if (made !== undefined) b.engine.select(made.ids);
  return null;
}

const boxesOf = (doc: Pick<CoreDocument, "element">, cs: readonly Curve[]) => cs.flatMap((c) => labelBox(doc, c) ?? []);

export function setCurveHidden(b: CurveBoard, c: Curve, hidden: boolean): void {
  b.engine.run({ type: "SetStyle", ids: c.ids, patch: { opacity: hidden ? 0 : 100 } });
}

export function removeCurve(b: CurveBoard, c: Curve): void {
  b.engine.run({ type: "Delete", ids: c.ids });
}

/** Suivi du repère : les courbes d'une page dont l'origine ou le pas a changé sont refaites, dans le lot de ce changement.
 *  `seen` garde le repère de chaque page vue (posé par `look` au changement de page). */
export function createCurveFollow(deps: { readonly doc: Pick<CoreDocument, "page" | "element" | "elementIds">; readonly calc: Calculator; readonly measure: Measure }) {
  const seen = new Map<string, string>();
  const keyOf = (page: string): string => {
    const a = axesOf(deps.doc.page(page)?.grid);
    return a === null ? "" : `${a.originX},${a.originY},${a.spacingX},${a.spacingY}`;
  };
  return {
    /** Repère de la page retenu sans rien refaire (page montrée, fichier ouvert). */
    look(page: string): void {
      seen.set(page, keyOf(page));
    },
    follow(change: Change): CurveCommand[] {
      if (change.full) return [];
      const out: CurveCommand[] = [];
      for (const page of change.pages) {
        const key = keyOf(page);
        const before = seen.get(page);
        seen.set(page, key);
        // Repère inchangé ou retiré : rien à refaire. Repère posé ou remis (avant : aucun, ou page jamais vue) : les courbes
        // sont refaites dans le repère d'arrivée (celles du lot qui vient de le poser sont refaites à l'identique).
        if (before === key || key === "") continue;
        const view = deps.doc.page(page);
        const env = curveEnvOf(view, view?.grid ?? null, deps.calc, deps.measure);
        if (env === null) continue;
        const all = curvesOf(deps.doc, page);
        for (const c of all) {
          const r = replaceCurveCommands(deps.doc, page, c, { name: c.name, color: c.color, expr: c.expr, hidden: c.hidden }, { ...env, avoid: boxesOf(deps.doc, all.filter((o) => o !== c)) });
          // Hors de la page dans le nouveau repère : la courbe garde ses lignes (rien n'est effacé).
          if (r.ok) out.push(...r.cmds);
        }
      }
      return out;
    },
  };
}
