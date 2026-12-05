/**
 * Stylo (D20, D38) : encre vive par le StrokeBuilder du cœur (un push par image), une seule CommitStroke au relâché.
 * Points prédits (OF44) : passés au builder comme points provisoires, à la pression du dernier point reçu ; le contour
 * vif les couvre avec la géométrie du trait (lissage, largeur), sans queue dessinée à part ni enregistrement. "cancel" (fin anormale, D39) garde l'encre reçue ; "abort" (second doigt, paume) n'écrit rien.
 * Pression (D8, HL3-4) : 0,5 tant qu'aucune valeur hors de {0 ; 0,5} n'a été vue, suivie ensuite.
 */
import type { CellLink, StrokeBuilderApi, StrokeStyle } from "../../core/api";
import { cellContaining } from "../table-geom";
import { AUTO_MIN_PX, recognizeStroke, straightenCommands } from "../straighten";
import { lookFrom, type Look } from "../../core/look";
import type { InkFade, ItemStyle } from "../item-style";
import { screenToWorld } from "../camera";
import type { CloseReason } from "../input/gesture";
import type { InputSample } from "../input/sampler";
import type { LiveStrokeView } from "../render/renderer";
import type { GestureTool, LivePart, ToolContext } from "./tool";

interface LiveStroke {
  readonly page: string;
  readonly style: StrokeStyle;
  /** T9 (M2, cadrage #5) : effacement lu au début du trait, comme la couleur. */
  readonly fade: InkFade;
  /** OH16 : « Redresser les formes », lu au début du trait, comme l'effacement. */
  readonly straighten: boolean;
  /** OG11 : transparence du style courant, figée au début du trait (le stylo n'a ni tirets, ni tracé, ni angles). */
  readonly look: Look | undefined;
  readonly builder: StrokeBuilderApi;
  /** Triplets x, y, pression monde de tout le trait (envoyés au relâché). */
  readonly all: number[];
  /** Triplets reçus depuis la dernière image. */
  pending: number[];
  outline: Float32Array;
  /** Triplets prédits monde du dernier `extend` ; lus par `flush` seulement sur une image qui reçoit des points. */
  ahead: Float32Array;
  /** Vrai quand `outline` couvre des points prédits : à recalculer sans eux sur l'image suivante sans point nouveau. */
  showsAhead: boolean;
}

const EMPTY = new Float32Array(0);
const NONE: ReadonlySet<string> = new Set<string>();

/** Aspect d'un trait de Stylo (plein, droit, sans angles) : transparence et variabilité du style courant. Aussi celui du tracé d'un instrument. */
export function penLook(s: Partial<Pick<ItemStyle, "opacity" | "variability">>): Look | undefined {
  return lookFrom({ strokeStyle: "solid", roughness: 0, roundness: "sharp", opacity: s.opacity ?? 100, variability: s.variability }, null);
}

/** OG11 : le style courant (`ItemStyle`) ; un style de stylo seul (couleur, épaisseur) vaut opaque. */
export function createPenTool(ctx: ToolContext, style: () => StrokeStyle & Partial<Pick<ItemStyle, "opacity" | "variability" | "inkFade" | "straighten">>): GestureTool {
  const strokes = new Map<number, LiveStroke>();
  let pressureVaries = false;

  const pressureFor = (raw: number): number => {
    const p = Math.min(1, Math.max(0, raw));
    if (pressureVaries) return p;
    if (p !== 0 && p !== 0.5) {
      pressureVaries = true;
      return p;
    }
    return 0.5;
  };

  const add = (l: LiveStroke, samples: readonly InputSample[]): void => {
    const cam = ctx.camera();
    for (const s of samples) {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || !Number.isFinite(s.pressure)) continue;
      const [x, y] = screenToWorld(cam, s.x, s.y);
      const p = pressureFor(s.pressure);
      l.pending.push(x, y, p);
      l.all.push(x, y, p);
    }
  };

  /** Un push par image : points reçus, et prédits seulement sur une image qui en reçoit (stylet arrêté, ils s'effacent). */
  const flush = (l: LiveStroke): void => {
    if (l.pending.length === 0 && !l.showsAhead) return;
    const ahead = l.pending.length > 0 ? l.ahead : EMPTY;
    l.outline = l.builder.push(new Float32Array(l.pending), ahead);
    l.showsAhead = ahead.length > 0;
    l.pending = [];
  };

  /** Prédits en triplets monde, à la pression du dernier point reçu : la pointe garde la largeur du trait. */
  const aheadOf = (l: LiveStroke, predicted: readonly InputSample[]): Float32Array => {
    const n = l.all.length;
    if (predicted.length === 0 || n < 3) return EMPTY;
    const cam = ctx.camera();
    const p = l.all[n - 1] ?? 0.5;
    const out: number[] = [];
    for (const s of predicted) {
      if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
      const [x, y] = screenToWorld(cam, s.x, s.y);
      out.push(x, y, p);
    }
    return out.length > 0 ? new Float32Array(out) : EMPTY;
  };

  return {
    begin(pointerId, samples) {
      const cur = style();
      const st: StrokeStyle = { color: cur.color, width: cur.width };
      const l: LiveStroke = {
        page: ctx.page(),
        style: st,
        fade: cur.inkFade ?? "off",
        straighten: cur.straighten === true,
        look: penLook(cur),
        builder: ctx.doc.newStrokeBuilder(st, cur.variability === "constant"),
        all: [],
        pending: [],
        outline: EMPTY,
        ahead: EMPTY,
        showsAhead: false,
      };
      strokes.set(pointerId, l);
      add(l, samples);
    },
    extend(pointerId, samples, predicted) {
      const l = strokes.get(pointerId);
      if (!l) return;
      add(l, samples);
      l.ahead = aheadOf(l, predicted);
    },
    frame() {
      for (const l of strokes.values()) flush(l);
    },
    close(pointerId: number, how: CloseReason) {
      const l = strokes.get(pointerId);
      if (!l) return;
      strokes.delete(pointerId);
      // OH12 (#17, #18) : stylo éphémère : même contour que l'encre, passé au module d'effacement ; jamais de CommitStroke
      // (ni version du document ni étape d'annulation). Sans module (annotation du bureau), le trait s'écrit.
      if (l.fade !== "off" && ctx.fading !== undefined) {
        if (how !== "abort" && l.all.length >= 3) {
          l.ahead = EMPTY; // contour sans les points prédits
          flush(l);
          ctx.fading.keep(l.outline, l.style.color, l.fade, ctx.now?.() ?? performance.now(), l.look?.opacity ?? 100);
        }
        l.builder.free();
        return;
      }
      l.builder.free();
      if (how === "abort" || l.all.length < 3) return;
      // T8 (D10) : la case n'est cherchée qu'ici, au relâché (jamais pendant le tracé : chemin de l'encre intact).
      const cell = cellOfStroke(ctx, l);
      const base = { type: "CommitStroke", page: l.page, points: new Float32Array(l.all), style: l.style, ...(l.look ? { look: l.look } : {}) } as const;
      // Le cœur peut refuser le lien (case disparue, ombrée) : le trait n'est jamais perdu, il est alors commité libre.
      if (cell && ctx.run({ ...base, cell }) !== null) return;
      const change = ctx.run(base);
      // OH16 (DA-4, P3, D17) : trait libre reconnu → sa forme, en un second lot (`Ctrl+Z` rend le trait) ; jamais un trait
      // en case, d'un geste interrompu, d'encre éphémère (même enregistrée, sans module) ni guidé par un instrument.
      if (change === null || cell !== null || how !== "end" || !l.straighten || l.fade !== "off" || ctx.guided?.(pointerId) === true) return;
      const id = change.ids[0];
      if (id === undefined || ctx.runItems === undefined) return;
      const s = recognizeStroke(l.all, { minPx: AUTO_MIN_PX, zoom: ctx.camera().zoom });
      if (s === null) return;
      const rank = ctx.doc.elementIds(l.page).indexOf(id);
      ctx.runItems(straightenCommands({ id, page: l.page, style: l.style, ...(l.look ? { look: l.look } : {}), rank }, s));
    },
    live(): LivePart {
      const views: LiveStrokeView[] = [];
      let opacity: number | undefined;
      for (const l of strokes.values()) {
        views.push({ outline: l.outline, color: l.style.color });
        opacity ??= l.look?.opacity;
      }
      return { strokes: views, erasers: [], hidden: NONE, ...(opacity !== undefined ? { opacity } : {}) };
    },
    active: () => strokes.size > 0,
  };
}

/** D10 : boîte des points (monde) élargie d'une demi-épaisseur, puis case du tableau sous le premier point qui la contient. */
function cellOfStroke(ctx: ToolContext, l: { readonly page: string; readonly all: readonly number[]; readonly style: StrokeStyle }): CellLink | null {
  const half = l.style.width / 2;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i + 1 < l.all.length; i += 3) {
    const x = l.all[i] ?? 0;
    const y = l.all[i + 1] ?? 0;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return cellContaining(ctx.doc, l.page, { x0, y0, x1, y1 }, l.all[0] ?? 0, l.all[1] ?? 0, half);
}
